// Saves progress in the browser. Storage can be blocked by privacy settings, in
// which case the game still works but forgets everything when the page closes.

const BEST_LEVEL_KEY = "minedwords.bestLevel";
const DAILY_KEY = "minedwords.daily";

function load(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Nothing to do: progress just won't be kept.
  }
}

export function loadBestLevel() {
  const level = load(BEST_LEVEL_KEY);
  return Number.isInteger(level) && level > 0 ? level : 1;
}

export function saveBestLevel(level) {
  save(BEST_LEVEL_KEY, level);
}

/** The guesses already made in a day's puzzle, in order. */
export function loadDailyGuesses(day) {
  const saved = load(DAILY_KEY);
  if (saved?.day !== day || !Array.isArray(saved.guesses)) {
    return [];
  }
  return saved.guesses.filter((guess) => typeof guess === "string" && /^[a-z]+$/.test(guess));
}

export function saveDailyGuesses(day, guesses) {
  save(DAILY_KEY, { day, guesses });
}
