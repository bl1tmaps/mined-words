async function fetchWords(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not load ${url}: ${response.status}`);
  }
  return (await response.text()).split(/\s+/).filter(Boolean);
}

/** Load the possible answers, and the larger set of words accepted as guesses. */
export async function loadWords() {
  const [answers, guesses] = await Promise.all([
    fetchWords("words/answers.txt"),
    fetchWords("words/guesses.txt"),
  ]);
  return { answers, validGuesses: new Set([...guesses, ...answers]) };
}
