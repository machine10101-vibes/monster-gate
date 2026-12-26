export const AUDIO_STORAGE_KEY = 'mg-audio';
/** Full volume's gain on the master bus (the mix was tuned at this level). */
const FULL_GAIN = 0.55;

/** The hunter's sound settings: on or off, and master volume 0-1. */
export function readAudioSettings(store = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const saved = JSON.parse(store?.getItem(AUDIO_STORAGE_KEY) || 'null');
    const volume = Number(saved?.volume);
    return { enabled: saved?.enabled !== false, volume: Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1 };
  } catch {
    return { enabled: true, volume: 1 };
  }
}

export function writeAudioSettings(settings, store = typeof localStorage !== 'undefined' ? localStorage : null) {
  try { store?.setItem(AUDIO_STORAGE_KEY, JSON.stringify({ enabled: !!settings.enabled, volume: settings.volume })); } catch { /* private mode */ }
}

const NOOP = () => {};
const clock = () => (globalThis.performance?.now ? globalThis.performance.now() : Date.now());

export class Audio8 {
  constructor() {
    this.ctx = null;
    const saved = readAudioSettings();
    this.enabled = saved.enabled;
    this.volume = saved.volume;
    this.master = null;
    this.last = {};
    // Set by the game while a far-off monster (or any monster behind the title screen) updates.
    this.quiet = false;
    // When some sounds last played (hit), so a blow the hunter already heard is not heard again from the server.
    this.heard = {};
  }

  unlock() {
    if (this.ctx) {
      // iOS Safari leaves the context 'suspended' or 'interrupted' after a lock,
      // a call or an app switch, and only a later touch can wake it again.
      if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume?.().catch?.(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.gain;
    this.master.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 0.5;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  get gain() {
    return this.enabled ? FULL_GAIN * this.volume : 0;
  }

  apply() {
    if (this.master) this.master.gain.value = this.gain;
    writeAudioSettings(this);
  }

  toggle() {
    this.setEnabled(!this.enabled);
  }

  setEnabled(on) {
    this.enabled = !!on;
    this.apply();
  }

  /** Master volume, 0-1. */
  setVolume(v) {
    this.volume = Math.min(1, Math.max(0, Number(v) || 0));
    this.apply();
  }

  tone(freq, dur, type = 'square', vol = 0.2, slide = 0, delay = 0) {
    if (!this.ctx || !this.enabled || this.quiet) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.2, freq = 1800, q = 0.8, delay = 0) {
    if (!this.ctx || !this.enabled || this.quiet) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f);
    f.connect(g);
    g.connect(this.master);
    s.start(t);
    s.stop(t + dur + 0.02);
  }

  throttle(name, ms) {
    const now = performance.now();
    if (this.last[name] && now - this.last[name] < ms) return false;
    this.last[name] = now;
    return true;
  }

  /** Procedural weapon-specific air, tension and mechanism sounds. */
  swing(family = 'sword') {
    if (family === 'bow') {
      this.noise(0.11, 0.075, 1750, 1.1);
      this.tone(460, 0.1, 'triangle', 0.035, -180);
    } else if (family === 'crossbow') {
      this.noise(0.07, 0.08, 1100, 1.4);
      this.tone(210, 0.075, 'square', 0.045, -70);
    } else if (family === 'magic' || family === 'staff') {
      this.tone(520, 0.18, 'sine', 0.055, 380);
      this.noise(0.12, 0.035, 2400, 0.7);
    } else if (family === 'heavy') {
      this.noise(0.24, 0.19, 1050, 0.55);
      this.tone(115, 0.18, 'triangle', 0.07, 90);
    } else if (family === 'spear') {
      this.noise(0.13, 0.12, 1950, 0.75);
      this.tone(260, 0.09, 'triangle', 0.035, -110);
    } else if (family === 'scythe') {
      this.noise(0.22, 0.17, 1450, 0.55);
      this.tone(185, 0.16, 'sawtooth', 0.035, -80);
    } else if (family === 'dual') {
      this.noise(0.12, 0.12, 2900, 0.7);
      this.noise(0.09, 0.075, 2100, 0.9, 0.055);
    } else {
      this.noise(0.16, 0.14, 2600, 0.6);
      this.tone(320, 0.12, 'triangle', 0.05, -140);
    }
  }
  /** Contact sounds distinguish edge, blunt, polearm and magical impacts. */
  hit(family = 'sword') {
    if (this.heard) this.heard.hit = clock();
    if (family === 'heavy') {
      this.noise(0.16, 0.27, 420, 0.65);
      this.tone(92, 0.2, 'sine', 0.16, -42);
      this.noise(0.055, 0.11, 2600, 1.3, 0.025);
    } else if (family === 'spear') {
      this.noise(0.07, 0.19, 1250, 1.2);
      this.tone(185, 0.1, 'triangle', 0.08, -65);
    } else if (family === 'scythe' || family === 'sword' || family === 'dual') {
      this.noise(0.095, 0.24, family === 'scythe' ? 720 : 980, 0.9);
      this.tone(family === 'dual' ? 210 : 165, 0.11, 'square', 0.11, -90);
      this.noise(0.04, 0.09, 3400, 1.4, 0.018);
    } else if (family === 'magic' || family === 'staff') {
      this.tone(360, 0.18, 'sine', 0.12, -220);
      this.noise(0.13, 0.1, 1850, 0.65);
    } else {
      this.noise(0.1, 0.22, 900, 0.9);
      this.tone(150, 0.12, 'square', 0.14, -80);
    }
  }
  /** Release is timed to the projectile spawn, not the start of the draw animation. */
  release(family = 'bow') {
    if (family === 'crossbow') {
      this.tone(260, 0.07, 'square', 0.1, -150);
      this.noise(0.045, 0.12, 1900, 1.5);
      this.tone(780, 0.055, 'triangle', 0.035, -300, 0.025);
    } else if (family === 'bow') {
      this.tone(720, 0.085, 'triangle', 0.1, -440);
      this.noise(0.07, 0.075, 2600, 0.85);
    } else {
      this.tone(520, 0.14, 'sawtooth', 0.075, -260);
      this.noise(0.12, 0.055, 2200, 0.7);
    }
  }
  hurt() {
    this.tone(220, 0.25, 'sawtooth', 0.14, -150);
    this.noise(0.15, 0.2, 500, 0.7);
  }
  block() {
    this.tone(660, 0.1, 'square', 0.12, 220);
    this.noise(0.06, 0.2, 4200, 1.5);
  }
  /** A blow stopped dead: a high clear ring. */
  parry() {
    this.tone(1320, 0.34, 'triangle', 0.17, 60);
    this.tone(1980, 0.24, 'sine', 0.1, -40, 0.015);
    this.noise(0.05, 0.24, 5200, 1.4);
  }
  /** A guard gives way. */
  shatter() {
    this.noise(0.26, 0.26, 1900, 0.6);
    this.tone(190, 0.3, 'sawtooth', 0.13, -110);
    this.tone(820, 0.12, 'square', 0.07, -420, 0.02);
  }
  /** A finisher is on its way to this hunter. */
  windUp() {
    if (!this.throttle('windUp', 220)) return;
    this.tone(520, 0.2, 'triangle', 0.12, 420);
  }
  evade() {
    this.noise(0.22, 0.12, 1400, 0.5);
  }
  step() {
    if (!this.throttle('step', 210)) return;
    this.noise(0.05, 0.05, 500 + Math.random() * 300, 1.2);
  }
  /** A hoof coming down: a deeper, harder knock than a footfall. */
  hoof() {
    if (!this.throttle('hoof', 70)) return;
    this.noise(0.045, 0.06, 300 + Math.random() * 160, 1.6);
    this.tone(85 + Math.random() * 25, 0.05, 'triangle', 0.035);
  }
  /** A softer footfall for wading. Walking in water used to make no sound at all. */
  splash() {
    if (!this.throttle('splash', 280)) return;
    this.noise(0.07, 0.06, 900, 0.8);
    this.tone(180, 0.05, 'sine', 0.04);
  }
  coin() {
    this.tone(988, 0.07, 'square', 0.1);
    this.tone(1319, 0.14, 'square', 0.1, 0, 0.06);
  }
  bolt() {
    this.tone(520, 0.3, 'sawtooth', 0.1, 900);
    this.noise(0.25, 0.08, 3000, 0.7);
  }
  fury() {
    this.tone(110, 0.5, 'sawtooth', 0.2, 220);
    this.noise(0.4, 0.2, 700, 0.5);
  }
  pop() {
    this.tone(500, 0.12, 'triangle', 0.14, -300);
    this.noise(0.1, 0.12, 1200, 0.8);
  }
  potion() {
    this.tone(400, 0.1, 'sine', 0.15, 300);
    this.tone(600, 0.14, 'sine', 0.15, 300, 0.09);
  }
  quest() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.18, 'square', 0.1, 0, i * 0.1));
  }
  select() {
    this.tone(700, 0.04, 'square', 0.06);
  }
  portal() {
    this.tone(90, 0.8, 'sawtooth', 0.05, 40);
  }
  /* The Colosseum: its horn, its drums and gong, and the stands. */
  horn() {
    [[147, 0], [220, 0.28], [294, 0.56]].forEach(([f, d]) => {
      this.tone(f, 0.55, 'sawtooth', 0.07, 4, d);
      this.tone(f * 1.5, 0.5, 'triangle', 0.05, 3, d);
    });
  }
  drum(n = 1) {
    this.tone(n === 1 ? 96 : 78, 0.32, 'sine', 0.42, -36);
    this.noise(0.12, 0.16, 240, 0.7);
  }
  gong() {
    [98, 147, 196, 311].forEach((f, i) => this.tone(f, 1.7 - i * 0.25, i % 2 ? 'triangle' : 'sine', 0.2 - i * 0.03, -5));
    this.noise(0.4, 0.14, 2600, 0.6);
  }
  /** The stands roar: 0 to 1, how loud. */
  crowd(k = 1) {
    if (!this.throttle('crowd', 350)) return;
    for (let i = 0; i < 7; i++) this.noise(0.48, 0.085 * k * (1 - i * 0.1), 620 + (i % 3) * 260, 0.45, i * 0.2);
  }
  victory() {
    [392, 523, 659, 784, 659, 1046].forEach((f, i) => {
      this.tone(f, 0.26, 'square', 0.075, 0, i * 0.13);
      this.tone(f / 2, 0.3, 'triangle', 0.09, 0, i * 0.13);
    });
  }
  defeat() {
    [330, 294, 247, 196].forEach((f, i) => this.tone(f, 0.42, 'triangle', 0.13, -8, i * 0.24));
  }
}

/**
 * A voice of the game's sound for something heard from somewhere in the world (another hunter, a monster): every
 * call of the Audio8 (swing, hit, step, tone, noise...) plays the very same notes, each at its own volume times
 * `gain()` (0..1, read when it plays), and nothing at all when gain() is 0. `base` is the Audio8 or a function
 * returning it. The voice keeps its own throttle clock, so another hunter's footsteps never swallow this hunter's
 * own, and its own record of when it last played each sound (heardAgo). Existing callers of Audio8 are unchanged.
 */
export function voiceOf(base, gain) {
  const get = typeof base === 'function' ? base : () => base;
  const loud = () => {
    const k = Number(gain?.()) || 0;
    return k > 0 ? Math.min(1, k) : 0;
  };
  const own = { last: {}, heard: {} };
  const scaled = (name, volAt) => (...args) => {
    const a = get();
    const k = loud();
    if (!a || !(k > 0) || typeof a[name] !== 'function') return;
    const v = Number(args[volAt]);
    args[volAt] = (Number.isFinite(v) ? v : 0.2) * k;
    a[name](...args);
  };
  own.tone = scaled('tone', 3);
  own.noise = scaled('noise', 1);
  const voice = new Proxy(own, {
    get(t, key) {
      if (key in t) return t[key];
      const a = get();
      const v = a?.[key];
      if (v === undefined) return typeof key === 'string' ? NOOP : undefined;
      if (typeof v !== 'function') return v;
      return (...args) => {
        t.heard[key] = clock();
        if (!(loud() > 0)) return undefined;
        // A real synth: its own method, whose notes come back through this voice's tone and noise.
        if (typeof a.tone === 'function' || typeof a.noise === 'function') return v.apply(voice, args);
        return v.apply(a, args);
      };
    },
  });
  return voice;
}

/** How long ago (ms) an Audio8 or a voice last played the named sound (hit, for an Audio8); Infinity if never. */
export function heardAgo(audio, name) {
  const at = audio?.heard?.[name];
  return Number.isFinite(at) ? clock() - at : Infinity;
}
