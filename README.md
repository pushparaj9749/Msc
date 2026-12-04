# 🎧 AnkitWave 09D

**Spatial audio music studio — YouTube only · no database · ₹0.**

A music player that doesn't behave like a normal player: 8D head-orbit DSP, WebGL visualizers,
100+ themes, 120 audio presets, and a toolbox of features that stay hidden until you switch them on.

![AnkitWave 09D](docs/brand/ankitwave-09d-logo-preview.png)

> **📱 Download the APK** — [latest release](https://github.com/pushparaj9749/Msc/releases/latest)
> (`AnkitWave-09D-*.apk`, ~5 MB, signed with the permanent release key — updates install over the old
> app, no uninstall needed). Set up **auto-updates** with [Obtainium](docs/OBTAINIUM.md) in two minutes.

---

## ✨ What's inside

| Area | What you get |
|---|---|
| **Search & play** | Free public Piped / Invidious mirrors raced in parallel, **automatic YouTube-embed fallback** when a mirror is down, link paste, queue, shuffle, repeat |
| **Audio engine** | Web Audio graph: 3-band EQ + bass shelf, procedurally generated reverb IR, HRTF panner for 8D orbit, playback-rate studio |
| **Presets** | 120 DSP presets — `09D Slow Head-Orbit`, Slowed + Reverb, Nightcore, Cathedral, Lo-Fi Tape… |
| **Visualizers** | 12 Three.js scenes, audio-reactive, auto-paused on screen off |
| **Themes** | 124 generated colour systems, UI + 3D share the same tokens |
| **Toolbox** | Sleep Mode, Focus (Pomodoro), Ambience Mixer, Decision Wheel, Guess The Song, Weather Sync, Gestures, Driving Mode, **Jam Sync (P2P)**, **Karaoke sur-meter**, **3D Vinyl Shelf**, **Dual-deck Crossfade** |
| **No album art** | Every track gets generated reactive art from its id — zero thumbnails, zero network images |

### 🔒 Golden rule
**Everything is OFF by default.** First launch is a clean, simple player. Features appear only after
you enable them in **Settings → Feature Lab**. That state is persisted locally.

---

## 🚀 Run locally

```bash
npm install
npm run dev          # http://localhost:5173
```

Build for production:

```bash
npm run build        # → dist/
npm run preview
```

## 📱 Build the APK

Android is already wired up with Capacitor (`android/` + `capacitor.config.ts`).

**Option A — GitHub Actions (recommended, signed automatically)**

1. Secrets already set: `KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`
2. Push a tag:
   ```bash
   git tag v0.1.0 && git push origin v0.1.0
   ```
3. Actions → **Build APK** → signed `AnkitWave-09D-v0.1.0.apk` in the release.
   `versionCode` comes from the run number, so updates install **over** the old app (no uninstall).
4. Or trigger manually: Actions → Build APK → *Run workflow*.

**Option B — locally**

```bash
npm run build && npx cap sync android
cd android && ./gradlew assembleDebug
```

---

## 🗂 Project layout

```
src/
  lib/
    audio.ts       Web Audio engine (EQ, reverb, 8D panner, analyser)
    api.ts         Piped / Invidious search + streams, lrclib lyrics, Open-Meteo weather
    presets.ts     120 generated DSP presets
    themes.ts      124 generated colour themes
    guess.ts       typo-proof answer matcher (Damerau-Levenshtein + phonetics)
    ambience.ts    rain / café / fire / ocean / train, synthesised from noise
  components/      Icon set (hand-drawn), PlayerBar, Visualizer (3D), Splash, bits
  views/           Home, NowPlaying, Library, Tools, Settings, Themes, Presets
  store.ts         zustand store — features, queue, playback, persistence
docs/              feature spec, brand assets, keystore + APK update strategy
```

## 🔐 Secrets & keys

- Keystore is **never** in the repo (see `.gitignore`).
- Setup + backup instructions: [`docs/KEYSTORE-SETUP.md`](docs/KEYSTORE-SETUP.md)
- Update strategy (why users never uninstall): [`docs/ANDROID-UPDATE-STRATEGY.md`](docs/ANDROID-UPDATE-STRATEGY.md)
- Termux walkthrough: [`docs/TERMUX-KEYSTORE.md`](docs/TERMUX-KEYSTORE.md)

## 🔀 Playback modes

| Mode | Engine | DSP |
|---|---|---|
| **Auto** (default) | Direct stream first, YouTube embed if that fails | on for direct, off for embed |
| **Direct DSP** | Proxied audio → Web Audio | always on |
| **Embed** | YouTube's own player | off |

The player badge tells you which one is live. If a song shows *"Embed · DSP off"*, that track
simply couldn't be proxied — it still plays.

## ⚠️ Notes

- Nothing is stored on a server — history, favourites, notes and settings live in `localStorage`
  (Library → **Backup** exports them as JSON).
- Stream URLs come from community proxies; if one instance is down the app walks to the next.
- If a stream arrives without CORS headers the DSP path can go silent — use
  **Settings → Studio engine → off** (safe mode) for that track.

## 📄 Docs

- [`docs/FEATURES.md`](docs/FEATURES.md) — full locked feature spec
- [`docs/GUESS-SONG-MATCHING.md`](docs/GUESS-SONG-MATCHING.md) — fuzzy answer matching design
- [`docs/brand/README.md`](docs/brand/README.md) — brand assets, palette, splash timeline
