// The length of a video as the editor is told it: seconds to one decimal. `upload.seconds` is set by prepare/10-duration.mjs
// and is missing for an image or a video that could not be read.

/** Seconds rounded to a tenth, or undefined when the length is not known. */
export const shownSeconds = (upload) => (upload.seconds === undefined ? undefined : Math.round(upload.seconds * 10) / 10);
