# Mined Words

A word-guessing game with mines. Find the hidden word in as many guesses as you
like, but put the right letter on a mine and it explodes, unless you have the
whole word right.

- **Daily:** three words of 5, 7 and 9 letters, the same for everyone, with one
  attempt a day. Share your medal and score when you finish.
- **Endless:** random words that get longer, with more mines, as you level up.

Plain HTML, CSS and JavaScript, with no dependencies or build step.

## Run it

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Then open <http://localhost:8000>.

Run the tests with Node 22 or later:

```sh
node --test
```

## Publish it

The site is the `docs` folder. In the repository's **Settings → Pages**, choose
**Deploy from a branch**, then `main` and `/docs`.

## Word lists

`docs/words/answers.txt` holds the possible answers, and `guesses.txt` every word
accepted as a guess. To rebuild them:

```sh
./make_wordlist.py -o docs/words/answers.txt --guesses docs/words/guesses.txt
```

Changing `answers.txt` changes the daily puzzles, including the current day's.

## Credits

The word lists are filtered and combined from:

- [ENABLE](https://github.com/dolph/dictionary), a public-domain dictionary.
- [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave,
  content licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
  `answers.txt` is adapted from it and shared under the same licence.
- [List of Dirty, Naughty, Obscene, and Otherwise Bad Words](https://github.com/LDNOOBW/List-of-Dirty-Naughty-Obscene-and-Otherwise-Bad-Words),
  licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), used to
  filter the answers.
