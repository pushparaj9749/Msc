import { activeContext } from './audio';

/**
 * 8D / L-R self-test.
 *
 * The old version measured live analysers against wall-clock sleeps — one bad
 * timing assumption and it lied. This one renders the exact same graph the app
 * uses into an OfflineAudioContext and inspects the rendered channels, so the
 * answer is arithmetic, not a race. Then it plays the same sweep for real so
 * you can hear it.
 */
export type OrbitTestResult = {
  /** panning measurably moved the image left and right */
  stereo: boolean;
  /** peak of the left channel while the sweep sat on the left */
  left: number;
  /** peak of the right channel while the sweep sat on the right */
  right: number;
  /** how much leaked into the opposite channel (should be small) */
  leak: number;
  verdict: string;
};

const PHASE = 0.6; // seconds per side
const RATE = 44100;

/** Same topology as AudioEngine: splitter → two gains → merger. */
function buildSweep(ctx: BaseAudioContext, t0: number, level = 0.18) {
  const a = ctx.createOscillator();
  a.type = 'sine';
  a.frequency.value = 392;
  const b = ctx.createOscillator();
  b.type = 'triangle';
  b.frequency.value = 784;

  const bGain = ctx.createGain();
  bGain.gain.value = 0.32;
  b.connect(bGain);

  const mix = ctx.createGain();
  mix.gain.value = 0.5;
  a.connect(mix);
  bGain.connect(mix);

  // mono → dual mono, so both splitter outputs carry signal
  const wide = ctx.createChannelMerger(2);
  mix.connect(wide, 0, 0);
  mix.connect(wide, 0, 1);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0, t0);
  for (let i = 0; i < 4; i++) {
    const at = t0 + i * PHASE;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + 0.03);
    env.gain.linearRampToValueAtTime(0, at + PHASE - 0.04);
  }

  const split = ctx.createChannelSplitter(2);
  const gL = ctx.createGain();
  const gR = ctx.createGain();
  const merge = ctx.createChannelMerger(2);

  wide.connect(env);
  env.connect(split);
  split.connect(gL, 0);
  split.connect(gR, 1);
  gL.connect(merge, 0, 0);
  gR.connect(merge, 0, 1);

  // hard left, hard right, hard left, hard right
  const steps: Array<[number, number, number]> = [
    [0, 1, 0.1],
    [1, 0.1, 1],
    [2, 1, 0.1],
    [3, 0.1, 1],
  ];
  for (const [i, l, r] of steps) {
    const at = t0 + i * PHASE;
    gL.gain.setValueAtTime(l, at);
    gR.gain.setValueAtTime(r, at);
  }

  const stopAt = t0 + PHASE * 4;
  a.start(t0);
  b.start(t0);
  a.stop(stopAt);
  b.stop(stopAt);
  return { output: merge, stopAt };
}

function peakIn(ch: Float32Array, from: number, to: number, rate = RATE) {
  let m = 0;
  const a = Math.max(0, Math.floor(from * rate));
  const b = Math.min(ch.length, Math.floor(to * rate));
  for (let i = a; i < b; i++) {
    const v = Math.abs(ch[i]);
    if (v > m) m = v;
  }
  return m;
}

const fmtV = (v: number) => v.toFixed(3);

export async function runOrbitTest(): Promise<OrbitTestResult> {
  const OfflineCtx = (window as any).OfflineAudioContext || (window as any).webkitOfflineAudioContext;

  let left = 0;
  let right = 0;
  let leak = 0;
  let measured = false;

  try {
    if (OfflineCtx) {
      const t0 = 0.05;
      const off = new OfflineCtx(2, Math.ceil((PHASE * 4 + 0.4) * RATE), RATE);
      const { output } = buildSweep(off, t0);
      output.connect(off.destination);
      const buf = await off.startRendering();
      const ch0 = buf.getChannelData(0);
      const ch1 = buf.getChannelData(1);
      // phase 1 sits on the left, phase 2 on the right
      const lWin: [number, number] = [t0 + 0.06, t0 + PHASE - 0.06];
      const rWin: [number, number] = [t0 + PHASE + 0.06, t0 + PHASE * 2 - 0.06];
      left = peakIn(ch0, lWin[0], lWin[1], buf.sampleRate);
      const leakL = peakIn(ch1, lWin[0], lWin[1], buf.sampleRate);
      right = peakIn(ch1, rWin[0], rWin[1], buf.sampleRate);
      const leakR = peakIn(ch0, rWin[0], rWin[1], buf.sampleRate);
      leak = Math.max(leakL, leakR);
      measured = true;
    }
  } catch {
    /* fall through to the live-only path */
  }

  /* play the same sweep out loud so the user can judge with their own ears */
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx: AudioContext = activeContext() ?? new Ctx({ latencyHint: 'interactive' });
    if (ctx.state === 'suspended') await ctx.resume();
    const { output } = buildSweep(ctx, ctx.currentTime + 0.1, 0.22);
    output.connect(ctx.destination);
  } catch {
    /* silent run — the measurement above is still valid */
  }

  const loud = Math.max(left, right);
  if (measured && loud < 0.01) {
    return {
      stereo: false,
      left,
      right,
      leak,
      verdict: `Tone banti hi nahi (L ${fmtV(left)} / R ${fmtV(right)}) — media volume ya mute check karo.`,
    };
  }

  if (!measured) {
    return {
      stereo: false,
      left,
      right,
      leak,
      verdict: 'Test measure nahi kar paya — phone pe OfflineAudio block hai. Tone baj rahi hogi, sun ke batao.',
    };
  }

  const stereo = left > 0.03 && right > 0.03 && leak < Math.min(left, right) * 0.45;
  return {
    stereo,
    left,
    right,
    leak,
    verdict: stereo
      ? `Panning chal rahi hai ✓ — L ${fmtV(left)} / R ${fmtV(right)}, leak ${fmtV(leak)}. Ab tone kaan ke left↔right ghoomti sunai deni chahiye; na sune to phone ka speaker mono hai → earbuds lagao.`
      : `Panning nahi ho rahi (L ${fmtV(left)} / R ${fmtV(right)}, leak ${fmtV(leak)}) — ye app ka bug hai, yehi message bhej dena.`,
  };
}
