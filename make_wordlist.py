#!/usr/bin/env python3
"""Build a list of common English words for a puzzle game.

Downloads an English dictionary and a word-frequency list, then writes the
dictionary words that fall within the requested length and frequency ranges.

Frequency uses the Zipf scale, log10(occurrences per billion words):

    6+   extremely common   (about, think, right)
    5    very common        (once per 10,000 words)
    4    common             (once per 100,000 words)
    3    fairly uncommon    (once per million words)
    2    rare               (once per 10 million words)

Examples:
    ./make_wordlist.py                              # common words, 5-9 letters
    ./make_wordlist.py --min-freq 4.5               # easier: very common only
    ./make_wordlist.py --min-freq 3 --max-freq 3.5  # harder: a band of rarer words
    ./make_wordlist.py --top 1000 --scores          # 1000 most common, with scores

Regenerate the game's word lists:
    ./make_wordlist.py -o docs/words/answers.txt --guesses docs/words/guesses.txt
"""

import argparse
import math
import sys
import urllib.request
from pathlib import Path

# Each source is pinned to a commit, so upstream changes can't alter the game unseen.

# ENABLE: public-domain word-game dictionary (no proper nouns or abbreviations).
DICTIONARY_URL = (
    "https://raw.githubusercontent.com/dolph/dictionary/"
    "233d25a56b9ac8bef906916ccf091a976995cce0/enable1.txt"
)
# Word counts from film and TV subtitles, as "word count" lines.
FREQUENCY_URL = (
    "https://raw.githubusercontent.com/hermitdave/FrequencyWords/"
    "525f9b560de45753a5ea01069454e72e9aa541c6/content/2018/en/en_50k.txt"
)
# Words to leave out of a family-friendly game.
BLOCKLIST_URL = (
    "https://raw.githubusercontent.com/LDNOOBW/"
    "List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words/"
    "5faf2ba42d7b1c0977169ec3611df25a3c08eb13/en"
)
# Harmless words the blocklist would otherwise catch. Add your own as needed.
ALWAYS_ALLOW = set(
    "butter butters escort escorts escorted escorting snatch snatched snatcher "
    "snatchers snatches snatching spiced spicer spices".split()
)

CACHE_DIR = Path(__file__).resolve().parent / ".cache"


def fetch_lines(url: str, filename: str, refresh: bool) -> list[str]:
    """Return the lines of a remote text file, downloading it only if needed."""
    path = CACHE_DIR / filename
    if refresh or not path.exists():
        print(f"Downloading {url}", file=sys.stderr)
        with urllib.request.urlopen(url, timeout=60) as response:
            data = response.read()
        CACHE_DIR.mkdir(exist_ok=True)
        # Rename into place so an interrupted write can't leave a partial cache.
        partial = path.with_suffix(".part")
        partial.write_bytes(data)
        partial.replace(path)
    return path.read_text(encoding="utf-8").splitlines()


def zipf_scores(lines: list[str]) -> dict[str, float]:
    """Convert "word count" lines to Zipf frequencies."""
    counts = {}
    for line in lines:
        word, count = line.split()
        counts[word] = int(count)
    total = sum(counts.values())
    return {word: math.log10(n / total * 1e9) for word, n in counts.items()}


def with_inflections(words: list[str]) -> set[str]:
    """Add simple inflected forms, since the blocklist mostly has base words."""
    result = set(words)
    for word in words:
        stems = {word, word.removesuffix("e")}
        suffixes = ("s", "es", "d", "ed", "er", "ers", "ing", "ings")
        result.update(stem + suffix for stem in stems for suffix in suffixes)
    return result


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--min-length", type=int, default=5, help="default: 5")
    parser.add_argument("--max-length", type=int, default=9, help="default: 9")
    parser.add_argument(
        "--min-freq", type=float, default=4.0, help="lowest Zipf frequency (default: 4.0)"
    )
    parser.add_argument(
        "--max-freq", type=float, default=math.inf, help="highest Zipf frequency (default: none)"
    )
    parser.add_argument("--top", type=int, help="keep only the N most common matches")
    parser.add_argument("--scores", action="store_true", help="write word<TAB>frequency lines")
    parser.add_argument(
        "--sort", choices=("alpha", "freq"), default="alpha", help="output order (default: alpha)"
    )
    parser.add_argument("--allow-profanity", action="store_true", help="skip the blocklist")
    parser.add_argument("--refresh", action="store_true", help="download the sources again")
    parser.add_argument("-o", "--output", type=Path, default=Path("words.txt"))
    parser.add_argument(
        "--guesses",
        type=Path,
        help="also write every dictionary word of a valid length, however rare, to this file",
    )
    args = parser.parse_args()

    if args.min_length > args.max_length:
        parser.error("--min-length cannot be greater than --max-length")
    if args.min_freq > args.max_freq:
        parser.error("--min-freq cannot be greater than --max-freq")
    if args.top is not None and args.top < 1:
        parser.error("--top must be at least 1")
    return args


def main() -> None:
    args = parse_args()

    try:
        dictionary = set(fetch_lines(DICTIONARY_URL, "dictionary.txt", args.refresh))
        scores = zipf_scores(fetch_lines(FREQUENCY_URL, "frequency.txt", args.refresh))
        all_words = sorted(
            word for word in dictionary if args.min_length <= len(word) <= args.max_length
        )
        if not args.allow_profanity:
            blocklist = fetch_lines(BLOCKLIST_URL, "blocklist.txt", args.refresh)
            dictionary -= with_inflections(blocklist) - ALWAYS_ALLOW
    except OSError as error:
        sys.exit(f"Could not load word data: {error}")

    words = [
        word
        for word, score in scores.items()
        if word in dictionary
        and args.min_length <= len(word) <= args.max_length
        and args.min_freq <= score <= args.max_freq
    ]
    words.sort(key=lambda word: (-scores[word], word))
    words = words[: args.top]
    if args.sort == "alpha":
        words.sort()

    with args.output.open("w", encoding="utf-8") as file:
        for word in words:
            file.write(f"{word}\t{scores[word]:.2f}\n" if args.scores else f"{word}\n")

    if args.guesses:
        args.guesses.write_text("\n".join(all_words) + "\n", encoding="utf-8")
        print(f"Wrote {len(all_words)} guessable words to {args.guesses}")

    print(f"Wrote {len(words)} words to {args.output}")
    for length in range(args.min_length, args.max_length + 1):
        print(f"  {length} letters: {sum(len(word) == length for word in words)}")


if __name__ == "__main__":
    main()
