# Recommendations — bina server, bina database, bina paisa

Home pe do tarah ki rows dikhti hain. Dono ka source **tumhara phone** hai.

## 1. Pehli baar (cold start)

Jab tak ek bhi gaana play nahi hua, app curated seeds use karta hai — time of
day ke hisaab se:

| Time | Rows |
|---|---|
| subah (<11) | Morning wake-up, Gym energy + kuch evergreen |
| din (11–17) | Punjabi chill, Focus flow |
| shaam (17–21) | Indie India, Romantic 90s |
| raat (21+) | Lo-fi & 8D, Late night drive, Sufi & soul |

Har baar thoda shuffle hota hai, isliye same list dobara nahi dikhti.

## 2. Thodi der baad (personal)

`src/lib/taste.ts` ek chhota taste model rakhta hai, `localStorage` me:

- har track ka **play count**
- har **artist ka decaying weight** (0.985 per play — purani pasand dheere dheere
  halki hoti hai, isliye taste badal sakti hai)
- har track ka **short skip count** aur last-played time

Usse seeds bante hain:

```
Arijit Singh ke best            → "Arijit Singh best songs"
Kuch naya Arijit Singh jaisa    → "songs like Arijit Singh"
<doosra artist> aur sun lo      → "<artist> hit songs"
```

Phir:

1. YouTube search (wahi free Piped/Invidious + native resolver jo player use karta
   hai — koi paid API nahi)
2. jo pehle se known hai (taste model) wo **filter** ho jaata hai
3. har row max 12 tracks, duplicate hata ke

## Cache

Rows `localStorage` (`aw-reco-v2`) me 6 ghante ke liye cache hoti hain, isliye
Home turant khulta hai. **Refresh** button (shuffle icon) force-rebuild karta hai.
Purana cache hamesha fallback hai — network dead ho to bhi Home khaali nahi.

## Settings

- **Settings → Taste model** — `X plays · Y artists · top: <artist>`, aur Reset.
- **Settings → Stream cache** — kitne MB audio cache me hai, Clear button.
- **Feature Lab → Smart Home** — off karo to Home se rows hat jaati hain
  (player bilkul normal rehta hai).

## Kya download nahi hota

Koi worker, koi cron, koi analytics nahi. Taste model phone se bahar nahi jaata —
na hi koi account chahiye.
