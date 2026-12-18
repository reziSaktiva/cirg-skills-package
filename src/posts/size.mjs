// File sizes as the posts commands say them to the editor, and the size Buffer's sign-in takes.

/** What Buffer accepts for an upload through the sign-in (its 100 MB), in bytes. */
export const UPLOAD_LIMIT_BYTES = 100_000_000;

/** Megabytes for a sentence: a whole number from 10 up, one decimal below ("4.2"). */
export const mb = (bytes) => {
  const v = bytes / 1e6;
  return v >= 10 ? String(Math.round(v)) : String(Math.round(v * 10) / 10);
};
