export type Theme = {
  id: string;
  name: string;
  accent: string;
  accent2: string;
  surface: string;
  panel: string;
  line: string;
  ink: string;
  muted: string;
  family: string;
};

/**
 * HSL → #rrggbb.
 * `s` and `l` come in as percentages (0–100); the formula below works in 0–1,
 * which is why they get divided first — mixing the two scales produces
 * out-of-range channels and invalid hex strings.
 */
const hsl = (h: number, s: number, l: number) => {
  const H = ((h % 360) + 360) % 360;
  const S = Math.max(0, Math.min(100, s)) / 100;
  const L = Math.max(0, Math.min(100, l)) / 100;
  const a = S * Math.min(L, 1 - L);
  const f = (n: number) => {
    const k = (n + H / 30) % 12;
    const c = L - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(Math.max(0, Math.min(1, c)) * 255)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
};

/** Curated hero themes — hand-tuned names + moods. */
const HERO: Array<[string, number, number, number, string]> = [
  ['Neon Cyan', 187, 100, 45, 'Signature'],
  ['Chrome Ice', 200, 34, 62, 'Signature'],
  ['Deep Space', 232, 84, 56, 'Cosmic'],
  ['Magenta Pulse', 315, 95, 56, 'Cosmic'],
  ['Sunset Drive', 16, 96, 57, 'Warm'],
  ['Mango Fizz', 38, 100, 55, 'Warm'],
  ['Emerald Void', 158, 88, 46, 'Nature'],
  ['Mint Chrome', 165, 62, 52, 'Nature'],
  ['Royal Violet', 268, 88, 62, 'Cosmic'],
  ['Blood Moon', 352, 88, 50, 'Warm'],
  ['Arctic Blue', 205, 100, 58, 'Signature'],
  ['Toxic Lime', 84, 96, 50, 'Nature'],
  ['Rose Gold', 340, 72, 66, 'Soft'],
  ['Midnight Plum', 285, 52, 42, 'Soft'],
  ['Desert Sand', 30, 62, 60, 'Warm'],
  ['Forest Ink', 140, 48, 38, 'Nature'],
  ['Electric Indigo', 248, 92, 62, 'Cosmic'],
  ['Coral Reef', 8, 88, 62, 'Warm'],
  ['Steel Rain', 210, 18, 55, 'Chrome'],
  ['Kolkata Gold', 45, 84, 52, 'Signature'],
  ['Cyber Grape', 296, 78, 56, 'Cosmic'],
  ['Glacier', 190, 46, 68, 'Chrome'],
  ['Ember', 24, 92, 48, 'Warm'],
  ['Aurora', 168, 82, 54, 'Nature'],
];

/** Extra families so the shelf feels endless (100+ themes). */
const FAMILIES: Array<[string, number[]]> = [
  ['Cosmic', [232, 248, 268, 285, 296, 315, 190, 210, 330, 260]],
  ['Warm', [8, 16, 24, 30, 38, 45, 52, 352, 0, 20]],
  ['Nature', [84, 100, 120, 140, 158, 165, 175, 190, 60, 96]],
  ['Chrome', [200, 205, 210, 215, 220, 225, 195, 185, 230, 240]],
  ['Soft', [330, 340, 350, 310, 45, 60, 280, 300, 15, 25]],
];

const SUFFIXES = ['Noir', 'Glow', 'Haze', 'Drift', 'Echo', 'Pulse', 'Frost', 'Dusk', 'Dawn', 'Mist'];

function makeTheme(
  id: string,
  name: string,
  hue: number,
  sat: number,
  light: number,
  family: string,
  darkMode = true,
): Theme {
  const accent = hsl(hue, sat, light);
  const accent2 = hsl((hue + 18) % 360, Math.min(100, sat + 6), Math.max(24, light - 16));
  const base = darkMode ? 6 : 96;
  return {
    id,
    name,
    family,
    accent,
    accent2,
    surface: hsl(hue, 9, base),
    panel: hsl(hue, 12, darkMode ? 10 : 90),
    line: hsl(hue, 10, darkMode ? 20 : 82),
    ink: hsl(hue, 12, darkMode ? 96 : 10),
    muted: hsl(hue, 9, darkMode ? 64 : 42),
  };
}

export const THEMES: Theme[] = (() => {
  const out: Theme[] = [];
  HERO.forEach(([name, h, s, l, family], i) => {
    const t = makeTheme(`hero-${i}`, name, h, s, l, family);
    if (i === 0) {
      // signature theme = exact brand palette
      t.accent = '#00e5ff';
      t.accent2 = '#00a3c4';
      t.surface = '#0a0b0e';
      t.panel = '#111318';
      t.line = '#232833';
      t.ink = '#eef4f8';
      t.muted = '#8b95a3';
    }
    out.push(t);
  });

  let n = 0;
  for (const [family, hues] of FAMILIES) {
    for (const hue of hues) {
      for (let v = 0; v < 2; v++) {
        const sat = 70 + v * 14;
        const light = 48 + v * 10;
        const suffix = SUFFIXES[n % SUFFIXES.length];
        out.push(
          makeTheme(`gen-${n}`, `${family} ${suffix}`, hue, sat, light, family),
        );
        n++;
      }
    }
  }
  return out;
})();

export const THEME_FAMILIES = ['All', 'Signature', 'Cosmic', 'Warm', 'Nature', 'Chrome', 'Soft'];

/** hex → "r,g,b" (works with both #abc and #aabbcc) */
function rgb(hex: string): string {
  let h = hex.replace('#', '').trim();
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return `${(n >> 16) & 255},${(n >> 8) & 255},${n & 255}`;
}

const rgba = (hex: string, a: number) => `rgba(${rgb(hex)},${a})`;

/**
 * Writes every token the UI needs as a plain value — no color-mix() —
 * so old Android WebViews render identically to desktop Chrome.
 */
export function applyTheme(t: Theme) {
  const r = document.documentElement.style;
  r.setProperty('--accent', t.accent);
  r.setProperty('--accent-2', t.accent2);
  r.setProperty('--surface', t.surface);
  r.setProperty('--panel', t.panel);
  r.setProperty('--line', t.line);
  r.setProperty('--ink', t.ink);
  r.setProperty('--muted', t.muted);

  r.setProperty('--accent-rgb', rgb(t.accent));
  r.setProperty('--accent-2-rgb', rgb(t.accent2));
  r.setProperty('--ink-rgb', rgb(t.ink));
  r.setProperty('--surface-rgb', rgb(t.surface));
  r.setProperty('--panel-rgb', rgb(t.panel));
  r.setProperty('--line-rgb', rgb(t.line));
  r.setProperty('--muted-rgb', rgb(t.muted));

  r.setProperty('--accent-soft', rgba(t.accent, 0.16));
  r.setProperty('--accent-weak', rgba(t.accent, 0.08));
  r.setProperty('--panel-soft', rgba(t.panel, 0.78));
  r.setProperty('--line-soft', rgba(t.line, 0.92));
  r.setProperty('--glow-a', rgba(t.accent, 0.26));
  r.setProperty('--glow-b', rgba(t.accent2, 0.22));
  r.setProperty('--hover', rgba(t.ink, 0.07));
  r.setProperty('--track', rgba(t.ink, 0.14));

  document.documentElement.setAttribute('data-theme', t.id);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t.surface);
}
