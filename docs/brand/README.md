# AnkitWave 09D — Brand Assets

![AnkitWave 09D logo](./ankitwave-09d-logo-preview.png)

## 1. Official Logo (vector) ✅

| File | Size | Use |
|---|---|---|
| [`ankitwave-09d-logo.svg`](./ankitwave-09d-logo.svg) | **253 KB** | **Primary asset** — splash, about, marketing (SVGO-optimised, `--multipass --precision=2`) |
| [`ankitwave-09d-logo.source.svg`](./ankitwave-09d-logo.source.svg) | 765 KB | Original vectorized source (kept as backup) |
| [`ankitwave-09d-logo-reference.png`](./ankitwave-09d-logo-reference.png) | 1.5 MB | High-res render reference (1254×1254) |

**Contents:** mark (orbital layered "9") + wordmark `ANKITWAVE` + tagline `09D SPATIAL AUDIO`
**Source:** user-supplied vectorization of the designed logo (942 flat paths, lighting baked in as shapes)

## 2. App Icons / Favicons

| File | Size | Use |
|---|---|---|
| [`icon-512.png`](./icon-512.png) | 512×512 | PWA install icon |
| [`icon-192.png`](./icon-192.png) | 192×192 | Android / PWA |
| [`icon-180.png`](./icon-180.png) | 180×180 | Apple touch icon |
| [`icon-64.png`](./icon-64.png) | 64×64 | Browser tab (hi-dpi) |
| [`icon-32.png`](./icon-32.png) | 32×32 | Favicon |
| [`mark-square.png`](./mark-square.png) | 512×512 | Mark only, centred (no wordmark) |

Icons = mark cropped from the SVG, centred on a `#0A0B0E` rounded-square (radius 22.5%).

## 3. Palette

| Role | Hex |
|---|---|
| Neon Cyan | `#00E5FF` |
| Cyan Deep | `#00A3C4` |
| Chrome Light | `#E7EEF3` |
| Chrome Mid | `#9AA7B2` |
| Chrome Dark | `#5F6B76` |
| Deep Black | `#0A0B0E` |

## 4. Splash / Opening Animation (planned)

Animate the **real logo asset** (no redraw needed):

| Time | Event |
|---|---|
| 0.0s | Black screen |
| 0.15s | Logo appears scaled `0.92 → 1`, blur `8px → 0`, opacity `0 → 1` |
| 0.5s | Cyan glow ring pulses behind the mark |
| 0.9s | Light sweep (masked gradient) passes over the chrome |
| 1.2s | Tagline `09D SPATIAL AUDIO` letters decrypt in |
| 1.8s | Logo shrinks to header position → player UI fades in |
| — | Audio-reactive: bars/ring pulse once the first track loads |

## 5. Usage Rules

- Keep clear space ≥ 25% of mark height around the logo
- Never stretch, recolour, or add gradients on top
- On light backgrounds use `mark-square.png` with padding, not the full lockup
- 32px and below: use `icon-32.png` (the fine bevels disappear at that size — that's fine)
