# AnkitWave 09D — Brand Assets

![AnkitWave 09D logo](./ankitwave-09d-logo-preview.png)

## 0. ⚠️ Asset Rule — PNG first, SVG last

**Rule (locked):** PNG ko **default** use karna hai. SVG **sirf tab** use karo jab PNG kaam na kare.

| Situation | Use |
|---|---|
| Splash screen, app icon, favicon, buttons, header, marketing, posters | **PNG** ✅ |
| Bade print / signage (2000px+) jahan sharpness chahiye | SVG |
| Aisi jagah jahan infinite scale zaroori ho aur PNG pixelate ho jaye | SVG |
| Baaki kuch bhi | **PNG** ✅ |

Reason: logo ka asli look (3D lighting, chrome reflections) PNG mein perfect hai; SVG mein
woh 942 flat shapes se approximate hai — dekhne mein same, par file bhaari (253 KB).

---

## 1. Primary Assets (PNG) ✅

| File | Size | Use |
|---|---|---|
| [`ankitwave-09d-logo-reference.png`](./ankitwave-09d-logo-reference.png) | 1254×1254 | **Master logo** — full lockup (mark + ANKITWAVE + 09D SPATIAL AUDIO) |
| [`ankitwave-09d-logo-preview.png`](./ankitwave-09d-logo-preview.png) | 700×700 | Web preview / share |
| [`mark-transparent.png`](./mark-transparent.png) | 593×685 | **Mark only, transparent bg** — splash, overlays, animation |
| [`mark-square.png`](./mark-square.png) | 512×512 | Mark only, square (dark bg) |

## 2. App Icons / Favicons (PNG)

| File | Size | Use |
|---|---|---|
| [`icon-512.png`](./icon-512.png) | 512×512 | PWA install icon |
| [`icon-192.png`](./icon-192.png) | 192×192 | Android / PWA |
| [`icon-180.png`](./icon-180.png) | 180×180 | Apple touch icon |
| [`icon-64.png`](./icon-64.png) | 64×64 | Browser tab (hi-dpi) |
| [`icon-32.png`](./icon-32.png) | 32×32 | Favicon |

All icons: mark cropped from the master PNG, centred on `#0A0B0E` with a 22.5% rounded corner.

## 3. SVG (fallback only)

| File | Size | Note |
|---|---|---|
| [`ankitwave-09d-logo.svg`](./ankitwave-09d-logo.svg) | 253 KB | Optimised (SVGO). Use **only** when PNG can't work. |
| [`ankitwave-09d-logo.source.svg`](./ankitwave-09d-logo.source.svg) | 765 KB | Original vectorized source (backup, unused in app) |

## 4. Palette

| Role | Hex |
|---|---|
| Neon Cyan | `#00E5FF` |
| Cyan Deep | `#00A3C4` |
| Chrome Light | `#E7EEF3` |
| Chrome Mid | `#9AA7B2` |
| Chrome Dark | `#5F6B76` |
| Deep Black | `#0A0B0E` |

## 5. Splash / Opening Animation (planned — on the PNG)

Animate `mark-transparent.png` directly (no redraw needed):

| Time | Event |
|---|---|
| 0.0s | Black screen |
| 0.15s | Mark appears: scale `0.92 → 1`, blur `8px → 0`, opacity `0 → 1` |
| 0.5s | Cyan glow ring pulses behind the mark |
| 0.9s | Light sweep (CSS mask + gradient) passes over the chrome |
| 1.2s | Wordmark + tagline fade/decrypt in |
| 1.8s | Mark shrinks into the player header → UI fades in |
| — | Audio-reactive: ring/bars pulse when the first track loads |

## 6. Usage Rules

- Clear space ≥ 25% of mark height around the logo
- Never stretch, recolour, or overlay extra gradients
- On light backgrounds use `mark-transparent.png` with padding, not the dark-bg icon
- Below 64px use `icon-32.png` / `icon-64.png` (fine bevels disappear at that size — expected)
