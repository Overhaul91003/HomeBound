import { distXZ, wrapAngle, yawTo, type Vec3 } from '../sim/geometry';
import { decodeRecordings, type Recording } from './recordings';

/** How a sound at `at` should reach a kitten: loudness, extra left/right spread (-1 to 1) and brightness. */
export function placement(ear: Vec3, yaw: number, at: Vec3) {
  const d = distXZ(ear, at), a = d < 0.05 ? 0 : wrapAngle(yawTo(ear, at) - yaw);
  const behind = Math.max(0, -Math.cos(a));
  return {
    gain: 1 / (1 + Math.pow(d / 5, 1.4)),
    pan: -Math.sin(a) * 0.7 * Math.min(1, d / 0.8),
    // Sounds behind you are muffled, and distance dulls them a little
    cutoff: Math.max(1100, (15000 / (1 + d * 0.06)) * Math.pow(0.2, behind)),
  };
}

/** Every sound in the game. Recordings where there is a good free one, otherwise made in code, which also stands in until a recording has loaded. */
export class Sound {
  private ctx?: AudioContext; private out!: GainNode; private noise!: AudioBuffer;
  private heartNext = 0; private next: { pant: number; growl: number; bark: number; paw: number }[] = [];
  private ear: Vec3 = { x: 0, y: 0, z: 0 }; private yaw = 0;
  volume = 0.8;
  /** Big dogs are louder and deeper, small ones quieter and sharper. */
  voice = { loudness: 1, pitch: 1 };

  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    const c = (this.ctx = new AudioContext());
    this.out = c.createGain(); this.out.gain.value = this.volume;
    // Several loud things at once are held back instead of crackling
    const limit = c.createDynamicsCompressor(); limit.threshold.value = -5; limit.knee.value = 4; limit.ratio.value = 16; limit.attack.value = 0.002; limit.release.value = 0.12; this.out.connect(limit).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Low city hum
    const hum = this.source(true), f = c.createBiquadFilter(), g = c.createGain();
    f.type = 'lowpass'; f.frequency.value = 180; g.gain.value = 0.03;
    hum.connect(f).connect(g).connect(this.out); hum.start();
    this.loaded = decodeRecordings(c, (n, b) => this.tapes.set(n, b));
  }
  private tapes = new Map<Recording, AudioBuffer>();
  /** Settles once every recording is ready or has failed. */
  loaded: Promise<void> = Promise.resolve();
  /** Play a recording, placed like any other sound. False if there isn't one yet, so the caller can make the sound itself. */
  private play(name: Recording, gain: number, at?: Vec3, o: { rate?: number; from?: number; len?: number; wait?: number } = {}): boolean {
    const c = this.ctx, b = this.tapes.get(name); if (!c || !b) return false;
    const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + (o.wait ?? 0), rate = o.rate ?? 1, len = Math.min(o.len ?? Infinity, b.duration / rate - (o.from ?? 0));
    s.buffer = b; s.playbackRate.value = rate; g.gain.setValueAtTime(gain, t);
    if (o.len) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.15, len * 0.1)); g.gain.setValueAtTime(gain, t + len * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + len); }
    s.connect(g); this.place(g, at); s.start(t, o.from ?? 0); if (o.len) s.stop(t + len);
    return true;
  }
  private any<T>(list: readonly T[]): T { return list[Math.floor(Math.random() * list.length)]; }
  private vary(k = 0.06) { return 1 - k + Math.random() * 2 * k; }
  private bed: { src: AudioBufferSourceNode; gain: GainNode; cut: BiquadFilterNode } | null = null;
  /** The city beyond the walls: a real street, far off and dull, or right beside you. */
  city(near: number, dt: number) {
    const c = this.ctx, b = this.tapes.get('city'); if (!c || !b) return;
    if (!this.bed) { const src = c.createBufferSource(), gain = c.createGain(), cut = c.createBiquadFilter(); src.buffer = b; src.loop = true; gain.gain.value = 0; cut.type = 'lowpass'; cut.frequency.value = 500; src.connect(cut).connect(gain).connect(this.out); src.start(0, Math.random() * b.duration); this.bed = { src, gain, cut }; }
    const k = Math.min(1, dt * 0.8); this.bed.gain.gain.value += (0.05 + near * 0.11 - this.bed.gain.gain.value) * k; this.bed.cut.frequency.value += (420 + near * 1400 - this.bed.cut.frequency.value) * k;
  }
  suspend() { void this.ctx?.suspend(); }
  setVolume(v: number) { this.volume = v; if (this.ctx) this.out.gain.value = v; }
  private source(loop = false, tape = this.noise) { const s = this.ctx!.createBufferSource(); s.buffer = tape; s.loop = loop; return s; }

  listener(p: Vec3, yaw: number) {
    this.ear = p; this.yaw = yaw;
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z;
      l.forwardX.value = -Math.sin(yaw); l.forwardY.value = 0; l.forwardZ.value = -Math.cos(yaw);
    } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(-Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0); }
  }
  private env(gain: number, len: number, at?: Vec3): GainNode {
    const c = this.ctx!, g = c.createGain(), t = c.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + Math.min(0.03, len * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    this.place(g, at);
    return g;
  }
  /** Send a sound to the ears from where it happens, or straight in if it's your own. */
  private place(g: GainNode, at?: Vec3) {
    const c = this.ctx!;
    if (at) {
      const w = placement(this.ear, this.yaw, at);
      const f = c.createBiquadFilter(), level = c.createGain(), spread = c.createStereoPanner(), p = c.createPanner();
      f.type = 'lowpass'; f.frequency.value = w.cutoff; level.gain.value = w.gain * this.voice.loudness; spread.pan.value = w.pan;
      p.panningModel = 'HRTF'; p.rolloffFactor = 0;
      p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z;
      g.connect(f).connect(level).connect(p).connect(spread).connect(this.out);
    } else g.connect(this.out);
  }
  private hiss(freq: number, q: number, gain: number, len: number, at?: Vec3) {
    if (!this.ctx) return;
    const s = this.source(), f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    s.connect(f).connect(this.env(gain, len, at)); s.start(0, Math.random()); s.stop(this.ctx.currentTime + len);
  }
  private tone(type: OscillatorType, from: number, to: number, gain: number, len: number, at?: Vec3) {
    if (!this.ctx) return;
    if (at) { from *= this.voice.pitch; to *= this.voice.pitch; }
    const o = this.ctx.createOscillator(), t = this.ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    o.connect(this.env(gain, len, at)); o.start(); o.stop(t + len);
  }
  private engines = new Map<number, { src: AudioBufferSourceNode; osc: OscillatorNode; motor: AudioBufferSourceNode | null; band: BiquadFilterNode; cut: BiquadFilterNode; gain: GainNode; pan: StereoPannerNode; far: number }>();
  /** A running engine and tyre noise for each vehicle nearby, rising in pitch as it comes and falling as it goes. */
  traffic(cars: { id: number; at: Vec3; speed: number; van: boolean }[], dt: number) {
    const c = this.ctx; if (!c) return;
    const near = cars.map((x) => ({ ...x, d: distXZ(this.ear, x.at) })).sort((a, b) => a.d - b.d).slice(0, 7), keep = new Set(near.map((x) => x.id));
    for (const [id, e] of this.engines) if (!keep.has(id)) { e.src.stop(); e.osc.stop(); e.motor?.stop(); e.pan.disconnect(); this.engines.delete(id); }
    for (const x of near) {
      let e = this.engines.get(x.id);
      if (!e) {
        const src = this.source(true), osc = c.createOscillator(), band = c.createBiquadFilter(), cut = c.createBiquadFilter(), gain = c.createGain(), pan = c.createStereoPanner(), hum = c.createGain();
        osc.type = 'sawtooth'; band.type = 'bandpass'; band.Q.value = 0.6; cut.type = 'lowpass'; gain.gain.value = 0; const real = this.tapes.get('engine'), motor = real ? c.createBufferSource() : null; hum.gain.value = motor ? 0.03 : 0.16;
        if (motor) { const m = c.createGain(); m.gain.value = 0.75; motor.buffer = real!; motor.loop = true; motor.connect(m).connect(cut); motor.start(0, Math.random() * 1.5); }
        src.connect(band).connect(cut); osc.connect(hum).connect(cut); cut.connect(gain).connect(pan).connect(this.out); src.start(0, Math.random()); osc.start();
        e = { src, osc, motor, band, cut, gain, pan, far: x.d }; this.engines.set(x.id, e);
      }
      const w = placement(this.ear, this.yaw, x.at), t = c.currentTime + 0.05, closing = dt > 0 ? Math.max(-12, Math.min(12, (e.far - x.d) / dt)) : 0; e.far = x.d;
      const pitch = 340 / (340 - closing * 3); // a little stronger than life, so coming and going are easy to tell apart
      e.gain.gain.linearRampToValueAtTime((0.12 + Math.min(1, x.speed / 9) * 0.75) * (x.van ? 1.3 : 1) / (1 + Math.pow(x.d / 8, 1.5)), t);
      e.pan.pan.linearRampToValueAtTime(w.pan * 1.35, t); e.cut.frequency.linearRampToValueAtTime(Math.min(w.cutoff, 9000 / (1 + x.d * 0.07)), t);
      e.band.frequency.linearRampToValueAtTime((420 + x.speed * 75) * pitch, t); e.osc.frequency.linearRampToValueAtTime((x.van ? 34 : 44) * (1 + x.speed * 0.13) * pitch, t); e.motor?.playbackRate.linearRampToValueAtTime((x.van ? 0.6 : 0.8) * (0.75 + x.speed * 0.05) * pitch, t);
    }
  }
  private plain() { this.voice = { loudness: 1, pitch: 1 }; }
  horn(at: Vec3) { this.voice = { loudness: 1.7, pitch: 1 }; if (this.play('horn', 1.5, at, { rate: this.vary() })) return; for (const f of [392, 494]) this.tone('square', f, f * 0.99, 0.22, 0.6, at); }
  rev(at: Vec3) { this.plain(); if (this.play('rev', 1.2, at)) return; this.tone('sawtooth', 48, 120, 0.4, 0.9, at); }
  whoosh(at: Vec3) { this.voice = { loudness: 2, pitch: 1 }; this.hiss(700, 0.5, 0.9, 0.55, at); this.hiss(240, 0.7, 0.8, 0.7, at); }
  /** Unfriendly people tread harder, so you can tell them apart before you see a face. */
  shoe(at: Vec3, heavy = false) { this.voice = { loudness: heavy ? 1.7 : 1, pitch: 1 }; if (heavy) this.tone('sine', 95, 45, 0.5, 0.12, at); if (this.play(this.any(['shoe1', 'shoe2', 'shoe3', 'shoe4']), 0.38, at, { rate: this.vary() * (heavy ? 0.75 : 1) })) return; this.hiss(520, 1.2, 0.55, 0.06, at); this.hiss(1900, 1.4, 0.16, 0.04, at); }
  /** The crossing ticks slowly while cars drive and quickly while they stand. */
  tick(at: Vec3) { this.plain(); this.tone('square', 1150, 1100, 0.12, 0.03, at); }
  mutter(at: Vec3) { this.plain(); if (this.play('mutter1', 0.5, at, { rate: this.vary() })) { this.play('mutter2', 0.45, at, { rate: this.vary() * 0.85, wait: 0.55 }); return; } for (const [i, f] of [150, 130, 165, 120].entries()) setTimeout(() => { this.plain(); this.tone('sawtooth', f, f * 0.86, 0.16, 0.12, at); }, i * 150); }
  /** An angry human voice, without words: two or three falling syllables through a throat-shaped filter. */
  shout(at: Vec3, short = false) {
    this.voice = { loudness: 1.6, pitch: 1 };
    if (this.play('shout', short ? 1.1 : 1.6, at, { rate: this.vary(0.09) })) return;
    for (const [i, f] of (short ? [210] : [185, 240, 170]).entries()) setTimeout(() => {
      this.voice = { loudness: 1.6, pitch: 1 };
      this.tone('sawtooth', f, f * 0.72, 0.34, 0.24, at); this.tone('square', f * 3.1, f * 2.4, 0.07, 0.2, at); this.hiss(1150, 2.2, 0.5, 0.2, at); this.hiss(2500, 2, 0.2, 0.12, at);
    }, i * 250);
  }
  stamp(at: Vec3) { this.voice = { loudness: 1.9, pitch: 1 }; this.tone('sine', 120, 38, 0.9, 0.22, at); if (this.play('stamp', 0.8, at, { rate: this.vary() * 0.85 })) return; this.hiss(420, 0.9, 1, 0.12, at); this.hiss(1800, 1, 0.45, 0.06, at); }
  clatter(at: Vec3) { this.voice = { loudness: 1.4, pitch: 1 }; if (this.play('clatter', 1.3, at, { rate: this.vary() })) return; for (const [i, f] of [2300, 1700, 2700].entries()) setTimeout(() => { this.voice = { loudness: 1.4, pitch: 1 }; this.hiss(f, 5, 0.8 / (i + 1), 0.12, at); this.tone('square', f * 0.4, f * 0.36, 0.13 / (i + 1), 0.12, at); }, [0, 110, 190][i]); }
  purr() { if (this.play('purr', 0.6, undefined, { len: 4.5 })) return; for (let i = 0; i < 44; i++) setTimeout(() => this.hiss(i % 22 < 11 ? 190 : 150, 1.2, 0.13, 0.07), i * 85); }
  /** An old gate, or a door catch: a dry squeal that wanders in pitch. */
  creak(at: Vec3, last = false) { this.voice = { loudness: 1.2, pitch: 1 }; if (this.play(last ? 'gives' : this.any(['creak1', 'creak2']), last ? 0.9 : 1.2, at, { rate: this.vary() * 0.85 })) return; this.tone('sawtooth', last ? 260 : 340, last ? 520 : 290, 0.09, last ? 0.7 : 0.45, at); this.hiss(1300, 7, 0.4, 0.4, at); }
  gate(at: Vec3) { this.voice = { loudness: 1.6, pitch: 1 }; if (this.play('gives', 0.7, at, { rate: 1.1, len: 0.6 })) { this.play('slam', 1, at, { rate: 0.85, wait: 0.6 }); return; } this.tone('sawtooth', 420, 250, 0.08, 0.5, at); setTimeout(() => { this.voice = { loudness: 1.8, pitch: 1 }; this.tone('sine', 130, 50, 0.9, 0.25, at); this.hiss(700, 1, 1, 0.14, at); this.hiss(2600, 4, 0.5, 0.07, at); }, 600); }
  latch(at: Vec3) { this.plain(); if (this.play('latch', 1.4, at)) return; this.hiss(2400, 5, 0.7, 0.05, at); setTimeout(() => { this.plain(); this.hiss(1500, 4, 0.5, 0.07, at); this.tone('sawtooth', 170, 230, 0.05, 0.6, at); }, 160); }
  steps(at: Vec3) { for (let i = 0; i < 4; i++) setTimeout(() => { this.plain(); if (this.play(this.any(['shoe1', 'shoe2', 'shoe3']), 0.5, at, { rate: 0.6 })) return; this.tone('sine', 85, 50, 0.6, 0.12, at); }, i * 420); }
  dish(at: Vec3) { this.plain(); if (this.play('dish', 1, at)) return; this.tone('sine', 1650, 1600, 0.16, 0.35, at); this.tone('sine', 2480, 2440, 0.07, 0.25, at); this.hiss(900, 1.5, 0.3, 0.08, at); }
  /** A kind voice without words: soft, low and rising at the end. */
  coo(at: Vec3) { this.voice = { loudness: 1.3, pitch: 1 }; if (this.play('coo', 0.5, at, { rate: this.vary() })) return; for (const [i, [a, b]] of ([[205, 185], [190, 250]] as const).entries()) setTimeout(() => { this.voice = { loudness: 1.3, pitch: 1 }; this.tone('triangle', a, b, 0.24, 0.42, at); this.tone('sine', a * 2, b * 2, 0.07, 0.4, at); }, i * 430); }
  private wet: { level: number; gain: GainNode; cut: BiquadFilterNode } | null = null;
  /** Steady rain, dulled when there's something over your head. Kept low enough to hear claws through it. */
  rain(amount: number, covered: boolean, dt: number) {
    const c = this.ctx; if (!c || (!amount && !this.wet)) return;
    if (!this.wet) {
      const real = this.tapes.get('rain'), s = this.source(true, real), low = c.createBiquadFilter(), cut = c.createBiquadFilter(), gain = c.createGain();
      low.type = 'highpass'; low.frequency.value = real ? 120 : 500; cut.type = 'lowpass'; gain.gain.value = 0; s.connect(low).connect(cut).connect(gain).connect(this.out); s.start(); this.wet = { level: real ? 0.13 : 0.045, gain, cut };
    }
    const k = Math.min(1, dt * 3), ease = (p: AudioParam, to: number) => { p.value += (to - p.value) * k; };
    ease(this.wet.gain.gain, this.wet.level * Math.sqrt(amount)); ease(this.wet.cut.frequency, covered ? 1300 : 6500);
  }
  /** Far off, so never sudden: a crack only if it's close behind the flash. */
  thunder() {
    if (this.play(this.any(['thunder1', 'thunder2']), 1.1, undefined, { rate: this.vary(0.1) * 0.9 })) return;
    this.hiss(90, 0.5, 0.9, 3.5); this.tone('sine', 55, 32, 0.3, 3);
  }
  step(speed: number) { this.hiss(900, 0.8, speed > 2 ? 0.17 : speed > 0.8 ? 0.07 : 0.024, 0.05); }
  meow(small = false) { if (this.play(small ? 'mew' : 'meow', small ? 0.35 : 0.8, undefined, { rate: this.vary() * (small ? 1.25 : 1) })) return; this.tone('triangle', small ? 900 : 620, small ? 700 : 950, small ? 0.08 : 0.16, small ? 0.22 : 0.3); if (!small) setTimeout(() => this.tone('triangle', 950, 560, 0.14, 0.35), 230); }
  /** Another kitten, somewhere over there: higher and thinner than your own voice. */
  cry(at: Vec3) { this.voice = { loudness: 1.2, pitch: 1 }; if (this.play('meow', 1.1, at, { rate: 1.32 * this.vary() })) return; this.tone('triangle', 1000, 760, 0.3, 0.35, at); }
  catHiss() { if (this.play('hiss', 1.2, undefined, { rate: 1.15 * this.vary() })) return; this.hiss(5200, 0.7, 0.4, 0.8); }
  /** Kept softer than a dog's claws, so listening while you eat still works. */
  bite() { if (this.play('eat', 0.28, undefined, { from: Math.random() * 11, len: 0.4 })) return; this.hiss(2600, 1.2, 0.05, 0.07); this.hiss(700, 1.5, 0.05, 0.09); setTimeout(() => this.hiss(5200, 0.8, 0.025, 0.12), 180); }
  lap() { this.tone('sine', 520, 900, 0.03, 0.05); this.hiss(1800, 2, 0.03, 0.05); }
  breath() { this.hiss(1500, 1.5, 0.16, 0.3); }
  land() { this.hiss(300, 0.8, 0.2, 0.09); }
  pin() { this.play('snarl', 1.3); this.tone('sine', 120, 40, 0.6, 0.4); }
  bark(at: Vec3) { if (this.play(this.any(['bark1', 'bark2', 'bark3', 'bark4']), 2, at, { rate: Math.pow(this.voice.pitch, 0.6) * this.vary() })) return; this.tone('sawtooth', 330, 130, 0.5, 0.16, at); this.hiss(1100, 0.8, 0.9, 0.14, at); this.hiss(2800, 1, 0.6, 0.1, at); }
  yelp(at: Vec3) { this.tone('triangle', 900, 420, 0.45, 0.2, at); }
  /** A tin tipping off a ledge, and its crash further away. */
  nudge() { if (this.play('nudge', 0.5)) return; this.hiss(1500, 3, 0.16, 0.12); this.tone('triangle', 420, 300, 0.07, 0.2); }
  crash(at: Vec3) {
    this.voice = { loudness: 1.8, pitch: 1 };
    if (this.play('crash', 1.7, at)) { this.play('clang', 0.9, at, { rate: 1.2 }); return; }
    for (const [i, f] of [1900, 2600, 1500, 2200].entries()) setTimeout(() => { this.voice = { loudness: 1.8, pitch: 1 }; this.hiss(f, 4, 0.9 / (i + 1), 0.22, at); this.tone('square', f * 0.35, f * 0.31, 0.16 / (i + 1), 0.25, at); }, [0, 130, 230, 390][i]);
  }
  huff(at: Vec3) { if (this.play('huff', 0.5, at, { rate: Math.pow(this.voice.pitch, 0.6) * this.vary() })) return; this.hiss(500, 1, 0.8, 0.2, at); }

  /** Continuous dog voice. What you hear always matches its real state. */
  dog(which: number, state: string, speed: number, at: Vec3, t: number, voice = { loudness: 1, pitch: 1 }, yard = false) {
    if (!this.ctx) return;
    this.voice = voice;
    const next = (this.next[which] ??= { pant: 0, growl: 0, bark: 0, paw: 0 });
    const due = (k: keyof typeof next, gap: number) => { if (t < next[k]) return false; next[k] = t + gap; return true; };
    const run = speed > 2;
    // Claw clicks carry the direction: high, sharp sounds are the easiest to place
    if (speed > 0.1 && due('paw', run ? 0.12 : 0.27)) {
      if (Math.random() < (run ? 0.45 : 0.9)) this.play(this.any(['claws1', 'claws2', 'claws3', 'claws4', 'claws5', 'claws6']), run ? 0.9 : 0.6, at, { rate: Math.pow(voice.pitch, 0.4) * this.vary(0.1) });
      this.hiss(3400, 1.4, run ? 1.1 : 0.75, 0.035, at); this.hiss(420, 1, run ? 0.6 : 0.45, 0.05, at); }
    if ((state === 'patrol' || state === 'search') && due('pant', 0.42)) this.hiss(state === 'search' ? 2600 : 1900, 1, state === 'search' ? 0.7 : 0.5, 0.2, at);
    if ((state === 'guard' || state === 'investigate' || state === 'pin') && due('growl', this.tapes.has('growlbig') ? 1.7 : 0.5) && !this.play(voice.pitch > 1.2 ? 'growlsmall' : 'growlbig', 1.1, at, { rate: voice.pitch > 1.2 ? 1 : 0.6 + voice.pitch * 0.45, len: 1.9 })) {
      this.tone('sawtooth', 78, 62, 0.4, 0.55, at); this.hiss(180, 1, 0.4, 0.5, at); this.hiss(1700, 1.2, 0.35, 0.5, at);
    }
    if ((state === 'chase' || (state === 'guard' && yard)) && due('bark', 0.45 + Math.random() * 0.5)) this.bark(at);
  }
  heart(fear: number, t: number) {
    if (!this.ctx || fear < 35 || t < this.heartNext) return;
    this.heartNext = t + 0.95 - fear * 0.0055;
    if (this.play('heart', (fear / 100) * 1.3, undefined, { rate: 1 + fear / 400 })) return;
    this.tone('sine', 62, 44, (fear / 100) * 0.5, 0.12);
  }
}
