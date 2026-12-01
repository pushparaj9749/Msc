# AnkitWave 09D — Feature Spec (Living Document)

> ## 🔒 SPEC FROZEN — 01 Dec 2026
> **Sab features LOCKED hain.** Naya feature, removal, ya change sirf user ke explicit
> "haan karo" ke baad hoga. Coding **abhi shuru nahi** — user ki baat pending hai.


> **Project:** AnkitWave 09D — AI-free, Database-free, Zero-Cost Spatial Music Studio
> **Type:** MSc Project (Web App / PWA)
> **Status:** 🔒 Features LOCKED · coding not started (user ki baat pending)
> **Rule:** Sab kuch ₹0 cost — koi paid API, koi database, koi login nahi.

---

## 0. Core Constraints (Non-Negotiable)

| Constraint | Decision |
|---|---|
| Music Source | **YouTube only** (search + URL/playlist import) |
| Database | **None** — `localStorage` / `IndexedDB` only |
| Paid APIs | **None** — no OpenAI, no paid search API |
| Cost | **₹0** |
| Deep Links | Should deploy free on **Vercel** |
| Performance | Phone **garam nahi hona chahiye**, battery bachani hai |
| First Launch | **Clean minimal player** by default |

### 🔒 GOLDEN RULE — "OFF by default, ON from Settings"

Har advanced feature (C1–C11, visualizers, presets, gestures, sleep mode, jam, ambience, weather,
slowed+reverb, vinyl shelf, journal, pomodoro, driving mode, etc.) **default band rahega**.

- Default UI = **saada normal music player** — sirf search, play, next/prev, queue, volume.
- Koi bhi feature **sirf tab** UI mein dikhega jab user **Settings → Feature Lab** se usko ON karega.
- ON karte hi woh apni jagah (tab / button / panel) **appear** karega — OFF karte hi **gayab**.
- State `localStorage` me save — dobara open karne pe yaad rahega.
- **Exception:** sirf yeh hamesha ON hain — Play/Pause, Next/Prev, Seek, Volume, Search, Queue.

---

## 0.5 Asset & Design Policy — "Premium Polish, No Boring" ✅ LOCKED

**Guiding rule:** *App premium dikhna chahiye — 100% haath se bana kar amateur/boring nahi banana.*

| Element | Decision |
|---|---|
| **Logo / Wordmark** | **PNG-first.** Master = user's 1254×1254 PNG (full lockup + transparent mark). Animate the PNG for splash/opening. **SVG sirf fallback** (bade print / infinite scale) — dekho `docs/brand/README.md`. |
| **Buttons / Icons** | **Professional icon library** (Lucide/etc.) for 90% of common icons + **custom brand SVGs** for signature features (09D pad, visualizer, turntable, orbits, presets) |
| **Fonts** | **Quality first** — premium free fonts self-hosted (Inter / Space Grotesk / Sora class). Offline-safe. |
| **Illustrations / empty states** | Curated free premium illustrations where it adds richness; custom SVG for signature art. My call for best look. |
| **Song poster / Album art** | ❌ **NO YouTube thumbnails, NO album art.** Instead → **our own live 3D/SVG visual art** (paper-ready: theme + beat reactive). Thumbnail sirf chhota text reference, visual nahi. |
| **Turntable, tonearm, vinyl, needle** | Custom SVG + CSS 3D transforms |
| **Sliders / knobs / toggles** | Custom SVG + CSS (signature control feel) |
| **Backgrounds, auras, grain, mesh** | CSS gradients + SVG filters (`feTurbulence`) — theme-reactive |
| **3D visualizer** | Three.js **procedural geometry + shaders** (no GLTF/model files) |
| **Cursor, scrollbar, loaders** | Custom |
| **Favicon / PWA icons** | Rendered from our own SVG logo |

**Rationale:** Signature cheezein khud banayenge (unique, themeable, animatable) — generic UI
professional libraries se (consistent, polished).

---

## 1. First-Launch UX — "Clean by Default" ✅ LOCKED IDEA

Pehli baar app kholne pe sirf ek **sleek, fast, normal music player** dikhega:
Search • Trending/Playlists • Album art • Play/Pause/Next • Progress • Volume.

Baaki saare pro features **Settings → Feature Lab** ke andar **ON/OFF toggles** se unlock honge
(state `localStorage` mein persist hogi).

Extra buttons:
- ⚡ **Unlock All Pro Modules** (1-click, viva demo ke liye)
- 🔄 **Reset to Clean Minimal**
- 🐢 **Lite Effects** (low-end phone mode)

---

## 2. Audio Engine & Preset Vault

### 2.1 Signature Presets
| # | Preset | Detail |
|---|---|---|
| 1 | **09D Slow Head-Orbit** ⭐ | HRTF 3D — sound sar ke charo taraf dhire-dhire 360° ghoomega (left → behind → right → front). Vocals orbit karenge, **sub-bass center-locked** rahega. Orbit Speed slider (Ultra Slow Zen → Smooth → Fast Spin) + lush studio reverb. |
| 2 | **8D Classic / 12D Galaxy Spin / 16D Hyper-Helix** | Alag-alag orbit paths & speeds |
| 3 | **Slowed + Lush Reverb** | Aesthetic / Instagram vibe |
| 4 | **Nightcore / Gym Hype** | Speed + treble boost |
| 5 | **Extreme Bass Boost (Subwoofer)** | Punchy, limiter-protected |
| 6 | **Concert Hall / Stadium / Cathedral** | Venue acoustics |

### 2.2 120+ Preset Mega-Vault (categories)
- **🌀 Spatial & Multi-Dimension (15+):** 09D Slow Orbit, 8D Classic, 12D Galaxy Spin, 16D Hyper-Helix, Pendulum L-R, Front-Stage Vocal, Binaural Halo, Cinema IMAX 360…
- **🔊 Bass & Woofer Monsters (20+):** Thar Rooftop Woofer, Punched Chest Bass, Sony Extra Bass, Clean Sub-808, Punjabi Dhol Thump, Phonk Gym Beast, Car Window Rattle, Hip-Hop Boom…
- **🌙 Aesthetic / Lo-Fi / Reverb (20+):** 2AM Slowed + Reverb, Empty Mall at Midnight, Party in Next Room, Bathroom Door Muffled, Rainy Bedroom, Dreamcore, Underwater Melancholy, VHS Nostalgia…
- **🇮🇳 Desi & Genre Masters (20+):** Bollywood Romantic Strings, Arijit Soul Vocal, Sufi Dargah Echo, Coke Studio Live, Desi Hip-Hop Hard, South Mass Bass, Tabla & Sitar Crisp, Bhajan Mandir…
- **🏟️ Live Venues (15+):** Wembley, Berlin Underground Club, Jazz Cafe, Opera Cathedral, Open-Air, Studio Booth…
- **🎧 Device Tuners (15+):** Budget Earphone Enhancer, AirPods Spatial Boost, Gaming Headset Fix, Laptop Speaker Max, Bluetooth Speaker Punch, 80s Walkman, FM Radio 98.3…
- **⚡ Speed / Energy / Mind (15+):** Nightcore Hype, Daycore Chill, 1.1x Workout, Deep Study Focus, Late Night Whisper, ASMR Crisp…
- **🎲 Extras:** Surprise Me randomizer, search, ❤️ pin favourite, **Custom Preset Maker**

### 2.3 DSP Chain (Web Audio API)
`Source → EQ (10-band) → Preamp → Bass Boost → Stereo Widener → HRTF Panner (09D orbit) → Reverb IR → Limiter → Output`

### 2.4 Extra Audio Modules
- **Custom 10-Band Pro EQ + Preamp** with save
- **Speed / Pitch (Vibe Mod):** 0.85x slowed → 1.25x nightcore, per-song remembered
- **A–B Chorus Looper** (mark A / B, infinite loop)
- **Drop Detector:** 4s before drop = high-pass filter + visualizer zoom → drop pe full sub-bass + shockwave
- **Binaural Brainwave ("09D Mind Modes"):** Deep Study (14Hz Beta/Alpha), Stress Relief (10Hz Alpha), Deep Sleep (4Hz Theta/Delta)
- **Ambient Vibe Mixer:** Rain, Thunder, Fireplace, Vinyl Crackle, Cafe, Night Wind, Night Cricket — layered behind any song + custom presets save
- **DJ Soundpad (hotkeys 1–8):** Airhorn, Sub-Bass Drop, Vinyl Scratch, Crowd Cheer, Riser, Laser, Clap, Siren

> ⚠️ Technical note (viva-ready): YouTube iframe cannot be routed through WebAudio due to cross-origin
> restrictions → we build a **Hybrid YT Audio Stream + WebAudio DSP** pipeline so 8D/EQ/Bass/
> Visualizer all work on real frequencies.

---

## 2.5 Playback Engine — Auto-Advance & Flow ✅

Song khatam hone pe **khud agla gaana** — bina kisi gap, bina user ke touch ke.

| Rule | Behaviour |
|---|---|
| **Song end detect** | YouTube `onStateChange === ENDED` + safety timer (`currentTime >= duration - 0.6s`) — dono se pata chalega |
| **Auto-next** | Queue se agla track turant load (next track **pehle se preloaded**) |
| **Crossfade** | Next track 5–8 sec pehle fade-in (dual-deck; optional in Settings) |
| **Repeat modes** | Off → Repeat One → Repeat All (3-state button, state localStorage me) |
| **Shuffle** | Fisher–Yates queue shuffle + "no repeat for last N songs" memory |
| **Queue end** | Repeat All off hai to **auto-continue** similar songs (auto-radio) ya stop — user setting |
| **Error skip** | Video unavailable / region-locked / embed-disabled / age-restricted → **turant skip** + toast ("Skipped 1 unavailable track") |
| **Autoplay block** | Browser autoplay policy ke liye pehla click unlock; phir pura session auto chalta rahega |
| **Sleep timer** | Timer khatam → fade-out → pause (agli track nahi bajegi) |
| **A–B loop active** | Loop band hone tak auto-next paused |
| **Single song mode** | "Repeat One" on → wahi track restart (0 gaana gap) |
| **Media Session** | Lock-screen next/prev aur earbud double-tap se bhi queue chalti hai |

**Zero-gap trick:** next track ka player instance **background me pehle se ready** rakha jayega (hidden `<audio>`/iframe),
isliye gaana khatam hote hi 200–400 ms me agla shuru ho jayega.

---

## 2.6 Sleep Mode — "Neend Mode" ✅

Raatein gaane sunte-sunte sona: phone garam na ho, battery na gaye, aur aawaz achanak band ho ke neend na
toote. Yeh ek alag hi challenge hai, isliye dedicated module.

| Feature | Behaviour |
|---|---|
| **Sleep Timer presets** | 15 / 30 / 45 / 60 / 90 min + custom + **"Playlist ke end tak"** |
| **Timer ka matlab** | Yeh **ek hi countdown** hai (30 min = 30 min total). Uske andar jitne bhi gaane aayein, **auto-next chalta rahega** — timer song-change pe reset nahi hota, rukta nahi |
| **Gentle fade-out** | Aakhri **90 second** mein volume `100% → 0%` smoothly (achanak cut nahi) |
| **Auto-Sleep Detect** | Raat 10PM–6AM ke beech **25 min** koi interaction nahi + screen locked → khud fade-out + pause |
| **Fade time adjustable** | 30s / 60s / 90s (user setting) |
| **AMOLED sleep screen** | Visualizer band, screen black, bas halka sa **clock + song name** (battery ~0%) |
| **Volume cap** | Sleep mode mein max volume limit (taaki subah kaan na dukhein) |
| **Battery guard** | Battery **< 15%** aur charging nahi → toast + gentle fade + pause (phone dead na ho) |
| **Headphone disconnect** | Earbuds nikal gaye → **turant pause** (privacy + neend kharab na ho) |
| **Warm dim** | Blue light filter (screen ka color warm amber) — neend ki quality ke liye |
| **Resume next morning** | Subah app khole → *"Kal raat yahan chhoda tha"* + resume option |
| **Sleep streak** | Kitni raatein gaano ke saath soyi — halka stats (localStorage) |

**Rule:** Sleep Mode ON hone pe 3D visualizer, animations, lyrics — sab **freeze** (Zero-Heat engine ke saath
merge). Sirf audio chalta hai.

---

## 3. Visuals

### 3.1 3D Reactive Visualizer (Three.js / WebGL)
1. 🔮 Cyber Energy Orb (bass morph)
2. 🚀 Neon Beat Tunnel (galaxy warp)
3. 💿 3D Floating Vinyl + neon frequency ring
4. 🌆 Synthwave 3D audio mountains
5. 🌌 Custom 3D Photo Gallery (user uploads 3–5 photos → floating hologram — **browser only, no upload to server**)
6. **3D Sound Pad** — mouse drag to place the singer anywhere around your head
- Fullscreen **Party Mode**
- **Cinema Video ⇄ Vinyl Audio-Only toggle**
- **Beat-synced screen strobe / Ambilight**
- Dynamic background extracted from song thumbnail (auto theme chameleon)

### 3.2 Themes — 100+ Aesthetic Gallery
- 🌃 Cyberpunk & Neon (20+): Cyberpunk 2077 Yellow, Tokyo Midnight, Neon Matrix, Blade Runner Magenta, Synthwave Outrun, Tron Grid…
- 🌙 Desi & Lo-Fi (20+): Banaras Ghat Sunset, Mumbai Monsoon, Chai & Lo-Fi, Jaipur Royal Pink, Sufi Emerald, Himalayan Starlight…
- 💎 Glassmorphism & Luxury Dark (20+): Apple Vision Frosted, Obsidian Gold, AMOLED Pitch Black, Nothing OS Dot-Matrix, Phantom Purple, Carbon Red…
- 🌸 Anime & Gaming (20+): Sakura Blossom, Gojo Infinity Blue, Akatsuki Crimson, GTA Vice City, Valorant Radiant, Elden Gold…
- 🌊 Nature / Space / Retro (20+): Andromeda, Northern Aurora, Ocean Bioluminescence, 90s Winamp, Vinyl Wood, Lava Lamp…
- **+ Custom Theme Builder** (user makes the 101st theme)
- Theme change → **UI + 3D visualizer + glow + aura sab sync**

---

## 4. Animation & Effects Vault

### 4.1 UI & Screen Transitions (30+)
Liquid glass morph • Cyber-glitch page switch • Vertical curtain slide • Zoom-blur focus open •
Elastic spring bounce cards • 3D page flip • Shared-element poster fly-to-player • Ripple click waves •
Magnetic hover buttons • Neo-brutalist hard-shadow pop • Parallax scroll layers • Staggered list reveal •
Number odometer roll (03:42) • Typing / decrypt text • Cursor glow trail • Shimmer skeletons…

### 4.2 Player & Beat-Reactive (25+)
Bass-pulse glow ring on album art • Vinyl spin + tonearm sweep • Waveform bloom •
Neon comet-tail progress bar • Liquid volume fill • Heart burst on like •
3D album art flip on track change • Rotating conic-gradient aura • Beat-synced ring ripples •
Drop shockwave • Particle burst on skip • Word-by-word karaoke lyric glow •
Character float-in lyrics • Jelly spectrum bars…

### 4.3 3D Scene Transitions (20+)
Orb morph → Tunnel warp → Synthwave mountains → Particle galaxy (smooth GPU morph) •
Camera dolly shake on drops • Bloom + chromatic aberration + film grain • Fog depth breathing •
Fullscreen strobe sync • Reactive floor grid…

### 4.4 Micro-interactions (25+)
Springy toggles • Press squash + haptic • Confetti on playlist save • Toast slide-in with progress •
Pull-to-refresh vinyl • Long-press radial menu • Magnetic snap slider • Shimmer theme cards •
2s theme cross-fade colour morph • Glass refraction on hover • AMOLED fade-to-black • Focus vignette…

### 4.5 Signature WOW Moments
- **Splash:** AnkitWave 09D wave logo "breathes" + audio-reactive bars
- **First Song Launch:** light rays + `09D ENGINE READY` HUD
- **Jam Room Join:** P2P tunnel connect animation
- **Settings → Unlock All:** matrix rain + module cards flip ON one-by-one
- **Track Change:** poster 3D flip + background aura colour transition

### 4.6 Performance Guards (must-have)
- `prefers-reduced-motion` respect
- **Lite Effects** toggle for low-end phones
- Animate only `transform` / `opacity` (GPU), zero layout thrash
- Off-screen & background → all animations freeze

---

## 5. Social / Zero-DB Sharing

- **P2P "Listen Together" Jam Room (WebRTC / PeerJS):** 6-digit room code, no DB → play/pause/seek/queue
  exact millisecond sync + live chat + flying reactions
- **Magic Link & QR Share:** compress playlist → URL / QR code → friend scans, playlist loads (no login)
- **JSON Export / Import** backup
- **📱 Phone as Remote:** laptop speaker pe 09D full screen, phone QR scan → becomes remote (P2P)

---

## 6. Smart & Fun Features

- **Synced Karaoke Lyrics** — free `lrclib.net` (no API key), line-by-line glow, click a line to jump
- **Karaoke / Sing-Along Studio** — vocal duck toggle, mic echo+reverb, record & download cover
- **Sleep Timer with gentle fade-out** (100% → 0% over last 60s) + **Pomodoro Focus mode**
- **Trip Modes:** 🚘 Car Subwoofer, 🔊 Haptic Pocket Bass (Vibration API on kicks), 🏃 Cadence Workout
  Auto-Sync, ⌨️ Mechanical Keyboard ASMR "Coder Flow", 🎸 Guess-The-Song Party Quiz
- **Ear-Test Calibration** — 30s hearing test → custom ear/earphone profile
- **AnkitWave Wrapped** — offline personal dashboard: top songs, minutes, aura colour, favourite hour, streaks
- **PiP Mini Player + Lyrics** floating above other apps (Document Picture-in-Picture)
- **Time Capsule Notes** — attach a memory to a song timestamp, unlocks later (date-locked)

---

## 6.5 Round 3 Features ✅ LOCKED (C1–C11)

User ne approve kiye. **C12 (Hidden Easter Eggs) reject** — nahi banega.
Sab **₹0 cost, no DB, no paid API**, aur **default OFF** — Settings se enable karna padega.

| # | Idea | Kya hai | Status |
|---|---|---|---|
| C1 | **Focus Engine (Pomodoro × Music)** | 25 min focus session → 5 min break, dono ke liye alag vibe/volume. Break pe soft "bell + deep breath" prompt. Streak + daily focus minutes. | ✅ Locked |
| C2 | **Ambience Mixer** | Gaane ke upar apni pasand ki aawaz mix karo — 🌧 Rain, ☕ Cafe, 🚂 Train, 🔥 Fireplace, 🌊 Ocean. Sab **Web Audio se generated** (koi audio file nahi, ~0 KB). Volume slider per layer. | ✅ Locked |
| C3 | **Slowed + Reverb / Nightcore Studio** | Ek tap mein `0.8× slowed+reverb` ya `1.2× nightcore`, sath mein **tape wobble + vinyl crackle** warmth. Insta-reel wala sound, bilkul free. | ✅ Locked |
| C4 | **Weather Sync** | Open-Meteo (free, no key) se mausam lo → baarish = lo-fi/soft, dhoop = upbeat, raat = chill. Ek toggle, permission optional. | ✅ Locked |
| C5 | **Jam Sync (multi-device)** | PeerJS/WebRTC se 2–5 phone **same gaana, same second** pe — ek host, baaki join (QR/link). Cursor sync + chat nahi, sirf music. | ✅ Locked |
| C6 | **Motion Gestures** | 📱 **Belti hui phone ko shake** karo → next song. **Face-down rakho** → pause. **Ulat kar rakho** (screen neeche) → auto next-after-end. DeviceMotion API. | ✅ Locked |
| C7 | **Decision Wheel** | "Kya sunu?" — gaane/artist/genre ka **wheel ghumao**, ek pe ruk jaye. Indecisive moments ka solution. | ✅ Locked |
| C8 | **Song Journal** | Har gaane ke saath apna note likho — *"yeh gaana 12th ke last day pe suna tha"*. Date-locked time capsule bhi. Sab localStorage. | ✅ Locked |
| C9 | **3D Vinyl Shelf** | Library ko 3D space mein **records ki shelf** ki tarah browse karo — record uthao, sleeve ghumao, needle drop. (Visualizer #13 ke roop mein bhi) | ✅ Locked |
| C10 | **Driving Mode** | Bade buttons (4 max), voice-only control, screen auto-dim, "eyes free" — car mount ke liye. Haptic skip. | ✅ Locked |
| C11 | **Gaana Recovery** | App band/refresh/crash ho jaye → **exact second** se wapas (position persist, 5 sec interval). | ✅ Locked |

---

## 7. Mobile & Battery

- **Screen-Off / Background Audio-Only:** `Page Visibility API` → 3D engine, animations, lyrics, timers
  **freeze within 0.1s** → only audio + preset runs (**no heating, max battery**)
- **Media Session API:** lock-screen + notification controls, Bluetooth earbud taps
- **PWA Installable** + **Pocket AMOLED Blackout** (1-tap, near-zero screen light)
- ⚠️ Standard YouTube iframe pauses on screen lock → use **Direct Audio Stream Engine** (`<audio>` +
  MediaSession background pipeline)

---

## 8. Tech Stack (proposed)

| Layer | Choice |
|---|---|
| Framework | React + Vite + TypeScript |
| Styling | Tailwind CSS + CSS variables (theme engine) |
| Animation | Framer Motion + CSS keyframes |
| 3D | Three.js + WebGL shaders |
| Audio | Web Audio API, HRTF Panner, Convolver (IR), BiquadFilter EQ, AnalyserNode |
| Search | Public Piped / Invidious instances (free, no key) |
| Realtime | WebRTC / PeerJS (no server DB) |
| Storage | localStorage + IndexedDB |
| Deploy | Vercel (free) |

---

## 9. Feature Tracker

**Build status (v0.1.0):** core app shipped. Rows marked ✅ Built are running in the app today.

| # | Feature | Status |
|---|---|---|
| 0 | Clean minimal first launch + Settings Feature Lab | ✅ Built |
| 1 | Signature 09D Slow Head-Orbit preset | ✅ Built |
| 2 | Theme Gallery (124 generated themes) | ✅ Built |
| 3 | Audio Preset Vault (120 presets) | ✅ Built |
| 4 | Screen-off audio-only + visibility freeze + Media Session | ✅ Built |
| 5 | Animation & Effects Vault | ✅ Built (Framer Motion + CSS) |
| 6 | 3D visualizer scenes | ✅ Built — 12 scenes |
| 7 | P2P Jam Room (PeerJS) | ✅ Built |
| 8 | Synced lyrics + karaoke sur-meter | ✅ Built |
| 9 | Gesture extras | ✅ Built (shuffle-skip · driving · wheel) |
| 10 | C1 Focus Engine (Pomodoro) | ✅ Built |
| 11 | C2 Ambience Mixer | ✅ Built |
| 12 | C3 Slowed+Reverb / Nightcore | ✅ Built (presets) |
| 13 | C4 Weather Sync | ✅ Built |
| 14 | C5 Jam Sync (PeerJS) | ✅ Built |
| 15 | C6 Motion Gestures | ✅ Built |
| 16 | C7 Decision Wheel | ✅ Built |
| 17 | C8 Song Journal | ✅ Built |
| 18 | C9 3D Vinyl Shelf | ✅ Built (CSS-3D shelf) |
| 19 | C10 Driving Mode | ✅ Built |
| 20 | C11 Gaana Recovery | ✅ Built |
| 21 | Guess The Song (fuzzy answers) | ✅ Built |
| 22 | Playback engine (auto-advance, dual-deck crossfade, repeat/shuffle, error skip) | ✅ Built |
| 23 | Sleep Mode (timer + fade + AMOLED) | ✅ Built |

---

*Spec frozen 01 Dec 2026 · implementation v0.1.2 shipped — every locked feature is built and a signed APK is published on GitHub Releases.*
