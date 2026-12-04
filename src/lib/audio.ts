import type { Preset } from './presets';
import { NEUTRAL } from './presets';

/**
 * AudioEngine — one <audio> element routed through a real mastering chain.
 *
 *  source → trim → rumble-cut
 *         → sub(55) → bass(110) → low(260) → mid(1.1k) → high(3.8k) → air(11k)
 *         → drive(saturation)  → width(mid/side)  → orbit(HRTF 8D)
 *         → [dry | pre-delay → convolver → damping] → glue compressor
 *         → master trim → volume → analyser → speakers
 *
 * Everything is continuous: a preset is a set of numbers, the graph never
 * gets rebuilt, so switching presets is a 120 ms parameter glide — no clicks.
 */

/** dB → linear gain. */
const db = (v: number) => Math.pow(10, v / 20);
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

export class AudioEngine {
  el: HTMLAudioElement;
  ctx: AudioContext | null = null;
  private source: MediaElementAudioSourceNode | null = null;

  /* tone stack */
  private trim!: GainNode;
  private rumble!: BiquadFilterNode;
  private fSub!: BiquadFilterNode;
  private fBass!: BiquadFilterNode;
  private fLow!: BiquadFilterNode;
  private fMid!: BiquadFilterNode;
  private fHigh!: BiquadFilterNode;
  private fAir!: BiquadFilterNode;

  /* saturation */
  private drivePre!: GainNode;
  private shaper!: WaveShaperNode;
  private drivePost!: GainNode;

  /* stereo width (mid/side) */
  private splitter!: ChannelSplitterNode;
  private midSum!: GainNode;
  private sideSum!: GainNode;
  private sideWidth!: GainNode;
  private sideInv!: GainNode;
  private merger!: ChannelMergerNode;

  /* 8D orbit — HRTF depth + a hard auto-pan so the movement is impossible to miss */
  private panner!: PannerNode;
  private orbitWet!: GainNode;
  private orbitDry!: GainNode;
  private orbitBus!: GainNode;
  /* manual L/R balance — no StereoPannerNode, because some WebViews ignore it */
  private panSplit!: ChannelSplitterNode;
  private panL!: GainNode;
  private panR!: GainNode;
  private delayL!: DelayNode;
  private delayR!: DelayNode;
  private panMerge!: ChannelMergerNode;

  /* reverb */
  private rxIn!: GainNode;
  private preDelay!: DelayNode;
  private convolver!: ConvolverNode;
  private damp!: BiquadFilterNode;
  private rxWet!: GainNode;
  private rxDry!: GainNode;

  /* glue + output */
  private glue!: DynamicsCompressorNode;
  private master!: GainNode;
  private bypass!: GainNode;
  private volumeNode!: GainNode;
  analyser: AnalyserNode | null = null;
  private freq: Uint8Array = new Uint8Array(0);
  /* per-channel metering (L / R separately, for the 8D meter) */
  private meterSplit!: ChannelSplitterNode;
  private meterL!: AnalyserNode;
  private meterR!: AnalyserNode;
  private meterBuf = new Float32Array(0);

  private orbitPhase = 0;
  private orbitTarget = 0;
  private orbitRaf = 0;

  private preset: Preset = NEUTRAL;
  /** 0…1.6 — global "preset strength" the user can dial. */
  intensity = 1;
  private targetVolume = 0.8;
  /** headroom gain the current preset needs (kept across A/B toggles) */
  private headroom = 1;
  private impulses = new Map<number, AudioBuffer>();
  /** real recorded-style spaces shipped in the APK (public/audio/ir) */
  private realIR: Array<AudioBuffer | undefined> = [];
  private irRequested = false;
  private curves = new Map<number, Float32Array>();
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

    const biq = (
      type: BiquadFilterType,
      freq: number,
      gain = 0,
      q = 0.707,
    ): BiquadFilterNode => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.gain.value = gain;
      f.Q.value = q;
      return f;
    };

    this.trim = ctx.createGain();
    this.trim.gain.value = 0.92;
    this.rumble = biq('highpass', 30);
    this.fSub = biq('lowshelf', 55);
    this.fBass = biq('lowshelf', 110);
    this.fLow = biq('peaking', 260, 0, 0.8);
    this.fMid = biq('peaking', 1100, 0, 1.0);
    this.fHigh = biq('peaking', 3800, 0, 0.9);
    this.fAir = biq('highshelf', 11000);

    this.drivePre = ctx.createGain();
    this.shaper = ctx.createWaveShaper();
    this.shaper.oversample = '2x';
    this.shaper.curve = this.curveFor(0) as any;
    this.drivePost = ctx.createGain();

    /* mid/side matrix — real stereo widening without a plugin */
    this.splitter = ctx.createChannelSplitter(2);
    this.midSum = ctx.createGain();
    this.sideSum = ctx.createGain();
    this.sideWidth = ctx.createGain();
    this.sideInv = ctx.createGain();
    this.sideInv.gain.value = -1;
    this.merger = ctx.createChannelMerger(2);

    this.splitter.connect(this.midSum, 0);
    this.splitter.connect(this.midSum, 1);
    this.midSum.gain.value = 0.5; // → (L+R)/2
    // side = (L−R)/2, built from a +0.5 and a −0.5 tap
    const sideR = ctx.createGain();
    sideR.gain.value = -0.5;
    this.splitter.connect(sideR, 1);
    sideR.connect(this.sideSum);
    const sideL = ctx.createGain();
    sideL.gain.value = 0.5;
    this.splitter.connect(sideL, 0);
    sideL.connect(this.sideSum);

    this.sideSum.connect(this.sideWidth);
    this.midSum.connect(this.merger, 0, 0);
    this.midSum.connect(this.merger, 0, 1);
    this.sideWidth.connect(this.merger, 0, 0);
    this.sideWidth.connect(this.sideInv);
    this.sideInv.connect(this.merger, 0, 1);

    /* orbit panner */
    this.panner = ctx.createPanner();
    this.panner.panningModel = 'HRTF';
    this.panner.distanceModel = 'inverse';
    this.panner.refDistance = 1;
    this.panner.rolloffFactor = 0.5;
    this.orbitWet = ctx.createGain();
    this.orbitWet.gain.value = 0;
    this.orbitDry = ctx.createGain();
    this.orbitDry.gain.value = 1;
    this.orbitBus = ctx.createGain();
    this.panSplit = ctx.createChannelSplitter(2);
    this.panL = ctx.createGain();
    this.panR = ctx.createGain();
    this.panMerge = ctx.createChannelMerger(2);
    this.panL.gain.value = 1;
    this.panR.gain.value = 1;
    this.delayL = ctx.createDelay(0.06);
    this.delayR = ctx.createDelay(0.06);
    this.delayL.delayTime.value = 0;
    this.delayR.delayTime.value = 0;
    this.panSplit.connect(this.panL, 0);
    this.panSplit.connect(this.panR, 1);
    this.panL.connect(this.delayL);
    this.panR.connect(this.delayR);
    this.delayL.connect(this.panMerge, 0, 0);
    this.delayR.connect(this.panMerge, 0, 1);

    /* reverb */
    this.preDelay = ctx.createDelay(0.2);
    this.preDelay.delayTime.value = 0.02;
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.impulseFor(0.35);
    this.damp = biq('lowpass', 7500, 0, 0.4);
    this.rxWet = ctx.createGain();
    this.rxWet.gain.value = 0;
    this.rxDry = ctx.createGain();
    this.rxDry.gain.value = 1;

    this.glue = ctx.createDynamicsCompressor();
    this.glue.threshold.value = -10;
    this.glue.knee.value = 8;
    this.glue.ratio.value = 1.4;
    this.glue.attack.value = 0.005;
    this.glue.release.value = 0.18;

    this.master = ctx.createGain();
    this.bypass = ctx.createGain();
    this.bypass.gain.value = this.mode === 'safe' ? 1 : 0;
    this.master.gain.value = this.mode === 'safe' ? 0 : 1;
    this.volumeNode = ctx.createGain();
    this.volumeNode.gain.value = Math.pow(this.targetVolume, 1.5);

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 512;
    this.analyser.smoothingTimeConstant = 0.82;
    this.freq = new Uint8Array(this.analyser.frequencyBinCount);

    /* wire the tone stack */
    this.source.connect(this.trim);
    this.trim.connect(this.rumble);
    this.rumble.connect(this.fSub);
    this.fSub.connect(this.fBass);
    this.fBass.connect(this.fLow);
    this.fLow.connect(this.fMid);
    this.fMid.connect(this.fHigh);
    this.fHigh.connect(this.fAir);
    this.fAir.connect(this.drivePre);
    this.drivePre.connect(this.shaper);
    this.shaper.connect(this.drivePost);
    this.drivePost.connect(this.splitter);

    /* dry / orbit → reverb bus */
    this.merger.connect(this.orbitDry);
    this.merger.connect(this.panner);
    this.panner.connect(this.orbitWet);
    this.orbitDry.connect(this.orbitBus);
    this.orbitWet.connect(this.orbitBus);
    this.orbitBus.connect(this.panSplit);
    const panOut = this.panMerge;
    this.rxIn = ctx.createGain();
    this.rxIn.gain.value = 0.9;
    panOut.connect(this.rxDry);
    panOut.connect(this.rxIn);

    this.rxIn.connect(this.preDelay);
    this.preDelay.connect(this.convolver);
    this.convolver.connect(this.damp);
    this.damp.connect(this.rxWet);
    this.rxWet.connect(this.glue);
    this.rxDry.connect(this.glue);

    this.glue.connect(this.master);
    this.master.connect(this.volumeNode);

    /* safe-mode bypass */
    this.source.connect(this.bypass);
    this.bypass.connect(this.volumeNode);

    this.volumeNode.connect(this.analyser);
    this.analyser.connect(ctx.destination);

    /* L/R meters for the 8D visual proof */
    this.meterSplit = ctx.createChannelSplitter(2);
    this.meterL = ctx.createAnalyser();
    this.meterR = ctx.createAnalyser();
    this.meterL.fftSize = 256;
    this.meterR.fftSize = 256;
    this.meterBuf = new Float32Array(this.meterL.fftSize);
    this.volumeNode.connect(this.meterSplit);
    this.meterSplit.connect(this.meterL, 0);
    this.meterSplit.connect(this.meterR, 1);
    const meterSink = ctx.createGain();
    meterSink.gain.value = 0;
    this.meterL.connect(meterSink);
    this.meterR.connect(meterSink);
    meterSink.connect(ctx.destination);

    this.apply(this.preset, this.intensity);
    void this.preloadIRs();
  }


  /* ── generated tables ─────────────────────────────────────── */

  private curveFor(amount: number): Float32Array {
    const key = Math.round(clamp(amount, 0, 1) * 20) / 20;
    const hit = this.curves.get(key);
    if (hit) return hit;
    const n = 2048;
    const c = new Float32Array(n);
    if (key < 0.025) {
      for (let i = 0; i < n; i++) c[i] = (i / (n - 1)) * 2 - 1; // pure wire
    } else {
      const k = 1 + key * 9;
      const norm = Math.tanh(k);
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * 2 - 1;
        const shaped = Math.tanh(k * x) / norm;
        c[i] = x * (1 - key * 0.25) + shaped * (key * 1.25); // blend keeps body
      }
    }
    this.curves.set(key, c);
    return c;
  }

  /** Nearest real space: room 1.1 s → cave 4.6 s. */
  private static IR_SIZES = [0.1, 0.3, 0.55, 0.78, 1];
  private static IR_NAMES = ['room', 'studio', 'hall', 'cathedral', 'cave'];

  private async preloadIRs() {
    if (this.irRequested || !this.ctx) return;
    this.irRequested = true;
    const ctx = this.ctx;
    const base = (import.meta as any).env?.BASE_URL ?? './';
    await Promise.all(
      AudioEngine.IR_NAMES.map(async (name, i) => {
        try {
          const res = await fetch(`${base}audio/ir/${name}.wav`);
          if (!res.ok) return;
          const raw = await res.arrayBuffer();
          this.realIR[i] = await ctx.decodeAudioData(raw);
        } catch {
          /* keep the generated impulse for this slot */
        }
      }),
    );
    if (this.realIR.some(Boolean)) this.apply(this.preset, this.intensity);
  }

  private impulseFor(size: number): AudioBuffer {
    const ctx = this.ctx!;
    const s = clamp(size, 0, 1);
    // a real space always beats a synthesised one
    let best = 0;
    let bestDist = Infinity;
    AudioEngine.IR_SIZES.forEach((v, i) => {
      const d = Math.abs(v - s);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    const real = this.realIR[best];
    if (real) return real;
    const key = Math.round(s * 10) / 10;
    const hit = this.impulses.get(key);
    if (hit) return hit;

    const rate = ctx.sampleRate;
    const seconds = 0.4 + key * 2.6;
    const decay = 2.6 - key * 0.9;
    const pre = Math.floor(rate * (0.006 + key * 0.03));
    const len = Math.floor(rate * seconds) + pre;
    const buf = ctx.createBuffer(2, len, rate);
    const lpK = 0.42 - key * 0.26; // big rooms are darker

    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = pre; i < len; i++) {
        const t = (i - pre) / Math.max(1, len - pre);
        const noise = Math.random() * 2 - 1;
        lp += lpK * (noise - lp);
        data[i] = lp * Math.pow(1 - t, decay);
      }
      // early reflections make the space feel real instead of "washy"
      for (let r = 0; r < 6; r++) {
        const at = pre + Math.floor(rate * (0.003 + r * 0.0061 + Math.random() * 0.004));
        if (at < len) data[at] += (0.5 / (r + 1.6)) * (Math.random() < 0.5 ? -1 : 1);
      }
    }
    this.impulses.set(key, buf);
    // keep memory small on a phone: 6 IRs is plenty (≈7 MB worst case)
    if (this.impulses.size > 6) {
      const oldest = this.impulses.keys().next().value;
      if (oldest !== undefined) this.impulses.delete(oldest);
    }
    return buf;
  }

  /* ── public API ───────────────────────────────────────────── */

  /** Switch between studio (DSP) and safe (plain) routing. */
  setMode(mode: 'studio' | 'safe') {
    this.mode = mode;
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const studio = mode === 'studio';
    this.master.gain.setTargetAtTime(studio ? this.headroom : 0, now, 0.04);
    this.bypass.gain.setTargetAtTime(studio ? 0 : 1, now, 0.04);
  }

  /**
   * Apply a preset. `intensity` (0…1.6) scales every amount around the
   * neutral setting, so 0 = untouched audio and 1.6 = exaggerated.
   */
  apply(preset: Preset, intensity: number = this.intensity) {
    this.preset = preset;
    const k = clamp(intensity, 0, 1.6);
    this.intensity = k;
    if (!this.ctx) return;

    const t = this.ctx.currentTime;
    const ramp = (param: AudioParam, v: number, s = 0.09) => param.setTargetAtTime(v, t, s);
    const eq = (v: number) => clamp(v * k, -24, 24);

    ramp(this.fSub.gain, eq(preset.sub));
    ramp(this.fBass.gain, eq(preset.bass));
    ramp(this.fLow.gain, eq(preset.low));
    ramp(this.fMid.gain, eq(preset.mid));
    ramp(this.fHigh.gain, eq(preset.high));
    ramp(this.fAir.gain, eq(preset.air) * 1.1);

    /* saturation */
    const drive = clamp(preset.drive * k, 0, 1);
    this.shaper.curve = this.curveFor(drive) as any;
    ramp(this.drivePre.gain, 1 + drive * 2.2, 0.1);
    ramp(this.drivePost.gain, 1 / (1 + drive * 1.85), 0.1);

    /* stereo width */
    const width = clamp(1 + (preset.width - 1) * clamp(k, 0.4, 1.4), 0, 1.8);
    ramp(this.sideWidth.gain, width, 0.12);

    /* 8D orbit — orbit is a switch + speed/radius, never a 50/50 mix
       (mixing a HRTF path with dry audio would comb-filter the sound) */
    this.orbitTarget = clamp(preset.orbit * (0.45 + k * 0.55), 0, 1);
    const orbitOn = this.orbitTarget > 0.03;
    // IMPORTANT: the HRTF path is mono, so it can never be the main signal —
    // it only adds depth on top of the full stereo dry path. That keeps the
    // balance sweep honest (a mono-collapsed signal barely moves).
    ramp(this.orbitWet.gain, orbitOn ? 0.45 * this.orbitTarget : 0, 0.1);
    ramp(this.orbitDry.gain, 1, 0.1);
    if (orbitOn) this.startOrbit();
    else this.stopOrbit();

    /* reverb */
    const wet = clamp(preset.wet * k, 0, 0.95);
    const room = clamp(preset.room * (0.5 + k * 0.5), 0, 1);
    if (wet > 0.01) {
      const buf = this.impulseFor(room);
      if (this.convolver.buffer !== buf) this.convolver.buffer = buf;
    }
    ramp(this.rxWet.gain, wet * 0.95, 0.14);
    ramp(this.rxDry.gain, 1 - wet * 0.28, 0.14);
    ramp(this.preDelay.delayTime, 0.01 + room * 0.035, 0.15);
    ramp(this.damp.frequency, 9500 - room * 4200, 0.15);

    /* glue compressor = punch + loudness without clipping */
    const comp = clamp(preset.comp * k, 0, 1);
    ramp(this.glue.threshold, -8 - comp * 18, 0.1);
    ramp(this.glue.ratio, 1 + comp * 5, 0.1);
    ramp(this.glue.knee, 4 + comp * 20, 0.1);
    ramp(this.glue.attack, 0.003 + comp * 0.012, 0.1);
    ramp(this.glue.release, 0.1 + comp * 0.28, 0.1);

    /* headroom: loud bass presets get pulled back so nothing clips */
    const boost =
      Math.max(0, preset.sub * k) + Math.max(0, preset.bass * k) * 0.8 +
      Math.max(0, preset.low * k) * 0.3 + Math.max(0, preset.air * k) * 0.2 +
      // hard-panning a stereo source sums energy into one ear, so duck a little
      (this.orbitTarget > 0.03 ? 8 * this.orbitTarget : 0);
    const cut = Math.max(0, -preset.mid * k) * 0.15 + Math.max(0, -preset.low * k) * 0.15;
    this.headroom = clamp(1 / (1 + (boost - cut) * 0.021), 0.45, 1.1);
    ramp(this.master.gain, this.mode === 'safe' ? 0 : this.headroom, 0.12);

    /* speed (pitch follows, that is the point of slowed / nightcore) */
    const rate = clamp(preset.rate, 0.5, 2);
    if (Math.abs(this.el.playbackRate - rate) > 0.001) this.el.playbackRate = rate;
  }

  private startOrbit() {
    if (this.orbitRaf) return;
    let last = 0;
    const tick = (ts?: number) => {
      if (!this.ctx) return;
      const now = typeof ts === 'number' ? ts : Date.now();
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.016;
      last = now;
      // time-based, so a 120 Hz screen spins at exactly the same speed as a 60 Hz one.
      // ~4.2 s per full circle at 100 % — the classic 8D tempo.
      this.orbitPhase += dt * (0.5 + this.orbitTarget * 1.0);

      const swing = Math.sin(this.orbitPhase);
      // stage 1 — HRTF: small radius keeps the level steady, gives the
      // "behind the head" shading that a plain pan cannot do
      const r = 0.9 + this.orbitTarget * 0.9;
      this.movePanner(swing * r, Math.sin(this.orbitPhase * 0.5) * 0.35, Math.cos(this.orbitPhase) * r, 0.05);

      // stage 2 — hard L/R balance + Haas delay on the trailing ear. The delay
      // is what makes it feel like the sound is *behind* your ear instead of
      // just quieter on one side.
      this.setBalance(swing * this.orbitTarget, 0.05, true);
      this.orbitRaf = requestAnimationFrame(tick);
    };
    this.orbitRaf = requestAnimationFrame(tick);
  }

  private stopOrbit() {
    if (this.orbitRaf) cancelAnimationFrame(this.orbitRaf);
    this.orbitRaf = 0;
    if (!this.ctx) return;
    this.movePanner(0, 0, 0, 0.2);
    this.setBalance(0, 0.12);
  }

  /**
   * `p` −1 = sirf baayan, +1 = sirf daayan. The quiet side is never fully
   * muted (0.1 floor) so the sound keeps its body instead of hard-cutting.
   */
  private setBalance(p: number, smooth: number, haas = false) {
    if (!this.ctx || !this.panL) return;
    const v = clamp(p, -1, 1);
    // the quiet ear drops almost to nothing (that is what makes 8D 8D)
    const floor = 0.02;
    const gl = floor + (1 - floor) * (1 - Math.max(0, v));
    const gr = floor + (1 - floor) * (1 + Math.min(0, v));
    // Haas: delay the ear we are moving away from by up to 28 ms
    const lag = haas ? Math.abs(v) * 0.028 : 0;
    const now = this.ctx.currentTime;
    try {
      this.panL.gain.setTargetAtTime(gl, now, smooth);
      this.panR.gain.setTargetAtTime(gr, now, smooth);
      this.delayL.delayTime.setTargetAtTime(v > 0 ? lag : 0, now, smooth);
      this.delayR.delayTime.setTargetAtTime(v < 0 ? lag : 0, now, smooth);
    } catch {
      this.panL.gain.value = gl;
      this.panR.gain.value = gr;
    }
  }

  /** positionX/Y/Z are AudioParams on new engines, plain methods on old ones. */
  private movePanner(x: number, y: number, z: number, smooth: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const p = this.panner as any;
    try {
      if (p.positionX) {
        p.positionX.setTargetAtTime(x, now, smooth);
        p.positionY.setTargetAtTime(y, now, smooth);
        p.positionZ.setTargetAtTime(z, now, smooth);
      } else if (typeof p.setPosition === 'function') {
        p.setPosition(x, y, z);
      }
    } catch {
      /* engine without 3D audio — orbit simply stays centred */
    }
  }

  setVolume(v: number) {
    this.targetVolume = clamp(v, 0, 1);
    // deck may not have been initialised yet (it only wakes up for a crossfade)
    if (!this.ctx || !this.volumeNode) return;
    this.volumeNode.gain.setTargetAtTime(Math.pow(this.targetVolume, 1.5), this.ctx.currentTime, 0.05);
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

  /** Peak level of each channel, 0…1 — used by the 8D meter. */
  stereo(): { l: number; r: number } {
    if (!this.meterL || !this.meterR) return { l: 0, r: 0 };
    const peak = (an: AnalyserNode) => {
      an.getFloatTimeDomainData(this.meterBuf as any);
      let m = 0;
      for (let i = 0; i < this.meterBuf.length; i++) {
        const v = Math.abs(this.meterBuf[i]);
        if (v > m) m = v;
      }
      return Math.min(1, m * 1.6);
    };
    return { l: peak(this.meterL), r: peak(this.meterR) };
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

/** Apply a preset (with strength) to both decks at once. */
export function setAllPresets(preset: Preset, intensity: number) {
  bothDecks().forEach((d) => d.apply(preset, intensity));
}

export function activeSpectrum(n: number): number[] {
  return activeDeck().spectrum(n);
}

export function activeLevels() {
  return activeDeck().levels();
}

export function activeStereo() {
  return activeDeck().stereo();
}

export function activeContext(): AudioContext | null {
  return activeDeck().ctx ?? engine.ctx ?? deckB.ctx;
}
