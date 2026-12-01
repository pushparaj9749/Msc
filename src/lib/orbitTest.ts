import { activeContext } from './audio';

/**
 * 8D / stereo self-test.
 *
 * Plays a short ping-pong tone straight into the speaker and measures each
 * channel separately. This answers the one question that "8D kaam nahi kar
 * raha" always boils down to: does this phone actually output two channels,
 * and is our panning alive? No network, no music file — generated on the fly.
 */
export type OrbitTestResult = {
  stereo: boolean;
  left: number;
  right: number;
  verdict: string;
};

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export async function runOrbitTest(): Promise<OrbitTestResult> {
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  const shared = activeContext();
  const owns = !shared;
  const ctx: AudioContext = shared ?? new Ctx({ latencyHint: 'interactive' });

  try {
    if (ctx.state === 'suspended') await ctx.resume();

    const t0 = ctx.currentTime + 0.12;

    /* tone: two partials so it reads clearly on tiny speakers too */
    const a = ctx.createOscillator();
    a.type = 'sine';
    a.frequency.value = 392;
    const b = ctx.createOscillator();
    b.type = 'triangle';
    b.frequency.value = 784;
    const bGain = ctx.createGain();
    bGain.gain.value = 0.35;
    b.connect(bGain);

    const mix = ctx.createGain();
    mix.gain.value = 0.5;
    a.connect(mix);
    bGain.connect(mix);

    /* envelope — pings, not a drone */
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t0);
    const PAN_STEP = 0.55;
    for (let i = 0; i < 4; i++) {
      const at = t0 + i * PAN_STEP;
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(0.16, at + 0.03);
      env.gain.linearRampToValueAtTime(0.0, at + PAN_STEP - 0.06);
    }

    const pan = ctx.createStereoPanner();
    pan.pan.setValueAtTime(-1, t0);
    pan.pan.setValueAtTime(-1, t0 + PAN_STEP - 0.03);
    pan.pan.linearRampToValueAtTime(1, t0 + PAN_STEP + 0.02);
    pan.pan.setValueAtTime(1, t0 + PAN_STEP * 2 - 0.03);
    pan.pan.linearRampToValueAtTime(-1, t0 + PAN_STEP * 2 + 0.02);
    pan.pan.setValueAtTime(-1, t0 + PAN_STEP * 3 - 0.03);
    pan.pan.linearRampToValueAtTime(1, t0 + PAN_STEP * 3 + 0.02);

    const out = ctx.createGain();
    out.gain.value = 1;

    mix.connect(env);
    env.connect(pan);
    pan.connect(out);
    out.connect(ctx.destination);

    /* per-channel metering */
    const splitter = ctx.createChannelSplitter(2);
    const anL = ctx.createAnalyser();
    const anR = ctx.createAnalyser();
    anL.fftSize = 1024;
    anR.fftSize = 1024;
    out.connect(splitter);
    splitter.connect(anL, 0);
    splitter.connect(anR, 1);
    const sinkL = ctx.createGain();
    const sinkR = ctx.createGain();
    sinkL.gain.value = 0;
    sinkR.gain.value = 0;
    anL.connect(sinkL).connect(ctx.destination);
    anR.connect(sinkR).connect(ctx.destination);

    const bufL = new Float32Array(anL.fftSize);
    const bufR = new Float32Array(anR.fftSize);
    const peak = (an: AnalyserNode, buf: Float32Array) => {
      an.getFloatTimeDomainData(buf as any);
      let m = 0;
      for (let i = 0; i < buf.length; i++) {
        const v = Math.abs(buf[i]);
        if (v > m) m = v;
      }
      return m;
    };

    a.start(t0);
    b.start(t0);
    const stopAt = t0 + PAN_STEP * 4;
    a.stop(stopAt);
    b.stop(stopAt);

    const window_ = async (leadMs: number, durMs: number, side: 'L' | 'R') => {
      await sleep(leadMs);
      const until = Date.now() + durMs;
      let m = 0;
      while (Date.now() < until) {
        m = Math.max(m, peak(side === 'L' ? anL : anR, side === 'L' ? bufL : bufR));
        await sleep(14);
      }
      return m;
    };

    // phase 1 is hard-left, phase 2 is hard-right
    const left = await window_(150, 300, 'L');
    const right = await window_(250, 300, 'R');

    await sleep(400);
    try {
      a.disconnect();
      b.disconnect();
      bGain.disconnect();
      mix.disconnect();
      env.disconnect();
      pan.disconnect();
      out.disconnect();
      splitter.disconnect();
      anL.disconnect();
      anR.disconnect();
      sinkL.disconnect();
      sinkR.disconnect();
    } catch {
      /* already gone */
    }

    const loud = Math.max(left, right);
    if (loud < 0.0015) {
      return {
        stereo: false,
        left,
        right,
        verdict: 'Aawaz hi nahi aayi — media volume ya mute check karo.',
      };
    }
    const ratio = (left + 1e-9) / (right + 1e-9);
    const stereo = ratio > 1.7 || ratio < 0.58;
    return {
      stereo,
      left,
      right,
      verdict: stereo
        ? 'Panning zinda hai ✓ (L/R alag ja rahe hain). Yeh tone kaan ke left↔right ghoomti sunai deni chahiye. Nahi sunai de to phone ka speaker mono hai — headphones/earbuds lagao, 8D turant mehsoos hoga.'
        : 'L aur R barabar aa rahe hain — panning nahi chal rahi. App ko ek baar band karke kholo; phir bhi na ho to bata dena.',
    };
  } finally {
    if (owns) {
      // give the scheduled pings time to finish before tearing the context down
      setTimeout(() => void ctx.close().catch(() => {}), 2600);
    }
  }
}
