import { Status } from "./game.js";
import { DailyRun, EndlessRun, dayNumber } from "./runs.js";
import { ShareOutcome, countOf, formatDailyResult, shareText } from "./share.js";
import { View } from "./view.js";
import { loadWords } from "./words.js";

const Mode = Object.freeze({ DAILY: "daily", ENDLESS: "endless" });

const SHARE_FEEDBACK = {
  [ShareOutcome.SHARED]: "Shared!",
  [ShareOutcome.COPIED]: "Copied!",
  [ShareOutcome.FAILED]: "Couldn't share",
};

class Game {
  #words;
  #view;
  #dailyRun;
  #endlessRun;
  #mode;
  #draft = "";
  #isBusy = false;

  constructor(words) {
    this.#words = words;
    this.#dailyRun = new DailyRun(words.answers);
    this.#endlessRun = new EndlessRun(words.answers);
    this.#view = new View({
      onKey: (key) => this.#handleKey(key),
      onContinue: () => this.#continue(),
      onShare: () => this.#share(),
      onModeChange: (mode) => this.#changeMode(mode),
      onReturn: () => this.#checkForNewDay(),
    });
    this.#changeMode(Mode.DAILY);
  }

  get #run() {
    return this.#mode === Mode.DAILY ? this.#dailyRun : this.#endlessRun;
  }

  /** The page may have been left open since an earlier day. */
  #checkForNewDay() {
    if (this.#mode === Mode.DAILY && this.#dailyRun.day !== dayNumber()) {
      this.#changeMode(Mode.DAILY);
    }
  }

  #changeMode(mode) {
    if (this.#isBusy) {
      return;
    }
    if (mode === Mode.DAILY && this.#dailyRun.day !== dayNumber()) {
      this.#dailyRun = new DailyRun(this.#words.answers);
    }
    this.#mode = mode;
    this.#view.showMode(mode);
    this.#showRound();
  }

  #showRound() {
    const { round, stats } = this.#run;
    this.#draft = "";
    this.#view.showRound(round);
    this.#view.showStats(stats);
    if (round.status === Status.PLAYING) {
      this.#view.showMessage(`Find the ${round.length}-letter word. Mind the mines!`);
    } else {
      this.#showResult();
    }
  }

  #showResult() {
    const { round, stats, isFinished } = this.#run;
    const answer = `The word was ${round.answer.toUpperCase()}.`;
    const isWon = round.status === Status.WON;

    if (isFinished) {
      const guesses = countOf(stats.guesses, "guess", "guesses");
      const outcome = isWon ? `Daily puzzle solved in ${guesses}!` : "Boom!";
      this.#view.showResult(`${outcome} ${answer} New puzzle tomorrow.`, "Play endless");
      this.#view.showSummary(this.#dailyRun.summary);
    } else if (isWon) {
      this.#view.showResult(`Defused! ${answer}`, "Next level");
    } else {
      this.#view.showResult(`Boom! ${answer}`, "Start again");
    }
  }

  async #share() {
    const { date, summary } = this.#dailyRun;
    const url = location.origin + location.pathname;
    const outcome = await shareText(formatDailyResult({ date, summary, url }));
    if (outcome in SHARE_FEEDBACK) {
      this.#view.showShareFeedback(SHARE_FEEDBACK[outcome]);
    }
  }

  #continue() {
    if (this.#run.isFinished) {
      this.#changeMode(Mode.ENDLESS);
    } else {
      this.#run.advance();
      this.#showRound();
    }
  }

  #handleKey(key) {
    const { round } = this.#run;
    if (this.#isBusy || round.status !== Status.PLAYING) {
      return;
    }
    if (key === "Enter") {
      this.#submitDraft();
    } else if (key === "Backspace") {
      this.#updateDraft(this.#draft.slice(0, -1));
    } else if (this.#draft.length < round.length) {
      this.#updateDraft(this.#draft + key);
    }
  }

  #updateDraft(draft) {
    this.#draft = draft;
    this.#view.showDraft(draft);
  }

  async #submitDraft() {
    this.#isBusy = true;
    const problem = this.#findProblem(this.#draft);
    if (problem) {
      await this.#view.rejectGuess(problem);
    } else {
      await this.#playGuess(this.#draft);
    }
    this.#isBusy = false;
  }

  #findProblem(guess) {
    const { round } = this.#run;
    if (guess.length < round.length) {
      return "Not enough letters";
    }
    if (!this.#words.validGuesses.has(guess)) {
      return "Not in the word list";
    }
    if (round.hasGuessed(guess)) {
      return "You already tried that word";
    }
    return null;
  }

  async #playGuess(guess) {
    const { round } = this.#run;
    const turn = this.#run.submit(guess);
    this.#view.showMessage("");
    this.#view.showStats(this.#run.stats);
    await this.#view.revealTurn(turn);

    if (round.status === Status.PLAYING) {
      this.#draft = "";
      this.#view.addRow(round);
    } else {
      this.#showResult();
    }
  }
}

try {
  new Game(await loadWords());
} catch (error) {
  console.error(error);
  document.getElementById("message").textContent =
    "The game could not load. Please refresh to try again.";
}
