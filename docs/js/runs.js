// The two ways to play. Each run supplies one round at a time and decides what
// happens after it. Both offer the same interface to the game:
//
//   round       the current Round
//   stats       { level, guesses, best }, where a null best is not shown
//   isFinished  whether there is nothing left to play in this run
//   submit()    play a guess and return its turn
//   advance()   move on after a round ends

import { Round, Status, placeMines } from "./game.js";
import { pickRandom, seededRandom, shuffle } from "./random.js";
import { summarize } from "./score.js";
import { loadBestLevel, loadDailyGuesses, saveBestLevel, saveDailyGuesses } from "./storage.js";

const ENDLESS_LEVELS = [
  { length: 5, mineCount: 1 },
  { length: 5, mineCount: 2 },
  { length: 6, mineCount: 2 },
  { length: 6, mineCount: 3 },
  { length: 7, mineCount: 3 },
  { length: 7, mineCount: 4 },
  { length: 8, mineCount: 4 },
  { length: 8, mineCount: 5 },
  { length: 9, mineCount: 5 },
  { length: 9, mineCount: 6 },
];

const DAILY_LEVELS = [
  { length: 5, mineCount: 1 },
  { length: 7, mineCount: 3 },
  { length: 9, mineCount: 5 },
];

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const ofLength = (words, length) => words.filter((word) => word.length === length);

/** Random words that get harder until a mine goes off, then start over. */
export class EndlessRun {
  #answers;
  #level = 1;
  #best = loadBestLevel();

  isFinished = false;

  constructor(answers) {
    this.#answers = answers;
    this.#startRound();
  }

  get stats() {
    return { level: `${this.#level}`, guesses: this.round.turns.length, best: this.#best };
  }

  submit(guess) {
    return this.round.submit(guess);
  }

  advance() {
    this.#level = this.round.status === Status.WON ? this.#level + 1 : 1;
    if (this.#level > this.#best) {
      this.#best = this.#level;
      saveBestLevel(this.#best);
    }
    this.#startRound();
  }

  #startRound() {
    // Levels past the last one repeat it.
    const { length, mineCount } = ENDLESS_LEVELS[Math.min(this.#level, ENDLESS_LEVELS.length) - 1];
    const answer = pickRandom(ofLength(this.#answers, length));
    this.round = new Round(answer, placeMines(length, mineCount));
  }
}

/** The player's calendar date, as a count of days that goes up by one at midnight. */
export function dayNumber(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY;
}

/** Work through every word in a fixed shuffled order before using any again. */
function dailyAnswer(words, day) {
  const cycle = Math.floor(day / words.length);
  return shuffle(words, seededRandom(cycle))[day % words.length];
}

function createDailyRounds(answers, day) {
  return DAILY_LEVELS.map(({ length, mineCount }, index) => {
    const random = seededRandom(day * DAILY_LEVELS.length + index);
    return new Round(
      dailyAnswer(ofLength(answers, length), day),
      placeMines(length, mineCount, random),
    );
  });
}

/** Three words, the same for everyone on a given day, with one attempt each day. */
export class DailyRun {
  #rounds;
  #index = 0;

  constructor(answers, day = dayNumber()) {
    this.day = day;
    this.#rounds = createDailyRounds(answers, day);
    this.#restore(loadDailyGuesses(day));
  }

  get round() {
    return this.#rounds[this.#index];
  }

  /** The puzzle's date, at midnight UTC. */
  get date() {
    return new Date(this.day * MS_PER_DAY);
  }

  get summary() {
    return summarize(this.#rounds);
  }

  get stats() {
    return {
      level: `${this.#index + 1}/${this.#rounds.length}`,
      guesses: this.summary.guesses,
      best: null,
    };
  }

  get isFinished() {
    const isLastRound = this.#index === this.#rounds.length - 1;
    return this.round.status === Status.LOST || (this.round.status === Status.WON && isLastRound);
  }

  submit(guess) {
    const turn = this.round.submit(guess);
    saveDailyGuesses(this.day, this.#rounds.flatMap((round) => round.turns.map((t) => t.guess)));
    return turn;
  }

  advance() {
    if (this.round.status === Status.WON && !this.isFinished) {
      this.#index++;
    }
  }

  /** Replay saved guesses, so refreshing the page can't undo an explosion. */
  #restore(guesses) {
    for (const guess of guesses) {
      this.advance();
      if (this.isFinished || guess.length !== this.round.length) {
        break;
      }
      this.round.submit(guess);
    }
    this.advance();
  }
}
