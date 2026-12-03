// The screenshot scenes behind ?shot=title|play|lock|end. Each one plays the real rules
// forward from a fresh game, steered by a simple autopilot (find the longest listed word
// the hand can spell, place its pairs in order, lock it in), so every frame is what a
// real game looks like and the same seed always gives the same frame.
import { bestFittingWord, isRealWord } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/**
 * Place one word from the hand: its outer letters fill the mirror pairs in order, then
 * the middle letter (if any) takes the centre slot. Returns the word, or null when no
 * listed word fits the hand — then place pairs greedily instead, so the rack still
 * shows a palindrome taking shape.
 */
export function autopilotPlace(game) {
  const word = bestFittingWord(game.state.hand);
  if (word) {
    const half = Math.floor(word.length / 2);
    for (let i = 0; i < half; i += 1) game.placeLetter(word[i]);
    if (word.length % 2 === 1) game.placeLetter(word[half]);
    return word;
  }
  // No listed word fits: fill pairs greedily from the hand's most common letter.
  const counts = {};
  for (const tile of game.state.hand) {
    if (!tile.used) counts[tile.letter] = (counts[tile.letter] || 0) + 1;
  }
  const letters = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
  for (const letter of letters) {
    if (counts[letter] >= 2 && game.placeLetter(letter)) break;
  }
  for (const letter of letters) {
    if (game.placeLetter(letter)) break;
  }
  return null;
}

/** Place a word and lock it in; returns the banked entry or null. */
function autopilotLock(game) {
  autopilotPlace(game);
  return game.lock();
}

/**
 * Set `game` to the named scene (title, play, lock or end; any other name is title) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, game) {
  if (name === 'play') {
    game.startGame();
    // Bank one word first, so the score is above zero and the HUD has a best word.
    autopilotLock(game);
    // Clear the first lock's flashes: this frame is about the word on the rack.
    game.state.banner = null;
    game.state.floating = null;
    game.state.lockedWord = null;
    // Then build a fresh real word and leave it glowing on the rack, mid-round.
    autopilotPlace(game);
    game.state.timeLeft = 41;
    return { screen: SCREEN_PLAY, best: game.state.score };
  }
  if (name === 'lock') {
    game.startGame();
    // Lock a long real word: the floating points and the REAL WORD x2 banner are live.
    // Try a few fresh hands until the autopilot finds a real word of 5+ letters.
    let entry = null;
    for (let tries = 0; tries < 10 && !entry; tries += 1) {
      autopilotPlace(game);
      const word = game.rackWord();
      if (word.length >= 5 && isRealWord(word)) entry = game.lock();
      else game.startRound(1); // too short, or not a real word: fresh hand, try again
    }
    if (!entry) entry = autopilotLock(game);
    game.state.timeLeft = 58;
    return { screen: SCREEN_PLAY, best: game.state.score };
  }
  if (name === 'end') {
    game.startGame();
    // Play all three rounds with the autopilot: bank what each hand allows, then run
    // the clock out, until the game-over screen.
    for (let round = 1; round <= 3; round += 1) {
      for (let i = 0; i < 5; i += 1) {
        if (!autopilotLock(game)) break;
      }
      game.state.timeLeft = 0;
      game.endRound();
      if (game.state.screen === 'over') break;
      game.nextRound();
    }
    return { screen: SCREEN_OVER, best: game.state.score };
  }
  // title (and any unknown name): the title screen with its how-to panel.
  return { screen: SCREEN_TITLE, best: 0 };
}
