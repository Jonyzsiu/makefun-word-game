// Every tuning number, colour and layout constant in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. Wordtide: spell words from the letter grid to push the rising tide back.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const GRID = {
  cols: 6,
  rows: 6,
  /** Top-left corner of the grid, in logical pixels. */
  x: 24,
  y: 88,
  tile: 86,
  gap: 8,
  radius: 10,
};
/** Pixel size of one side of the square grid. */
export const GRID_SIZE = GRID.cols * GRID.tile + (GRID.cols - 1) * GRID.gap;

export const TIDE = {
  /** Seconds for the tide to rise from empty to the top at level 1, if no word is spelled. */
  secondsToDrown: 90,
  /** How much faster the tide rises each level. */
  risePerLevel: 1.12,
  /** Tide (0-100) a valid word pushes back: base plus per extra letter plus per golden tile. */
  pushBase: 4,
  pushPerLetter: 1.5,
  pushPerGolden: 2,
  /** Tide added when a submitted word is rejected. */
  missPenalty: 1.5,
  /** Words spelled before the level rises and the tide quickens. */
  wordsPerLevel: 8,
  maxLevel: 12,
};

export const SCORE = {
  /** Shortest word the wordbook accepts. */
  minLength: 3,
  /** Score multiplier per letter past the minimum: a 6-letter word pays 1.75x its letters. */
  lengthBonus: 0.25,
  /** Streak multiplier per consecutive valid word, capped: at most double points. */
  streakBonus: 0.1,
  maxStreakBonus: 10,
  /** A golden tile doubles its letter's value. */
  goldenMultiplier: 2,
  /** Chance a fresh tile is golden, plus a little more each level. */
  goldenChance: 0.12,
  goldenPerLevel: 0.01,
};

export const PALETTE = {
  backdrop: '#081c26',
  sea: '#0d2836',
  seaDeep: '#0a202c',
  panel: '#123240',
  panelEdge: '#1e4a5e',
  tile: '#f2e7c9',
  tileText: '#16303e',
  tileGolden: '#f6c453',
  tileGoldenText: '#5a3b00',
  tileSelected: '#ffd166',
  tileDrowned: '#5e7d8c',
  water: 'rgba(46, 134, 193, 0.5)',
  waterLine: '#7fd4ff',
  text: '#eaf6f6',
  muted: '#9fb8c4',
  accent: '#ffd166',
  good: '#7be0a3',
  bad: '#ff6b6b',
  button: '#1e6f8e',
  buttonText: '#eaf6f6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'wordtide.best';

/** Side-panel buttons, in logical coordinates (the renderer draws them here). */
export const BUTTONS = {
  spell: { x: 604, y: 196, w: 252, h: 52 },
  hint: { x: 872, y: 196, w: 192, h: 52 },
  clear: { x: 1080, y: 196, w: 176, h: 52 },
};
