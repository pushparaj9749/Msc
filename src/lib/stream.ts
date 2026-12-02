import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { useEffect, useState } from 'react';

/**
 * Native YouTube stream (Android only).
 *
 * Public Piped/Invidious mirrors die constantly, and `googlevideo.com` audio
 * URLs refuse cross-origin reads — so a pure-web player eventually runs out of
 * options. `AwStreamPlugin.java` asks YouTube's InnerTube endpoint from native
 * code (no CORS, no mirrors) and, when the URL still cannot be read by the
 * WebView, downloads the audio into the app cache so it plays as a local,
 * same-origin file: DSP, seeking and screen-off playback all keep working.
 */
export type NativeAudio = {
  url: string;
  itag: number;
  mime: string;
  bitrate: number;
  bytes: number;
  client: string;
  ext: 'm4a' | 'webm';
};

type AwStreamApi = {
  resolve: (o: { videoId: string }) => Promise<NativeAudio>;
  download: (o: { videoId: string; url: string; ext: string }) => Promise<{ path: string; bytes: number; cached: boolean }>;
  purge: () => Promise<{ freed: number }>;
  cacheInfo: () => Promise<{ bytes: number; files: number }>;
  addListener: (
    event: 'progress',
    listener: (data: { videoId?: string; pct?: number }) => void,
  ) => Promise<PluginListenerHandle>;
};

const AwStream = registerPlugin<AwStreamApi>('AwStream');

export const canNativeStream = () => Capacitor.isNativePlatform();

/* ── progress of the current download, for the player UI ── */

type PrepListener = (pct: number | null) => void;
const prepSubs = new Set<PrepListener>();
let prepValue: number | null = null;

function setPrep(v: number | null) {
  prepValue = v;
  prepSubs.forEach((fn) => fn(v));
}

export function usePrep(): number | null {
  const [v, setV] = useState<number | null>(prepValue);
  useEffect(() => {
    prepSubs.add(setV);
    setV(prepValue);
    return () => {
      prepSubs.delete(setV);
    };
  }, []);
  return v;
}

/** Ask native code for a playable audio URL. Null when it cannot help. */
export async function nativeResolve(videoId: string): Promise<NativeAudio | null> {
  if (!canNativeStream()) return null;
  try {
    const r = await AwStream.resolve({ videoId });
    return r?.url ? r : null;
  } catch {
    return null;
  }
}

/** Download (or reuse) the track in the app cache and return a local URL. */
export async function nativeDownload(
  videoId: string,
  audio: NativeAudio,
  onProgress?: (pct: number) => void,
): Promise<string | null> {
  if (!canNativeStream()) return null;
  let handle: PluginListenerHandle | null = null;
  try {
    handle = await AwStream.addListener('progress', (ev: any) => {
      if (ev?.videoId !== videoId) return;
      const pct = typeof ev?.pct === 'number' ? ev.pct : 0;
      setPrep(pct);
      onProgress?.(pct);
    });
    const res = await AwStream.download({ videoId, url: audio.url, ext: audio.ext ?? 'm4a' });
    if (!res?.path) return null;
    return Capacitor.convertFileSrc(res.path);
  } catch {
    return null;
  } finally {
    setPrep(null);
    try {
      await handle?.remove();
    } catch {
      /* already gone */
    }
  }
}

export async function streamCacheInfo(): Promise<{ bytes: number; files: number } | null> {
  if (!canNativeStream()) return null;
  try {
    return await AwStream.cacheInfo();
  } catch {
    return null;
  }
}

export async function purgeStreamCache(): Promise<number> {
  if (!canNativeStream()) return 0;
  try {
    const r = await AwStream.purge();
    return r?.freed ?? 0;
  } catch {
    return 0;
  }
}
