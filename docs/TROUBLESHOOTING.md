# Gaana nahi chal raha? — 30 second me pata karo

App ke andar **Settings → “Gaana nahi chal raha?” → Chalao** dabao. Self-test har
layer alag check karta hai, isliye guess karne ki zarurat nahi padti.

| Layer | Kya check hota hai | Fail hone ka matlab |
|---|---|---|
| **Beep** | App ka audio engine, seedha master bus se 528 Hz tone | Phone/WebView audio block kar raha hai — media volume, silent mode, DND |
| **Internet** | `youtube.com` tak reachability | Wi-Fi / data band, ya captive portal |
| **Direct stream** | `resolveAudio()` — poore mirror race ka nateejah | Saare Piped/Invidious dead hain (aajkal aam baat hai) |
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
