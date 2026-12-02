// The game's rules and state, with no drawing and no browser in it: the tide, the score,
// the streak, the level, the selection and what a submitted word does. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react without the
// world knowing about screens or sound.
import { GRID, SCORE, STEP, TIDE } from './config.js';
import { LETTER_VALUES, WORDS, createWordbook } from './words.js';
import { createGrid } from './grid.js';

export const EVENT_SCORE = 1;
export const EVENT_FAIL = 2;
export const EVENT_LEVEL = 4;
export const EVENT_OVER = 8;

export const wordbook = createWordbook(WORDS);

/** Points for a word of `letters` with `goldens` golden tiles, at the given streak. */
export function scoreWord(word, goldens, streak) {
  let base = 0;
  for (const letter of word) base += LETTER_VALUES[letter] ?? 1;
  base += goldens * SCORE.goldenMultiplier; // each golden tile adds its value once more
  const lengthMult = 1 + SCORE.lengthBonus * (word.length - SCORE.minLength);
  const streakMult = 1 + SCORE.streakBonus * Math.min(streak, SCORE.maxStreakBonus);
  return Math.max(1, Math.round(base * lengthMult * streakMult));
}

function neighbours(a, b) {
  return Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1 && !(a[0] === b[0] && a[1] === b[1]);
}

export function createWorld(random) {
  const grid = createGrid(random, SCORE.goldenChance);
  const state = {
    grid,
    score: 0,
    streak: 0,
    level: 1,
    tide: 0,
    wordsPlayed: 0,
    longestWord: '',
    bestWord: '',
    bestWordPoints: 0,
    /** Last accepted words, newest first: { word, points }. */
    recent: [],
    /** The tiles picked so far, in order: [row, col]. */
    selection: [],
    /** The hint's tiles, flashed for a couple of seconds after H is pressed. */
    hintPath: [],
    hintAge: 99,
    message: '',
    messageKind: 'info',
    /** Seconds since the message was set: the renderer shakes a fresh bad one. */
    messageAge: 99,
    over: false,
    elapsed: 0,
  };

  function reset() {
    grid.setGoldenChance(SCORE.goldenChance);
    grid.fill();
    grid.ensurePlayable(wordbook, WORDS);
    state.score = 0;
    state.streak = 0;
    state.level = 1;
    state.tide = 0;
    state.wordsPlayed = 0;
    state.longestWord = '';
    state.bestWord = '';
    state.bestWordPoints = 0;
    state.recent = [];
    state.selection = [];
    state.hintPath = [];
    state.hintAge = 99;
    state.message = 'Spell a word to push the tide back.';
    state.messageKind = 'info';
    state.messageAge = 99;
    state.over = false;
    state.elapsed = 0;
  }

  function say(text, kind) {
    state.message = text;
    state.messageKind = kind;
    state.messageAge = 0;
  }

  function tideRiseRate() {
    return (100 / TIDE.secondsToDrown) * TIDE.risePerLevel ** (state.level - 1);
  }

  function goldenChance() {
    return Math.min(0.3, SCORE.goldenChance + SCORE.goldenPerLevel * (state.level - 1));
  }

  /** The word the selection spells right now, or ''. */
  function currentWord() {
    return grid.wordOf(state.selection);
  }

  /** Points the current selection would pay if it were a word, or 0. */
  function currentPoints() {
    const word = currentWord();
    if (word.length < SCORE.minLength || !wordbook.has(word)) return 0;
    let goldens = 0;
    for (const [row, col] of state.selection) if (grid.tileAt(row, col).golden) goldens += 1;
    return scoreWord(word, goldens, state.streak);
  }

  /**
   * Pick a tile: the first pick starts a word; a later pick must touch the last one. Picking
   * the last tile again takes it back; picking an earlier one truncates the word to it.
   */
  function selectTile(row, col) {
    if (state.over) return false;
    if (row < 0 || row >= GRID.rows || col < 0 || col >= GRID.cols) return false;
    if (grid.tileAt(row, col) === null) return false;
    const at = state.selection.findIndex(([r, c]) => r === row && c === col);
    if (at !== -1) {
      // Re-picking a tile in the word cuts the word back to that tile (or off it, when last).
      state.selection = state.selection.slice(0, at === state.selection.length - 1 ? at : at + 1);
      return true;
    }
    if (state.selection.length === 0) {
      state.selection = [[row, col]];
      return true;
    }
    const last = state.selection[state.selection.length - 1];
    if (!neighbours(last, [row, col])) return false;
    state.selection.push([row, col]);
    return true;
  }

  function clearSelection() {
    state.selection = [];
  }

  function undoSelection() {
    state.selection.pop();
  }

  /**
   * Type a letter: it picks a tile carrying it — any such tile when the word is empty, or
   * one touching the word's last tile. Returns false when no such tile exists.
   */
  function typeLetter(letter) {
    if (state.over) return false;
    if (state.selection.length === 0) {
      for (let row = 0; row < GRID.rows; row += 1) {
        for (let col = 0; col < GRID.cols; col += 1) {
          if (grid.letterAt(row, col) === letter) return selectTile(row, col);
        }
      }
      return false;
    }
    const last = state.selection[state.selection.length - 1];
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const row = last[0] + dr;
        const col = last[1] + dc;
        if (row < 0 || row >= GRID.rows || col < 0 || col >= GRID.cols) continue;
        if (grid.letterAt(row, col) !== letter) continue;
        if (state.selection.some(([r, c]) => r === row && c === col)) continue;
        return selectTile(row, col);
      }
    }
    say(`No ${letter} touches your word.`, 'info');
    return false;
  }

  /** A hint: 10 points to flash the best word on the grid for a couple of seconds. */
  function hint() {
    if (state.over) return;
    if (state.score < 10) {
      say('A hint costs 10 points — spell a word first.', 'bad');
      return;
    }
    const best = grid.findBestWord(wordbook, (word, goldens) => scoreWord(word, goldens, state.streak));
    if (best === null) {
      say('No word to hint at right now.', 'info');
      return;
    }
    state.score -= 10;
    state.hintPath = best.path;
    state.hintAge = 0;
    say(`Hint: ${best.word} — 10 points.`, 'good');
  }

  /**
   * Submit the path as a word. A valid word scores, pushes the tide back and clears its
   * tiles; a short or unknown word costs a little tide and breaks the streak.
   */
  function submitPath(path) {
    if (state.over || path.length === 0) return 0;
    const word = grid.wordOf(path);
    if (word.length < SCORE.minLength) {
      state.streak = 0;
      state.tide = Math.min(100, state.tide + TIDE.missPenalty);
      say(`"${word}" is too short — words need ${SCORE.minLength} letters or more.`, 'bad');
      state.selection = [];
      return EVENT_FAIL;
    }
    if (!wordbook.has(word)) {
      state.streak = 0;
      state.tide = Math.min(100, state.tide + TIDE.missPenalty);
      say(`"${word}" is not in the wordbook — try another.`, 'bad');
      state.selection = [];
      return EVENT_FAIL;
    }
    let goldens = 0;
    for (const [row, col] of path) if (grid.tileAt(row, col).golden) goldens += 1;
    const points = scoreWord(word, goldens, state.streak);
    state.score += points;
    state.streak += 1;
    state.wordsPlayed += 1;
    if (word.length > state.longestWord.length) state.longestWord = word;
    if (points > state.bestWordPoints) {
      state.bestWord = word;
      state.bestWordPoints = points;
    }
    state.recent.unshift({ word, points });
    if (state.recent.length > 4) state.recent.pop();
    state.tide = Math.max(
      0,
      state.tide - (TIDE.pushBase + TIDE.pushPerLetter * (word.length - SCORE.minLength) + TIDE.pushPerGolden * goldens),
    );
    grid.clearAndSettle(path);
    grid.ensurePlayable(wordbook, WORDS);
    state.selection = [];
    let events = EVENT_SCORE;
    const level = Math.min(TIDE.maxLevel, 1 + Math.floor(state.wordsPlayed / TIDE.wordsPerLevel));
    if (level > state.level) {
      state.level = level;
      grid.setGoldenChance(goldenChance());
      events |= EVENT_LEVEL;
      say(`Level ${level} — the tide quickens, but golden tiles pay more.`, 'good');
    } else {
      say(
        goldens > 0
          ? `${word} — ${points} points, golden! The tide falls back.`
          : `${word} — ${points} points. The tide falls back.`,
        'good',
      );
    }
    return events;
  }

  function submitSelection() {
    return submitPath(state.selection);
  }

  /**
   * One fixed step. With `harmless` set (the title screen's backdrop) the tide never rises
   * and nothing can end the game.
   */
  function step(dt, harmless) {
    state.messageAge += dt;
    state.hintAge += dt;
    if (state.hintAge > 2.5) state.hintPath = [];
    if (state.over || harmless) return 0;
    state.elapsed += dt;
    state.tide += tideRiseRate() * dt;
    if (state.tide >= 100) {
      state.tide = 100;
      state.over = true;
      state.selection = [];
      return EVENT_OVER;
    }
    return 0;
  }

  reset();
  return {
    state,
    reset,
    step,
    selectTile,
    clearSelection,
    undoSelection,
    typeLetter,
    hint,
    currentWord,
    currentPoints,
    submitPath,
    submitSelection,
    tideRiseRate,
    goldenChance,
  };
}
