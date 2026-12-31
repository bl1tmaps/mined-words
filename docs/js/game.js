// The rules for a single word. Nothing in this module touches the page.

import { shuffle } from "./random.js";

export const Mark = Object.freeze({
  CORRECT: "correct",
  PRESENT: "present",
  ABSENT: "absent",
});

export const Status = Object.freeze({
  PLAYING: "playing",
  WON: "won",
  LOST: "lost",
});

/** Mark each letter of a guess, using each letter of the answer at most once. */
export function markGuess(guess, answer) {
  const marks = Array(answer.length).fill(Mark.ABSENT);
  const unmatched = [];

  for (let i = 0; i < answer.length; i++) {
    if (guess[i] === answer[i]) {
      marks[i] = Mark.CORRECT;
    } else {
      unmatched.push(answer[i]);
    }
  }

  for (let i = 0; i < answer.length; i++) {
    const found = unmatched.indexOf(guess[i]);
    if (marks[i] !== Mark.CORRECT && found !== -1) {
      marks[i] = Mark.PRESENT;
      unmatched.splice(found, 1);
    }
  }

  return marks;
}

/** Choose which positions of a word are mined. */
export function placeMines(length, mineCount, random = Math.random) {
  return shuffle([...Array(length).keys()], random).slice(0, mineCount);
}

/** One word to solve, with its mines and the turns played so far. */
export class Round {
  constructor(answer, mines) {
    this.answer = answer;
    this.mines = new Set(mines);
    this.turns = [];
    this.status = Status.PLAYING;
  }

  get length() {
    return this.answer.length;
  }

  hasGuessed(guess) {
    return this.turns.some((turn) => turn.guess === guess);
  }

  /** Play a guess. A correct letter on a mine explodes unless the whole word is right. */
  submit(guess) {
    if (this.status !== Status.PLAYING) {
      throw new Error("This round is over");
    }

    const marks = markGuess(guess, this.answer);
    const solved = guess === this.answer;
    const exploded = solved
      ? []
      : [...this.mines].filter((position) => marks[position] === Mark.CORRECT);

    if (solved) {
      this.status = Status.WON;
    } else if (exploded.length > 0) {
      this.status = Status.LOST;
    }

    const turn = { guess, marks, exploded };
    this.turns.push(turn);
    return turn;
  }
}
