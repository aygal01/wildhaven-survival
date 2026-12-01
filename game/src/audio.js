// All sound is synthesised with WebAudio oscillators and filtered noise:
// no audio files, no network, nothing to load. Everything here is a no-op
// until the player first interacts, when the context is created.
export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    master: null,
    ensure() {
      if (audio.ctx) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        return true;
      }
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return false;
        audio.ctx = new Ctx();
        audio.master = audio.ctx.createGain();
        audio.master.gain.value = 0.22;
        audio.master.connect(audio.ctx.destination);
      } catch {
        return false;
      }
      return true;
    },
    tone(freq, dur, type, vol, slideTo) {
      if (!audio.ensure() || audio.muted) return;
      const t0 = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol || 0.5, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    },
    noise(dur, vol, lowpass) {
      if (!audio.ensure() || audio.muted) return;
      const t0 = audio.ctx.currentTime;
      const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
      const buf = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = audio.ctx.createBufferSource();
      src.buffer = buf;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass || 1200;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(vol || 0.4, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      src.start(t0);
    },
    chop() { audio.noise(0.09, 0.7, 900); audio.tone(140, 0.08, 'triangle', 0.5, 70); },
    mine() { audio.tone(320, 0.07, 'square', 0.25, 180); audio.noise(0.06, 0.4, 2400); },
    pickup() { audio.tone(660, 0.09, 'sine', 0.45, 990); },
    craft() { audio.tone(440, 0.12, 'triangle', 0.5, 660); audio.tone(660, 0.14, 'triangle', 0.4, 880); },
    swing() { audio.noise(0.12, 0.3, 1600); },
    hit() { audio.tone(200, 0.1, 'sawtooth', 0.4, 90); audio.noise(0.08, 0.5, 700); },
    hurt() { audio.tone(180, 0.25, 'sawtooth', 0.5, 70); },
    eat() { audio.tone(520, 0.08, 'sine', 0.4, 700); audio.tone(700, 0.08, 'sine', 0.35, 880); },
    howl() { audio.tone(420, 0.9, 'sine', 0.22, 640); audio.tone(630, 0.7, 'sine', 0.12, 840); },
    build() { audio.noise(0.18, 0.5, 600); audio.tone(220, 0.15, 'triangle', 0.4, 330); },
    fire() { audio.noise(0.3, 0.25, 500); },
    die() { audio.tone(320, 0.6, 'sawtooth', 0.4, 60); },
    dawn() { audio.tone(392, 0.3, 'sine', 0.3, 523); audio.tone(523, 0.4, 'sine', 0.25, 659); },
  };
  return audio;
}
