/**
 * Typography system — six hand-paired combinations, all self-hosted in the APK
 * so they work offline and never flash a fallback font.
 */
export type FontPair = {
  id: string;
  name: string;
  note: string;
  /** used by headings, the wordmark and big numbers */
  display: string;
  /** used by body copy and controls */
  ui: string;
};

export const FONT_PAIRS: FontPair[] = [
  { id: 'classic', name: 'Classic', note: 'Sora · Inter', display: 'Sora', ui: 'Inter' },
  { id: 'modern', name: 'Modern', note: 'Space Grotesk · Manrope', display: 'Space Grotesk', ui: 'Manrope' },
  { id: 'editorial', name: 'Editorial', note: 'Newsreader · Inter', display: 'Newsreader', ui: 'Inter' },
  { id: 'geometric', name: 'Geometric', note: 'Outfit · Urbanist', display: 'Outfit', ui: 'Urbanist' },
  { id: 'soft', name: 'Soft', note: 'Urbanist · Plus Jakarta', display: 'Urbanist', ui: 'Plus Jakarta Sans' },
  { id: 'contrast', name: 'Contrast', note: 'Newsreader · Manrope', display: 'Newsreader', ui: 'Manrope' },
];

export const byFontId = (id: string) => FONT_PAIRS.find((f) => f.id === id) ?? FONT_PAIRS[0];

export function applyTypography(id: string) {
  const pair = byFontId(id);
  const root = document.documentElement;
  root.style.setProperty('--font-display', `'${pair.display}'`);
  root.style.setProperty('--font-ui', `'${pair.ui}'`);
}
