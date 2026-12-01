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

const hsl = (h: number, s: number, l: number) => {
  const a = (s * Math.min(l, 1 - l)) / 100;
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(255 * c)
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
    surface: hsl(hue, 12, base),
    panel: hsl(hue, 14, darkMode ? 11 : 90),
    line: hsl(hue, 12, darkMode ? 22 : 82),
    ink: hsl(hue, 14, darkMode ? 96 : 10),
    muted: hsl(hue, 10, darkMode ? 64 : 42),
  };
}

export const THEMES: Theme[] = (() => {
  const out: Theme[] = [];
  HERO.forEach(([name, h, s, l, family], i) => {
    out.push(makeTheme(`hero-${i}`, name, h, s, l, family));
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
