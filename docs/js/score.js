// Scoring for the daily puzzle. Only solved words earn points:
//
//   100 for solving it first time, less 10 for each extra guess (never below 10)
//   plus 5 for each letter of the alphabet that was never tried

import { Status } from "./game.js";

const ALPHABET_SIZE = 26;
const FIRST_GUESS_POINTS = 100;
const EXTRA_GUESS_PENALTY = 10;
const MIN_GUESS_POINTS = 10;
const UNUSED_LETTER_POINTS = 5;

const MEDALS = ["💥", "🥉", "🥈", "🥇"];

export function countUnusedLetters(round) {
  const used = new Set(round.turns.flatMap((turn) => [...turn.guess]));
  return ALPHABET_SIZE - used.size;
}

function scoreRound(round) {
  const penalty = EXTRA_GUESS_PENALTY * (round.turns.length - 1);
  const guessPoints = Math.max(FIRST_GUESS_POINTS - penalty, MIN_GUESS_POINTS);
  return guessPoints + UNUSED_LETTER_POINTS * countUnusedLetters(round);
}

const sum = (numbers) => numbers.reduce((total, number) => total + number, 0);

/** Sum up a set of rounds. Unused letters are counted for solved words only. */
export function summarize(rounds) {
  const solved = rounds.filter((round) => round.status === Status.WON);
  return {
    solved: solved.length,
    total: rounds.length,
    medal: MEDALS[solved.length],
    guesses: sum(rounds.map((round) => round.turns.length)),
    unusedLetters: sum(solved.map(countUnusedLetters)),
    score: sum(solved.map(scoreRound)),
  };
}
