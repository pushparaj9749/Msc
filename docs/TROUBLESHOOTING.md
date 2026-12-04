# Gaana nahi chal raha? — 30 second me pata karo

App ke andar **Settings → “Gaana nahi chal raha?” → Chalao** dabao. Self-test har
layer alag check karta hai, isliye guess karne ki zarurat nahi padti.

| Layer | Kya check hota hai | Fail hone ka matlab |
|---|---|---|
| **Beep** | App ka audio engine, seedha master bus se 528 Hz tone | Phone/WebView audio block kar raha hai — media volume, silent mode, DND |
| **Internet** | `youtube.com` tak reachability | Wi-Fi / data band, ya captive portal |
| **Native stream** | Native InnerTube resolver (APK only) | `AwStream.resolve()` ne YouTube se audio URL liya — mirror ki zarurat nahi |
| **Direct stream** | `resolveAudio()` — poore mirror + native race ka nateejah | Sab fail ho to embed bachta hai |
| **YouTube embed** | IFrame API load + `YT.Player` | YouTube block / slow network — embed hi nahi bana |
| **Mirrors** | Har instance ko `/streams/…` ya `/api/v1/videos/…` se poocha | Kaunsa mirror zinda hai, kaunsa nahi — live list |
| **Permissions** | notifications + battery state | Screen-off playback ka khatra |

## Auto-fix

Self-test ke results me **“Jo mirror chal rahe hain, unhe list me daalo”** button
hai. Jo instance us waqt jawab de raha hai, wo `aw-custom-servers` me save ho
jaata hai aur har search/stream race me **sabse pehle** try hota hai.

## Report bhejni ho to

Same screen pe **Copy** button hai — poori report text me copy ho jaati hai
(device, har mirror ka ms, direct/embed status). Bas paste kar dena.

## v0.8.0 — Preset Lab (presets ko feel karna guaranteed)

YouTube streams par DSP dena extraction par depend karta hai, jo aaj kal bahut
kam chalta hai. Isliye app apna **demo track khud banata hai**:

`src/lib/demoTrack.ts` — `OfflineAudioContext` me 27 second ka music bed render
hota hai (kick, snare, hats, bass, pad chords, pluck, Am–F–C–G), WAV me encode
hoke blob URL ban jaata hai, aur **wahi deck** bajata hai jispe gaane chalte hain.
Matlab: internet, mirror, embed — kuch bhi nahi chahiye, aur har preset/8D ka
farq turant sunai deta hai.

**Sound Lab → Preset Lab → "Demo bajao" → koi bhi preset tap karo.**

Screen-off support (media notification, foreground service, battery permission,
lock-screen controls) **hata diya gaya hai** — tumhara decision: pehle presets.

## Presets / 8D kyun band hote hain

Presets Web Audio se chalte hain, aur Web Audio sirf usi stream ko chhoo sakta hai
jise page **read** kar sake (CORS). YouTube ka embed player alag document hai —
usme DSP lagana possible hi nahi. Isliye:

- **Direct / CORS-clean stream mila** → DSP on, 8D + 64 presets full kaam.
- **Sirf embed mila** → gaana bajta hai, par presets "on" hone ke bawajood asar nahi.

Aur sources (v0.7.3): native InnerTube (7 clients + embed-page), **cobalt tunnel
(4 instances)** — tunnel mode bytes apne server se bhejta hai aur CORS headers
deta hai, isliye DSP chal jaata hai. Plus 4 Piped + 5 Invidious mirrors.

Preset tap karte hi app **forced silent retry** karti hai, aur player screen pe
amber chip dikhti hai: *"is preset ke liye direct stream chahiye — tap karke try
karo"*. Self-test me rows: **Cobalt tunnel (DSP path)** + **Native stream**.

## v0.7.0: "pehle bajao, phir sudharo" (embed-first)

Purana flow: stream dhundo (4–20 s) → phir play. Tab tak tap ka gesture khatam ho
chuka hota tha, aur Android audible playback refuse kar deta tha.

Naya flow:

1. **Tap karte hi** — YouTube ka official player *synchronously* start hota hai
   (player pehle se preload hai, mute-start ladder backup me). Gaana turant bajta hai.
2. **Dikhne wala player** — embed on-screen aata hai (Chromium off-screen iframe ko
   throttle karta hai → silent). `youtube.showIn(rect)` player ko player screen me
   rakhta hai.
3. **Background upgrade** — direct stream mila to usi second pe DSP deck pe switch
   ho jaata hai (position preserve), warna embed chalta rehta hai.
4. Embed block ho (owner ne embed band kiya) → agla gaana automatically.

Self-test me naya row: **Embed actually plays** (muted 6 s probe, asli state ke saath).

## v0.6.1: native search + dead-mirror-proof Discovery

`AwStreamPlugin.search()` YouTube ke InnerTube se seedha results laata hai (TV
embedded → Android VR → iOS → Android → Web clients). Isliye:

- **Search** mirrors pe depend nahi karta — 8/8 mirror dead hone par bhi chalta hai.
- **Home ke "Aapke liye" rows** native search se bante hain (cold start bhi).
- Native search chala to mirrors ko poocha hi nahi jaata (battery + time bachta hai).

Self-test me naya row: **Native search (no mirror)**.

## v0.6.0: native resolver + cache (APK)

`googlevideo.com` audio URLs WebView ke liye CORS-clean nahi hote, isliye:

1. `AwStreamPlugin` YouTube ke InnerTube endpoint se audio URL nikalta hai
   (ANDROID → IOS → WEB_EMBEDDED → TV clients, jo pehle chale).
2. URL CORS-clean ho to seedha stream.
3. Warna audio **app cache** me download hota hai aur local file ki tarah chalta
   hai — DSP, seek, screen-off sab chalta rehta hai. Player bar me progress dikhta
   hai (`Stream cache ho raha hai… 45%`).
4. Cache 160 MB / 42 MB-per-track pe capped, Settings → Stream cache se clear.

## Playback ke teen layers (yaad rakhne layak)

1. **Direct stream** → `<audio>` + Web Audio → DSP, 8D, presets, screen-off
   foreground service. Sirf yeh layer poora experience deti hai.
2. **YouTube embed** → hamesha available, par Web Audio nahi, screen-off nahi.
3. **Kuch bhi nahi** → internet ya saare mirrors down; self-test bata dega.

## Timings (v0.5.5 se)

- mirror JSON: 4.5 s timeout
- CORS probe: 2.2 s, per mirror sirf 2 best candidates
- embed API: 8 s
- “Loading stream…” spinner 20 s se zyada nahi ghumega — error + **Dobara try** +
  **Self-test** buttons aa jaate hain.

Purana silent-failure: embed player ready hone se pehle hi “playing” dikha deta
tha (UI pe playing, aawaz zero). Ab embed sirf tab “playing” maana jaata hai jab
player asli me state 1/3 (playing/buffering) de — warna saaf error.
