// Everything that reads or changes the page. Text is only ever set through
// textContent and attributes, never parsed as HTML.

import { Mark, Status } from "./game.js";

const KEY_ROWS = [
  [..."qwertyuiop"],
  [..."asdfghjkl"],
  ["Enter", ..."zxcvbnm", "Backspace"],
];
const KEY_LABELS = { Enter: "Enter", Backspace: "⌫" };
const MARK_RANK = [Mark.ABSENT, Mark.PRESENT, Mark.CORRECT];

const byId = (id) => document.getElementById(id);

function createElement(tag, className, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function createTile(position, isMined) {
  const tile = createElement("div", "tile");
  tile.style.setProperty("--position", position);
  tile.setAttribute("role", "img");
  tile.append(createElement("span", "letter"));
  if (isMined) {
    tile.classList.add("mined");
    tile.append(createElement("span", "mine"));
  }
  return tile;
}

function describeTile(tile, letter, detail) {
  const mined = tile.classList.contains("mined") ? "mined" : "";
  const parts = [letter.toUpperCase() || "empty", detail, mined];
  tile.setAttribute("aria-label", parts.filter(Boolean).join(", "));
}

async function animationsFinished(element) {
  const animations = element.getAnimations({ subtree: true });
  await Promise.allSettled(animations.map((animation) => animation.finished));
}

export class View {
  #board = byId("board");
  #boardScroller = byId("board-scroller");
  #keyboard = byId("keyboard");
  #message = byId("message");
  #result = byId("result");
  #resultButton = byId("result-button");
  #summary = byId("summary");
  #shareButton = byId("share-button");
  #help = byId("help");
  #modeButtons = document.querySelectorAll("[data-mode]");
  #keys = new Map();
  #activeRow = null;

  constructor({ onKey, onContinue, onShare, onModeChange, onReturn }) {
    this.#createKeyboard(onKey);
    this.#resultButton.addEventListener("click", onContinue);
    this.#shareButton.addEventListener("click", onShare);
    for (const button of this.#modeButtons) {
      button.addEventListener("click", () => onModeChange(button.dataset.mode));
    }
    byId("help-open").addEventListener("click", () => this.#help.showModal());
    byId("help-close").addEventListener("click", () => this.#help.close());
    document.addEventListener("keydown", (event) => this.#handleKeydown(event, onKey));
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        onReturn();
      }
    });
  }

  showMode(mode) {
    for (const button of this.#modeButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.mode === mode));
    }
  }

  /** Draw a round, including any turns already played. */
  showRound(round) {
    this.#board.replaceChildren();
    this.#board.style.setProperty("--length", round.length);
    this.#board.classList.remove("shaken");
    this.#keys.forEach((key) => delete key.dataset.mark);
    this.#result.hidden = true;
    this.#keyboard.hidden = false;

    for (const turn of round.turns) {
      this.addRow(round);
      this.#activeRow.classList.add("settled");
      this.showDraft(turn.guess);
      this.#markTiles(turn);
      this.#markKeys(turn);
      this.#explodeTiles(turn);
    }
    if (round.status === Status.PLAYING) {
      this.addRow(round);
    }
  }

  addRow({ length, mines }) {
    this.#activeRow = createElement("div", "row");
    for (let position = 0; position < length; position++) {
      this.#activeRow.append(createTile(position, mines.has(position)));
    }
    this.#board.append(this.#activeRow);
    this.showDraft("");
    // Unlike scrollIntoView, this can't also scroll the page and move the keyboard.
    this.#boardScroller.scrollTop = this.#boardScroller.scrollHeight;
  }

  showDraft(draft) {
    [...this.#activeRow.children].forEach((tile, position) => {
      const letter = draft[position] ?? "";
      tile.firstElementChild.textContent = letter;
      tile.classList.toggle("filled", letter !== "");
      describeTile(tile, letter);
    });
  }

  /** Turn over the active row, then set off any exploded mines. */
  async revealTurn(turn) {
    this.#markTiles(turn);
    await animationsFinished(this.#activeRow);
    this.#markKeys(turn);

    if (turn.exploded.length > 0) {
      this.#explodeTiles(turn);
      this.#board.classList.add("shaken");
      await animationsFinished(this.#board);
    }
  }

  async rejectGuess(message) {
    this.showMessage(message);
    this.#activeRow.classList.add("rejected");
    await animationsFinished(this.#activeRow);
    this.#activeRow.classList.remove("rejected");
  }

  showMessage(message) {
    this.#message.textContent = message;
  }

  showStats({ level, guesses, best }) {
    byId("level").textContent = level;
    byId("guesses").textContent = guesses;
    byId("best").textContent = best;
    byId("best-stat").hidden = best === null;
  }

  showResult(message, buttonLabel) {
    this.showMessage(message);
    this.#resultButton.textContent = buttonLabel;
    this.#summary.hidden = true;
    this.#shareButton.hidden = true;
    this.#keyboard.hidden = true;
    this.#result.hidden = false;
    this.#resultButton.focus();
  }

  /** Add the daily score and a share button to the result. */
  showSummary({ medal, solved, total, score }) {
    this.#summary.textContent = `${medal} ${solved}/${total} puzzles · Score ${score}`;
    this.#summary.hidden = false;
    this.#shareButton.textContent = "Share";
    this.#shareButton.hidden = false;
    this.#shareButton.focus();
  }

  showShareFeedback(text) {
    this.#shareButton.textContent = text;
  }

  #createKeyboard(onKey) {
    for (const names of KEY_ROWS) {
      const row = createElement("div", "key-row");
      for (const name of names) {
        const key = createElement("button", "key", KEY_LABELS[name] ?? name);
        key.type = "button";
        key.addEventListener("click", () => onKey(name));
        if (name in KEY_LABELS) {
          key.classList.add("wide");
          key.setAttribute("aria-label", name);
        } else {
          this.#keys.set(name, key);
        }
        row.append(key);
      }
      this.#keyboard.append(row);
    }
    // Keep focus off clicked keys, so a physical Enter still submits the guess.
    this.#keyboard.addEventListener("mousedown", (event) => event.preventDefault());
  }

  #handleKeydown(event, onKey) {
    if (this.#help.open || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    if (event.key === "Enter") {
      // A focused button handles Enter itself.
      if (!event.repeat && !event.target.closest("button")) {
        onKey("Enter");
      }
    } else if (event.key === "Backspace") {
      onKey("Backspace");
    } else if (/^[a-z]$/i.test(event.key) && !this.#keyboard.hidden) {
      document.activeElement?.blur();
      onKey(event.key.toLowerCase());
    }
  }

  #markTiles({ guess, marks }) {
    [...this.#activeRow.children].forEach((tile, position) => {
      tile.dataset.mark = marks[position];
      describeTile(tile, guess[position], marks[position]);
    });
  }

  #explodeTiles({ exploded }) {
    exploded.forEach((position) => this.#activeRow.children[position].classList.add("exploded"));
  }

  /** Colour each key with the best mark its letter has earned. */
  #markKeys({ guess, marks }) {
    marks.forEach((mark, position) => {
      const key = this.#keys.get(guess[position]);
      if (MARK_RANK.indexOf(mark) > MARK_RANK.indexOf(key.dataset.mark)) {
        key.dataset.mark = mark;
      }
    });
  }
}
