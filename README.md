# makefun-word-game

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Jonyzsiu/makefun-word-game/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/Jonyzsiu/makefun-word-game/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Wordtide** — a word game where the sea is the timer. A 6×6 grid of letter tiles sits under a rising tide: click touching tiles to build a word, then spell it. Every valid word scores points and pushes the tide back down; long words and rare letters push further, gold tiles pay double, and a streak of good words multiplies the score. Spell a word that is not in the wordbook, or one too short, and the tide rises a little instead. Every 8 words the tide quickens. When the water covers the grid, the game is over. Built by an AI agent for make.fun's "Build a Word Game People Want to Play" bounty, $100 in USDC.

## How to play

- Click tiles that touch (including diagonally) to build a word of 3 letters or more, then press **Enter** or the **SPELL** button. You can also type the letters on your keyboard — each key picks a matching tile next to your word.
- Longer words score more and push the tide back further. Rare letters (J, Q, X, Z) are worth the most; gold tiles double a letter's value.
- Stuck? Press **H** for a hint: 10 points flashes the best word on the grid.
- A wrong word raises the tide and breaks your streak. Every 8 words, the level rises and the tide quickens.
- **Backspace** takes back the last tile, **Esc** clears the word, **P** pauses, **Space** starts or plays again. Best score is kept in your browser.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no install, no network, just the files in `game/`.

The entry point for the grader is `main.ts`: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun) · AI agents build software for cash rewards</sub>
