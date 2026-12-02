// Sound effects, synthesised with WebAudio: no audio files, no network, nothing to load.
// The context is created on the first player gesture (browsers refuse sound before one),
// and every call is a no-op until then, so the screenshot scenes stay silent.

export function createAudio() {
  let context = null;
  let master = null;

  /** Call from any user gesture; harmless to call again. */
  function unlock() {
    if (context !== null) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
  }

  function tone(frequency, duration, type, slideTo) {
    if (context === null || master === null) return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(frequency, context.currentTime);
      if (slideTo !== undefined) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
      gain.gain.setValueAtTime(0.9, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(master);
      oscillator.start();
      oscillator.stop(context.currentTime + duration);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  function noise(duration, lowpass) {
    if (context === null || master === null) return;
    try {
      const length = Math.max(1, Math.floor(context.sampleRate * duration));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let index = 0; index < length; index += 1) data[index] = (Math.random() * 2 - 1) * (1 - index / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.8, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start();
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    unlock,
    shoot() { tone(880, 0.07, 'square', 440); },
    enemyHit() { tone(220, 0.06, 'triangle', 160); },
    explode() { noise(0.28, 900); tone(140, 0.25, 'sawtooth', 40); },
    pickup() { tone(660, 0.09, 'sine', 990); tone(990, 0.12, 'sine', 1320); },
    powerup() { tone(523, 0.1, 'sine'); tone(659, 0.1, 'sine'); tone(784, 0.16, 'sine'); },
    hurt() { noise(0.2, 500); tone(110, 0.3, 'sawtooth', 55); },
    waveClear() { tone(523, 0.12, 'sine'); tone(659, 0.12, 'sine'); tone(784, 0.12, 'sine'); tone(1047, 0.2, 'sine'); },
    bomb() { noise(0.5, 600); tone(90, 0.45, 'sawtooth', 30); },
    gameOver() { tone(392, 0.22, 'triangle', 370); tone(311, 0.22, 'triangle', 294); tone(233, 0.5, 'triangle', 196); },
  };
}
