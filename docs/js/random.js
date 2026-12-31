/** A repeatable random source: the same seed always gives the same numbers. */
export function seededRandom(seed) {
  // The mulberry32 algorithm.
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), state | 1);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32;
  };
}

export function pickRandom(items, random = Math.random) {
  return items[Math.floor(random() * items.length)];
}

/** A shuffled copy of a list. */
export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let last = result.length - 1; last > 0; last--) {
    const other = Math.floor(random() * (last + 1));
    [result[last], result[other]] = [result[other], result[last]];
  }
  return result;
}
