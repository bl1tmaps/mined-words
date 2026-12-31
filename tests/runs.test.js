import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { beforeEach, test } from "node:test";

import { Status } from "../docs/js/game.js";
import { DailyRun, EndlessRun, dayNumber } from "../docs/js/runs.js";

const readWords = (name) =>
  readFileSync(new URL(`../docs/words/${name}.txt`, import.meta.url), "utf8").trim().split("\n");
const answers = readWords("answers");
const DAY = dayNumber(new Date(2027, 0, 15));

beforeEach(() => {
  const items = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => items.get(key) ?? null,
      setItem: (key, value) => items.set(key, value),
    },
  });
});

const describe = ({ answer, mines }) => ({ answer, mines: [...mines].sort() });

/** The three daily rounds, found by solving each in turn. */
function solveDaily(run) {
  const rounds = [];
  for (;;) {
    rounds.push(describe(run.round));
    run.submit(run.round.answer);
    if (run.isFinished) {
      return rounds;
    }
    run.advance();
  }
}

/** A guess that sets off a mine: right on the first mine, wrong elsewhere. */
function explosiveGuess({ answer, mines }) {
  const [mine] = mines;
  return [...answer].map((letter, i) => (i === mine ? letter : "z")).join("");
}

test("every answer is accepted as a guess", () => {
  const guesses = new Set(readWords("guesses"));
  assert.ok(answers.every((word) => guesses.has(word)));
});

test("the daily puzzle has 5, 7 and 9 letters with 1, 3 and 5 mines", () => {
  const rounds = solveDaily(new DailyRun(answers, DAY));
  assert.deepEqual(rounds.map(({ answer }) => answer.length), [5, 7, 9]);
  assert.deepEqual(rounds.map(({ mines }) => mines.length), [1, 3, 5]);
});

test("the daily puzzle is the same for everyone and changes each day", () => {
  const today = solveDaily(new DailyRun(answers, DAY));
  localStorage.setItem("minedwords.daily", "null");
  assert.deepEqual(solveDaily(new DailyRun(answers, DAY)), today);

  const tomorrow = solveDaily(new DailyRun(answers, DAY + 1));
  today.forEach((round, i) => assert.notEqual(round.answer, tomorrow[i].answer));
});

test("daily words do not repeat until all have been used", () => {
  const words = answers.filter((word) => word.length === 5);
  const start = Math.ceil(DAY / words.length) * words.length;
  const seen = new Set();
  for (let day = start; day < start + words.length; day++) {
    seen.add(new DailyRun(answers, day).round.answer);
  }
  assert.equal(seen.size, words.length);
});

test("the day changes at the player's midnight", () => {
  assert.equal(dayNumber(new Date(2027, 0, 15, 0, 0)), dayNumber(new Date(2027, 0, 15, 23, 59)));
  assert.equal(dayNumber(new Date(2027, 0, 16, 0, 0)), DAY + 1);
});

test("a daily explosion survives a refresh", () => {
  const run = new DailyRun(answers, DAY);
  run.submit(run.round.answer);
  run.advance();
  run.submit(explosiveGuess(run.round));
  assert.equal(run.isFinished, true);

  const reloaded = new DailyRun(answers, DAY);
  assert.equal(reloaded.isFinished, true);
  assert.equal(reloaded.round.status, Status.LOST);
  assert.deepEqual(reloaded.stats, { level: "2/3", guesses: 2, best: null });
  assert.equal(new DailyRun(answers, DAY + 1).stats.guesses, 0);
});

test("a daily win or part-finished round survives a refresh", () => {
  const run = new DailyRun(answers, DAY);
  run.submit("zzzzz");
  assert.equal(new DailyRun(answers, DAY).round.turns.length, 1);

  run.submit(run.round.answer);
  assert.equal(new DailyRun(answers, DAY).stats.level, "2/3");
  run.advance();
  solveDaily(run);

  const reloaded = new DailyRun(answers, DAY);
  assert.equal(reloaded.isFinished, true);
  assert.equal(reloaded.round.status, Status.WON);
  assert.equal(reloaded.stats.guesses, 4);
});

test("damaged saved data is ignored", () => {
  for (const saved of ["{", "5", `{"day":${DAY},"guesses":[null,3,"<b>","toolongword"]}`]) {
    localStorage.setItem("minedwords.daily", saved);
    assert.equal(new DailyRun(answers, DAY).stats.guesses, 0);
  }
});

test("endless levels get harder, then a loss starts over and keeps the best level", () => {
  const run = new EndlessRun(answers);
  const settings = [];
  for (let level = 1; level <= 11; level++) {
    settings.push([run.round.length, run.round.mines.size].join());
    run.submit(run.round.answer);
    run.advance();
  }
  assert.deepEqual(settings, [
    "5,1", "5,2", "6,2", "6,3", "7,3", "7,4", "8,4", "8,5", "9,5", "9,6", "9,6",
  ]);

  run.submit(explosiveGuess(run.round));
  run.advance();
  assert.equal(run.stats.level, "1");
  assert.equal(new EndlessRun(answers).stats.best, 12);
});
