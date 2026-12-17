// What a `cirg posts` subcommand prints for the agent: one JSON object, indented.
export const out = (o) => console.log(JSON.stringify(o, null, 2));
