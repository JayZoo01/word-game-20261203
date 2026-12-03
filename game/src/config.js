// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** 3 rounds of 75 seconds each. */
export const ROUNDS = 3;
export const ROUND_SECONDS = 75;

/** 14 tiles in a hand: 6 letter pairs + 2 singles, so a long palindrome is always possible. */
export const HAND_SIZE = 14;
export const PAIRS_PER_HAND = 6;

/** 9 rack slots: pairs (1,9) (2,8) (3,7) (4,6) mirrored around centre slot 5. */
export const RACK_SIZE = 9;
export const CENTER_SLOT = 4;
export const PAIR_SLOTS = [[0, 8], [1, 7], [2, 6], [3, 5]];

/** Minimum letters on the rack to lock a word in. */
export const MIN_LOCK = 3;

/** Points per letter; a real palindrome word from the list scores double. */
export const POINTS_PER_LETTER = 10;
export const REAL_WORD_MULTIPLIER = 2;

export const PALETTE = {
  backdrop: '#141b2e',
  backdropDeep: '#0d1220',
  panel: '#1d2742',
  panelEdge: '#33406a',
  gold: '#e8b64c',
  goldSoft: '#c99a35',
  goldGlow: '#ffd97a',
  tile: '#f5ead2',
  tileUsed: '#3a4364',
  ink: '#2b2118',
  text: '#f2ead8',
  muted: '#9aa5c4',
  dim: '#6b7699',
  red: '#e5534b',
  green: '#7fce8a',
};

export const FONT_SERIF = 'Georgia, "Times New Roman", serif';
export const FONT_SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'mirrorword.best';
