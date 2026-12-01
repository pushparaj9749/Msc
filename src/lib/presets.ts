/**
 * Audio preset vault.
 *
 * `low/mid/high` are dB gains for 3 shelf/peak filters.
 * `wet`      reverb send amount (0..1)  — impulse response generated in code
 * `rate`     playback rate (1 = normal)
 * `orbit`    8D head-orbit intensity (0 = off, 1 = full)
 * `width`    stereo width (0 = mono, 1 = normal, 1.6 = extra wide)
 * `bass`     bass boost dB (lowshelf @ 90 Hz)
 */
export type Preset = {
  id: string;
  name: string;
  tag: string;
  low: number;
  mid: number;
  high: number;
  wet: number;
  rate: number;
  orbit: number;
  width: number;
  bass: number;
  signature?: boolean;
};

const p = (
  id: string,
  name: string,
  tag: string,
  low: number,
  mid: number,
  high: number,
  wet: number,
  rate: number,
  orbit: number,
  width: number,
  bass: number,
  signature = false,
): Preset => ({ id, name, tag, low, mid, high, wet, rate, orbit, width, bass, signature });

export const NEUTRAL: Preset = p('neutral', 'Neutral / Off', 'clean', 0, 0, 0, 0, 1, 0, 1, 0);

const BASE: Preset[] = [
  p('09d-orbit', '09D Slow Head-Orbit', 'signature', 2, 0, 1, 0.32, 1, 1, 1.1, 4, true),
  p('09d-deep', '09D Deep Orbit', 'signature', 5, -1, -2, 0.5, 0.96, 0.8, 1.2, 7, true),
  p('09d-cinema', '09D Cinema Wide', 'signature', 3, 1, 2, 0.42, 1, 0.35, 1.5, 5, true),
  p('flat', 'Flat Studio', 'clean', 0, 0, 0, 0, 1, 0, 1, 0),
  p('vocal', 'Vocal Focus', 'clean', -2, 2.5, 1, 0.06, 1, 0, 1, 0),
  p('bass-boost', 'Bass Boost', 'low', 6, -1, 0, 0.05, 1, 0, 1, 9),
  p('sub-heavy', 'Sub Heavy', 'low', 4, -2, -1, 0.1, 1, 0, 1, 12),
  p('punchy', 'Punchy Kick', 'low', 4, 1, 2, 0.04, 1, 0, 1, 6),
  p('lofi', 'Lo-Fi Tape', 'vintage', -3, 1.5, -6, 0.22, 0.98, 0, 0.8, 3),
  p('vinyl', 'Vinyl Warm', 'vintage', -1, 2, -4, 0.18, 0.99, 0, 0.9, 2),
  p('slowed', 'Slowed + Reverb', 'vibe', 3, 0, -3, 0.62, 0.85, 0, 1.1, 5),
  p('nightcore', 'Nightcore', 'vibe', -1, 2, 4, 0.12, 1.22, 0, 1, 0),
  p('daycore', 'Daycore', 'vibe', 2, 0, -4, 0.35, 0.9, 0, 1.05, 4),
  p('8d', 'Classic 8D', 'spatial', 1, 0, 0, 0.25, 1, 1, 1.2, 2),
  p('8d-galaxy', '8D Galaxy', 'spatial', 2, -1, 1, 0.4, 1, 1, 1.35, 4),
  p('8d-close', '8D Intimate', 'spatial', 0, 1, 0, 0.14, 1, 0.55, 1, 1),
  p('concert', 'Concert Hall', 'room', 1, 0, -1, 0.5, 1, 0, 1.3, 2),
  p('cathedral', 'Cathedral', 'room', 2, -1, -3, 0.75, 1, 0, 1.4, 3),
  p('small-room', 'Small Room', 'room', 0, 1, 0, 0.16, 1, 0, 1.05, 0),
  p('cave', 'Deep Cave', 'room', 3, -2, -4, 0.7, 0.97, 0.4, 1.35, 5),
  p('phone', 'Phone Speaker', 'fun', -8, 4, 3, 0, 1, 0, 0.6, -4),
  p('radio-am', 'Old Radio AM', 'vintage', -6, 5, -7, 0.08, 0.99, 0, 0.5, -2),
  p('club', 'Club Floor', 'loud', 5, -2, 3, 0.2, 1, 0, 1.25, 8),
  p('earbuds', 'Earbud Tune', 'clean', 2, 1, -1, 0.05, 1, 0, 1, 3),
  p('headphones', 'Headphone Curve', 'clean', 1.5, 0.5, 0.5, 0.03, 1, 0, 1, 2),
  p('car', 'Car Subwoofer', 'loud', 7, -2, 1, 0.08, 1, 0, 1, 10),
  p('sleep', 'Sleep Soft', 'calm', -3, 0, -4, 0.3, 0.98, 0, 0.9, -1),
  p('focus', 'Study Focus', 'calm', 0, 1, -2, 0.1, 1, 0, 1, 0),
  p('asmr', 'ASMR Detail', 'calm', -4, 3, 2, 0.2, 1, 0, 1.1, -2),
  p('mono', 'Mono Blend', 'clean', 0, 0, 0, 0.05, 1, 0, 0, 0),
];

/** Generate the rest of the vault deterministically (120 presets total). */
export const PRESETS: Preset[] = (() => {
  const out = [...BASE];
  const tones = ['Air', 'Dust', 'Halo', 'Glass', 'Iron', 'Silk', 'Neon', 'Ash'];
  const modes = ['Wide', 'Tight', 'Drift', 'Bloom', 'Echo', 'Focus'];
  let i = 0;
  while (out.length < 120) {
    const b = BASE[i % BASE.length];
    const tone = tones[i % tones.length];
    const mode = modes[Math.floor(i / tones.length) % modes.length];
    const jitter = ((i % 7) - 3) * 0.4;
    out.push({
      ...b,
      id: `${b.id}-${tone.toLowerCase()}-${i}`,
      name: `${b.name} · ${tone} ${mode}`,
      tag: b.tag,
      low: +(b.low + jitter).toFixed(1),
      mid: +(b.mid - jitter / 2).toFixed(1),
      high: +(b.high + jitter / 2).toFixed(1),
      orbit: +Math.min(1, b.orbit * (0.7 + (i % 5) * 0.12)).toFixed(2),
      signature: false,
    });
    i++;
  }
  return out;
})();

export const PRESET_TAGS = ['All', 'signature', 'spatial', 'vibe', 'low', 'room', 'vintage', 'calm', 'clean', 'loud', 'fun'];

export const byId = (id: string) => PRESETS.find((x) => x.id === id) ?? NEUTRAL;
