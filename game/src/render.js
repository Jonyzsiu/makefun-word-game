// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Flat colours, rounded tiles and canvas text for the HUD and the panels.
import { BUTTONS, FIELD, FONT, GRID, GRID_SIZE, PALETTE, SCORE } from './config.js';
import { LETTER_VALUES } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function tileX(col) {
  return GRID.x + col * (GRID.tile + GRID.gap);
}

function tileY(row) {
  return GRID.y + row * (GRID.tile + GRID.gap);
}

function tileCentre(row, col) {
  return [tileX(col) + GRID.tile / 2, tileY(row) + GRID.tile / 2];
}

/** The tile at logical (x, y), or null when the point is on no tile. */
export function tileAtPoint(x, y) {
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      if (x >= tileX(col) && x < tileX(col) + GRID.tile && y >= tileY(row) && y < tileY(row) + GRID.tile) {
        return [row, col];
      }
    }
  }
  return null;
}

/** Which side-panel button, if any, holds logical (x, y). */
export function buttonAtPoint(x, y) {
  for (const [name, b] of Object.entries(BUTTONS)) {
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return name;
  }
  return null;
}

function roundRect(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${weight ?? ''}${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ?? ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  /** Split `value` into lines that fit `maxWidth` at `size`. */
  function wrap(value, maxWidth, size) {
    context.font = `${size}px ${FONT}`;
    const words = value.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const next = line === '' ? word : `${line} ${word}`;
      if (context.measureText(next).width <= maxWidth || line === '') line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    if (line !== '') lines.push(line);
    return lines;
  }

  function drawHeader(state, best) {
    context.textBaseline = 'alphabetic';
    text('WORDTIDE', 24, 44, 34, PALETTE.text, 'left', '700 ');
    text('spell words · hold back the sea', 218, 42, 20, PALETTE.muted, 'left');
    text(`Score ${state.score}`, 640, 44, 28, PALETTE.text, 'left', '700 ');
    text(`Best ${Math.max(best, state.score)}`, 830, 42, 22, PALETTE.muted, 'left');
    text(`Level ${state.level}`, 990, 42, 22, PALETTE.muted, 'left');
    const streak = state.streak > 1 ? `Streak x${state.streak}` : 'Streak —';
    text(streak, 1256, 42, 22, state.streak > 1 ? PALETTE.accent : PALETTE.muted, 'right', state.streak > 1 ? '700 ' : '');
  }

  function drawGrid(state) {
    const shake = state.messageKind === 'bad' && state.messageAge < 0.35 ? Math.sin(state.messageAge * 60) * 5 : 0;
    context.save();
    context.translate(shake, 0);
    // Sea bed behind the tiles.
    context.fillStyle = PALETTE.sea;
    roundRect(context, GRID.x - 8, GRID.y - 8, GRID_SIZE + 16, GRID_SIZE + 16, 14);
    context.fill();
    for (let row = 0; row < GRID.rows; row += 1) {
      for (let col = 0; col < GRID.cols; col += 1) {
        const tile = state.grid.tileAt(row, col);
        if (tile === null) continue;
        const selectedAt = state.selection.findIndex(([r, c]) => r === row && c === col);
        const x = tileX(col);
        const y = tileY(row);
        context.fillStyle = selectedAt !== -1 ? PALETTE.tileSelected : tile.golden ? PALETTE.tileGolden : PALETTE.tile;
        roundRect(context, x, y, GRID.tile, GRID.tile, GRID.radius);
        context.fill();
        const ink = tile.golden ? PALETTE.tileGoldenText : PALETTE.tileText;
        text(tile.letter, x + GRID.tile / 2, y + 58, 44, ink, 'center', '700 ');
        text(String(LETTER_VALUES[tile.letter] ?? 1), x + GRID.tile - 12, y + GRID.tile - 10, 16, ink, 'right');
        if (selectedAt !== -1) {
          context.fillStyle = PALETTE.tileText;
          context.beginPath();
          context.arc(x + 16, y + 16, 12, 0, Math.PI * 2);
          context.fill();
          text(String(selectedAt + 1), x + 16, y + 21, 15, PALETTE.tileSelected, 'center', '700 ');
        }
      }
    }
    // The selection path, drawn over the tiles in pick order.
    if (state.selection.length > 1) {
      context.strokeStyle = PALETTE.accent;
      context.lineWidth = 6;
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.beginPath();
      state.selection.forEach(([row, col], i) => {
        const [cx, cy] = tileCentre(row, col);
        if (i === 0) context.moveTo(cx, cy);
        else context.lineTo(cx, cy);
      });
      context.stroke();
    }
    // A hint flashes its word's tiles with a dashed gold outline, fading as it ages.
    if (state.hintPath.length > 0 && state.hintAge < 2.5) {
      context.save();
      context.globalAlpha = 1 - state.hintAge / 3;
      context.strokeStyle = PALETTE.tileGolden;
      context.lineWidth = 4;
      context.setLineDash([10, 6]);
      for (const [row, col] of state.hintPath) {
        roundRect(context, tileX(col) + 3, tileY(row) + 3, GRID.tile - 6, GRID.tile - 6, GRID.radius);
        context.stroke();
      }
      context.restore();
    }
    // The tide: water rising from the bottom of the grid.
    const waterHeight = (state.tide / 100) * GRID_SIZE;
    if (waterHeight > 0) {
      const top = GRID.y + GRID_SIZE - waterHeight;
      context.fillStyle = PALETTE.water;
      context.fillRect(GRID.x, top, GRID_SIZE, waterHeight);
      context.strokeStyle = PALETTE.waterLine;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(GRID.x, top);
      context.lineTo(GRID.x + GRID_SIZE, top);
      context.stroke();
    }
    context.restore();
  }

  function drawButton(name, label, enabled) {
    const b = BUTTONS[name];
    context.fillStyle = enabled ? PALETTE.button : PALETTE.panelEdge;
    roundRect(context, b.x, b.y, b.w, b.h, 10);
    context.fill();
    text(label, b.x + b.w / 2, b.y + 34, 22, PALETTE.buttonText, 'center', '700 ');
  }

  function drawSidePanel(state, points) {
    const x = 604;
    const w = 652;
    context.textBaseline = 'alphabetic';
    text('YOUR WORD', x, 116, 20, PALETTE.muted, 'left', '700 ');
    const word = state.selection.length > 0 ? state.selection.map(([r, c]) => state.grid.letterAt(r, c)).join('') : '';
    text(word === '' ? '— pick tiles —' : word, x, 168, 46, word === '' ? PALETTE.muted : PALETTE.text, 'left', '700 ');
    const preview =
      word.length === 0
        ? 'Click touching tiles to build a word.'
        : points > 0
          ? `Worth ${points} points — press Enter to spell it.`
          : word.length < SCORE.minLength
            ? `${word.length} letter${word.length === 1 ? '' : 's'} — words need ${SCORE.minLength} or more.`
            : 'Not in the wordbook — keep going or clear it.';
    text(preview, x, 190, 20, points > 0 ? PALETTE.good : PALETTE.muted, 'left');
    drawButton('spell', 'SPELL (Enter)', word.length >= SCORE.minLength);
    drawButton('hint', 'HINT (H) · 10 pts', true);
    drawButton('clear', 'CLEAR (Esc)', state.selection.length > 0);

    const feedback = wrap(state.message, w, 22);
    text('TIDE REPORT', x, 292, 20, PALETTE.muted, 'left', '700 ');
    feedback.slice(0, 2).forEach((line, i) => {
      text(line, x, 322 + i * 28, 22, state.messageKind === 'bad' ? PALETTE.bad : state.messageKind === 'good' ? PALETTE.good : PALETTE.text, 'left');
    });

    text('LAST WORDS', x, 398, 20, PALETTE.muted, 'left', '700 ');
    if (state.recent.length === 0) {
      text('No words yet — your first word pushes the tide back.', x, 428, 20, PALETTE.muted, 'left');
    } else {
      state.recent.forEach((entry, i) => {
        text(entry.word, x, 428 + i * 28, 22, PALETTE.text, 'left', '700 ');
        text(`+${entry.points}`, x + w, 428 + i * 28, 22, PALETTE.good, 'right');
      });
    }

    const meterY = 556;
    text('TIDE', x, meterY - 8, 20, PALETTE.muted, 'left', '700 ');
    text(`${Math.round(state.tide)}% — ${state.tide > 70 ? 'the water is at your throat!' : state.tide > 40 ? 'rising — keep spelling' : 'calm for now'}`, x + w, meterY - 8, 20, state.tide > 70 ? PALETTE.bad : PALETTE.muted, 'right');
    context.fillStyle = PALETTE.panelEdge;
    roundRect(context, x, meterY, w, 22, 11);
    context.fill();
    context.fillStyle = state.tide > 70 ? PALETTE.bad : '#2e86c1';
    if (state.tide > 0) {
      roundRect(context, x, meterY, Math.max(22, (w * state.tide) / 100), 22, 11);
      context.fill();
    }

    text('Gold tiles pay double. Long words push the tide back further.', x, 624, 19, PALETTE.muted, 'left');
    text('Click or type letters · Enter spell · H hint · Backspace undo · P pause', x, 648, 19, PALETTE.muted, 'left');
  }

  function drawPanel(title, lines, prompt, size) {
    const width = 780;
    const lineHeight = 30;
    const height = 150 + lines.length * lineHeight + 76;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(4, 12, 17, 0.72)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(context, x, y, width, height, 16);
    context.stroke();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, size ?? 52, PALETTE.text, 'center', '700 ');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 128 + i * lineHeight, 23, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 34, 24, PALETTE.accent, 'center', '700 ');
  }

  const TITLE_LINES = [
    'The sea is rising over the letter grid. Spell words',
    'from touching tiles to push the tide back down.',
    '',
    'HOW TO PLAY',
    'Click tiles that touch to build a word, then SPELL it.',
    'Long words and rare letters score more and push further.',
    'Gold tiles pay double. A wrong word raises the tide.',
    'Every 8 words the tide quickens. Drown and it is over.',
    '',
    'Controls: click or type letters · Enter to spell · H for a hint (10 pts) · Esc to clear · P to pause',
  ];

  /** Paint one frame: the field, then the HUD, the side panel, or a panel for the screen. */
  function draw(state, screen, best, points) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawHeader(state, best);
    drawGrid(state);
    if (screen === SCREEN_TITLE) {
      const lines = TITLE_LINES.slice();
      lines.push(best > 0 ? `Best score so far: ${best}` : 'No best score yet — be the first to hold the sea back.');
      drawPanel('WORDTIDE', lines, 'Press Space or click to start');
      return;
    }
    drawSidePanel(state, points);
    if (screen === SCREEN_PAUSED) {
      drawPanel('Paused', ['The tide waits for no one — except right now.'], 'Press P or click to resume', 44);
    } else if (screen === SCREEN_OVER) {
      drawPanel(
        'THE TIDE CAME IN',
        [
          `Score ${state.score}   ·   Best ${Math.max(best, state.score)}`,
          `Words spelled: ${state.wordsPlayed}   ·   Level reached: ${state.level}`,
          state.longestWord === '' ? 'No word was spelled.' : `Longest word: ${state.longestWord}`,
          state.bestWord === '' ? '' : `Best word: ${state.bestWord} (+${state.bestWordPoints})`,
          'The sea keeps every word it takes. Spell them back.',
        ],
        'Press Space or click to play again',
        44,
      );
    }
  }

  /** Window (client) coordinates to logical playfield coordinates. */
  function toLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const deviceX = (clientX - rect.left) * (canvas.width / rect.width);
    const deviceY = (clientY - rect.top) * (canvas.height / rect.height);
    return [(deviceX - view.x) / view.scale, (deviceY - view.y) / view.scale];
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
