import { Status } from "./game.js";
import { DailyRun, EndlessRun, dayNumber } from "./runs.js";
import { View } from "./view.js";
import { loadWords } from "./words.js";

const Mode = Object.freeze({ DAILY: "daily", ENDLESS: "endless" });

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
      onModeChange: (mode) => this.#changeMode(mode),
    });
    this.#changeMode(Mode.DAILY);
  }

  get #run() {
    return this.#mode === Mode.DAILY ? this.#dailyRun : this.#endlessRun;
  }

  #changeMode(mode) {
    if (this.#isBusy) {
      return;
    }
    // The page may have been left open since an earlier day.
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
      const outcome = isWon ? `Daily puzzle solved in ${stats.guesses} guesses!` : "Boom!";
      this.#view.showResult(`${outcome} ${answer} New puzzle tomorrow.`, "Play endless");
    } else if (isWon) {
      this.#view.showResult(`Defused! ${answer}`, "Next level");
    } else {
      this.#view.showResult(`Boom! ${answer}`, "Start again");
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
