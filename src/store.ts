import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { youtube } from './lib/youtube';
import {
  activeDeck,
  idleDeck,
  activateDeck,
  activeDeckName,
  bothDecks,
  setAllVolumes,
  setAllModes,
  setAllPresets,
} from './lib/audio';
import { NEUTRAL, byId as presetById, type Preset } from './lib/presets';
import { THEMES, applyTheme, type Theme } from './lib/themes';
import { applyTypography } from './lib/type';
import { resolveAudio, resolveMeta, fetchLyrics, prefetchAudio, type Track, type LyricLine } from './lib/api';
import { notePlay } from './lib/taste';

export type View = 'home' | 'player' | 'library' | 'tools' | 'settings' | 'themes' | 'presets';

export type FeatureId =
  | 'visualizer'
  | 'themes'
  | 'presets'
  | 'lyrics'
  | 'sleep'
  | 'pomodoro'
  | 'ambience'
  | 'slowed'
  | 'weather'
  | 'jam'
  | 'gestures'
  | 'wheel'
  | 'journal'
  | 'vinyl'
  | 'driving'
  | 'recovery'
  | 'guess'
  | 'karaoke'
  | 'crossfade'
  | 'smart';

export type FeatureMeta = {
  id: FeatureId;
  name: string;
  desc: string;
  icon: string;
  cat: 'Audio' | 'Visual' | 'Tools' | 'Play';
  hot?: boolean;
};

/** Everything here is OFF by default — the golden rule. */
export const FEATURES: FeatureMeta[] = [
  { id: 'visualizer', name: '3D Visualizer', desc: '12 audio-reactive WebGL scenes, auto-rotating.', icon: 'cube', cat: 'Visual', hot: true },
  { id: 'themes', name: 'Theme Gallery', desc: '100+ hand-tuned colour systems for UI + 3D.', icon: 'palette', cat: 'Visual' },
  { id: 'presets', name: 'Audio Preset Vault', desc: '64 hand-tuned DSP presets — 8D orbit, tape, cathedral…', icon: 'sliders', cat: 'Audio', hot: true },
  { id: 'lyrics', name: 'Synced Lyrics', desc: 'Line-by-line glow via lrclib (no key).', icon: 'text', cat: 'Audio' },
  { id: 'sleep', name: 'Sleep Mode', desc: 'Timer + 90s fade-out + AMOLED blackout.', icon: 'moon', cat: 'Tools' },
  { id: 'pomodoro', name: 'Focus Engine', desc: '25/5 Pomodoro with session playlists.', icon: 'timer', cat: 'Tools' },
  { id: 'ambience', name: 'Ambience Mixer', desc: '16 real 4-minute loops — rain, ocean, fire, café, forest…', icon: 'cloudRain', cat: 'Audio', hot: true },
  { id: 'slowed', name: 'Slowed / Nightcore', desc: 'One-tap slowed+reverb and nightcore.', icon: 'waveform', cat: 'Audio' },
  { id: 'weather', name: 'Weather Sync', desc: 'Open-Meteo picks the mood for you.', icon: 'sun', cat: 'Play' },
  { id: 'jam', name: 'Jam Sync', desc: 'Peer-to-peer room, same second on every device.', icon: 'users', cat: 'Play' },
  { id: 'gestures', name: 'Motion Gestures', desc: 'Shake to skip, face-down to pause.', icon: 'phone', cat: 'Play' },
  { id: 'wheel', name: 'Decision Wheel', desc: '“Kya sunu?” — spin and stop debating.', icon: 'target', cat: 'Play' },
  { id: 'journal', name: 'Song Journal', desc: 'Attach a memory to any track.', icon: 'book', cat: 'Tools' },
  { id: 'vinyl', name: '3D Vinyl Shelf', desc: 'Browse the library as a record shelf.', icon: 'disc', cat: 'Visual' },
  { id: 'driving', name: 'Driving Mode', desc: 'Giant buttons, eyes-free controls.', icon: 'car', cat: 'Play' },
  { id: 'recovery', name: 'Gaana Recovery', desc: 'Resume the exact second after a crash.', icon: 'history', cat: 'Tools' },
  { id: 'guess', name: 'Guess The Song', desc: 'Party quiz with typo-proof fuzzy answers.', icon: 'gamepad', cat: 'Play' },
  { id: 'karaoke', name: 'Mic / Karaoke', desc: 'Live sur meter — pitch, cents aur score.', icon: 'mic', cat: 'Audio' },
  { id: 'smart', name: 'Smart Home', desc: 'Taste ke hisaab se “Aapke liye” rows — naye user ko curated se shuruaat.', icon: 'sparkles', cat: 'Play', hot: true },
  { id: 'crossfade', name: 'Crossfade', desc: 'Dual-deck: next track 6s pehle fade-in hota hai, zero gap.', icon: 'wave', cat: 'Audio', hot: true },
];

type JournalEntry = { text: string; at: number };

type PlayerState = {
  view: View;
  setView: (v: View) => void;

  features: Record<string, boolean>;
  toggleFeature: (id: FeatureId) => void;
  isOn: (id: FeatureId) => boolean;

  themeId: string;
  theme: Theme;
  setTheme: (id: string) => void;

  fontId: string;
  setFont: (id: string) => void;

  presetId: string;
  preset: Preset;
  presetPulse: number;
  /** 0…1.6 — how hard the preset hits. */
  presetIntensity: number;
  /** per-preset tweaks the user made in the Fine-tune panel. */
  presetTune: Partial<Preset>;
  tuned: boolean;
  setPreset: (id: string) => void;
  setPresetIntensity: (v: number) => void;
  tunePreset: <K extends keyof Preset>(key: K, value: Preset[K]) => void;
  resetTune: () => void;
  /** hold-to-compare: true routes raw audio around the DSP. */
  abCompare: (on: boolean) => void;
  /** try to move the current track from the embed onto a direct stream */
  tryDsp: (force?: boolean, silent?: boolean) => Promise<void>;

  queue: Track[];
  index: number;
  current: Track | null;
  setQueue: (tracks: Track[], startAt?: number) => void;
  enqueue: (track: Track) => void;
  playIndex: (i: number) => Promise<void>;

  playing: boolean;
  loading: boolean;
  error: string | null;
  backend: 'audio' | 'yt';
  playbackMode: 'auto' | 'direct' | 'embed';
  setPlaybackMode: (m: 'auto' | 'direct' | 'embed') => void;
  /** embed mode: show the YouTube video, or keep it transparent and audio-only */
  showVideo: boolean;
  setShowVideo: (v: boolean) => void;
  unlocked: boolean;
  unlock: () => Promise<void>;
  toggle: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;

  volume: number;
  setVolume: (v: number) => void;
  muted: boolean;
  setMuted: (m: boolean) => void;

  shuffle: boolean;
  setShuffle: (s: boolean) => void;
  repeat: 'off' | 'one' | 'all';
  cycleRepeat: () => void;

  position: number;
  duration: number;
  tick: (pos: number, dur: number) => void;
  seekTo: (sec: number) => void;

  lyrics: LyricLine[];
  loadLyrics: () => Promise<void>;

  history: Track[];
  favorites: string[];
  toggleFavorite: (id: string) => void;
  journal: Record<string, JournalEntry>;
  setJournal: (id: string, text: string) => void;

  sleepMinutes: number | null;
  sleepEndsAt: number | null;
  setSleep: (min: number | null) => void;

  ambience: Record<string, number>;
  setAmbience: (key: string, v: number) => void;

  lastSaved: { trackId: string; pos: number } | null;

  /** in-app self-test overlay */
  selfTest: boolean;
  setSelfTest: (v: boolean) => void;
  /** reload the current track from scratch */
  retry: () => Promise<void>;
};

const usable = (t: Track | null | undefined): t is Track => !!t && !!t.id;
let consecutiveFailures = 0;

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => ({
      view: 'home',
      setView: (v) => set({ view: v }),

      // Smart Home is the one exception to the off-by-default rule: suggestions
      // on Home were an explicit request, so they ship enabled (and stay
      // switchable in Feature Lab).
      features: { smart: true },
      toggleFeature: (id) =>
        set((s) => ({ features: { ...s.features, [id]: !s.features[id] } })),
      isOn: (id) => !!get().features[id],

      themeId: THEMES[0].id,
      theme: THEMES[0],
      setTheme: (id) => {
        const t = THEMES.find((x) => x.id === id) ?? THEMES[0];
        applyTheme(t);
        set({ themeId: t.id, theme: t });
      },

      fontId: 'classic',
      setFont: (id) => {
        applyTypography(id);
        set({ fontId: id });
      },

      presetId: NEUTRAL.id,
      preset: NEUTRAL,
      presetPulse: 0,
      presetIntensity: 1,
      presetTune: {},
      tuned: false,
      setPreset: (id) => {
        const p = presetById(id);
        // a preset tap is a user gesture — make sure the graph exists first
        if (!activeDeck().ctx) void get().unlock();
        setAllPresets(p, get().presetIntensity);
        if (get().backend === 'yt') youtube.setRate(p.rate);
        set({ presetId: p.id, preset: p, presetPulse: Date.now(), presetTune: {}, tuned: false });

        // A preset you can hear is the whole point: if this one needs real DSP
        // and we are stuck on the embed, quietly go looking for a direct stream.
        const eq = Math.abs(p.sub) + Math.abs(p.bass) + Math.abs(p.low) +
          Math.abs(p.mid) + Math.abs(p.high) + Math.abs(p.air);
        const needsDsp = p.orbit > 0.03 || p.wet > 0.08 || p.drive > 0.05 ||
          Math.abs(p.width - 1) > 0.02 || eq > 2.5;
        // a preset you can hear matters more than a background preference:
        // force a quiet re-resolve every time a DSP-heavy preset is picked
        if (needsDsp && get().backend === 'yt') void get().tryDsp(true, true);
      },
      setPresetIntensity: (v) => {
        const k = Math.max(0, Math.min(1.6, v));
        setAllPresets(get().preset, k);
        set({ presetIntensity: k });
      },
      tunePreset: (key, value) => {
        const base = presetById(get().presetId);
        const presetTune = { ...get().presetTune, [key]: value };
        const preset = { ...base, ...presetTune };
        if (!activeDeck().ctx) void get().unlock();
        setAllPresets(preset, get().presetIntensity);
        if (get().backend === 'yt' && key === 'rate') youtube.setRate(preset.rate);
        set({ preset, presetTune, tuned: true });
      },
      abCompare: (on) => setAllModes(on ? 'safe' : 'studio'),
      tryDsp: async (force = false, silent = false) => {
        const s = get();
        if (!s.current || s.backend === 'audio' || dspTrying) return;
        // never hammer the mirrors once a track has already refused to give a
        // direct stream — the explicit button tap can still force one retry
        if (!force && dspFailed.has(s.current.id)) return;
        dspTrying = true;
        // keep the song where it was instead of starting over
        const resumeAt = Math.max(0, youtube.currentTime || s.position || 0);
        if (!silent) set({ loading: true, error: null });
        try {
          // warms the stream cache + proves it is CORS-clean; playIndex then hits it
          await resolveAudio(s.current.id);
          await get().playIndex(s.index);
          if (get().backend === 'audio' && resumeAt > 2) activeDeck().seek(resumeAt);
          set({ loading: false });
        } catch {
          if (s.current) dspFailed.add(s.current.id);
          set({
            loading: false,
            ...(silent
              ? {}
              : { error: 'Direct stream nahi mila — is gaane pe DSP nahi chalega (embed chalu hai).' }),
          });
        } finally {
          dspTrying = false;
        }
      },
      resetTune: () => {
        const base = presetById(get().presetId);
        setAllPresets(base, get().presetIntensity);
        set({ preset: base, presetTune: {}, tuned: false, presetPulse: Date.now() });
      },

      queue: [],
      index: -1,
      current: null,
      setQueue: (tracks, startAt = 0) => {
        set({ queue: tracks, index: startAt });
        void get().playIndex(startAt);
      },
      enqueue: (track) => set((s) => ({ queue: [...s.queue, track] })),

      playIndex: async (i) => {
        const { queue, repeat } = get();
        if (!queue.length) return;
        if (i < 0 || i >= queue.length) {
          if (repeat === 'all') i = 0;
          else {
            set({ playing: false });
            return;
          }
        }
        const track = queue[i];
        if (!usable(track)) return;

        const mode = get().playbackMode;
        set({ loading: true, error: null, index: i, current: track, position: 0, duration: track.duration || 0, lyrics: [] });

        // Never leave the user staring at "Loading stream…" forever: if nothing
        // is playing 20 s later, say so and point at Retry / Self-test.
        window.setTimeout(() => {
          const st = get();
          if (st.index === i && st.current?.id === track.id && st.loading && !st.playing) {
            set({
              loading: false,
              error: 'Stream 20 second me nahi mila. “Dobara try” dabao ya Settings → Self-test chalao.',
            });
          }
        }, 20000);

        const recordHistory = () =>
          set((s) =>
            s.history[0]?.id === track.id
              ? { history: s.history }
              : { history: [track, ...s.history.filter((h) => h.id !== track.id)].slice(0, 60) },
          );

        const prefetchNext = () => {
          const { queue: q, index: ix } = get();
          const upcoming = q[(ix + 1) % Math.max(1, q.length)];
          if (upcoming && upcoming.id !== track.id) prefetchAudio(upcoming.id);
        };

        /* ── the official YouTube player ─────────────────────────────── */

        const wireEmbed = () => {
          youtube.onEnded = () => {
            const st = get();
            if (st.repeat === 'one') {
              youtube.seek(0);
              youtube.resume();
              return;
            }
            void st.next();
          };
          youtube.onError = (code) => {
            const st = get();
            set({
              error:
                code === 150 || code === 101
                  ? 'Yeh video owner ne embed block kiya hai — agla gaana chala rahe hain.'
                  : 'YouTube player ne yeh gaana nahi chalaya — agla try karte hain.',
              playing: false,
              loading: false,
            });
            // never dead-end on one blocked video
            if (st.queue.length > 1) window.setTimeout(() => void get().next(), 900);
          };
        };

        const markEmbedPlaying = () => {
          youtube.setVolume(get().volume);
          activeDeck().pause();
          set({ backend: 'yt', playing: true, loading: false });
          window.clearTimeout(dspRetryTimer);
          notePlay(track);
          recordHistory();
        };

        /**
         * Start the embed *synchronously*, inside the tap handler. Android only
         * allows audible playback from a fresh gesture, and every `await` before
         * playVideo() burns that gesture — which is why the old flow resolved a
         * stream first and then produced silence.
         */
        let embedStarted = false;
        if (mode !== 'direct') {
          wireEmbed();
          // already rolling on this very video (e.g. a DSP retry) → never
          // reload it, that would restart the song from zero
          const sameVideoRolling = youtube.currentVideoId === track.id && youtube.state === 1;
          embedStarted = sameVideoRolling ? true : youtube.playSync(track.id);
          if (embedStarted && !sameVideoRolling) markEmbedPlaying();
        }

        /* ── direct stream, in parallel: a free upgrade, never a blocker ── */

        const upgrade = (async (): Promise<boolean> => {
          try {
            const d = activeDeck();
            if (!d.ctx) await d.init();
            const url = await resolveAudio(track.id);
            const st = get();
            if (st.current?.id !== track.id) return false; // user moved on
            const resumeAt = embedStarted || st.backend === 'yt' ? youtube.currentTime : st.position;
            await d.load(url);
            d.setMode('studio');
            d.apply(get().preset, get().presetIntensity);
            await d.play();
            if (resumeAt > 2) d.seek(resumeAt);
            youtube.stop();
            set({ backend: 'audio', playing: true, loading: false });
            window.clearTimeout(dspRetryTimer);
            prefetchNext();
            notePlay(track);
            recordHistory();

            d.el.onended = () => {
              const { repeat: rep } = get();
              if (rep === 'one') {
                d.seek(0);
                void d.play();
                return;
              }
              void get().next();
            };
            consecutiveFailures = 0;
            d.el.onerror = () => {
              set({ loading: false, playing: false });
              // silent auto-skip on broken sources, but never loop forever
              if (consecutiveFailures >= 3) {
                consecutiveFailures = 0;
                set({ error: 'Kai tracks load nahi hue — network ya proxy issue ho sakta hai.' });
                return;
              }
              consecutiveFailures += 1;
              setTimeout(() => void get().next(), 400);
            };
            // Some Android WebViews pause the media element the moment the app is
            // backgrounded. If the user did not ask for that, bring it back.
            d.el.onpause = () => {
              if (document.visibilityState === 'visible') return;
              window.setTimeout(() => {
                const s2 = get();
                if (!s2.playing || s2.backend !== 'audio') return;
                const deck = activeDeck();
                if (deck.el.paused) void deck.play().catch(() => {});
                if (deck.ctx?.state === 'suspended') void deck.ctx.resume();
              }, 700);
            };

            // A CORS-tainted stream plays "silently" — detect that and go back to
            // the official player instead of pretending everything is fine.
            window.setTimeout(() => {
              if (document.visibilityState !== 'visible') return;
              const s2 = get();
              if (s2.backend !== 'audio' || !s2.playing) return;
              const lv = activeDeck().levels();
              if (lv && lv.level < 0.004 && activeDeck().currentTime > 1.2) {
                wireEmbed();
                void startEmbedVerified(track).catch(() => {});
              }
            }, 2400);

            return true;
          } catch {
            return false;
          }
        })();

        // 'Embed' mode means "always use YouTube's player" — never upgrade there.
        const upgraded = mode === 'embed' ? false : await upgrade;

        /* ── nothing playing yet → the verified embed path ─────────────── */

        if (!upgraded && !embedStarted) {
          if (mode !== 'direct') {
            try {
              wireEmbed();
              await startEmbedVerified(track);
              notePlay(track);
              recordHistory();
              return;
            } catch (e: any) {
              set({ loading: false, playing: false, error: e?.message ?? 'Gaana start nahi hua.' });
              return;
            }
          }
          set({
            loading: false,
            playing: false,
            error: 'Direct stream nahi mila (Direct mode). Playback mode → Auto karo, ya Settings → Self-test chalao.',
          });
          return;
        }

        if (!track.duration) {
          try {
            const meta = await resolveMeta(track.id);
            set((s) => ({
              duration: meta.duration,
              current: s.current ? { ...s.current, duration: meta.duration } : s.current,
            }));
          } catch {
            /* duration stays unknown — the player still works */
          }
        }
      },

      playing: false,
      loading: false,
      error: null,
      backend: 'audio',
      playbackMode: 'auto',
      setPlaybackMode: (m) => set({ playbackMode: m }),
      showVideo: false,
      setShowVideo: (v) => set({ showVideo: v }),
      unlocked: false,

      unlock: async () => {
        const d = activeDeck();
        if (!d.ctx) await d.init();
        else if (d.ctx.state === 'suspended') await d.ctx.resume();
        setAllVolumes(get().volume);
        setAllModes('studio');
        // presets chosen before the graph existed must be applied now
        setAllPresets(get().preset, get().presetIntensity);
        set({ unlocked: true });
      },

      toggle: async () => {
        const { playing, current, queue, index } = get();
        if (!current) {
          if (queue.length) await get().playIndex(Math.max(0, index));
          return;
        }
        await get().unlock();
        const onYt = get().backend === 'yt';
        if (playing) {
          if (onYt) youtube.pause();
          else activeDeck().pause();
          set({ playing: false });
        } else {
          try {
            if (onYt) youtube.resume();
            else await activeDeck().play();
            set({ playing: true });
          } catch {
            set({ playing: false, error: 'Playback blocked — tap again' });
          }
        }
      },

      next: async () => {
        const { queue, index, shuffle } = get();
        if (!queue.length) return;
        let n = index + 1;
        if (shuffle) {
          n = Math.floor(Math.random() * queue.length);
          if (queue.length > 1 && n === index) n = (n + 1) % queue.length;
        }
        if (n >= queue.length) n = 0;
        await get().playIndex(n);
      },

      prev: async () => {
        const { index, queue } = get();
        if (!queue.length) return;
        if (currentPosition(get) > 4) {
          if (get().backend === 'yt') youtube.seek(0);
          else activeDeck().seek(0);
          return;
        }
        const p = index - 1 < 0 ? queue.length - 1 : index - 1;
        await get().playIndex(p);
      },

      volume: 0.8,
      setVolume: (v) => {
        setAllVolumes(v);
        youtube.setVolume(v);
        set({ volume: v, muted: v === 0 });
      },
      muted: false,
      setMuted: (m) => {
        setAllVolumes(m ? 0 : get().volume);
        set({ muted: m });
      },

      shuffle: false,
      setShuffle: (s) => set({ shuffle: s }),
      repeat: 'off',
      cycleRepeat: () =>
        set((s) => ({ repeat: s.repeat === 'off' ? 'all' : s.repeat === 'all' ? 'one' : 'off' })),

      position: 0,
      duration: 0,
      tick: (pos, dur) =>
        set((s) => {
          const next: Partial<PlayerState> = { position: pos };
          if (dur && Math.abs(dur - s.duration) > 0.5) next.duration = dur;
          return next;
        }),
      seekTo: (sec) => {
        if (get().backend === 'yt') youtube.seek(sec);
        else activeDeck().seek(sec);
        set({ position: sec });
      },

      lyrics: [],
      loadLyrics: async () => {
        const { current } = get();
        if (!current) return;
        const lines = await fetchLyrics(current.artist, current.title);
        set({ lyrics: lines });
      },

      history: [],
      favorites: [],
      toggleFavorite: (id) =>
        set((s) => ({
          favorites: s.favorites.includes(id)
            ? s.favorites.filter((x) => x !== id)
            : [id, ...s.favorites],
        })),
      journal: {},
      setJournal: (id, text) =>
        set((s) => ({ journal: { ...s.journal, [id]: { text, at: Date.now() } } })),

      sleepMinutes: null,
      sleepEndsAt: null,
      setSleep: (min) =>
        set({ sleepMinutes: min, sleepEndsAt: min ? Date.now() + min * 60_000 : null }),

      ambience: {
        rain: 0, storm: 0, ocean: 0, wind: 0, fireplace: 0, night: 0,
        train: 0, cafe: 0, stream: 0, thunder: 0, fan: 0, birds: 0,
        airplane: 0, underwater: 0, 'rain-window': 0, forest: 0,
      },
      setAmbience: (key, v) => set((s) => ({ ambience: { ...s.ambience, [key]: v } })),

      lastSaved: null,

      selfTest: false,
      setSelfTest: (v) => set({ selfTest: v }),
      retry: async () => {
        const s = get();
        if (s.index < 0) {
          set({ error: 'Pehle koi gaana chuno.' });
          return;
        }
        set({ error: null });
        dspFailed.clear();
        await get().playIndex(s.index);
      },
    }),
    {
      name: 'ankitwave-09d',
      version: 1,
      partialize: (s) => ({
        features: s.features,
        themeId: s.themeId,
        fontId: s.fontId,
        playbackMode: s.playbackMode,
        showVideo: s.showVideo,
        presetId: s.presetId,
        presetIntensity: s.presetIntensity,
        volume: s.volume,
        favorites: s.favorites,
        history: s.history.slice(0, 30),
        journal: s.journal,
        shuffle: s.shuffle,
        repeat: s.repeat,
        lastSaved: s.lastSaved,
      }),

    },
  ),
);

/** True dual-deck crossfade: next track fades in while the current one fades out. */
let fading = false;
/** guards the "please find me a direct stream" retry */
let dspTrying = false;
let dspRetryTimer = 0;

/**
 * While a track sits on the YouTube embed we quietly keep looking for a direct
 * stream: right away, then after 25 s, then after 60 s. Finding one is the only
 * way the song survives a locked screen with DSP intact.
 */
function scheduleDspRetry(attempt = 0) {
  window.clearTimeout(dspRetryTimer);
  if (attempt > 2) return;
  const delay = attempt === 0 ? 6000 : 25000;
  dspRetryTimer = window.setTimeout(() => {
    const s = usePlayer.getState();
    if (s.backend !== 'yt' || !s.playing) return;
    void s.tryDsp(true, true).then(() => {
      if (usePlayer.getState().backend !== 'audio') scheduleDspRetry(attempt + 1);
    });
  }, delay);
}
/** tracks that already refused a direct stream, so we stop asking */
const dspFailed = new Set<string>();

function maybeCrossfade() {
  const s = usePlayer.getState();
  if (!s.features.crossfade || fading || !s.playing || s.backend !== 'audio') return;
  if (s.queue.length < 2 || s.repeat === 'one') return;

  const from = activeDeck();
  const dur = from.duration;
  const pos = from.currentTime;
  if (!dur || pos < 3) return;

  const left = dur - pos;
  const FADE = 6;
  if (left > FADE || left < 2) return;

  const nextIdx = (s.index + 1) % s.queue.length;
  const nextTrack = s.queue[nextIdx];
  if (!nextTrack) return;

  fading = true;
  const to = idleDeck();
  const baseVol = s.volume;

  (async () => {
    try {
      if (!to.ctx) await to.init();
      const url = await resolveAudio(nextTrack.id);
      await to.load(url);
      to.setMode('studio');
      to.apply(usePlayer.getState().preset, usePlayer.getState().presetIntensity);
      to.setVolume(0);
      await to.play();

      from.el.onended = null;
      const startedAt = performance.now();
      const step = () => {
        const p = Math.min(1, (performance.now() - startedAt) / (FADE * 1000));
        from.setVolume(baseVol * (1 - p));
        to.setVolume(baseVol * p);
        if (p < 1) {
          requestAnimationFrame(step);
          return;
        }
        from.pause();
        from.setVolume(baseVol * 0);
        to.setVolume(baseVol);
        activateDeck(activeDeckName() === 'a' ? 'b' : 'a');
        to.el.onended = () => {
          const st = usePlayer.getState();
          if (st.repeat === 'one') {
            to.seek(0);
            void to.play();
            return;
          }
          void st.next();
        };
        usePlayer.setState({
          index: nextIdx,
          current: nextTrack,
          duration: nextTrack.duration || to.duration,
          position: 0,
          loading: false,
          history: [nextTrack, ...usePlayer.getState().history.filter((h) => h.id !== nextTrack.id)].slice(0, 60),
        });
        fading = false;
      };
      requestAnimationFrame(step);
    } catch {
      fading = false;
    }
  })();
}

/**
 * Verified embed start: waits for the player to be ready, nudges it until it
 * really rolls (muted-start ladder lives in youtube.ts) and only then reports
 * "playing". Throws with a human message when YouTube refuses.
 */
async function startEmbedVerified(track: Track): Promise<void> {
  await youtube.play(track.id);
  youtube.setVolume(usePlayer.getState().volume);
  activeDeck().pause();
  usePlayer.setState({ backend: 'yt', playing: true, loading: false, error: null });
  scheduleDspRetry(0);
}

function currentPosition(get: () => PlayerState): number {
  return get().backend === 'yt' ? youtube.currentTime : activeDeck().currentTime;
}

function currentDuration(get: () => PlayerState): number {
  return get().backend === 'yt' ? youtube.duration : activeDeck().duration;
}

/** Start the global animation ticker (progress + sleep timer + recovery). */
export function startTicker() {
  let last = 0;
  const loop = () => {
    const s = usePlayer.getState();
    if (s.current) {
      const p = currentPosition(usePlayer.getState);
      const d = currentDuration(usePlayer.getState);
      s.tick(p, d);
      if (s.backend === 'audio') maybeCrossfade();
      if (Date.now() - last > 5000 && p > 1) {
        last = Date.now();
        usePlayer.setState({ lastSaved: { trackId: s.current.id, pos: p } });
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
