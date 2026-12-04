import { searchTracks, type Track } from './api';
import { isColdStart, knownIds, topArtists } from './taste';

/**
 * Recommendations with ₹0 of infrastructure.
 *
 * There is no recommendation API and no database: the "algorithm" is
 *
 *   taste model (what you actually played) → artist seeds → YouTube search
 *   → filter out what you already know → rank by freshness/play count.
 *
 * A brand-new user gets curated, time-of-day aware seeds instead, so Home is
 * never empty on the first launch.
 */
export type RecoRow = {
  id: string;
  label: string;
  sub: string;
  tracks: Track[];
};

const CACHE_KEY = 'aw-reco-v2';
const TTL = 6 * 60 * 60 * 1000;

type Cache = { at: number; cold: boolean; rows: RecoRow[] };

export function cachedRows(): RecoRow[] {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return [];
    const c = JSON.parse(raw) as Cache;
    return Array.isArray(c.rows) ? c.rows.filter((r) => r.tracks?.length) : [];
  } catch {
    return [];
  }
}

function cacheIsFresh(): boolean {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return false;
    const c = JSON.parse(raw) as Cache;
    return !!c.at && Date.now() - c.at < TTL && !!c.rows?.length;
  } catch {
    return false;
  }
}

function saveCache(rows: RecoRow[]) {
  try {
    const c: Cache = { at: Date.now(), cold: isColdStart(), rows };
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }} 

/* ─────────────────────── seed queries ─────────────────────── */

const EVERGREEN: Array<{ label: string; query: string; mood: 'morning' | 'day' | 'evening' | 'night' | 'any' }> = [
  { label: 'Bollywood chartbusters', query: 'bollywood hit songs 2025', mood: 'any' },
  { label: 'Arijit Singh essentials', query: 'arijit singh best songs', mood: 'any' },
  { label: 'Punjabi chill', query: 'punjabi chill songs', mood: 'day' },
  { label: 'Lo-fi & 8D', query: 'lofi 8d songs', mood: 'night' },
  { label: 'Indie India', query: 'anuv jain prateek kuhad songs', mood: 'evening' },
  { label: 'Romantic 90s', query: '90s bollywood romantic songs', mood: 'evening' },
  { label: 'Fresh drops', query: 'new hindi songs this week', mood: 'any' },
  { label: 'Focus flow', query: 'instrumental study music lofi', mood: 'day' },
  { label: 'Late night drive', query: 'late night drive hindi songs', mood: 'night' },
  { label: 'Morning wake-up', query: 'hindi morning fresh songs playlist', mood: 'morning' },
  { label: 'Gym energy', query: 'punjabi gym workout songs', mood: 'morning' },
  { label: 'Sufi & soul', query: 'sufi songs best', mood: 'night' },
];

function bucket(): 'morning' | 'day' | 'evening' | 'night' {
  const h = new Date().getHours();
  if (h < 11) return 'morning';
  if (h < 17) return 'day';
  if (h < 21) return 'evening';
  return 'night';
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Cold start: time-of-day match first, then evergreen, never the same twice. */
export function coldStartSeeds(): Array<{ label: string; query: string }> {
  const b = bucket();
  const match = shuffle(EVERGREEN.filter((e) => e.mood === b)).slice(0, 2);
  const rest = shuffle(EVERGREEN.filter((e) => e.mood !== b && e.mood !== 'any')).slice(0, 1);
  const evergreen = shuffle(EVERGREEN.filter((e) => e.mood === 'any')).slice(0, 2);
  return [...match, ...rest, ...evergreen].slice(0, 4).map((e) => ({ label: e.label, query: e.query }));
}

/** Personal: the artists you actually keep coming back to. */
export function personalSeeds(): Array<{ label: string; query: string }> {
  const tops = topArtists(3);
  if (!tops.length) return [];
  const seeds: Array<{ label: string; query: string }> = [];
  const [a, b, c] = tops.map((t) => t.artist);
  if (a) {
    seeds.push({ label: `${a} ke best`, query: `${a} best songs` });
    seeds.push({ label: `Kuch naya ${a} jaisa`, query: `songs like ${a}` });
  }
  if (b) seeds.push({ label: `${b} aur sun lo`, query: `${b} hit songs` });
  if (c) seeds.push({ label: `${c} mix`, query: `${c} top songs` });
  return seeds.slice(0, 4);
}

/* ─────────────────────── builder ─────────────────────── */

async function rowFrom(label: string, query: string, exclude: Set<string>): Promise<RecoRow | null> {
  try {
    const found = await searchTracks(query, 20);
    // YouTube search happily returns 40-minute "jukebox" compilations; a
    // recommendation row should hand you songs, not a two-hour video.
    const singles = found.filter((t) => (t.duration ?? 0) >= 90 && (t.duration ?? 0) <= 900);
    const pool = singles.length >= 5 ? singles : found;
    const tracks = pool.filter((t) => t.id && !exclude.has(t.id)).slice(0, 12);
    if (!tracks.length) return null;
    tracks.forEach((t) => exclude.add(t.id));
    return { id: `${label}:${query}`, label, sub: query, tracks };
  } catch {
    return null;
  }
}

/**
 * Build rows. Runs seeds two at a time (mirrors are the bottleneck), keeps the
 * order, and never returns an empty list if a previous cache exists.
 */
export async function buildRecos(force = false): Promise<RecoRow[]> {
  if (!force && cacheIsFresh()) return cachedRows();

  const cold = isColdStart();
  const seeds = cold ? coldStartSeeds() : personalSeeds();
  const exclude = knownIds();
  const rows: RecoRow[] = [];

  for (let i = 0; i < seeds.length; i += 2) {
    const batch = await Promise.all(seeds.slice(i, i + 2).map((s) => rowFrom(s.label, s.query, exclude)));
    batch.forEach((r) => r && rows.push(r));
    if (rows.length >= 3) break;
  }

  // a personal run that found nothing should still teach the user something
  if (!rows.length && !cold) {
    for (const s of coldStartSeeds().slice(0, 2)) {
      const r = await rowFrom(s.label, s.query, exclude);
      if (r) rows.push(r);
    }
  }

  if (rows.length) saveCache(rows);
  return rows.length ? rows : cachedRows();
}

/** Kick off a background refresh without blocking the UI. */
export function refreshRecosInBackground(onDone?: (rows: RecoRow[]) => void) {
  void buildRecos(true).then((rows) => onDone?.(rows));
}
