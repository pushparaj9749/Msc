/**
 * Self-test — "gaana kyun nahi chal raha" ka jawab, app ke andar.
 *
 * Everything the player depends on is probed separately so a screenshot tells
 * us which layer broke: the phone's audio output, the free mirrors, the direct
 * stream, the YouTube embed, or the permissions Android withholds.
 */
import { loadServers, saveServers } from './servers';
import { resolveAudio } from './api';
import { loadYouTubeAPI, youtube } from './youtube';
import { activeDeck } from './audio';
import { checkPerms, type PermStatus } from './perms';
import { canNativeStream, nativeResolveDetailed, nativeSearch, streamCacheInfo } from './stream';
import { cobaltRace } from './extract';

export type ProbeRow = {
  name: string;
  kind: 'piped' | 'invidious' | 'custom';
  ok: boolean;
  ms: number;
  detail: string;
};

export type Report = {
  at: string;
  online: boolean;
  audioCtx: string;
  decode: boolean;
  direct: { ok: boolean; ms: number; detail: string };
  cobalt: { ok: boolean; ms: number; detail: string };
  nativeStream: { available: boolean; ok: boolean; ms: number; detail: string };
  nativeSearch: { available: boolean; ok: boolean; ms: number; detail: string };
  cache: { files: number; bytes: number } | null;
  embed: { ok: boolean; ms: number; detail: string };
  embedPlay: { rolling: boolean; detail: string };
  mirrors: ProbeRow[];
  perms: PermStatus | null;
  codec: boolean;
  ua: string;
};

/** A rock-solid, always-embeddable test video (11 chars). */
export const TEST_VIDEO = 'dQw4w9WgXcQ';

const TIMEOUT = 5000;

async function withTimeout<T>(p: Promise<T>, ms = TIMEOUT): Promise<T> {
  let timer = 0;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error('timeout')), ms);
  });
  try {
    return await Promise.race([p, timeout]);
  } finally {
    window.clearTimeout(timer);
  }
}

const isPipedLike = (base: string) => /piped|piapi|ggtyler|ducks|privacydev|orangenet|drgns/.test(base);
const isInvidiousLike = (base: string) => /inv|yewtu|invidious|tux\.pizza|melmac/.test(base);

/** Probe one mirror: does it answer, and does it hand out an audio URL? */
export async function probeMirror(base: string, custom = false): Promise<ProbeRow> {
  const started = performance.now();
  const kind: ProbeRow['kind'] = custom ? 'custom' : isPipedLike(base) ? 'piped' : isInvidiousLike(base) ? 'invidious' : 'piped';
  const done = (ok: boolean, detail: string): ProbeRow => ({
    name: base.replace('https://', ''),
    kind,
    ok,
    ms: Math.round(performance.now() - started),
    detail,
  });

  try {
    if (kind === 'invidious') {
      const d = await withTimeout(
        fetch(`${base}/api/v1/videos/${TEST_VIDEO}?fields=adaptiveFormats`).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.json();
        }),
      );
      const n = ((d?.adaptiveFormats ?? []) as any[]).filter((f) => String(f.type ?? '').startsWith('audio')).length;
      return done(n > 0, n > 0 ? `${n} audio formats` : 'formats khaali');
    }
    const d = await withTimeout(
      fetch(`${base}/streams/${TEST_VIDEO}`).then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      }),
    );
    const n = ((d?.audioStreams ?? []) as any[]).filter((x) => x.url).length;
    return done(n > 0, n > 0 ? `${n} audio streams` : 'streams khaali');
  } catch (e: any) {
    return done(false, e?.message === 'timeout' ? 'timeout 5s' : e?.message ?? 'fail');
  }
}

export async function probeAllMirrors(): Promise<ProbeRow[]> {
  const custom = loadServers();
  const rest = [...PIPED_PICK, ...INV_PICK].filter((b) => !custom.includes(b));
  const rows = await Promise.all([
    ...custom.map((b) => probeMirror(b, true)),
    ...rest.map((b) => probeMirror(b)),
  ]);
  return rows.sort((a, b) => Number(b.ok) - Number(a.ok) || a.ms - b.ms);
}

/* Kept small on purpose: probing 25 dead mirrors takes too long to watch. */
const PIPED_PICK = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.ducks.party',
  'https://piapi.ggtyler.dev',
];
const INV_PICK = ['https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://yewtu.be', 'https://inv.tux.pizza'];

/** Does this phone/WebView let Web Audio decode anything at all? */
function canDecode(): boolean {
  try {
    const d = activeDeck();
    const Ctx = d.ctx ?? new (window.AudioContext || (window as any).webkitAudioContext)();
    const buf = Ctx.createBuffer(1, 1, 22050);
    return !!buf;
  } catch {
    return false;
  }
}

/** Play a short, clean 528 Hz tone straight out of the master bus. */
export async function playTestTone(seconds = 1.4): Promise<boolean> {
  try {
    const d = activeDeck();
    if (!d.ctx) await d.init();
    const ctx = d.ctx;
    if (!ctx) return false;
    await ctx.resume();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 528;
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    gain.gain.setValueAtTime(0.22, now + seconds - 0.25);
    gain.gain.linearRampToValueAtTime(0, now + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.05);
    return true;
  } catch {
    return false;
  }
}

export async function runSelfTest(): Promise<Report> {
  const startedAll = performance.now();

  // 1. network reachability, without CORS headaches
  let online = false;
  try {
    await withTimeout(
      fetch('https://www.youtube.com/generate_204', { mode: 'no-cors', cache: 'no-store' }).then(() => undefined),
      4000,
    );
    online = true;
  } catch {
    online = false;
  }

  // 2. the audio graph
  let audioCtx = 'banaya nahi';
  try {
    const d = activeDeck();
    if (!d.ctx) await d.init();
    audioCtx = d.ctx?.state ?? 'unknown';
    if (d.ctx?.state === 'suspended') await d.ctx.resume();
    audioCtx = `${audioCtx} → ${d.ctx?.state ?? '?'}`;
  } catch (e: any) {
    audioCtx = `fail: ${e?.message ?? 'unknown'}`;
  }

  // 2b. native resolver (no mirrors, no CORS)
  const nativeStream = { available: canNativeStream(), ok: false, ms: 0, detail: 'web build — not available' };
  const nativeSearchRow = { available: canNativeStream(), ok: false, ms: 0, detail: 'web build — not available' };

  if (nativeStream.available) {
    const nStart = performance.now();
    try {
      const r = await withTimeout(nativeResolveDetailed(TEST_VIDEO), 20000);
      nativeStream.ms = r.ms ?? Math.round(performance.now() - nStart);
      if (r.audio) {
        nativeStream.ok = true;
        nativeStream.detail = `itag ${r.audio.itag} · ${r.audio.client} · ${Math.round((r.audio.bytes || 0) / 1024)} KB`;
      } else {
        nativeStream.detail = r.error ?? 'koi audio format nahi mila';
      }
    } catch (e: any) {
      nativeStream.detail = e?.message === 'timeout' ? 'timeout 20s' : e?.message ?? 'fail';
      nativeStream.ms = Math.round(performance.now() - nStart);
    }

    const sStart = performance.now();
    try {
      const items = await withTimeout(nativeSearch('arijit singh best songs'), 15000);
      nativeSearchRow.ok = !!items?.length;
      nativeSearchRow.detail = items?.length ? `${items.length} results · ${items[0].artist}` : 'search khaali';
    } catch (e: any) {
      nativeSearchRow.detail = e?.message === 'timeout' ? 'timeout 15s' : e?.message ?? 'fail';
    }
    nativeSearchRow.ms = Math.round(performance.now() - sStart);
  }

  // 2c. cobalt tunnel — the CORS-clean path Web Audio needs
  const cobalt = { ok: false, ms: 0, detail: '' };
  {
    const cStart = performance.now();
    try {
      const r = await withTimeout(cobaltRace(TEST_VIDEO), 16000);
      cobalt.ok = true;
      cobalt.detail = `${r.via} · ${new URL(r.url).host}`;
    } catch (e: any) {
      cobalt.detail = e?.message === 'timeout' ? 'timeout 16s' : e?.message ?? 'fail';
    }
    cobalt.ms = Math.round(performance.now() - cStart);
  }

  // 3. direct stream (the DSP path)
  const direct = { ok: false, ms: 0, detail: '' };
  const dStart = performance.now();
  try {
    const url = await withTimeout(resolveAudio(TEST_VIDEO), 22000);
    direct.ok = true;
    direct.detail = new URL(url).host;
  } catch (e: any) {
    direct.detail = e?.message === 'timeout' ? 'timeout 22s' : e?.message ?? 'fail';
  }
  direct.ms = Math.round(performance.now() - dStart);

  // 4. YouTube embed path (the always-available fallback)
  const embed = { ok: false, ms: 0, detail: '' };
  const eStart = performance.now();
  try {
    await withTimeout(loadYouTubeAPI(), 12000);
    embed.ok = !!(window as any).YT?.Player;
    embed.detail = embed.ok ? 'IFrame API loaded' : 'API object missing';
  } catch (e: any) {
    embed.detail = e?.message === 'timeout' ? 'timeout 12s' : e?.message ?? 'fail';
  }
  embed.ms = Math.round(performance.now() - eStart);

  // 4b. does the embed *actually play* (not just load)? Muted 6 s probe.
  const embedPlay = { rolling: false, detail: 'skip' };
  if (embed.ok) {
    const t = await youtube.trial(TEST_VIDEO);
    embedPlay.rolling = t.rolling;
    embedPlay.detail = t.rolling
      ? `rolling · state ${t.state} · ready ${t.ready}`
      : `nahi chala · state ${t.state} · ready ${t.ready}`;
  }

  const [mirrors, perms, cache] = await Promise.all([probeAllMirrors(), checkPerms(true), streamCacheInfo()]);

  return {
    at: new Date().toLocaleString(),
    online,
    audioCtx,
    decode: canDecode(),
    direct,
    cobalt,
    nativeStream,
    nativeSearch: nativeSearchRow,
    cache,
    embed,
    embedPlay,
    mirrors,
    perms,
    codec: typeof (window as any).MediaSource !== 'undefined',
    ua: navigator.userAgent,
  };
}

/** Auto-fix: put every mirror that answered at the front of the server list. */
export function saveWorkingMirrors(rows: ProbeRow[]): string[] {
  const ok = rows.filter((r) => r.ok).map((r) => `https://${r.name}`);
  if (!ok.length) return loadServers();
  // fastest first, keep whatever the user already added
  return saveServers([...ok, ...loadServers()]);
}

/** Plain-text version for the copy button (shows up in WhatsApp easily). */
export function reportText(r: Report): string {
  const L: string[] = [];
  L.push(`AnkitWave 09D · self-test ${r.at}`);
  L.push(`device: ${r.ua}`);
  L.push('');
  L.push(`internet      ${r.online ? 'OK' : 'FAIL'}`);
  L.push(`audio engine  ${r.audioCtx}${r.decode ? '' : ' (decode FAIL)'}`);
  L.push(`native stream ${r.nativeStream.ok ? 'OK' : 'FAIL'} ${r.nativeStream.ms}ms ${r.nativeStream.detail}`);
  L.push(`native search ${r.nativeSearch.ok ? 'OK' : 'FAIL'} ${r.nativeSearch.ms}ms ${r.nativeSearch.detail}`);
  L.push(`cobalt tunnel ${r.cobalt.ok ? 'OK' : 'FAIL'} ${r.cobalt.ms}ms ${r.cobalt.detail}`);
  L.push(`direct stream ${r.direct.ok ? 'OK' : 'FAIL'} ${r.direct.ms}ms ${r.direct.detail}`);
  if (r.cache) L.push(`cache         ${r.cache.files} files · ${Math.round(r.cache.bytes / 1048576)} MB`);
  L.push(`youtube embed ${r.embed.ok ? 'OK' : 'FAIL'} ${r.embed.ms}ms ${r.embed.detail}`);
  L.push(`embed plays   ${r.embedPlay.rolling ? 'OK' : 'FAIL'} ${r.embedPlay.detail}`);
  if (r.perms) {
    L.push(`permissions   notifications=${r.perms.notifications} battery=${r.perms.battery}`);
  }
  L.push('');
  L.push('mirrors:');
  if (!r.mirrors.length) L.push('  (koi nahi)');
  r.mirrors.forEach((m) => L.push(`  ${m.ok ? 'OK  ' : 'FAIL'} ${m.ms
    .toString()
    .padStart(5)}ms  ${m.name}  ${m.detail}`));
  L.push('');
  L.push('Tip: jo mirror OK ho use Settings → Stream servers me add karo.');
  return L.join('\n');
}
