// Rules both story targets share. A story has no caption (the words in the captions file are not used), and each network
// takes a story of 3 to 60 seconds (Buffer Help Center: Scheduling Instagram posts, reels, stories; Using Facebook with Buffer;
// research_notes/Buffer upload Q3). cirg's own stories are 30 seconds at most, so this only catches a file that is not one.
export const STORY_MAX_SECONDS = 60;

/** A plain reason when the story is over a network's length, else null. `label` is "Instagram" or "Facebook". */
export function storyTooLong(upload, label) {
  const seconds = upload.seconds === undefined ? undefined : Math.round(upload.seconds * 10) / 10;
  return seconds > STORY_MAX_SECONDS ? `The story is ${seconds} seconds and ${label} stories are ${STORY_MAX_SECONDS} seconds or less. Make a shorter story first.` : null;
}
