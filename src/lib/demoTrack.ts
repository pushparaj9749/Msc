/**
 * Preset Lab — a demo track the app *generates itself*.
 *
 * Presets and 8D only mean anything when the audio runs through our Web Audio
 * graph, but YouTube streams are often not available (CORS / dead mirrors). So
 * the app renders its own 24-second music bed offline (kick, snare, hats, bass,
 * pad chords, pentatonic pluck), writes it to a WAV blob and plays it through
 * the very same deck every song uses. No internet, no files, ~200 ms to build.
 *
 * That makes "preset sun ke dekho" always possible — even in flight mode.
 */

const SR = 44100;
const BPM = 92;
const BARS = 8;
const BEATS_PER_BAR = 4;

const midi = (n: number) => 440 * Math.pow(2, (n - 69) / 12);

/** Am – F – C – G, the friendliest loop in the world. */
const CHORDS = [
  [57, 60, 64],
  [53, 57, 60],
  [48, 52, 55],
  [55, 59, 62],
];

let cached: string | null = null;

/** Render the music bed offline and hand back a same-origin blob URL. */
export async function demoUrl(): Promise<string> {
  if (cached) return cached;
  const spb = 60 / BPM;
  const total = spb * BEATS_PER_BAR * BARS + 2;
  const frames = Math.ceil(SR * total);
  const Ctx: typeof OfflineAudioContext =
    (window as any).OfflineAudioContext ?? (window as any).webkitOfflineAudioContext;
  const ctx = new Ctx(2, frames, SR);
  schedule(ctx);
  const rendered = await ctx.startRendering();
  cached = wavUrl(rendered);
  return cached;
}

/* ── scheduling (same music, kept separate from the encode step) ── */

function schedule(ctx: OfflineAudioContext) {
  const spb = 60 / BPM;
  const total = spb * BEATS_PER_BAR * BARS + 2;
  const master = ctx.createGain();
  master.gain.value = 0.72;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  master.connect(comp);
  comp.connect(ctx.destination);

  const noiseBuffer = (() => {
    const buf = ctx.createBuffer(1, Math.floor(SR * 0.4), SR);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  })();

  const kick = (t: number, gain = 1) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(130, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.9 * gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.26);
  };

  const snare = (t: number) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    src.connect(bp);
    bp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.18);
  };

  const hat = (t: number, gain = 0.26) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7600;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    src.connect(hp);
    hp.connect(g);
    g.connect(master);
    src.start(t);
    src.stop(t + 0.06);
  };

  const bassNote = (t: number, note: number, len: number) => {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = midi(note - 12);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, t);
    lp.Q.value = 6;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(lp);
    lp.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + len + 0.05);
  };

  const pad = (t: number, notes: number[], len: number) => {
    notes.forEach((n, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.value = midi(n);
      osc.detune.value = (i - 1) * 7;
      lp.type = 'lowpass';
      lp.frequency.value = 1500;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.35);
      g.gain.setValueAtTime(0.065, t + len - 0.4);
      g.gain.linearRampToValueAtTime(0.0001, t + len);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + len + 0.05);
    });
  };

  const pluck = (t: number, note: number) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = midi(note);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
    osc.connect(g);
    g.connect(master);
    osc.start(t);
    osc.stop(t + 0.36);
  };

  const scale = [69, 72, 74, 76, 79, 81, 84];

  for (let bar = 0; bar < BARS; bar++) {
    const barStart = bar * BEATS_PER_BAR * spb;
    const chord = CHORDS[bar % CHORDS.length];
    pad(barStart, chord, BEATS_PER_BAR * spb);

    for (let beat = 0; beat < BEATS_PER_BAR; beat++) {
      const t = barStart + beat * spb;
      if (beat === 0 || beat === 2) kick(t);
      if (beat === 2 && bar % 4 === 3) kick(t + spb * 0.5, 0.7);
      if (beat === 1 || beat === 3) snare(t);
      hat(t + spb * 0.5);
      if (beat % 2 === 0) hat(t, 0.15);
      if (beat === 0 || beat === 2) bassNote(t, chord[0], spb * 0.9);
      if (beat === 3) bassNote(t, chord[0] + 7, spb * 0.6);
      pluck(t + spb * 0.25, scale[(bar * BEATS_PER_BAR + beat) % scale.length]);
    }
  }

  master.gain.setValueAtTime(0.0001, 0);
  master.gain.linearRampToValueAtTime(0.72, 0.4);
  master.gain.setValueAtTime(0.72, total - 1.2);
  master.gain.linearRampToValueAtTime(0.0001, total - 0.1);
}

/* ── 16-bit PCM WAV encoder ── */

function wavUrl(buffer: AudioBuffer): string {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const bytes = frames * channels * 2;
  const arr = new ArrayBuffer(44 + bytes);
  const view = new DataView(arr);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + bytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, buffer.sampleRate, true);
  view.setUint32(28, buffer.sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, bytes, true);

  const chans: Float32Array[] = [];
  for (let c = 0; c < channels; c++) chans.push(buffer.getChannelData(c));

  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const s = Math.max(-1, Math.min(1, chans[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }

  return URL.createObjectURL(new Blob([arr], { type: 'audio/wav' }));
}
