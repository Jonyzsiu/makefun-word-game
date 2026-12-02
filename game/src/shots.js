// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed stretch of game time, steered by a simple autopilot (find
// a short word on the grid and spell it, at a human pace), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { scoreWord, wordbook } from './world.js';

const START_TIDE = 30;
/** The play scene opens mid-game, the water already halfway up the grid. */
const PLAY_TIDE = 55;
const PLAY_SECONDS = 30;
const END_PLAY_SECONDS = 40;
const END_LIMIT_SECONDS = 600;
const SAMPLE = 1 / 30;
/** Seconds of game time between the autopilot's words: a human pace, not a machine's. */
const PILOT_PAUSE = 2.5;

/** The autopilot's taste: short everyday words, the kind a player spots first. */
function pilotScore(word) {
  return word.length <= 4 ? 1 : 0;
}

/** Play the world forward, spelling a short word on the grid every PILOT_PAUSE seconds. */
function autopilot(world, seconds) {
  let pause = 0;
  for (let t = 0; t < seconds; t += SAMPLE) {
    pause -= SAMPLE;
    if (pause <= 0) {
      const best = world.state.grid.findBestWord(wordbook, pilotScore);
      if (best !== null) world.submitPath(best.path);
      pause = PILOT_PAUSE;
    }
    if (world.step(SAMPLE, false) & EVENT_OVER) break;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    // Title over a live grid: the tide already ankle-deep, a word half-picked to show how.
    world.state.tide = START_TIDE;
    const best = world.state.grid.findBestWord(wordbook, (word, goldens) => scoreWord(word, goldens, 0));
    if (best !== null) {
      for (let i = 0; i < Math.min(3, best.path.length); i += 1) {
        const [row, col] = best.path[i];
        world.selectTile(row, col);
      }
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    world.state.tide = PLAY_TIDE;
    autopilot(world, PLAY_SECONDS);
    // Leave a word half-picked, the way a player looks mid-thought.
    const best = world.state.grid.findBestWord(wordbook, pilotScore);
    if (best !== null) {
      for (let i = 0; i < Math.min(3, best.path.length); i += 1) {
        const [row, col] = best.path[i];
        world.selectTile(row, col);
      }
    }
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // End: play well for a while, then stop spelling and let the tide take the grid.
  autopilot(world, END_PLAY_SECONDS);
  for (let t = 0; t < END_LIMIT_SECONDS; t += SAMPLE) {
    if (world.step(SAMPLE, false) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
