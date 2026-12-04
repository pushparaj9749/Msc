/**
 * Native bits — only active inside the Android build, safely no-ops in the browser.
 */
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';

export const isNative = () => Capacitor.isNativePlatform();

/** Dark, edge-to-edge status bar to match the brand. */
export async function initStatusBar() {
  if (!isNative()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#0A0B0E' });
    await StatusBar.setOverlaysWebView({ overlay: false });
  } catch {
    /* plugin missing on this platform */
  }
}

/** Android hardware back: go home first, only exit from the home screen. */
export async function initBackButton(onBack: () => boolean) {
  if (!isNative()) return;
  try {
    await CapApp.addListener('backButton', ({ canGoBack }) => {
      const handled = onBack();
      if (!handled && !canGoBack) {
        void CapApp.minimizeApp();
      }
    });
  } catch {
    /* ignore */
  }
}

/** Tiny haptic tick on transport controls. */
export function tap(style: 'light' | 'medium' = 'light') {
  if (!isNative()) return;
  void Haptics.impact({ style: style === 'light' ? ImpactStyle.Light : ImpactStyle.Medium }).catch(() => {});
}

export async function shareApp() {
  const url = 'https://github.com/pushparaj9749/Msc/releases/latest';
  try {
    if (isNative()) {
      await Share.share({
        title: 'AnkitWave 09D',
        text: 'YouTube-only music player with 8D audio, 12 visualizers aur 120 presets. Bilkul free.',
        url,
        dialogTitle: 'Share AnkitWave 09D',
      });
      return true;
    }
    if (navigator.share) {
      await navigator.share({ title: 'AnkitWave 09D', url });
      return true;
    }
    await navigator.clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}
