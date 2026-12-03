// The game state and its rules: the rack, the mirror pairs, locking, scoring, the timer
// and the three rounds. No drawing and no input here — render.js and input.js own those.
import {
  CENTER_SLOT, MIN_LOCK, PAIR_SLOTS, POINTS_PER_LETTER,
  REAL_WORD_MULTIPLIER, ROUNDS, ROUND_SECONDS,
} from './config.js';
import { dealHand, isRealWord, outerReachable } from './words.js';

export const EVENT_LOCK = 1;
export const EVENT_REAL_WORD = 2;
export const EVENT_ROUND_END = 4;
export const EVENT_GAME_OVER = 8;
export const EVENT_INVALID = 16;

export function createGame(random) {
  const state = {
    screen: 'title', // title | play | summary | over
    round: 1,
    timeLeft: ROUND_SECONDS,
    score: 0,
    roundScore: 0,
    hand: [],
    rack: Array(9).fill(null), // rack[slot] = letter or null
    placed: [], // stack of { kind: 'pair'|'center', letter, slots: [..], tileIndexes: [..] }
    roundWords: [], // { word, points, real } banked this round
    allWords: [], // every banked word, all rounds
    bestWord: null, // { word, points } best banked word overall
    bestRoundWord: null,
    floating: null, // { text, t } points that float up after a lock
    banner: null, // { text, sub, t } big flash after locking a real word
    lockedWord: null, // { word, points, real, t } the word just locked, shown big briefly
    shake: 0, // seconds of shake left on an invalid action
    centreArmed: false, // the player clicked the gold centre: the next tile goes there
  };

  function newHand() {
    state.hand = dealHand(random);
    state.rack = Array(9).fill(null);
    state.placed = [];
    state.centreArmed = false;
  }

  function rackWord() {
    let word = '';
    for (let i = 0; i < 9; i += 1) {
      if (state.rack[i]) word += state.rack[i];
    }
    return word;
  }

  function rackCount() {
    return state.placed.reduce((n, p) => n + p.slots.length, 0);
  }

  function canLock() {
    return rackCount() >= MIN_LOCK;
  }

  /** First unused hand tile with this letter, optionally skipping one index. */
  function findTile(letter, skipIndex) {
    return state.hand.findIndex((tile, i) => (skipIndex === undefined || i !== skipIndex) && !tile.used && tile.letter === letter);
  }

  /** The rack word a simulated placement would spell (slots in order, gaps skipped). */
  function simulatedWord(slots, letter) {
    const copy = state.rack.slice();
    for (const s of slots) copy[s] = letter;
    return copy.filter(Boolean).join('');
  }

  /**
   * Place a letter. It fills the outermost empty mirror pair (both sides at once) — the
   * mirror's whole point. The gold centre slot is where a word's middle letter belongs:
   * click it to aim the next tile there, or let the mirror find it — when putting the
   * letter in the centre would finish a real palindrome word (LEVEL, RACECAR) while the
   * pair would strand the rack, with no listed word able to grow from it, the letter
   * slips into the centre on its own. A letter with only one copy left in the hand
   * cannot form a pair, so it goes to the centre too. Placing as a pair always banks
   * more points than the centre, so the mirror's choice never costs points.
   */
  function placeLetter(letter) {
    if (state.screen !== 'play') return false;
    const tileIndex = findTile(letter);
    if (tileIndex < 0) {
      state.shake = 0.25;
      return false;
    }
    const emptyPair = PAIR_SLOTS.find((pair) => !state.rack[pair[0]] && !state.rack[pair[1]]);
    const centreFree = !state.rack[CENTER_SLOT];
    // The player aimed at the centre (clicked the gold slot): the next tile goes there.
    if (state.centreArmed && centreFree) {
      state.rack[CENTER_SLOT] = letter;
      state.hand[tileIndex].used = true;
      state.placed.push({ kind: 'center', letter, slots: [CENTER_SLOT], tileIndexes: [tileIndex] });
      state.centreArmed = false;
      return true;
    }
    const pairWord = emptyPair ? simulatedWord(emptyPair, letter) : null;
    const centreWord = centreFree ? simulatedWord([CENTER_SLOT], letter) : null;
    const finishesRealWord = centreFree && centreWord && isRealWord(centreWord)
      && !(pairWord && outerReachable(pairWord));
    if (finishesRealWord) {
      state.rack[CENTER_SLOT] = letter;
      state.hand[tileIndex].used = true;
      state.placed.push({ kind: 'center', letter, slots: [CENTER_SLOT], tileIndexes: [tileIndex] });
      return true;
    }
    if (emptyPair) {
      const other = findTile(letter, tileIndex);
      if (other >= 0) {
        state.rack[emptyPair[0]] = letter;
        state.rack[emptyPair[1]] = letter;
        state.hand[tileIndex].used = true;
        state.hand[other].used = true;
        state.placed.push({ kind: 'pair', letter, slots: emptyPair, tileIndexes: [tileIndex, other] });
        return true;
      }
    }
    if (centreFree) {
      state.rack[CENTER_SLOT] = letter;
      state.hand[tileIndex].used = true;
      state.placed.push({ kind: 'center', letter, slots: [CENTER_SLOT], tileIndexes: [tileIndex] });
      return true;
    }
    state.shake = 0.25;
    return false;
  }

  /** Click the empty gold centre slot: aim the next tile at the middle letter. */
  function toggleCentreArm() {
    if (state.screen !== 'play' || state.rack[CENTER_SLOT]) return false;
    state.centreArmed = !state.centreArmed;
    return true;
  }

  /** Remove the pair (or centre tile) occupying `slot`. Returns true if one was removed. */
  function removeAt(slot) {
    for (let i = state.placed.length - 1; i >= 0; i -= 1) {
      const placed = state.placed[i];
      if (placed.slots.includes(slot)) {
        for (const tileIndex of placed.tileIndexes) state.hand[tileIndex].used = false;
        for (const s of placed.slots) state.rack[s] = null;
        state.placed.splice(i, 1);
        return true;
      }
    }
    return false;
  }

  /** Backspace: remove the last thing placed. */
  function removeLast() {
    const last = state.placed[state.placed.length - 1];
    if (!last) {
      state.shake = 0.25;
      return false;
    }
    return removeAt(last.slots[0]);
  }

  /**
   * Lock the rack in: length x 10 points, doubled for a real palindrome word. A fresh
   * hand is dealt and the rack clears. Returns the banked word, or null if too short.
   */
  function lock() {
    if (state.screen !== 'play' || !canLock()) {
      state.shake = 0.25;
      return null;
    }
    const word = rackWord();
    const real = isRealWord(word);
    const points = word.length * POINTS_PER_LETTER * (real ? REAL_WORD_MULTIPLIER : 1);
    const entry = { word, points, real };
    state.score += points;
    state.roundScore += points;
    state.roundWords.push(entry);
    state.allWords.push(entry);
    if (!state.bestWord || points > state.bestWord.points) state.bestWord = entry;
    if (!state.bestRoundWord || points > state.bestRoundWord.points) state.bestRoundWord = entry;
    state.floating = { text: `+${points}`, t: 1.4 };
    state.lockedWord = { word, points, real, t: 1.6 };
    if (real) state.banner = { text: 'REAL WORD!', sub: `${word.toUpperCase()}  x2  +${points}`, t: 1.8 };
    newHand();
    return entry;
  }

  function startRound(round) {
    state.round = round;
    state.timeLeft = ROUND_SECONDS;
    state.roundScore = 0;
    state.roundWords = [];
    state.bestRoundWord = null;
    state.floating = null;
    state.banner = null;
    state.lockedWord = null;
    newHand();
    state.screen = 'play';
  }

  function startGame() {
    state.score = 0;
    state.allWords = [];
    state.bestWord = null;
    startRound(1);
  }

  function endRound() {
    if (state.round >= ROUNDS) {
      state.screen = 'over';
      return EVENT_GAME_OVER;
    }
    state.screen = 'summary';
    return EVENT_ROUND_END;
  }

  function nextRound() {
    startRound(state.round + 1);
  }

  /**
   * Advance the clock by `dt` seconds. Returns event flags (round end / game over).
   * The timer only runs while a round is being played.
   */
  function step(dt) {
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt);
    if (state.floating) {
      state.floating.t -= dt;
      if (state.floating.t <= 0) state.floating = null;
    }
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    if (state.lockedWord) {
      state.lockedWord.t -= dt;
      if (state.lockedWord.t <= 0) state.lockedWord = null;
    }
    if (state.screen !== 'play') return 0;
    state.timeLeft -= dt;
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      return endRound();
    }
    return 0;
  }

  return {
    state,
    rackWord,
    rackCount,
    canLock,
    placeLetter,
    toggleCentreArm,
    removeAt,
    removeLast,
    lock,
    startGame,
    startRound,
    nextRound,
    endRound,
    step,
  };
}
