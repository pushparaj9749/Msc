import { Capacitor, registerPlugin } from '@capacitor/core';
import { useEffect, useState } from 'react';

/**
 * Permissions, asked properly.
 *
 * A WebView cannot ask Android for anything useful by itself, and the two
 * permissions this app *actually* needs are the two that decide whether music
 * survives the screen going off:
 *
 *   notifications → Android 13+ hides the media notification (and the media
 *                   foreground service behind it) unless this is granted.
 *   battery       → Doze and OEM task killers freeze background audio even
 *                   when the foreground service is running.
 *
 * `AwPermissionsPlugin.java` does the native side. Everything here degrades to
 * a no-op in the browser.
 */
export type PermState = 'granted' | 'prompt' | 'blocked' | 'unsupported';

export type PermStatus = {
  native: boolean;
  sdk: number;
  notifications: PermState;
  battery: PermState;
};

type Raw = { sdk: number; notifications: PermState; battery: PermState };

type AwPermissionsApi = {
  status: () => Promise<Raw>;
  requestNotifications: () => Promise<Raw>;
  requestBattery: () => Promise<Raw>;
  openNotificationSettings: () => Promise<void>;
  openBatterySettings: () => Promise<void>;
  openAppSettings: () => Promise<void>;
};

const Aw = registerPlugin<AwPermissionsApi>('AwPermissions');

export const isNativeShell = () => Capacitor.isNativePlatform();

const WEB: PermStatus = {
  native: false,
  sdk: 0,
  notifications: 'unsupported',
  battery: 'unsupported',
};

function wrap(raw: Raw | undefined): PermStatus {
  if (!raw) return WEB;
  return {
    native: true,
    sdk: raw.sdk ?? 0,
    notifications: raw.notifications ?? 'unsupported',
    battery: raw.battery ?? 'unsupported',
  };
}

/** Anything still missing that would break screen-off playback. */
export function needsAttention(s: PermStatus | null): boolean {
  if (!s || !s.native) return false;
  return s.notifications !== 'granted' || s.battery !== 'granted';
}

/* ── one shared cache so every component shows the same truth ── */

let cache: PermStatus | null = null;
let inflight: Promise<PermStatus> | null = null;
const subs = new Set<(s: PermStatus) => void>();

function publish(s: PermStatus) {
  cache = s;
  subs.forEach((fn) => fn(s));
  return s;
}

export async function checkPerms(force = false): Promise<PermStatus> {
  if (!isNativeShell()) return publish(WEB);
  if (cache && !force) return cache;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      return publish(wrap(await Aw.status()));
    } catch {
      return publish(WEB);
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

export async function askNotifications(): Promise<PermStatus> {
  if (!isNativeShell()) return publish(WEB);
  try {
    return publish(wrap(await Aw.requestNotifications()));
  } catch {
    return checkPerms(true);
  }
}

export async function askBattery(): Promise<PermStatus> {
  if (!isNativeShell()) return publish(WEB);
  try {
    return publish(wrap(await Aw.requestBattery()));
  } catch {
    return checkPerms(true);
  }
}

export async function openNotificationSettings() {
  if (!isNativeShell()) return;
  try {
    await Aw.openNotificationSettings();
  } catch {
    /* ignore */
  }
}

export async function openBatterySettings() {
  if (!isNativeShell()) return;
  try {
    await Aw.openBatterySettings();
  } catch {
    /* ignore */
  }
}

export async function openAppSettings() {
  if (!isNativeShell()) return;
  try {
    await Aw.openAppSettings();
  } catch {
    /* ignore */
  }
}

/** Follow the user back from the Android settings screens. */
export function initPermWatch() {
  if (!isNativeShell()) return;
  const onVis = () => {
    if (document.visibilityState === 'visible') void checkPerms(true);
  };
  document.addEventListener('visibilitychange', onVis);
  void checkPerms(true);
}

export function usePerms(): PermStatus | null {
  const [s, setS] = useState<PermStatus | null>(cache);
  useEffect(() => {
    subs.add(setS);
    if (!cache) void checkPerms();
    return () => {
      subs.delete(setS);
    };
  }, []);
  return s;
}

/** Human word for a state — used by the Settings card and the sheet. */
export function permLabel(s: PermState): string {
  switch (s) {
    case 'granted':
      return 'Allowed';
    case 'blocked':
      return 'Blocked';
    case 'prompt':
      return 'Not allowed';
    default:
      return 'Not needed here';
  }
}
