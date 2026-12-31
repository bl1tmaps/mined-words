export const ShareOutcome = Object.freeze({
  SHARED: "shared",
  COPIED: "copied",
  CANCELLED: "cancelled",
  FAILED: "failed",
});

export function countOf(count, noun, plural = `${noun}s`) {
  return `${count} ${count === 1 ? noun : plural}`;
}

/** A spoiler-free result: it never includes the words or the guesses. */
export function formatDailyResult({ date, summary, url }) {
  const day = date.toLocaleDateString("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  const guesses = countOf(summary.guesses, "guess", "guesses");
  const unused = countOf(summary.unusedLetters, "letter");
  return [
    `Mined Words, ${day}`,
    `${summary.medal} ${summary.solved}/${summary.total} puzzles`,
    `Score: ${summary.score}`,
    `${guesses}, ${unused} unused`,
    url,
  ].join("\n");
}

/** Open the share menu on touch devices, or copy to the clipboard elsewhere. */
export async function shareText(text) {
  try {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ text });
      return ShareOutcome.SHARED;
    }
    await navigator.clipboard.writeText(text);
    return ShareOutcome.COPIED;
  } catch (error) {
    return error.name === "AbortError" ? ShareOutcome.CANCELLED : ShareOutcome.FAILED;
  }
}
