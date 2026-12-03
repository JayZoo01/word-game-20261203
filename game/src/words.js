// The word list and the hand generator. Every word here is a real English palindrome of
// 3 to 9 letters (the rack holds at most 9), checked by isPalindrome below. A locked rack
// word scores double only when it is one of these.

// prettier-ignore
export const PALINDROMES = [
  // 3 letters
  'aha', 'ala', 'ama', 'ana', 'ada', 'eke', 'ere', 'eve', 'ewe', 'eye', 'bob', 'dad',
  'did', 'dud', 'gag', 'gig', 'huh', 'mom', 'nun', 'ono', 'oto', 'pap', 'pep', 'pip',
  'pop', 'pup', 'sis', 'tat', 'tit', 'tot', 'wow',
  // 4 letters
  'abba', 'anna', 'boob', 'deed', 'elle', 'esse', 'kook', 'maam', 'naan', 'noon',
  'otto', 'peep', 'poop', 'sees', 'toot',
  // 5 letters
  'alula', 'anana', 'civic', 'deled', 'dewed', 'kayak', 'level', 'madam', 'malam', 'minim',
  'momom', 'ototo', 'radar', 'refer', 'rotor', 'sagas', 'seres', 'sexes', 'shahs',
  'solos', 'stats', 'tenet',
  // 6 letters
  'hannah', 'redder', 'terret',
  // 7 letters
  'deified', 'racecar', 'reifier', 'repaper', 'reviver', 'rotator', 'sememes', 'tacocat',
  // 9 letters
  'malayalam', 'redivider', 'releveler', 'rotavator',
];

export const WORD_SET = new Set(PALINDROMES);

export function isPalindrome(word) {
  const w = word.toLowerCase();
  for (let i = 0, j = w.length - 1; i < j; i += 1, j -= 1) {
    if (w[i] !== w[j]) return false;
  }
  return w.length > 0;
}

/** Is `word` a real palindrome word from the list (the double-score test)? */
export function isRealWord(word) {
  return WORD_SET.has(word.toLowerCase());
}

/** Words sorted longest first: the autopilot and the hint both try the longest first. */
export const WORDS_BY_LENGTH = [...PALINDROMES].sort((a, b) => b.length - a.length || a.localeCompare(b));

/**
 * Could `word` (a palindrome on the rack, pairs only or pairs + centre) still grow into
 * a listed word by adding more pairs around it? True when some listed word is at least
 * as long and shares the word's outer letters: the word's first half matches the listed
 * word's start and its second half matches the listed word's end. A word is always
 * reachable from itself, so a listed word on the rack counts as reachable.
 */
export function outerReachable(word) {
  const w = word.toLowerCase();
  const h = Math.floor(w.length / 2);
  const first = w.slice(0, h);
  const second = w.slice(w.length - h);
  for (const listed of PALINDROMES) {
    if (listed.length < w.length) continue;
    if (listed.slice(0, h) === first && listed.slice(listed.length - h) === second) return true;
  }
  return false;
}

// English letter-frequency weights (rough, per 1000 letters of running text).
const FREQUENCY = {
  e: 12, a: 9, i: 9, o: 8, n: 6, r: 6, t: 6, l: 4, s: 4, u: 4, d: 4, g: 3,
  b: 2, c: 2, m: 2, p: 2, f: 2, h: 2, v: 2, w: 2, y: 2, k: 1, j: 1, x: 1, q: 1, z: 1,
};
const LETTERS = Object.keys(FREQUENCY);
const WEIGHTS = LETTERS.map((letter) => FREQUENCY[letter]);
const TOTAL_WEIGHT = WEIGHTS.reduce((sum, w) => sum + w, 0);

/** Draw one letter from the frequency weights. */
export function drawLetter(random) {
  let roll = random() * TOTAL_WEIGHT;
  for (let i = 0; i < LETTERS.length; i += 1) {
    roll -= WEIGHTS[i];
    if (roll <= 0) return LETTERS[i];
  }
  return 'e';
}

/**
 * Deal a hand of 14 tiles: 6 letter PAIRS plus 2 singles, shuffled. Because the pairs are
 * the mirror halves of the rack, a hand like this can always build a long palindrome.
 */
export function dealHand(random) {
  const tiles = [];
  for (let i = 0; i < 6; i += 1) {
    const letter = drawLetter(random);
    tiles.push({ letter, used: false }, { letter, used: false });
  }
  tiles.push({ letter: drawLetter(random), used: false });
  tiles.push({ letter: drawLetter(random), used: false });
  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return tiles;
}

/** Count the letters in a hand (unused tiles only). */
export function handLetterCounts(hand) {
  const counts = {};
  for (const tile of hand) {
    if (!tile.used) counts[tile.letter] = (counts[tile.letter] || 0) + 1;
  }
  return counts;
}

/**
 * The longest listed word the current hand can spell, or null. The autopilot uses this;
 * a human player can hunt for the same words by eye.
 */
export function bestFittingWord(hand) {
  const counts = handLetterCounts(hand);
  for (const word of WORDS_BY_LENGTH) {
    const need = {};
    let fits = true;
    for (const letter of word) {
      need[letter] = (need[letter] || 0) + 1;
      if (need[letter] > (counts[letter] || 0)) {
        fits = false;
        break;
      }
    }
    if (fits) return word;
  }
  return null;
}
