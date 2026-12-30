import test from 'node:test';
import assert from 'node:assert/strict';
import { createWp, unwrap } from '../src/wp/client.mjs';
import { validateDraft, parseLinkIndex } from '../src/wp/validate.mjs';
import { createDraft, yoastArgs } from '../src/wp/create.mjs';

const good = () => ({
  title: 'Test Recipe',
  slug: 'test-recipe',
  story_source: 'none',
  content: '<!-- wp:paragraph -->\n<p>This test recipe is quick.</p>\n<!-- /wp:paragraph -->\n\n[[RECIPE_CARD]]\n',
  categories: ['Recipes'],
  recipe: { name: 'Test Recipe', servings: 2, prep_time: 5, cook_time: 10, ingredients: [{ items: [{ amount: '1', unit: 'cup', name: 'rice' }] }], instructions: [{ steps: ['Cook.'] }] },
  seo: { focus_keyphrase: 'test recipe', meta_description: `Test recipe ${'x'.repeat(118)}` },
});

test('validate: a good draft passes', () => {
  assert.deepEqual(validateDraft(good()).errors, []);
});

test('validate: catches token, img, brackets, numbers, meta length, keyphrase case', () => {
  const d = good();
  d.content = '<!-- wp:paragraph --><p>x</p><img src="a">';
  d.recipe.prep_time = '5';
  d.seo = { focus_keyphrase: 'Test Recipe', meta_description: 'short' };
  const { errors } = validateDraft(d);
  const joined = errors.join('\n');
  assert.match(joined, /exactly once/);
  assert.match(joined, /<img>/);
  assert.match(joined, /do not match/);
  assert.match(joined, /prep_time must be a whole number/);
  assert.match(joined, /lower case/);
  assert.match(joined, /120 to 140/);
});

test('validate: internal links must be in the index; external links are fine', () => {
  const idx = parseLinkIndex('- https://www.cookitrealgood.com/beef-stir-fry-recipe/ x');
  const d = good();
  d.content = d.content.replace('<p>This test recipe is quick.</p>', '<p>Test recipe: <a href="https://www.cookitrealgood.com/beef-stir-fry-recipe/">a</a> <a href="https://www.cookitrealgood.com/made-up/">b</a> <a href="https://example.com/x">c</a></p>');
  assert.deepEqual(validateDraft(d, { linkIndex: idx }).errors, ['Internal link not in the link index: https://www.cookitrealgood.com/made-up/']);
});

function fakeServer({ tools, handler }) {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push({ url, headers: opts.headers, body });
    const reply = (result) => new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result }), { status: 200, headers: { 'content-type': 'application/json', 'mcp-session-id': 'S1' } });
    if (body.method === 'initialize') return reply({ protocolVersion: '2025-03-26', capabilities: {} });
    if (body.method === 'notifications/initialized') return new Response('', { status: 202 });
    if (body.method === 'tools/list') return reply({ tools });
    if (body.method === 'tools/call') return reply(handler(body.params));
    throw new Error('unexpected ' + body.method);
  };
  return { fetchImpl, calls };
}
const ok = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data) }] });

test('client: uses execute-ability when abilities are not direct tools, sends auth and session id', async () => {
  const { fetchImpl, calls } = fakeServer({
    tools: [{ name: 'mcp-adapter-execute-ability' }],
    handler: (p) => ok({ success: true, data: { post_id: 7, recipe_id: 8, status: 'draft', edit_url: 'https://x/edit' } }),
  });
  const wp = createWp({ url: 'https://wp.example.com/', user: 'u', password: 'p w', fetchImpl });
  const out = await createDraft({ wp, draft: { ...good(), seo: undefined } });
  assert.equal(out.postId, 7);
  const call = calls.find((c) => c.body.method === 'tools/call');
  assert.equal(call.url, 'https://wp.example.com/wp-json/mcp/mcp-adapter-default-server');
  assert.equal(call.body.params.name, 'mcp-adapter-execute-ability');
  assert.equal(call.body.params.arguments.ability_name, 'cirg/create-recipe-draft');
  assert.equal(call.body.params.arguments.parameters.title, 'Test Recipe');
  assert.equal(call.headers['Mcp-Session-Id'], 'S1');
  assert.equal(call.headers.Authorization, 'Basic ' + Buffer.from('u:p w').toString('base64'));
});

test('create: sets Yoast fields after the draft; a Yoast failure only adds a warning', async () => {
  const yoastSchema = { properties: { post_id: {}, focus_keyphrase: {}, meta_description: {} } };
  const mk = (yoastFails) => fakeServer({
    tools: [{ name: 'cirg-create-recipe-draft' }, { name: 'yoast-seo-update-post-seo-data', inputSchema: yoastSchema }],
    handler: (p) => (p.name === 'cirg-create-recipe-draft' ? ok({ post_id: 7, status: 'draft', edit_url: 'u' }) : yoastFails ? { isError: true, content: [{ type: 'text', text: 'nope' }] } : ok({ success: true })),
  });
  let s = mk(false);
  let out = await createDraft({ wp: createWp({ url: 'https://w', user: 'u', password: 'p', fetchImpl: s.fetchImpl }), draft: good() });
  assert.equal(out.seo, 'set');
  assert.deepEqual(s.calls.at(-1).body.params.arguments, { post_id: 7, focus_keyphrase: 'test recipe', meta_description: `Test recipe ${'x'.repeat(118)}` });
  s = mk(true);
  out = await createDraft({ wp: createWp({ url: 'https://w', user: 'u', password: 'p', fetchImpl: s.fetchImpl }), draft: good() });
  assert.equal(out.seo, 'failed');
  assert.match(out.warnings[0], /focus keyphrase "test recipe"/);
  assert.equal(out.postId, 7);
});

test('errors: plugin failure, auth failure and missing ability are plain messages', async () => {
  assert.throws(() => unwrap({ isError: true, content: [{ type: 'text', text: 'These do not exist on the site' }] }, 'a'), /a failed: These do not exist/);
  assert.throws(() => unwrap(ok({ success: false, message: 'bad slug' }), 'a'), /bad slug/);
  const f401 = async () => new Response('', { status: 401 });
  await assert.rejects(createWp({ url: 'https://w', user: 'u', password: 'p', fetchImpl: f401 }).callAbility('cirg/create-recipe-draft', {}), /rejected the username or application password/);
  const none = fakeServer({ tools: [], handler: () => ok({}) });
  await assert.rejects(createWp({ url: 'https://w', user: 'u', password: 'p', fetchImpl: none.fetchImpl }).callAbility('cirg/create-recipe-draft', {}), /does not offer the ability/);
});

test('yoastArgs returns null when it cannot map the fields', () => {
  assert.equal(yoastArgs({ properties: { foo: {} } }, 1, good().seo), null);
  const real = yoastArgs({ properties: { post_id: {}, meta_description: {}, seo_title: {} } }, 5, good().seo); // the live site: no keyphrase field
  assert.deepEqual(real.args, { post_id: 5, meta_description: `Test recipe ${'x'.repeat(118)}` });
  assert.deepEqual(real.unset, ['focus keyphrase']);
  assert.equal(yoastArgs(null, 1, good().seo), null);
});

test('validate: tags must exist in the tag index', async () => {
  const { parseTagIndex } = await import('../src/wp/validate.mjs');
  const tagIndex = parseTagIndex('# Tags\n\n- Beef (9)\n- air fryer (2)\n');
  const d = good();
  d.tags = ['beef', 'Air Fryer', 'unicorn'];
  const { errors } = validateDraft(d, { tagIndex });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /Tag not on the site: "unicorn"/);
});
