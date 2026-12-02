import type { Track } from './api';

/**
 * Taste model — no server, no database, just the phone.
 *
 * It is deliberately small and boring: play counts per track, decaying weights
 * per artist, and the metadata we need to build a query later. Everything lives
 * in localStorage so it survives restarts and never leaves the device.
 */
const KEY = 'aw-taste-v1';

export type Taste = {
  plays: Record<string, number>;
  skips: Record<string, number>;
  artists: Record<string, number>;
  meta: Record<string, { title: string; artist: string; at: number }>;
  updated: number;
};

const empty = (): Taste => ({ plays: {}, skips: {}, artists: {}, meta: {}, updated: 0 });

export function loadTaste(): Taste {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const t = JSON.parse(raw) as Taste;
    return {
      plays: t.plays ?? {},
      skips: t.skips ?? {},
      artists: t.artists ?? {},
      meta: t.meta ?? {},
      updated: t.updated ?? 0,
    };
  } catch {
    return empty();
  }
}

function save(t: Taste) {
  try {
    localStorage.setItem(KEY, JSON.stringify(t));
  } catch {
    /* storage full */
  }
}

/** Every play nudges the model; old interest decays so taste can change. */
export function notePlay(track: Track) {
  const t = loadTaste();
  t.plays[track.id] = (t.plays[track.id] ?? 0) + 1;
  delete t.skips[track.id];
  Object.keys(t.artists).forEach((a) => {
    t.artists[a] = t.artists[a] * 0.985;
  });
  const artist = (track.artist || 'Unknown').trim();
  t.artists[artist] = (t.artists[artist] ?? 0) + 1;
  t.meta[track.id] = { title: track.title, artist, at: Date.now() };
  t.updated = Date.now();
  save(t);
}

export function noteSkip(track: Track) {
  const t = loadTaste();
  t.skips[track.id] = (t.skips[track.id] ?? 0) + 1;
  t.updated = Date.now();
  save(t);
}

export function topArtists(n = 3): Array<{ artist: string; weight: number }> {
  const t = loadTaste();
  return Object.entries(t.artists)
    .map(([artist, weight]) => ({ artist, weight }))
    .sort((a, b) => b.weight - a.weight)
    .filter((a) => a.artist && a.artist !== 'Unknown')
    .slice(0, n);
}

export function isColdStart(): boolean {
  const t = loadTaste();
  return Object.keys(t.plays).length === 0;
}

export function knownIds(): Set<string> {
  return new Set(Object.keys(loadTaste().meta));
}

export function tasteSummary(): { plays: number; artists: number; top: string } {
  const t = loadTaste();
  const top = topArtists(1)[0]?.artist ?? '—';
  return { plays: Object.keys(t.plays).length, artists: Object.keys(t.artists).length, top };
}
