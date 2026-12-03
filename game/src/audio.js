// Tiny WebAudio synth blips only — no audio files, no network. The context is created
// lazily on the first user gesture, so browsers never block it, and every call is guarded
// so a missing AudioContext can never break the game.
export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  /** One short sine blip, sliding from `fromHz` to `toHz` over `seconds`. */
  function blip(fromHz, toHz, seconds, volume) {
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(fromHz, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, toHz), now + seconds);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    } catch {
      // Sound is garnish: never let it throw.
    }
  }

  return {
    /** A tile lands on the mirror. */
    place() { blip(520, 660, 0.09, 0.12); },
    /** A tile comes back off the rack. */
    remove() { blip(420, 300, 0.08, 0.08); },
    /** A word is banked. */
    lock() { blip(440, 660, 0.12, 0.14); blip(660, 880, 0.14, 0.12); },
    /** A real palindrome word: a little gold arpeggio. */
    realWord() {
      blip(523, 523, 0.1, 0.14);
      setTimeout(() => blip(659, 659, 0.1, 0.14), 70);
      setTimeout(() => blip(784, 1046, 0.18, 0.16), 140);
    },
    /** A round ends. */
    roundEnd() { blip(392, 262, 0.3, 0.12); },
    /** A bad move: a low dull thud. */
    invalid() { blip(160, 110, 0.12, 0.1); },
  };
}
