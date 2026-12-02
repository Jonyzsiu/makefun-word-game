// The letter grid: 6x6 tiles, gravity refill from the top, and the search that finds words
// on it. A tile is { letter, golden }; a cleared cell is null until it is refilled.
import { GRID, SCORE } from './config.js';
import { VOWELS, drawLetter } from './words.js';

const DIRS = [
  [-1, -1], [-1, 0], [-1, 1],
  [0, -1], [0, 1],
  [1, -1], [1, 0], [1, 1],
];

function index(row, col) {
  return row * GRID.cols + col;
}

function inGrid(row, col) {
  return row >= 0 && row < GRID.rows && col >= 0 && col < GRID.cols;
}

export function createGrid(random, goldenChance) {
  const tiles = new Array(GRID.rows * GRID.cols).fill(null);
  let chance = goldenChance;

  function setGoldenChance(next) {
    chance = next;
  }

  function freshTile() {
    return { letter: drawLetter(random), golden: random() < chance };
  }

  function fill() {
    for (let i = 0; i < tiles.length; i += 1) tiles[i] = freshTile();
  }

  function letterAt(row, col) {
    const tile = tiles[index(row, col)];
    return tile === null ? '' : tile.letter;
  }

  function tileAt(row, col) {
    return tiles[index(row, col)];
  }

  /**
   * Clear the given cells, then let the tiles above fall and spawn fresh ones at the top,
   * one column at a time. Returns how many fresh tiles arrived.
   */
  function clearAndSettle(cells) {
    for (const [row, col] of cells) tiles[index(row, col)] = null;
    let spawned = 0;
    for (let col = 0; col < GRID.cols; col += 1) {
      let write = GRID.rows - 1;
      for (let row = GRID.rows - 1; row >= 0; row -= 1) {
        const tile = tiles[index(row, col)];
        if (tile !== null) {
          tiles[index(write, col)] = tile;
          if (write !== row) tiles[index(row, col)] = null;
          write -= 1;
        }
      }
      for (let row = write; row >= 0; row -= 1) {
        tiles[index(row, col)] = freshTile();
        spawned += 1;
      }
    }
    return spawned;
  }

  /** The letters of a path of cells, as one word. */
  function wordOf(path) {
    let word = '';
    for (const [row, col] of path) word += letterAt(row, col);
    return word;
  }

  /** A random walk of `length` adjacent cells, never revisiting one: a place to plant a word. */
  function randomPath(length) {
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const startRow = Math.floor(random() * GRID.rows);
      const startCol = Math.floor(random() * GRID.cols);
      const path = [[startRow, startCol]];
      const used = new Set([index(startRow, startCol)]);
      let stuck = false;
      while (path.length < length) {
        const [row, col] = path[path.length - 1];
        const next = [];
        for (const [dr, dc] of DIRS) {
          const r = row + dr;
          const c = col + dc;
          if (inGrid(r, c) && !used.has(index(r, c))) next.push([r, c]);
        }
        if (next.length === 0) {
          stuck = true;
          break;
        }
        const step = next[Math.floor(random() * next.length)];
        path.push(step);
        used.add(index(step[0], step[1]));
      }
      if (!stuck) return path;
    }
    return null;
  }

  /**
   * The best word on the grid by `scoreOf(word, goldenCount)`, found by a depth-first walk
   * over adjacent tiles with the wordbook's prefixes pruning dead ends. Returns
   * { word, path } or null when no word of 3 or more letters is on the board.
   */
  function findBestWord(wordbook, scoreOf) {
    let best = null;
    let bestScore = 0;
    const used = new Set();
    const path = [];

    function walk(row, col, word, goldens) {
      const tile = tiles[index(row, col)];
      if (tile === null) return;
      const nextWord = word + tile.letter;
      if (!wordbook.hasPrefix(nextWord) && !wordbook.has(nextWord)) return;
      used.add(index(row, col));
      path.push([row, col]);
      const nextGoldens = goldens + (tile.golden ? 1 : 0);
      if (nextWord.length >= SCORE.minLength && wordbook.has(nextWord)) {
        const points = scoreOf(nextWord, nextGoldens);
        if (points > bestScore) {
          bestScore = points;
          best = { word: nextWord, path: path.slice() };
        }
      }
      if (nextWord.length < 8) {
        for (const [dr, dc] of DIRS) {
          const r = row + dr;
          const c = col + dc;
          if (inGrid(r, c) && !used.has(index(r, c))) walk(r, c, nextWord, nextGoldens);
        }
      }
      path.pop();
      used.delete(index(row, col));
    }

    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) walk(row, col, '', 0);
    }
    return best;
  }

  /**
   * Make sure the grid holds at least one word: when the search finds none, plant the
   * letters of a short wordbook word along a random path, so the game never dead-ends.
   */
  function ensurePlayable(wordbook, words) {
    if (findBestWord(wordbook, () => 1) !== null) return;
    const shorts = words.filter((w) => w.length === 3);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      const word = shorts[Math.floor(random() * shorts.length)].toUpperCase();
      const path = randomPath(word.length);
      if (path === null) continue;
      for (let i = 0; i < path.length; i += 1) {
        const [row, col] = path[i];
        tiles[index(row, col)] = { letter: word[i], golden: false };
      }
      return;
    }
  }

  /** How many vowels are on the grid: a quick check the board is not all consonants. */
  function vowelCount() {
    let count = 0;
    for (const tile of tiles) if (tile !== null && VOWELS.has(tile.letter)) count += 1;
    return count;
  }

  fill();
  return { tiles, fill, setGoldenChance, letterAt, tileAt, clearAndSettle, wordOf, randomPath, findBestWord, ensurePlayable, vowelCount };
}
