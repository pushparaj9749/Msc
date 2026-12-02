/**
 * Custom stream servers.
 *
 * Everything free is community-run: a Piped/Invidious instance can be fast
 * today and dead tomorrow — and the moment they all fail we fall back to the
 * YouTube iframe, which cannot play in the background and cannot be processed
 * by Web Audio (so no presets, no 8D).
 *
 * Letting the user add their own instance is the only ₹0 way to make the
 * direct-stream path reliable: their own instance is tried first in every race.
 */
const KEY = 'aw-custom-servers';

export function loadServers(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveServers(urls: string[]): string[] {
  const seen = new Set<string>();
  const clean = urls
    .map((u) => u.trim().replace(/\/+$/, ''))
    .filter((u) => /^https?:\/\/[^\s]+$/i.test(u))
    .filter((u) => {
      const key = u.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
  try {
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch {
    /* storage full / private mode */
  }
  return clean;
}

/** Popular public instances, offered as one-tap suggestions in Settings. */
export const SUGGESTED_SERVERS = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://pipedapi.ducks.party',
];
