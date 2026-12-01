import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { engine } from './lib/audio';
import { NEUTRAL, byId as presetById, type Preset } from './lib/presets';
import { THEMES, applyTheme, type Theme } from './lib/themes';
import { resolveAudio, resolveMeta, fetchLyrics, type Track, type LyricLine } from './lib/api';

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
  | 'karaoke';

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
  { id: 'presets', name: 'Audio Preset Vault', desc: '120 DSP presets — 8D orbit, lo-fi, cathedral…', icon: 'sliders', cat: 'Audio', hot: true },
  { id: 'lyrics', name: 'Synced Lyrics', desc: 'Line-by-line glow via lrclib (no key).', icon: 'text', cat: 'Audio' },
  { id: 'sleep', name: 'Sleep Mode', desc: 'Timer + 90s fade-out + AMOLED blackout.', icon: 'moon', cat: 'Tools' },
  { id: 'pomodoro', name: 'Focus Engine', desc: '25/5 Pomodoro with session playlists.', icon: 'timer', cat: 'Tools' },
  { id: 'ambience', name: 'Ambience Mixer', desc: 'Rain, café, fire, ocean, train — generated live.', icon: 'cloudRain', cat: 'Audio', hot: true },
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
  { id: 'karaoke', name: 'Mic / Karaoke', desc: 'Sing along with reverb on your mic.', icon: 'mic', cat: 'Audio' },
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

  presetId: string;
  preset: Preset;
  setPreset: (id: string) => void;

  queue: Track[];
  index: number;
  current: Track | null;
  setQueue: (tracks: Track[], startAt?: number) => void;
  enqueue: (track: Track) => void;
  playIndex: (i: number) => Promise<void>;

  playing: boolean;
  loading: boolean;
  error: string | null;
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
};

const usable = (t: Track | null | undefined): t is Track => !!t && !!t.id;
let consecutiveFailures = 0;

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => ({
      view: 'home',
      setView: (v) => set({ view: v }),

      features: {},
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

      presetId: NEUTRAL.id,
      preset: NEUTRAL,
      setPreset: (id) => {
        const p = presetById(id);
        engine.apply(p);
        set({ presetId: p.id, preset: p });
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

        set({ loading: true, error: null, index: i, current: track, position: 0, duration: track.duration || 0, lyrics: [] });

        try {
          if (!engine.ctx) await engine.init();
          const url = await resolveAudio(track.id);
          await engine.load(url);
          engine.setMode('studio');
          await engine.play();
          set({ playing: true, loading: false });
          engine.el.onended = () => {
            const { repeat: rep } = get();
            if (rep === 'one') {
              engine.seek(0);
              void engine.play();
              return;
            }
            void get().next();
          };
          consecutiveFailures = 0;
          engine.el.onerror = () => {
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
          if (!track.duration) {
            const meta = await resolveMeta(track.id);
            set((s) => ({
              duration: meta.duration,
              current: s.current ? { ...s.current, duration: meta.duration } : s.current,
            }));
          }
          set((s) =>
            s.history[0]?.id === track.id
              ? { history: s.history }
              : { history: [track, ...s.history.filter((h) => h.id !== track.id)].slice(0, 60) },
          );
        } catch (e: any) {
          set({ loading: false, playing: false, error: e?.message ?? 'Track load failed' });
        }
      },

      playing: false,
      loading: false,
      error: null,
      unlocked: false,

      unlock: async () => {
        if (!engine.ctx) await engine.init();
        else if (engine.ctx.state === 'suspended') await engine.ctx.resume();
        engine.setVolume(get().volume);
        engine.setMode('studio');
        set({ unlocked: true });
      },

      toggle: async () => {
        const { playing, current, queue, index } = get();
        if (!current) {
          if (queue.length) await get().playIndex(Math.max(0, index));
          return;
        }
        await get().unlock();
        if (playing) {
          engine.pause();
          set({ playing: false });
        } else {
          try {
            await engine.play();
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
        if (engine.currentTime > 4) {
          engine.seek(0);
          return;
        }
        const p = index - 1 < 0 ? queue.length - 1 : index - 1;
        await get().playIndex(p);
      },

      volume: 0.8,
      setVolume: (v) => {
        engine.setVolume(v);
        set({ volume: v, muted: v === 0 });
      },
      muted: false,
      setMuted: (m) => {
        engine.setVolume(m ? 0 : get().volume);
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
        engine.seek(sec);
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

      ambience: { rain: 0, cafe: 0, fire: 0, ocean: 0, train: 0 },
      setAmbience: (key, v) => set((s) => ({ ambience: { ...s.ambience, [key]: v } })),

      lastSaved: null,
    }),
    {
      name: 'ankitwave-09d',
      version: 1,
      partialize: (s) => ({
        features: s.features,
        themeId: s.themeId,
        presetId: s.presetId,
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

/** Start the global animation ticker (progress + sleep timer + recovery). */
export function startTicker() {
  let last = 0;
  const loop = () => {
    const s = usePlayer.getState();
    if (s.current) {
      s.tick(engine.currentTime, engine.duration);
      if (Date.now() - last > 5000 && engine.currentTime > 1) {
        last = Date.now();
        usePlayer.setState({ lastSaved: { trackId: s.current.id, pos: engine.currentTime } });
      }
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
