/**
 * Extra extractors — free, keyless services that hand back a *playable* audio
 * URL when the mirrors and InnerTube both refuse.
 *
 * The important part is CORS: Web Audio can only process a stream the page is
 * allowed to read, so a plain `googlevideo.com` link is useless for presets and
 * 8D. Services like cobalt "tunnel" the bytes through their own host, which does
 * send `Access-Control-Allow-Origin`, so the DSP chain finally gets audio.
 *
 * Everything here is best-effort: identical failure handling, no retries, no
 * user-facing noise — the race in api.ts decides who wins.
 */

const TIMEOUT = 9000;

/** Public cobalt instances (community-run, no API key for basic use). */
export const COBALT_INSTANCES = [
  'https://api.cobalt.tools',
  'https://cobalt-api.kwiatekmiki.com',
  'https://co.eepy.today',
  'https://cobalt-backend.canine.tools',
];

export type Extracted = { url: string; via: string };

async function postJson(url: string, body: unknown, ms = TIMEOUT): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
      mode: 'cors',
      credentials: 'omit',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Ask one cobalt instance for an audio-only stream of a YouTube video.
 * Returns a tunnelled URL (CORS-clean, Web-Audio friendly) or throws.
 */
export async function cobaltAudio(videoId: string, base: string): Promise<Extracted> {
  const data = await postJson(base, {
    url: `https://www.youtube.com/watch?v=${videoId}`,
    downloadMode: 'audio',
    audioFormat: 'mp3',
    filenameStyle: 'basic',
    disableMetadata: true,
  });
  const status = String(data?.status ?? '');
  const url = data?.url;
  if ((status === 'tunnel' || status === 'redirect') && typeof url === 'string' && url.startsWith('http')) {
    return { url, via: `cobalt:${hostOf(base)}` };
  }
  const code = data?.error?.code ?? status ?? 'unknown';
  throw new Error(`cobalt ${code}`);
}

function hostOf(u: string) {
  try {
    return new URL(u).host;
  } catch {
    return u;
  }
}

/** First instance that answers wins. */
export function cobaltRace(videoId: string): Promise<Extracted> {
  return new Promise((resolve, reject) => {
    let left = COBALT_INSTANCES.length;
    let settled = false;
    if (!left) reject(new Error('no cobalt instances'));
    COBALT_INSTANCES.forEach((base) => {
      cobaltAudio(videoId, base)
        .then((r) => {
          if (!settled) {
            settled = true;
            resolve(r);
          }
        })
        .catch(() => {
          left -= 1;
          if (left <= 0 && !settled) reject(new Error('all cobalt instances failed'));
        });
    });
  });
}
