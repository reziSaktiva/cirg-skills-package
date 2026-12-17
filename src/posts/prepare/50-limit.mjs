// The last prepare step: the file about to be sent to Buffer must fit what Buffer's sign-in accepts (100 MB). Steps that
// make the file smaller sort before this one (20-upload-copy.mjs makes the copy of a big video) and change state.file,
// state.rel, state.name and state.bytes, so what reaches here is the file that will be sent.
// A step is `export default async function (state)`: it returns { refuse: 'plain reason' } to stop, or nothing.
// state = { cwd, recipe, output, file (absolute), rel, name, bytes, notes: [], limits }
export const UPLOAD_LIMIT_BYTES = 100_000_000;

export default async function limit(state) {
  const max = state.limits.uploadBytes ?? UPLOAD_LIMIT_BYTES;
  if (state.bytes <= max) return;
  const mb = (n) => Math.round(n / 1e6);
  return { refuse: `The ${state.output.label} file is ${mb(state.bytes)} MB and Buffer takes ${mb(max)} MB or less through the sign-in, so it cannot be uploaded. Only videos get a smaller upload copy, so make this file smaller and try again.` };
}
