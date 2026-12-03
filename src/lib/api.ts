import { loadServers } from './servers';
import { cobaltRace } from './extract';
import {
  canNativeStream,
  checkNativeUrl,
  nativeDownload,
  nativeResolve,
  nativeResolveDetailed,
  nativeSearch,
} from './stream';

/** Free, key-less YouTube access via public Piped / Invidious instances. */

export type Track = {
  id: string;
  title: string;
  artist: string;
  duration: number;
  thumb?: string;
};

const PIPED = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.reallyaweso.me',
  'https://piapi.ggtyler.dev',
  'https://pipedapi.ducks.party',
  'https://api.piped.private.coffee',
  'https://pipedapi.drgns.space',
  'https://pipedapi.leptons.xyz',
  'https://piped-api.lunar.icu',
  'https://pipedapi.nezumi.party',
  'https://api.piped.privacydev.net',
  'https://pipedapi.orangenet.cc',
];

const INVIDIOUS = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yewtu.be',
  'https://inv.tux.pizza',
  'https://invidious.f5.si',
  'https://iv.melmac.space',
  'https://invidious.privacyredirect.com',
  'https://invidious.jing.rocks',
  'https://iv.datura.network',
  'https://inv.us.projectsegfau.lt',
  'https://invidious.dhusch.de',
];

/** User-added instances are tried first — they are the reliable ones. */
const pipedList = () => [...loadServers(), ...PIPED];
const invList = () => [...loadServers(), ...INVIDIOUS];

/** Resolve with the first promise that succeeds; reject when all fail. */
function firstSuccess<T>(tasks: Array<Promise<T>>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let left = tasks.length;
    let settled = false;
    if (!left) reject(new Error('no instances'));
    tasks.forEach((task) => {
      task
        .then((value) => {
          if (!settled) {
            settled = true;
            resolve(value);
          }
        })
        .catch(() => {
          left -= 1;
          if (left <= 0 && !settled) reject(new Error('all instances failed'));
        });
    });
  });
}

const TIMEOUT = 9000;

async function getJSON(url: string, ms = TIMEOUT): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Pull a video id out of any YouTube-ish URL. */
export function parseYouTubeId(input: string): string | null {
  const s = input.trim();
  if (/^[\w-]{11}$/.test(s)) return s;
  const patterns = [
    /(?:youtube\.com\/watch\?[^#]*v=)([\w-]{11})/,
    /(?:youtu\.be\/)([\w-]{11})/,
    /(?:youtube\.com\/shorts\/)([\w-]{11})/,
    /(?:youtube\.com\/embed\/)([\w-]{11})/,
    /(?:music\.youtube\.com\/watch\?[^#]*v=)([\w-]{11})/,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) return m[1];
  }
  return null;
}

const clean = (t: string) =>
  t
    .replace(/\s*[([][^)\]]*(official|video|lyric|audio|remix|version|hd|4k|mv)[^)\]]*[)\]]/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

let pipedIdx = 0;
let invIdx = 0;

export async function searchTracks(query: string, limit = 24): Promise<Track[]> {
  const q = query.trim();
  if (!q) return [];

  // Direct link / raw id → no search needed
  const directId = parseYouTubeId(q);
  if (directId) return [await resolveMeta(directId)];

  const fromPiped = (base: string) => async (): Promise<Track[]> => {
    const data = await getJSON(`${base}/search?q=${encodeURIComponent(q)}&filter=music_songs`, 7000);
    const items = (data?.items ?? []) as any[];
    const out: Track[] = items
      .filter((it) => it.type === 'stream' && it.url)
      .slice(0, limit)
      .map((it) => ({
        id: String(it.url).split('v=')[1] ?? '',
        title: clean(it.title ?? 'Unknown'),
        artist: clean(it.uploaderName ?? 'Unknown'),
        duration: Number(it.duration ?? 0),
        thumb: undefined, // never show YouTube thumbnails — our own art instead
      }))
      .filter((t) => t.id);
    if (!out.length) throw new Error('empty');
    return out;
  };

  const fromInvidious = (base: string) => async (): Promise<Track[]> => {
    const data = await getJSON(
      `${base}/api/v1/search?q=${encodeURIComponent(q)}&type=video&sort_by=relevance`,
      8000,
    );
    const items = (data ?? []) as any[];
    const out: Track[] = items
      .filter((it) => it.videoId)
      .slice(0, limit)
      .map((it) => ({
        id: it.videoId,
        title: clean(it.title ?? 'Unknown'),
        artist: clean(it.author ?? 'Unknown'),
        duration: Number(it.lengthSeconds ?? 0),
      }));
    if (!out.length) throw new Error('empty');
    return out;
  };

  // Native YouTube search first: it needs no mirror and no CORS, so Home and the
  // recommendations keep working even when every public instance is dead. When
  // it answers we skip the mirrors entirely (no pointless failed requests).
  if (canNativeStream()) {
    try {
      const items = await nativeSearch(q);
      if (items?.length) {
        return items.slice(0, limit).map((t) => ({
          id: t.id,
          title: clean(t.title || 'Unknown'),
          artist: clean(t.artist || 'YouTube'),
          duration: Number(t.duration ?? 0),
        }));
      }
    } catch {
      /* mirrors below are the fallback */
    }
  }

  // Race the mirrors — first one with results wins (much faster than serial).
  const tasks = [...pipedList().map(fromPiped), ...invList().map(fromInvidious)].map((f) => f());
  try {
    return await firstSuccess(tasks);
  } catch {
    throw new Error('Search servers jawab nahi de rahe. YouTube link paste karke try karo.');
  }
}

const metaCache = new Map<string, Track>();

export async function resolveMeta(id: string): Promise<Track> {
  if (metaCache.has(id)) return metaCache.get(id)!;

  if (canNativeStream()) {
    try {
      const r = await nativeResolveDetailed(id);
      const a = r.audio;
      if (a?.title) {
        const t: Track = {
          id,
          title: clean(a.title),
          artist: clean(a.artist || 'YouTube'),
          duration: Number(a.duration ?? 0),
        };
        metaCache.set(id, t);
        return t;
      }
    } catch {
      /* mirrors below still get a chance */
    }
  }
  for (const base of [...pipedList(), ...invList()]) {
    try {
      const isPiped = base.includes('piped') || base.includes('piapi') || base.includes('ggtyler');
      if (isPiped) {
        const d = await getJSON(`${base}/streams/${id}`, 7000);
        if (d?.title) {
          const t: Track = {
            id,
            title: clean(d.title),
            artist: clean(d.uploader ?? 'Unknown'),
            duration: Number(d.duration ?? 0),
          };
          metaCache.set(id, t);
          return t;
        }
      } else {
        const d = await getJSON(`${base}/api/v1/videos/${id}?fields=title,author,lengthSeconds`, 7000);
        if (d?.title) {
          const t: Track = {
            id,
            title: clean(d.title),
            artist: clean(d.author ?? 'Unknown'),
            duration: Number(d.lengthSeconds ?? 0),
          };
          metaCache.set(id, t);
          return t;
        }
      }
    } catch {
      /* next */
    }
  }
  return { id, title: 'Unknown track', artist: 'Unknown', duration: 0 };
}

const streamCache = new Map<string, { url: string; exp: number }>();

/**
 * A URL only helps us if our Web Audio graph may read it. We probe with a
 * 1-byte range request: a CORS-clean answer means the analyser and every DSP
 * preset will work, while a CORS failure means the stream would play through
 * the graph "silently" — so we skip it and let another mirror win the race.
 */
async function playable(url: string): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2200);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { Range: 'bytes=0-1' },
      mode: 'cors',
      credentials: 'omit',
    });
    if (!res.ok && res.status !== 206) throw new Error('bad status');
    return url;
  } finally {
    clearTimeout(timer);
  }
}

/** Try candidates in order; the first CORS-clean one wins. */
async function firstPlayable(urls: string[]): Promise<string> {
  let last: unknown;
  for (const u of urls) {
    try {
      return await playable(u);
    } catch (e) {
      last = e;
    }
  }
  throw last instanceof Error ? last : new Error('unplayable');
}

/** Resolve a playable audio URL (direct stream so Web Audio can process it). */
export async function resolveAudio(id: string): Promise<string> {
  const hit = streamCache.get(id);
  if (hit && hit.exp > Date.now()) return hit.url;

  const fromPiped = (base: string) => async (): Promise<string> => {
    const d = await getJSON(`${base}/streams/${id}`, 4500);
    const ranked = ((d?.audioStreams ?? []) as any[])
      .filter((x) => x.url)
      .sort((a, b) => Number(b.bitrate ?? 0) - Number(a.bitrate ?? 0))
      .map((x) => x.url as string);
    if (!ranked.length) throw new Error('no audio');
    return await firstPlayable(ranked.slice(0, 2));
  };

  const fromInvidious = (base: string) => async (): Promise<string> => {
    const d = await getJSON(`${base}/api/v1/videos/${id}?fields=adaptiveFormats,formatStreams`, 4500);
    const formats = [...(d?.adaptiveFormats ?? []), ...(d?.formatStreams ?? [])] as any[];
    const ranked = formats
      .filter((f) => f.url && String(f.type ?? '').startsWith('audio'))
      .sort((a, b) => Number(b.bitrate ?? 0) - Number(a.bitrate ?? 0))
      .map((f) => f.url as string);
    if (!ranked.length) throw new Error('no audio');
    return await firstPlayable(ranked.slice(0, 2));
  };

  /**
   * Invidious' `local=true` endpoint proxies the audio through the instance,
   * so the response carries CORS headers → Web Audio can process it. Two
   * itags because some instances only keep one of them alive.
   */
  const fromProxy = (base: string, itag = 140) => async (): Promise<string> => {
    const url = `${base}/latest_version?id=${id}&itag=${itag}&local=true`;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const res = await fetch(url, { signal: ctrl.signal, headers: { Range: 'bytes=0-1' } });
      if (!res.ok) throw new Error('proxy rejected');
      return url;
    } finally {
      clearTimeout(timer);
    }
  };

  /**
   * Native InnerTube resolver — no mirrors, no CORS. When the URL is readable by
   * the WebView we stream it directly; otherwise the audio is cached to disk and
   * played as a same-origin file (still DSP, still screen-off playback).
   */
  const fromNative = () => async (): Promise<string> => {
    const audio = await nativeResolve(id);
    if (!audio) throw new Error('native: no formats');
    // googlevideo never sends CORS headers — do not waste 2 s probing it
    const isGoogleVideo = /googlevideo\.com/.test(audio.url);
    if (!isGoogleVideo) {
      try {
        return await playable(audio.url);
      } catch {
        /* fall through to the cached copy */
      }
    } else {
      // a 403 here means YouTube wants a PO token — do not waste data
      const check = await checkNativeUrl(audio.url);
      if (check && !check.ok) throw new Error(`native: URL HTTP ${check.status}`);
    }
    const local = await nativeDownload(id, audio);
    if (!local) throw new Error('native: download failed');
    return local;
  };

  /**
   * Cobalt: a free keyless extractor whose "tunnel" mode proxies the bytes with
   * CORS headers. That is what makes Web Audio (presets, 8D) possible when
   * every mirror is dead — no account, no key.
   */
  const fromCobalt = () => async (): Promise<string> => {
    const r = await cobaltRace(id);
    return await playable(r.url);
  };

  const tasks = [
    ...(canNativeStream() ? [fromNative()] : []),
    fromCobalt(),
    ...invList().map((b) => fromProxy(b, 140)),
    ...invList().map((b) => fromProxy(b, 251)),
    ...pipedList().map(fromPiped),
    ...invList().map(fromInvidious),
  ].map((f) => f());
  try {
    const url = await firstSuccess(tasks);
    streamCache.set(id, { url, exp: Date.now() + 45 * 60 * 1000 });
    return url;
  } catch {
    throw new Error('Direct stream nahi mila — YouTube player se chalayenge.');
  }
}

/** Warm the cache for an upcoming track without blocking playback. */
export function prefetchAudio(id: string) {
  const hit = streamCache.get(id);
  if (hit && hit.exp > Date.now()) return;
  void resolveAudio(id).catch(() => {});
}

/** Synced lyrics via lrclib.net (free, no key). */
export type LyricLine = { t: number; text: string };

export async function fetchLyrics(artist: string, title: string): Promise<LyricLine[]> {
  const tryUrl = async (url: string): Promise<LyricLine[] | null> => {
    try {
      const d = await getJSON(url, 8000);
      const synced: string | undefined = d?.syncedLyrics;
      if (!synced) return null;
      const lines: LyricLine[] = [];
      for (const raw of synced.split('\n')) {
        const m = raw.match(/^\[(\d+):(\d+)(?:\.(\d+))?\]\s*(.*)$/);
        if (!m) continue;
        const t = Number(m[1]) * 60 + Number(m[2]) + Number(`0.${m[3] ?? 0}`);
        if (m[4].trim()) lines.push({ t, text: m[4].trim() });
      }
      return lines.length ? lines : null;
    } catch {
      return null;
    }
  };

  const a = encodeURIComponent(artist);
  const t = encodeURIComponent(title);
  const direct = await tryUrl(`https://lrclib.net/api/get?artist_name=${a}&track_name=${t}`);
  if (direct) return direct;

  try {
    const list = await getJSON(
      `https://lrclib.net/api/search?q=${encodeURIComponent(`${title} ${artist}`)}`,
      8000,
    );
    if (Array.isArray(list)) {
      for (const item of list.slice(0, 5)) {
        const synced: string | undefined = item?.syncedLyrics;
        if (!synced) continue;
        const lines: LyricLine[] = [];
        for (const raw of synced.split('\n')) {
          const m = raw.match(/^\[(\d+):(\d+)(?:\.(\d+))?\]\s*(.*)$/);
          if (!m) continue;
          const time = Number(m[1]) * 60 + Number(m[2]) + Number(`0.${m[3] ?? 0}`);
          if (m[4].trim()) lines.push({ t: time, text: m[4].trim() });
        }
        if (lines.length) return lines;
      }
    }
  } catch {
    /* ignore */
  }
  return [];
}

/** Free weather (Open-Meteo, no key) for Weather Sync. */
export type Weather = { code: number; temp: number; label: string; mood: 'rain' | 'sun' | 'night' | 'cloud' };

export async function fetchWeather(): Promise<Weather> {
  const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 }),
  );
  const { latitude, longitude } = pos.coords;
  const d = await getJSON(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code`,
    8000,
  );
  const code = Number(d?.current?.weather_code ?? 0);
  const temp = Number(d?.current?.temperature_2m ?? 0);
  const hour = new Date().getHours();
  let mood: Weather['mood'] = 'cloud';
  let label = 'Cloudy';
  if (code >= 51 && code <= 82) {
    mood = 'rain';
    label = 'Rainy';
  } else if (code === 0 || code === 1) {
    mood = hour >= 19 || hour < 6 ? 'night' : 'sun';
    label = mood === 'night' ? 'Clear night' : 'Sunny';
  } else if (hour >= 19 || hour < 6) {
    mood = 'night';
    label = 'Night';
  }
  return { code, temp, label, mood };
}
