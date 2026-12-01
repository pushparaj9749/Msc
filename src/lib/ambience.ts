/**
 * Ambience Mixer — every layer is generated from noise, so it costs 0 KB of assets.
 */
type LayerKey = 'rain' | 'cafe' | 'fire' | 'ocean' | 'train';

export const AMBIENCE_LAYERS: Array<{ key: LayerKey; name: string; icon: string }> = [
  { key: 'rain', name: 'Rain', icon: 'cloudRain' },
  { key: 'cafe', name: 'Café', icon: 'users' },
  { key: 'fire', name: 'Fireplace', icon: 'flame' },
  { key: 'ocean', name: 'Ocean', icon: 'wave' },
  { key: 'train', name: 'Train', icon: 'car' },
];

export class Ambience {
  private ctx: AudioContext | null = null;
  private nodes = new Map<LayerKey, { gain: GainNode; stop: () => void }>();

  constructor(private contextProvider: () => AudioContext | null) {}

  private getCtx(): AudioContext {
    if (this.ctx) return this.ctx;
    const shared = this.contextProvider();
    this.ctx = shared ?? new (window.AudioContext || (window as any).webkitAudioContext)();
    return this.ctx;
  }

  private noiseBuffer(ctx: AudioContext, seconds = 3, brown = false): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      if (brown) {
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      } else {
        data[i] = white;
      }
    }
    return buf;
  }

  private build(key: LayerKey): { gain: GainNode; stop: () => void } {
    const ctx = this.getCtx();
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 3.2, key !== 'rain' && key !== 'cafe');
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    let crackleTimer = 0;

    switch (key) {
      case 'rain':
        filter.type = 'bandpass';
        filter.frequency.value = 2600;
        filter.Q.value = 0.55;
        lfo.frequency.value = 0.08;
        lfoGain.gain.value = 500;
        break;
      case 'cafe':
        filter.type = 'lowpass';
        filter.frequency.value = 900;
        filter.Q.value = 0.4;
        lfo.frequency.value = 0.12;
        lfoGain.gain.value = 220;
        break;
      case 'fire':
        filter.type = 'lowpass';
        filter.frequency.value = 640;
        filter.Q.value = 0.8;
        lfo.frequency.value = 0.3;
        lfoGain.gain.value = 180;
        break;
      case 'ocean':
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        filter.Q.value = 0.5;
        lfo.frequency.value = 0.07;
        lfoGain.gain.value = 260;
        break;
      case 'train':
        filter.type = 'lowpass';
        filter.frequency.value = 220;
        filter.Q.value = 0.9;
        lfo.frequency.value = 0.05;
        lfoGain.gain.value = 80;
        break;
    }

    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    src.connect(filter);
    filter.connect(master);
    src.start();

    // fire crackle: schedule tiny bursts
    if (key === 'fire') {
      const schedule = () => {
        const t = ctx.currentTime + 0.3 + Math.random() * 1.4;
        const g = ctx.createGain();
        const b = ctx.createBufferSource();
        b.buffer = this.noiseBuffer(ctx, 0.05);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.5 * Math.random(), t + 0.005);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1200;
        b.connect(hp);
        hp.connect(g);
        g.connect(master);
        b.start(t);
        b.stop(t + 0.12);
        crackleTimer = window.setTimeout(schedule, 400 + Math.random() * 1600);
      };
      crackleTimer = window.setTimeout(schedule, 300);
    }

    return {
      gain: master,
      stop: () => {
        window.clearTimeout(crackleTimer);
        try {
          src.stop();
          lfo.stop();
        } catch {
          /* already stopped */
        }
      },
    };
  }

  set(key: LayerKey, value: number) {
    const ctx = this.getCtx();
    if (ctx.state === 'suspended') void ctx.resume();
    let node = this.nodes.get(key);
    if (!node && value > 0.01) {
      node = this.build(key);
      this.nodes.set(key, node);
    }
    if (node) node.gain.gain.setTargetAtTime(value * 0.5, ctx.currentTime, 0.35);
  }

  stopAll() {
    this.nodes.forEach((n) => n.stop());
    this.nodes.clear();
  }
}
