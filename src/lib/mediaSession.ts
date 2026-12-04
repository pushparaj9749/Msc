import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * Background playback.
 *
 * An Android WebView is treated like a web page: once the screen goes off or
 * the app is minimised, the OS is free to freeze it and the <audio> element
 * dies with it. The fix is not in JS at all — we need a **foreground service**
 * of type `mediaPlayback` plus a media notification, which is exactly what
 * capacitor-music-controls-plugin provides. It also gives us lock-screen and
 * headset controls for free.
 */
type MusicControlsInfo = {
  track?: string;
  artist?: string;
  album?: string;
  isPlaying?: boolean;
  dismissable?: boolean;
  hasPrev?: boolean;
  hasNext?: boolean;
  hasClose?: boolean;
  ticker?: string;
  notificationIcon?: string;
};

type MusicControlsPlugin = {
  create: (o: MusicControlsInfo) => Promise<unknown>;
  destroy: () => Promise<unknown>;
  updateIsPlaying: (o: { isPlaying: boolean; elapsed?: number }) => void;
  updateDismissable: (o: { dismissable: boolean }) => void;
};

const MusicControls = registerPlugin<MusicControlsPlugin>('MusicControls');

const native = () => Capacitor.isNativePlatform();

let wired = false;
let shown = false;
let lastKey = '';

export type MediaHandlers = {
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onStop: () => void;
};

/** Listen for lock-screen / notification / headset buttons. */
export function initMediaSession(handlers: MediaHandlers) {
  if (!native() || wired) return;
  wired = true;

  // The Android bridge dispatches these as document events (data copied onto
  // the event itself), iOS would use plugin listeners — we only ship Android.
  const onEvent = (ev: any) => {
    const msg: string =
      ev?.message ?? ev?.detail?.message ?? ev?.data?.message ?? '';
    if (msg.endsWith('music-controls-play')) handlers.onPlay();
    else if (msg.endsWith('music-controls-pause')) handlers.onPause();
    else if (msg.endsWith('music-controls-next')) handlers.onNext();
    else if (msg.endsWith('music-controls-previous')) handlers.onPrev();
    else if (msg.endsWith('music-controls-destroy')) handlers.onStop();
  };
  document.addEventListener('controlsNotification', onEvent as EventListener);
  // headset unplug / media button
  document.addEventListener('music-controls-headset', onEvent as EventListener);
}

/** Create or refresh the notification + foreground service. */
export async function syncMediaSession(
  track: { title: string; artist: string } | null,
  playing: boolean,
) {
  if (!native()) return;
  try {
    if (!track) {
      if (shown) {
        shown = false;
        lastKey = '';
        await MusicControls.destroy();
      }
      return;
    }
    const key = `${track.title}|${track.artist}`;
    if (!shown || key !== lastKey) {
      lastKey = key;
      shown = true;
      await MusicControls.create({
        track: track.title,
        artist: track.artist,
        album: 'AnkitWave 09D',
        isPlaying: playing,
        dismissable: true,
        hasPrev: true,
        hasNext: true,
        hasClose: true,
        ticker: `AnkitWave · ${track.title}`,
      });
    } else {
      MusicControls.updateIsPlaying({ isPlaying: playing });
    }
  } catch {
    /* plugin missing (web build) or notification blocked */
  }
}

export async function stopMediaSession() {
  if (!native() || !shown) return;
  shown = false;
  lastKey = '';
  try {
    await MusicControls.destroy();
  } catch {
    /* ignore */
  }
}
