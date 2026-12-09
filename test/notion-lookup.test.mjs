import test from 'node:test';
import assert from 'node:assert/strict';
import { createNotion, parseRow } from '../src/notion.mjs';

const rt = (text) => ({ type: 'rich_text', rich_text: [{ plain_text: text }] });
const title = (text) => ({ type: 'title', title: [{ plain_text: text }] });

test('parseRow: related keywords come from the "Related Keywords" column only', () => {
  const row = (props) => parseRow({ id: 'x', properties: { 'Focus Keyword': title('beef stew'), ...props } });
  assert.deepEqual(row({ 'Related Keywords': rt('slow cooker beef stew, easy beef stew') }).related, ['slow cooker beef stew', 'easy beef stew']);
  assert.deepEqual(row({ Note: rt('related words in a note') }).related, [], 'a note is not the column');
  assert.deepEqual(row({ 'Other related': rt('guess me') }).related, [], 'no guessing by name');
  assert.deepEqual(row({}).related, []);
});

test('findByKeyword returns the row with its related keywords; a near match is not a match', async () => {
  const page = (kw, related) => ({ id: kw, properties: { 'Focus Keyword': title(kw), SV: { type: 'number', number: 2400 }, KD: { type: 'number', number: 12 }, 'Related Keywords': rt(related) } });
  const fetchImpl = async () => new Response(JSON.stringify({ results: [page('beef stew recipe', 'x'), page('Beef  Stew', 'slow cooker beef stew, easy beef stew')] }), { status: 200 });
  const rows = await createNotion({ token: 't', fetchImpl, pauseMs: 0 }).findByKeyword('a'.repeat(32), 'beef stew');
  assert.equal(rows.length, 1);
  assert.deepEqual(rows[0].related, ['slow cooker beef stew', 'easy beef stew']);
  assert.equal(rows[0].sv, 2400);
});
