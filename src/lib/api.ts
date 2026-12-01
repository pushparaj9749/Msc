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
  'https://api.piped.private.coffee',
  'https://pipedapi.reallyaweso.me',
  'https://piapi.ggtyler.dev',
  'https://pipedapi.ducks.party',
];

const INVIDIOUS = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://yewtu.be',
];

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

  // Direct link / raw id
  const directId = parseYouTubeId(q);
  if (directId) {
    const t = await resolveMeta(directId);
    return [t];
  }

  // 1) Piped
  for (let i = 0; i < PIPED.length; i++) {
    const base = PIPED[(pipedIdx + i) % PIPED.length];
    try {
      const data = await getJSON(`${base}/search?q=${encodeURIComponent(q)}&filter=music_songs`);
      const items = (data?.items ?? []) as any[];
      const out: Track[] = items
        .filter((it) => it.type === 'stream' && it.url)
        .slice(0, limit)
        .map((it) => ({
          id: String(it.url).split('v=')[1] ?? '',
          title: clean(it.title ?? 'Unknown'),
          artist: clean(it.uploaderName ?? 'Unknown'),
          duration: Number(it.duration ?? 0),
          thumb: undefined, // no YouTube thumbnails — our own visuals instead
        }))
        .filter((t) => t.id);
      if (out.length) {
        pipedIdx = (pipedIdx + i) % PIPED.length;
        return out;
      }
    } catch {
      /* next instance */
    }
  }

  // 2) Invidious
  for (let i = 0; i < INVIDIOUS.length; i++) {
    const base = INVIDIOUS[(invIdx + i) % INVIDIOUS.length];
    try {
      const data = await getJSON(
        `${base}/api/v1/search?q=${encodeURIComponent(q)}&type=video&sort_by=relevance`,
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
      if (out.length) {
        invIdx = (invIdx + i) % INVIDIOUS.length;
        return out;
      }
    } catch {
      /* next */
    }
  }

  throw new Error('Koi bhi server jawab nahi de raha. Thodi der baad try karo.');
}

const metaCache = new Map<string, Track>();

export async function resolveMeta(id: string): Promise<Track> {
  if (metaCache.has(id)) return metaCache.get(id)!;
  for (const base of [...PIPED, ...INVIDIOUS]) {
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

/** Resolve a playable audio URL (direct stream so Web Audio can process it). */
export async function resolveAudio(id: string): Promise<string> {
  const hit = streamCache.get(id);
  if (hit && hit.exp > Date.now()) return hit.url;

  // 1) Piped audioStreams
  for (const base of PIPED) {
    try {
      const d = await getJSON(`${base}/streams/${id}`, 9000);
      const streams = (d?.audioStreams ?? []) as any[];
      if (streams.length) {
        const best = streams
          .filter((s) => s.url)
          .sort((a, b) => Number(b.bitrate ?? 0) - Number(a.bitrate ?? 0))[0];
        if (best?.url) {
          streamCache.set(id, { url: best.url, exp: Date.now() + 60 * 60 * 1000 });
          return best.url;
        }
      }
    } catch {
      /* next */
    }
  }

  // 2) Invidious adaptiveFormats
  for (const base of INVIDIOUS) {
    try {
      const d = await getJSON(`${base}/api/v1/videos/${id}`, 9000);
      const formats = [
        ...(d?.adaptiveFormats ?? []),
        ...(d?.formatStreams ?? []),
      ] as any[];
      const audio = formats
        .filter((f) => f.url && String(f.type ?? '').startsWith('audio'))
        .sort((a, b) => Number(b.bitrate ?? 0) - Number(a.bitrate ?? 0))[0];
      if (audio?.url) {
        streamCache.set(id, { url: audio.url, exp: Date.now() + 60 * 60 * 1000 });
        return audio.url;
      }
    } catch {
      /* next */
    }
  }

  throw new Error('Audio stream nahi mila — gaana unavailable ho sakta hai.');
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
