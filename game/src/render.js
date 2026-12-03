// Drawing only: the game state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. Cream tiles with dark ink letters on a deep indigo mirror hall, a gold mirror
// line down the centre, and a gold glow whenever the rack spells a real palindrome word.
import { CENTER_SLOT, FIELD, FONT_SERIF, FONT_SANS, PALETTE, ROUND_SECONDS } from './config.js';
import { isRealWord } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_SUMMARY = 'summary';
export const SCREEN_OVER = 'over';

// Layout, all in logical 1280x720 coordinates.
const RACK = { y: 252, size: 64, gap: 10 };
const HAND = { y: 492, size: 58, gap: 10 };
const LOCK = { x: 530, y: 578, width: 220, height: 54 };
const RACK_X = (FIELD.width - (9 * RACK.size + 8 * RACK.gap)) / 2;
const HAND_X = (FIELD.width - (14 * HAND.size + 13 * HAND.gap)) / 2;

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, cssWidth: 1280, cssHeight: 720 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    view.cssWidth = window.innerWidth;
    view.cssHeight = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  /** CSS-pixel pointer position -> logical playfield coordinates. */
  function toLogical(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (cssX * ratio - view.x) / view.scale,
      y: (cssY * ratio - view.y) / view.scale,
    };
  }

  /** What a logical point hits: a rack slot, a hand tile, the LOCK IN button, or nothing. */
  function hitTest(x, y) {
    for (let slot = 0; slot < 9; slot += 1) {
      const sx = RACK_X + slot * (RACK.size + RACK.gap);
      if (x >= sx && x <= sx + RACK.size && y >= RACK.y && y <= RACK.y + RACK.size) {
        return { type: 'rack', slot };
      }
    }
    for (let i = 0; i < 14; i += 1) {
      const tx = HAND_X + i * (HAND.size + HAND.gap);
      if (x >= tx && x <= tx + HAND.size && y >= HAND.y && y <= HAND.y + HAND.size) {
        return { type: 'hand', index: i };
      }
    }
    if (x >= LOCK.x && x <= LOCK.x + LOCK.width && y >= LOCK.y && y <= LOCK.y + LOCK.height) {
      return { type: 'lock' };
    }
    return null;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, font) {
    const key = `${size}|${font || FONT_SANS}`;
    if (!fonts.has(key)) fonts.set(key, `${size}px ${font || FONT_SANS}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawTile(x, y, size, letter, opts) {
    const o = opts || {};
    context.save();
    if (o.glow) {
      context.shadowColor = PALETTE.goldGlow;
      context.shadowBlur = 22;
    }
    context.fillStyle = o.used ? PALETTE.tileUsed : PALETTE.tile;
    roundRect(x, y, size, size, 9);
    context.fill();
    context.restore();
    if (!o.used) {
      context.strokeStyle = 'rgba(232,182,76,0.55)';
      context.lineWidth = 1.5;
      roundRect(x + 3, y + 3, size - 6, size - 6, 7);
      context.stroke();
      context.fillStyle = PALETTE.ink;
      context.font = `bold ${Math.round(size * 0.58)}px ${FONT_SERIF}`;
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(letter.toUpperCase(), x + size / 2, y + size / 2 + 1);
      context.textBaseline = 'alphabetic';
    }
  }

  function drawBackground() {
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Faint mirror-hall arcs, like a hall of mirrors receding behind the rack.
    context.strokeStyle = 'rgba(232,182,76,0.07)';
    context.lineWidth = 2;
    for (let i = 0; i < 4; i += 1) {
      context.beginPath();
      context.arc(FIELD.width / 2, 360, 180 + i * 90, Math.PI * 1.15, Math.PI * 1.85);
      context.stroke();
      context.beginPath();
      context.arc(FIELD.width / 2, 360, 180 + i * 90, Math.PI * 0.15, Math.PI * 0.85);
      context.stroke();
    }
    // The gold mirror line, running the full height of the hall.
    const grad = context.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, 'rgba(232,182,76,0)');
    grad.addColorStop(0.5, 'rgba(232,182,76,0.35)');
    grad.addColorStop(1, 'rgba(232,182,76,0)');
    context.fillStyle = grad;
    context.fillRect(FIELD.width / 2 - 1.5, 0, 3, FIELD.height);
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(`SCORE  ${state.score}`, 28, 18, 30, PALETTE.text, 'left');
    if (state.bestWord) {
      text(`BEST  ${state.bestWord.word.toUpperCase()}  +${state.bestWord.points}`, 28, 56, 18, PALETTE.gold, 'left');
    }
    text(`ROUND ${state.round}/3`, FIELD.width / 2, 18, 30, PALETTE.text, 'center');
    const secs = Math.ceil(state.timeLeft);
    const mm = Math.floor(secs / 60);
    const ss = String(secs % 60).padStart(2, '0');
    const timerColor = state.timeLeft <= 15 ? PALETTE.red : PALETTE.text;
    text(`${mm}:${ss}`, FIELD.width - 28, 18, 30, timerColor, 'right');
    // Timer bar under the clock.
    const barW = 220;
    const barX = FIELD.width - 28 - barW;
    context.fillStyle = 'rgba(255,255,255,0.12)';
    roundRect(barX, 56, barW, 10, 5);
    context.fill();
    context.fillStyle = state.timeLeft <= 15 ? PALETTE.red : PALETTE.gold;
    roundRect(barX, 56, Math.max(0, barW * (state.timeLeft / ROUND_SECONDS)), 10, 5);
    context.fill();
  }

  function drawPlay(state) {
    drawBackground();
    drawHud(state);
    const shakeX = state.shake > 0 ? Math.sin(state.shake * 55) * 6 * (state.shake / 0.25) : 0;

    // The word on the rack, big and serif, with a gold glow when it is a real word.
    const word = state.rack.filter(Boolean).join('');
    const real = word.length >= 3 && isRealWord(word);
    context.textBaseline = 'alphabetic';
    if (word) {
      context.save();
      if (real) {
        context.shadowColor = PALETTE.goldGlow;
        context.shadowBlur = 30;
      }
      text(word.toUpperCase(), FIELD.width / 2, 196, 72, real ? PALETTE.goldGlow : PALETTE.text, 'center', FONT_SERIF);
      context.restore();
      if (real) {
        text('★  REAL WORD  ×2  ★', FIELD.width / 2, 228, 22, PALETTE.gold, 'center');
      } else {
        text('every word reads the same backwards', FIELD.width / 2, 228, 17, PALETTE.dim, 'center');
      }
    } else {
      text('click a tile or type its letter — the mirror does the rest', FIELD.width / 2, 196, 26, PALETTE.muted, 'center', FONT_SERIF);
    }

    // The rack: 9 slots with the mirror line through the centre slot.
    context.save();
    context.translate(shakeX, 0);
    for (let slot = 0; slot < 9; slot += 1) {
      const x = RACK_X + slot * (RACK.size + RACK.gap);
      context.fillStyle = 'rgba(255,255,255,0.06)';
      roundRect(x, RACK.y, RACK.size, RACK.size, 9);
      context.fill();
      context.strokeStyle = slot === CENTER_SLOT ? 'rgba(232,182,76,0.9)' : 'rgba(255,255,255,0.14)';
      context.lineWidth = slot === CENTER_SLOT ? 2 : 1;
      roundRect(x, RACK.y, RACK.size, RACK.size, 9);
      context.stroke();
      const letter = state.rack[slot];
      if (letter) drawTile(x, RACK.y, RACK.size, letter, { glow: real });
      else if (slot === CENTER_SLOT) {
        // The empty gold centre invites a click: it is where a middle letter goes.
        const pulse = state.centreArmed ? 1 : 0.45 + 0.25 * Math.sin(performance.now() / 300);
        context.save();
        context.globalAlpha = pulse;
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = state.centreArmed ? 3 : 1.5;
        roundRect(x + 6, RACK.y + 6, RACK.size - 12, RACK.size - 12, 7);
        context.stroke();
        context.restore();
        context.fillStyle = PALETTE.gold;
        context.font = `bold 22px ${FONT_SERIF}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(state.centreArmed ? '★' : '◇', x + RACK.size / 2, RACK.y + RACK.size / 2 + 1);
        context.textBaseline = 'alphabetic';
      }
    }
    context.restore();
    // Mirror line over the centre slot.
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(FIELD.width / 2, RACK.y - 14);
    context.lineTo(FIELD.width / 2, RACK.y + RACK.size + 14);
    context.stroke();
    context.fillStyle = PALETTE.gold;
    context.beginPath();
    context.moveTo(FIELD.width / 2, RACK.y - 22);
    context.lineTo(FIELD.width / 2 - 7, RACK.y - 10);
    context.lineTo(FIELD.width / 2 + 7, RACK.y - 10);
    context.closePath();
    context.fill();

    text('YOUR HAND  —  6 pairs + 2 singles, a long palindrome is always in here', FIELD.width / 2, 470, 17, PALETTE.muted, 'center');
    for (let i = 0; i < state.hand.length; i += 1) {
      const tile = state.hand[i];
      const x = HAND_X + i * (HAND.size + HAND.gap);
      drawTile(x, HAND.y, HAND.size, tile.letter, { used: tile.used });
    }

    // LOCK IN button, greyed out below the 3-letter minimum.
    const canLock = state.placed.reduce((n, p) => n + p.slots.length, 0) >= 3;
    context.fillStyle = canLock ? PALETTE.gold : '#4a5478';
    roundRect(LOCK.x, LOCK.y, LOCK.width, LOCK.height, 12);
    context.fill();
    if (canLock) {
      context.shadowColor = PALETTE.goldGlow;
      context.shadowBlur = 16;
      roundRect(LOCK.x, LOCK.y, LOCK.width, LOCK.height, 12);
      context.fill();
      context.shadowBlur = 0;
    }
    text('LOCK IN  ⏎', LOCK.x + LOCK.width / 2, LOCK.y + 36, 26, canLock ? '#241a05' : '#8b93a3', 'center');
    text(canLock ? `${word.length} letters  × 10${real ? '  × 2 real word' : ''}  =  ${word.length * 10 * (real ? 2 : 1)} pts` : 'build at least 3 letters to lock in',
      FIELD.width / 2, LOCK.y + LOCK.height + 26, 17, PALETTE.muted, 'center');
    text('Click a tile or type its letter  •  click the gold centre to aim the middle  •  Backspace undoes',
      FIELD.width / 2, 692, 15, PALETTE.dim, 'center');

    // The word just locked, shown big and fading.
    if (state.lockedWord) {
      const lw = state.lockedWord;
      const alpha = Math.min(1, lw.t / 0.6);
      context.save();
      context.globalAlpha = alpha;
      if (lw.real) {
        context.shadowColor = PALETTE.goldGlow;
        context.shadowBlur = 28;
      }
      text(lw.word.toUpperCase(), FIELD.width / 2, 430, 64, lw.real ? PALETTE.goldGlow : PALETTE.text, 'center', FONT_SERIF);
      context.restore();
    }

    // Floating "+points" after a lock.
    if (state.floating) {
      const f = state.floating;
      const rise = (1.4 - f.t) * 46;
      context.save();
      context.globalAlpha = Math.min(1, f.t / 0.5);
      text(f.text, FIELD.width / 2 + 260, 430 - rise, 40, PALETTE.goldGlow, 'center');
      context.restore();
    }

    // REAL WORD banner after locking a real word.
    if (state.banner) {
      const b = state.banner;
      const alpha = Math.min(1, b.t / 0.5);
      context.save();
      context.globalAlpha = alpha;
      context.fillStyle = 'rgba(20,16,4,0.92)';
      roundRect(FIELD.width / 2 - 260, 84, 520, 84, 14);
      context.fill();
      context.strokeStyle = PALETTE.gold;
      context.lineWidth = 2;
      roundRect(FIELD.width / 2 - 260, 84, 520, 84, 14);
      context.stroke();
      text(b.text, FIELD.width / 2, 122, 30, PALETTE.goldGlow, 'center');
      text(b.sub, FIELD.width / 2, 154, 20, PALETTE.text, 'center');
      context.restore();
    }
  }

  function drawPanel(x, y, w, h) {
    context.fillStyle = 'rgba(29,39,66,0.96)';
    roundRect(x, y, w, h, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 18);
    context.stroke();
  }

  function drawTitle(state, best) {
    drawBackground();
    // A worked example above the title: LEVEL mirrored around the gold line.
    const demo = ['L', 'E', 'V', 'E', 'L'];
    const dx = FIELD.width / 2 - (demo.length * 52 + 4 * 8) / 2;
    for (let i = 0; i < demo.length; i += 1) {
      drawTile(dx + i * 60, 62, 52, demo[i], { glow: i === 2 });
    }
    context.strokeStyle = PALETTE.gold;
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(FIELD.width / 2, 52);
    context.lineTo(FIELD.width / 2, 124);
    context.stroke();

    text('MIRRORWORD', FIELD.width / 2, 216, 84, PALETTE.goldGlow, 'center', FONT_SERIF);
    text('the palindrome forge', FIELD.width / 2, 258, 26, PALETTE.text, 'center', FONT_SERIF);
    text('Build words that read the same backwards — the mirror does the rest.', FIELD.width / 2, 296, 21, PALETTE.muted, 'center');

    drawPanel(290, 322, 700, 218);
    text('HOW TO PLAY', FIELD.width / 2, 366, 24, PALETTE.gold, 'center');
    const lines = [
      '1.  Click a tile or type its letter — each one mirrors to both sides.',
      '2.  Click the gold centre to aim your middle letter there (MOM, LEVEL).',
      '3.  Enter (or LOCK IN) banks your palindrome. 3 letters minimum.',
      '4.  Real palindrome words (LEVEL, RADAR, RACECAR…) score DOUBLE.',
    ];
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], FIELD.width / 2, 402 + i * 30, 18, PALETTE.text, 'center');
    }
    text('3 rounds  •  75 seconds each  •  14 tiles a hand', FIELD.width / 2, 522, 18, PALETTE.muted, 'center');

    if (best > 0) text(`BEST SCORE  ${best}`, FIELD.width / 2, 592, 22, PALETTE.gold, 'center');
    const blink = Math.floor(performance.now() / 500) % 2 === 0;
    if (blink) text('Click or press Enter to start', FIELD.width / 2, 640, 24, PALETTE.text, 'center');
  }

  function drawSummary(state) {
    drawBackground();
    drawHud(state);
    drawPanel(340, 130, 600, 440);
    text(`ROUND ${state.round} COMPLETE`, FIELD.width / 2, 196, 36, PALETTE.goldGlow, 'center', FONT_SERIF);
    text(`Round score  ${state.roundScore}     •     Total  ${state.score}`, FIELD.width / 2, 240, 22, PALETTE.text, 'center');
    if (state.roundWords.length === 0) {
      text('No words banked this round — the mirror waits.', FIELD.width / 2, 300, 20, PALETTE.muted, 'center');
    } else {
      text('WORDS BANKED', FIELD.width / 2, 292, 18, PALETTE.muted, 'center');
      const shown = state.roundWords.slice(-6);
      for (let i = 0; i < shown.length; i += 1) {
        const w = shown[i];
        text(`${w.word.toUpperCase()}${w.real ? '  ★ real word ×2' : ''}    +${w.points}`,
          FIELD.width / 2, 326 + i * 30, 20, w.real ? PALETTE.goldGlow : PALETTE.text, 'center');
      }
    }
    if (state.bestRoundWord) {
      text(`Best word:  ${state.bestRoundWord.word.toUpperCase()}  (+${state.bestRoundWord.points})`,
        FIELD.width / 2, 516, 20, PALETTE.gold, 'center');
    }
    text(`Press Enter for Round ${state.round + 1}`, FIELD.width / 2, 552, 22, PALETTE.text, 'center');
  }

  function drawOver(state, best) {
    drawBackground();
    drawPanel(340, 110, 600, 480);
    text('THE MIRROR RESTS', FIELD.width / 2, 186, 40, PALETTE.goldGlow, 'center', FONT_SERIF);
    text('FINAL SCORE', FIELD.width / 2, 248, 20, PALETTE.muted, 'center');
    text(`${state.score}`, FIELD.width / 2, 316, 84, PALETTE.text, 'center', FONT_SERIF);
    if (state.bestWord) {
      text(`Best word:  ${state.bestWord.word.toUpperCase()}  (+${state.bestWord.points})`,
        FIELD.width / 2, 366, 22, PALETTE.gold, 'center');
    }
    text(`${state.allWords.length} word${state.allWords.length === 1 ? '' : 's'} banked across 3 rounds`,
      FIELD.width / 2, 404, 20, PALETTE.text, 'center');
    if (state.score >= best && state.score > 0) {
      text('★  NEW BEST SCORE  ★', FIELD.width / 2, 448, 22, PALETTE.goldGlow, 'center');
    } else if (best > 0) {
      text(`Best score  ${best}`, FIELD.width / 2, 448, 20, PALETTE.muted, 'center');
    }
    text('Press R to play again', FIELD.width / 2, 528, 24, PALETTE.text, 'center');
  }

  /** Paint one frame for the given screen. `state` carries rackWord/canLock helpers. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.textBaseline = 'alphabetic';
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_PLAY) drawPlay(state);
    else if (screen === SCREEN_SUMMARY) drawSummary(state);
    else drawOver(state, best);
  }

  return { draw, toLogical, hitTest, view };
}
