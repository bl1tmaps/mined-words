import assert from "node:assert/strict";
import { test } from "node:test";

import { Round } from "../docs/js/game.js";
import { summarize } from "../docs/js/score.js";
import { formatDailyResult } from "../docs/js/share.js";

function play(answer, mines, ...guesses) {
  const round = new Round(answer, mines);
  guesses.forEach((guess) => round.submit(guess));
  return round;
}

test("a first-time solve earns 100 plus 5 for each unused letter", () => {
  const summary = summarize([play("crane", [0], "crane")]);
  assert.equal(summary.unusedLetters, 21);
  assert.equal(summary.score, 100 + 21 * 5);
});

test("each extra guess costs 10, and repeated letters count as used once", () => {
  const summary = summarize([play("crane", [], "geese", "crane")]);
  // Used: g e s c r a n
  assert.equal(summary.unusedLetters, 19);
  assert.equal(summary.score, 90 + 19 * 5);
});

test("guess points never drop below 10", () => {
  const summary = summarize([play("crane", [], ...Array(30).fill("zzzzz"), "crane")]);
  assert.equal(summary.score, 10 + 20 * 5);
});

test("medals follow the number of words solved, and unsolved words score nothing", () => {
  const solved = () => play("crane", [0], "crane");
  const exploded = () => play("crane", [0], "crown");
  const unplayed = () => play("crane", [0]);

  assert.equal(summarize([exploded(), unplayed(), unplayed()]).medal, "💥");
  assert.equal(summarize([exploded(), unplayed(), unplayed()]).score, 0);
  assert.equal(summarize([solved(), exploded(), unplayed()]).medal, "🥉");
  assert.equal(summarize([solved(), solved(), exploded()]).medal, "🥈");
  assert.equal(summarize([solved(), solved(), solved()]).medal, "🥇");
  assert.equal(summarize([solved(), exploded(), unplayed()]).score, 205);
});

test("the shared result has the date, medal, score and link but no words", () => {
  const summary = summarize([play("crane", [0], "crane"), play("crane", [0], "crown")]);
  const text = formatDailyResult({
    date: new Date(Date.UTC(2027, 0, 15)),
    summary,
    url: "https://example.com/",
  });
  assert.equal(
    text,
    "Mined Words, Jan 15, 2027\n🥉 1/2 puzzles\nScore: 205\n2 guesses, 21 letters unused\nhttps://example.com/",
  );
});
