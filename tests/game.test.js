import assert from "node:assert/strict";
import { test } from "node:test";

import { Round, Status, markGuess, placeMines } from "../docs/js/game.js";

const initials = (marks) => marks.map((mark) => mark[0]).join("");

test("marks correct, present and absent letters", () => {
  assert.equal(initials(markGuess("crane", "crane")), "ccccc");
  assert.equal(initials(markGuess("react", "crane")), "ppcpa");
});

test("does not mark more copies of a letter than the answer has", () => {
  assert.equal(initials(markGuess("geese", "crane")), "aaaac");
  assert.equal(initials(markGuess("allay", "label")), "pppaa");
});

test("a correct letter on a mine explodes", () => {
  const round = new Round("crane", [0, 4]);
  assert.deepEqual(round.submit("crown").exploded, [0]);
  assert.equal(round.status, Status.LOST);
});

test("every mine that is hit explodes", () => {
  assert.deepEqual(new Round("crane", [0, 1]).submit("crown").exploded, [0, 1]);
});

test("correct letters off the mines and misplaced letters on them are safe", () => {
  const round = new Round("crane", [4]);
  assert.deepEqual(round.submit("crown").exploded, []);
  assert.deepEqual(round.submit("ocean").exploded, []);
  assert.equal(round.status, Status.PLAYING);
});

test("the whole word is safe even with mines", () => {
  const round = new Round("crane", [0, 1, 2]);
  assert.deepEqual(round.submit("crane").exploded, []);
  assert.equal(round.status, Status.WON);
});

test("a finished round takes no more guesses", () => {
  const round = new Round("crane", []);
  round.submit("crane");
  assert.throws(() => round.submit("crown"));
});

test("mines are placed on different positions within the word", () => {
  for (const random of [() => 0, () => 0.999999, Math.random]) {
    const mines = placeMines(9, 5, random);
    assert.equal(new Set(mines).size, 5);
    assert.ok(mines.every((position) => position >= 0 && position < 9));
  }
});
