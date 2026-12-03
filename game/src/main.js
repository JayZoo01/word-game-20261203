// Boot and the one loop: input is read every frame, the game advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, round summary and game over.
//
// ?seed=N fixes the hands. ?shot=title|play|lock|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, EVENT_GAME_OVER, EVENT_ROUND_END } from './game.js';
import { ACTION_BACKSPACE, ACTION_CONFIRM, ACTION_LOCK, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_SUMMARY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const game = createGame(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, game);
  let painted = 0;
  function paint() {
    renderer.draw(game.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    game.startGame();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Build a palindrome — every letter mirrors.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (game.state.score > best) {
      best = game.state.score;
      saveBest(best);
    }
    announce(`Game over. Final score ${game.state.score}. Best ${best}.`);
  }

  function lockWord() {
    const entry = game.lock();
    if (!entry) {
      audio.invalid();
      return;
    }
    if (entry.real) {
      audio.realWord();
      announce(`Real word! ${entry.word} scores ${entry.points}.`);
    } else {
      audio.lock();
      announce(`${entry.word} banked for ${entry.points}.`);
    }
  }

  // Pointer clicks, translated into rack / hand / LOCK IN hits.
  const input = createInput(canvas, {
    onLetter(letter) {
      if (screen !== SCREEN_PLAY) return;
      if (game.placeLetter(letter)) audio.place();
      else audio.invalid();
    },
    onPointer(cssX, cssY) {
      if (screen === SCREEN_TITLE) {
        startGame();
        return;
      }
      if (screen === SCREEN_SUMMARY) {
        game.nextRound();
        screen = SCREEN_PLAY;
        announce(`Round ${game.state.round}.`);
        return;
      }
      if (screen === SCREEN_OVER) {
        startGame();
        return;
      }
      if (screen !== SCREEN_PLAY) return;
      const point = renderer.toLogical(cssX, cssY);
      const hit = renderer.hitTest(point.x, point.y);
      if (!hit) return;
      if (hit.type === 'hand') {
        const tile = game.state.hand[hit.index];
        if (tile && !tile.used) {
          if (game.placeLetter(tile.letter)) audio.place();
          else audio.invalid();
        }
      } else if (hit.type === 'rack') {
        if (hit.slot === 4 && !game.state.rack[4]) {
          // The empty gold centre: aim the next tile at the middle letter.
          if (game.toggleCentreArm()) audio.place();
        } else if (game.state.rack[hit.slot]) {
          if (game.removeAt(hit.slot)) audio.remove();
        }
      } else if (hit.type === 'lock') {
        lockWord();
      }
    },
  });

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_BACKSPACE && screen === SCREEN_PLAY) {
      if (game.removeLast()) audio.remove();
      else audio.invalid();
    }
    if (actions & ACTION_LOCK && screen === SCREEN_PLAY) lockWord();
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startGame();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_SUMMARY) {
      game.nextRound();
      screen = SCREEN_PLAY;
      announce(`Round ${game.state.round}.`);
    } else if (actions & (ACTION_CONFIRM | ACTION_RESTART) && screen === SCREEN_OVER) startGame();
  }

  function step() {
    const events = game.step(STEP);
    if (events & EVENT_GAME_OVER) {
      audio.roundEnd();
      endGame();
    } else if (events & EVENT_ROUND_END) {
      audio.roundEnd();
      screen = SCREEN_SUMMARY;
      announce(`Round ${game.state.round} over. Round score ${game.state.roundScore}.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(game.state, screen, best);
  }

  announce('Mirrorword. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
