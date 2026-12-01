import type { Preset } from './presets';
import { NEUTRAL } from './presets';

/**
 * AudioEngine — one <audio> element routed through a Web Audio graph.
 *
 *   source ─┬─ bassShelf → eqLow → eqMid → eqHigh → panner ─┬─ dry ─┐
 *           │                                               └─ conv ─ wet ─┤
 *           └──────────────── bypass ──────────────────────────────────────┤
 *                                            volume → analyser → speakers
 *
 * Chrome/Safari only allow Web Audio to output sound when the stream is CORS-clean.
 * If a proxy serves the audio without CORS headers we fall back to "safe" mode
 * (direct playback, DSP off) so the music never dies silently.
 */
export class AudioEngine {
  el: HTMLAudioElement;
  ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;
  private bass!: BiquadFilterNode;
  private low!: BiquadFilterNode;
  private mid!: BiquadFilterNode;
  private high!: BiquadFilterNode;
  private panner!: PannerNode;
  private dry!: GainNode;
  private convolver!: ConvolverNode;
  private wet!: GainNode;
  private master!: GainNode;
  private bypass!: GainNode;
  private volumeNode!: GainNode;
  analyser: AnalyserNode | null = null;
  private freq: Uint8Array = new Uint8Array(0);

  private orbitPhase = 0;
  private orbitTarget = 0;
  private orbitRaf = 0;
  private preset: Preset = NEUTRAL;
  mode: 'studio' | 'safe' = 'studio';

  constructor() {
    this.el = new Audio();
    this.el.crossOrigin = 'anonymous';
    this.el.preload = 'auto';
    this.el.volume = 1;
  }

  /** Must be called from a user gesture (the "audio unlock" tap). */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = new Ctx({ latencyHint: 'interactive' });
    this.ctx = ctx;

    this.source = ctx.createMediaElementSource(this.el);

    this.bass = ctx.createBiquadFilter();
    this.bass.type = 'lowshelf';
    this.bass.frequency.value = 90;

    this.low = ctx.createBiquadFilter();
    this.low.type = 'lowshelf';
    this.low.frequency.value = 200;

    this.mid = ctx.createBiquadFilter();
    this.mid.type = 'peaking';
    this.mid.frequency.value = 1100;
    this.mid.Q.value = 0.9;

    this.high = ctx.createBiquadFilter();
    this.high.type = 'highshelf';
    this.high.frequency.value = 4200;

    this.panner = ctx.createPanner();
    this.panner.panningModel = 'HRTF';
    this.panner.distanceModel = 'inverse';
    this.panner.refDistance = 1;
    this.panner.rolloffFactor = 0.6;

    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.makeImpulse(2.4, 2.6);

    this.wet = ctx.createGain();
    this.wet.gain.value = 0;
    this.dry = ctx.createGain();
    this.dry.gain.value = 1;

    this.master = ctx.createGain();
    this.bypass = ctx.createGain();
    this.bypass.gain.value = 0;
    this.volumeNode = ctx.createGain();
    this.volumeNode.gain.value = 0.8;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freq = new Uint8Array(this.analyser.frequencyBinCount);

    // DSP chain
    this.source.connect(this.bass);
    this.bass.connect(this.low);
    this.low.connect(this.mid);
    this.mid.connect(this.high);
    this.high.connect(this.panner);

    this.panner.connect(this.dry);
    this.dry.connect(this.master);
    this.panner.connect(this.convolver);
    this.convolver.connect(this.wet);
    this.wet.connect(this.master);

    // bypass path (safe mode)
    this.source.connect(this.bypass);
    this.bypass.connect(this.volumeNode);

    this.master.connect(this.volumeNode);
    this.volumeNode.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    this.apply(this.preset);
  }

  private makeImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }

  /** Switch between studio (DSP) and safe (plain) routing. */
  setMode(mode: 'studio' | 'safe') {
    this.mode = mode;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const studio = mode === 'studio';
    this.master.gain.setTargetAtTime(studio ? 1 : 0, now, 0.05);
    this.bypass.gain.setTargetAtTime(studio ? 0 : 1, now, 0.05);
  }

  apply(preset: Preset) {
    this.preset = preset;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const ramp = (param: AudioParam, v: number, s = 0.12) =>
      param.setTargetAtTime(v, t, s);

    ramp(this.bass.gain, preset.bass);
    ramp(this.low.gain, preset.low);
    ramp(this.mid.gain, preset.mid);
    ramp(this.high.gain, preset.high);
    ramp(this.wet.gain, Math.max(0, Math.min(1, preset.wet)));
    ramp(this.dry.gain, 1 - preset.wet * 0.35);

    this.el.playbackRate = preset.rate;
    this.orbitTarget = preset.orbit;

    if (preset.orbit > 0.02) this.startOrbit();
    else this.stopOrbit();
  }

  private startOrbit() {
    if (this.orbitRaf) return;
    const tick = () => {
      if (!this.ctx || !this.panner) return;
      this.orbitPhase += 0.0065 + this.orbitTarget * 0.006;
      const r = 2.2;
      const x = Math.sin(this.orbitPhase) * r * this.orbitTarget;
      const z = Math.cos(this.orbitPhase) * r * this.orbitTarget;
      const y = Math.sin(this.orbitPhase * 0.5) * 0.4;
      const now = this.ctx.currentTime;
      this.panner.positionX.setTargetAtTime(x, now, 0.08);
      this.panner.positionY.setTargetAtTime(y, now, 0.1);
      this.panner.positionZ.setTargetAtTime(z, now, 0.08);
      this.orbitRaf = requestAnimationFrame(tick);
    };
    this.orbitRaf = requestAnimationFrame(tick);
  }

  private stopOrbit() {
    if (this.orbitRaf) cancelAnimationFrame(this.orbitRaf);
    this.orbitRaf = 0;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.panner.positionX.setTargetAtTime(0, now, 0.2);
    this.panner.positionZ.setTargetAtTime(0, now, 0.2);
  }

  setVolume(v: number) {
    // deck may not have been initialised yet (it only wakes up for a crossfade)
    if (!this.ctx || !this.volumeNode) return;
    const clamped = Math.max(0, Math.min(1, v));
    this.volumeNode.gain.setTargetAtTime(clamped * clamped, this.ctx.currentTime, 0.05);
  }

  async load(url: string) {
    this.el.src = url;
    this.el.load();
  }

  async play() {
    if (this.ctx?.state === 'suspended') await this.ctx.resume();
    await this.el.play();
  }

  pause() {
    this.el.pause();
  }

  seek(sec: number) {
    try {
      this.el.currentTime = sec;
    } catch {
      /* not seekable yet */
    }
  }

  /** Bass / mid / treble levels (0–1) for beat-synced visuals. */
  levels(): { bass: number; low: number; mid: number; treble: number; level: number } | null {
    if (!this.analyser) return null;
    this.analyser.getByteFrequencyData(this.freq as any);
    const n = this.freq.length;
    const band = (a: number, b: number) => {
      const hi = Math.min(n, Math.max(b, a + 1));
      let sum = 0;
      for (let i = a; i < hi; i++) sum += this.freq[i];
      return sum / ((hi - a) * 255);
    };
    return {
      bass: band(0, Math.floor(n * 0.07)),
      low: band(Math.floor(n * 0.07), Math.floor(n * 0.2)),
      mid: band(Math.floor(n * 0.2), Math.floor(n * 0.55)),
      treble: band(Math.floor(n * 0.55), n),
      level: band(0, n),
    };
  }

  /** Normalised frequency bins for the visualizer. */
  spectrum(n = 64): number[] {
    if (!this.analyser) return new Array(n).fill(0);
    this.analyser.getByteFrequencyData(this.freq as any);
    const out: number[] = [];
    const step = Math.floor(this.freq.length / n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let j = 0; j < step; j++) sum += this.freq[i * step + j];
      out.push(sum / step / 255);
    }
    return out;
  }

  get currentTime() {
    return this.el.currentTime || 0;
  }
  get duration() {
    return Number.isFinite(this.el.duration) ? this.el.duration : 0;
  }
}

export const engine = new AudioEngine();

/* ────────────────────────────────────────────────────────────
   Dual-deck support: real crossfade needs two players, so deck B
   lives alongside the main engine. Both run in their own context.
   ──────────────────────────────────────────────────────────── */
export const deckB = new AudioEngine();

let active: 'a' | 'b' = 'a';

export function activeDeck(): AudioEngine {
  return active === 'a' ? engine : deckB;
}

export function idleDeck(): AudioEngine {
  return active === 'a' ? deckB : engine;
}

export function activateDeck(which: 'a' | 'b') {
  active = which;
}

export function activeDeckName(): 'a' | 'b' {
  return active;
}

export function bothDecks(): AudioEngine[] {
  return [engine, deckB];
}

export function setAllVolumes(v: number) {
  bothDecks().forEach((d) => d.setVolume(v));
}

export function setAllModes(m: 'studio' | 'safe') {
  bothDecks().forEach((d) => d.setMode(m));
}

export function activeSpectrum(n: number): number[] {
  return activeDeck().spectrum(n);
}

export function activeLevels() {
  return activeDeck().levels();
}

export function activeContext(): AudioContext | null {
  return activeDeck().ctx ?? engine.ctx ?? deckB.ctx;
}
