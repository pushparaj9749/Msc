# AnkitWave 09D — Brand Assets

## 1. Reference Logo (user-designed concept)

![AnkitWave 09D reference logo](./ankitwave-09d-logo-reference.png)

**Tagline:** `09D SPATIAL AUDIO`

## 2. Vector Mark (SVG) — traced from the reference

![AnkitWave 09D SVG mark](./ankitwave-09d-mark-preview.png)

- Vector file: [`ankitwave-09d-mark.svg`](./ankitwave-09d-mark.svg)
- PNG preview: [`ankitwave-09d-mark-preview.png`](./ankitwave-09d-mark-preview.png)
- **How it was built:** the reference render was traced (outline extraction → Ramer–Douglas–Peucker
  simplification → corner-preserving smoothing), then rebuilt as clean SVG paths with a chrome
  linear gradient, a neon-cyan seam layer and a soft glow filter.
- **Status:** 🟢 Good — geometry matches the reference; still 100% scalable and editable
- **Next:** simplified flat variant for 16–32px favicon + single-colour mono variant

## 3. Palette (extracted from reference)

| Role | Hex | Usage |
|---|---|---|
| Neon Cyan | `#00E5FF` | Accents, active states, neon edges |
| Cyan Deep | `#00A3C4` | Gradient end, hover |
| Chrome Light | `#E7EEF3` | Highlights |
| Chrome Mid | `#9AA7B2` | Metal body |
| Chrome Dark | `#5F6B76` | Metal shadow |
| Deep Black | `#0A0B0D` | Background (AMOLED) |

## 4. Planned Variants

| Variant | Purpose |
|---|---|
| Full lockup (mark + wordmark + tagline) | Splash, about, poster |
| Mark only | App icon, favicon, PWA |
| Simplified flat mark | 16–32px favicon (bevels removed) |
| Mono (single color) | Light background / print |

## 5. Opening Animation Plan

| Time | Event |
|---|---|
| 0.0s | Black screen |
| 0.2s | Cyan neon contour draws itself (the 9) |
| 0.6s | 3 chrome ribbon layers stagger and converge |
| 1.0s | Chrome gradient sweep across the mark |
| 1.3s | `ANKITWAVE` letters blur-in with stagger |
| 1.7s | Cyan `E` stripes flash + tagline letters decrypt |
| 2.2s | Logo shrinks/morphs into the player → dashboard ready |
