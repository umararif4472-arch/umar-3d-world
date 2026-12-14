import { MUSIC } from '../config/content';

/**
 * All sound for Umar's World, synthesized with WebAudio — no audio files,
 * no copyrighted tracks. The background music is an original chill loop
 * generated live (soft pads + plucked melody over a I–vi–IV–V-ish cycle).
 *
 * To use a real song file instead, set MUSIC.url in src/config/content.ts
 * to the track's URL (e.g. '/world/music.mp3') — one line, nothing else
 * changes. Only host music you have the rights to publish.
 */
export class AudioSystem {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private nextBarAt = 0;
  private bar = 0;
  private fileEl: HTMLAudioElement | null = null;
  musicOn = false;
  private volume = 0.7;

  // engine synth
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.5;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
    if (this.fileEl) this.fileEl.volume = this.volume * 0.8;
  }

  toggleMusic(): boolean {
    if (this.musicOn) this.stopMusic();
    else this.startMusic();
    return this.musicOn;
  }

  startMusic() {
    if (this.musicOn) return;
    this.musicOn = true;
    if (MUSIC.url) {
      if (!this.fileEl) {
        this.fileEl = new Audio(MUSIC.url);
        this.fileEl.loop = true;
      }
      this.fileEl.volume = this.volume * 0.8;
      void this.fileEl.play().catch(() => { this.musicOn = false; });
      return;
    }
    const ctx = this.ensureCtx();
    if (!ctx || !this.musicGain) return;
    this.nextBarAt = ctx.currentTime + 0.1;
    this.bar = 0;
    const tick = () => {
      if (!this.musicOn || !this.ctx) return;
      while (this.nextBarAt < this.ctx.currentTime + 0.6) {
        this.scheduleBar(this.nextBarAt, this.bar);
        this.nextBarAt += BAR_SECONDS;
        this.bar += 1;
      }
    };
    tick();
    this.musicTimer = window.setInterval(tick, 200);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.fileEl) this.fileEl.pause();
  }

  /** One bar of the generated loop: warm pad chord + soft plucks + sub bass. */
  private scheduleBar(at: number, bar: number) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const chord = CHORDS[bar % CHORDS.length];
    // pad
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 900;
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0, at);
    padGain.gain.linearRampToValueAtTime(0.055, at + 0.5);
    padGain.gain.setValueAtTime(0.055, at + BAR_SECONDS - 0.5);
    padGain.gain.linearRampToValueAtTime(0, at + BAR_SECONDS + 0.15);
    padFilter.connect(padGain).connect(this.musicGain);
    for (const f of chord.pad) {
      for (const detune of [-4, 4]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = f;
        o.detune.value = detune;
        o.connect(padFilter);
        o.start(at);
        o.stop(at + BAR_SECONDS + 0.2);
      }
    }
    // sub bass on beats 1 and 3
    for (const beat of [0, 2]) {
      const t = at + beat * (BAR_SECONDS / 4);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = chord.bass;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
      o.connect(g).connect(this.musicGain);
      o.start(t);
      o.stop(t + 1);
    }
    // plucked melody — pentatonic pattern, varies per bar
    const pattern = MELODY[bar % MELODY.length];
    pattern.forEach((step, i) => {
      if (step === null) return;
      const t = at + i * (BAR_SECONDS / 8);
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = chord.scale[step % chord.scale.length] * (step >= chord.scale.length ? 2 : 1);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      // a whisper of harmonic for a plucked-string feel
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = o.frequency.value * 2;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.035, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g).connect(this.musicGain as GainNode);
      o2.connect(g2).connect(this.musicGain as GainNode);
      o.start(t); o.stop(t + 0.6);
      o2.start(t); o2.stop(t + 0.3);
    });
    // soft hat ticks on off-beats
    for (const i of [1, 3, 5, 7]) {
      const t = at + i * (BAR_SECONDS / 8);
      const len = 0.04;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let j = 0; j < data.length; j++) data[j] = (Math.random() * 2 - 1) * (1 - j / data.length);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6000;
      const g = ctx.createGain();
      g.gain.value = 0.028;
      src.connect(hp).connect(g).connect(this.musicGain);
      src.start(t);
    }
  }

  /** Motorcycle engine: call every frame while riding (speed01 = 0..1). */
  setEngine(riding: boolean, speed01: number, throttle: number) {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    if (riding && !this.engineOsc) {
      this.engineOsc = ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc2 = ctx.createOscillator();
      this.engineOsc2.type = 'square';
      this.engineFilter = ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineFilter.Q.value = 2;
      this.engineGain = ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(this.engineFilter);
      this.engineOsc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain).connect(this.master);
      this.engineOsc.start();
      this.engineOsc2.start();
    }
    if (this.engineOsc && this.engineOsc2 && this.engineGain && this.engineFilter) {
      const t = ctx.currentTime;
      const rpm = 52 + speed01 * 165 + Math.max(0, throttle) * 22;
      this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
      this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5 + 1.5, t, 0.06);
      this.engineFilter.frequency.setTargetAtTime(380 + speed01 * 1500, t, 0.1);
      this.engineGain.gain.setTargetAtTime(riding ? 0.05 + speed01 * 0.045 : 0, t, 0.12);
      if (!riding) {
        const osc = this.engineOsc;
        const osc2 = this.engineOsc2;
        window.setTimeout(() => { try { osc.stop(); osc2.stop(); } catch { /* already stopped */ } }, 600);
        this.engineOsc = null;
        this.engineOsc2 = null;
        this.engineGain = null;
        this.engineFilter = null;
      }
    }
  }

  horn() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    for (const f of [392, 494]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1800;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.09, t + 0.02);
      g.gain.setValueAtTime(0.09, t + 0.32);
      g.gain.linearRampToValueAtTime(0, t + 0.42);
      o.connect(lp).connect(g).connect(this.master);
      o.start(t);
      o.stop(t + 0.45);
    }
  }

  coin() {
    const ctx = this.ensureCtx();
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    [1318.5, 1760].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const g = ctx.createGain();
      const start = t + i * 0.07;
      g.gain.setValueAtTime(0.12, start);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      o.connect(g).connect(this.master as GainNode);
      o.start(start);
      o.stop(start + 0.4);
    });
  }
}

const BAR_SECONDS = 2.6;
// Am7 – Fmaj7 – Cmaj7 – Gadd9, warm sunset-city progression (A minor)
const CHORDS = [
  { bass: 55.0, pad: [220.0, 261.63, 329.63, 392.0], scale: [440.0, 523.25, 587.33, 659.25, 783.99] },
  { bass: 43.65, pad: [174.61, 220.0, 261.63, 329.63], scale: [349.23, 440.0, 523.25, 587.33, 659.25] },
  { bass: 65.41, pad: [196.0, 261.63, 329.63, 493.88], scale: [392.0, 523.25, 587.33, 659.25, 783.99] },
  { bass: 49.0, pad: [196.0, 246.94, 293.66, 440.0], scale: [392.0, 440.0, 587.33, 659.25, 783.99] },
];
const MELODY: (number | null)[][] = [
  [4, null, 3, null, 2, null, 3, null],
  [2, null, null, 1, null, 2, null, null],
  [3, null, 4, null, 5, null, 4, 3],
  [2, null, 1, null, 0, null, null, null],
];
