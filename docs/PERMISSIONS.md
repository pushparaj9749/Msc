# Permissions — kya maangte hain aur kyun

AnkitWave 09D **sirf do** Android permissions maangta hai, aur dono screen-off
playback ke liye hain. Koi storage, mic, location, contacts, phone-state
permission **kabhi** nahi maangte.

| Permission | Kab | Kyun |
|---|---|---|
| `POST_NOTIFICATIONS` | Android 13+ | Media notification = media foreground service ka chehra. Android 13+ me iske bina notification chhup jaata hai, aur lock-screen play/pause bhi gayab. |
| `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` | Android 6+ | Doze aur OEM task-killers (MIUI, Realme, Vivo, Oppo) background audio freeze kar dete hain, chahe foreground service chal raha ho. |

Yeh dono runtime permission hain, isliye `AndroidManifest.xml` me declare karne
se kaam nahi chalta — user se poochna padta hai. Native side:
`android/app/src/main/java/com/ankitwave/app/AwPermissionsPlugin.java`
(bridge: `src/lib/perms.ts`, UI: `src/components/PermissionGate.tsx`).

## Kab poochta hai

1. **Pehli baar app khulne par** — splash ke baad ek sheet: *"2 permission chahiye"*,
   har permission ka reason, aur **"Dono allow karo"** button. (Max 2 din me ek
   baar, aur sirf jab kuch missing ho.)
2. **Settings → Permissions** — hamesha available; live status ke saath
   `Allowed / Not allowed / Blocked`. `Blocked` par button direct phone settings
   kholta hai, kyunki system dialog dobara nahi dikhega.
3. **Player bar** — jab gaana chal raha ho aur permission missing ho, ek patli
   warning line dikhti hai; tap karne par Settings khulta hai.

## Blocked ho gaya to?

`Blocked` sirf "Do not ask again" se nahi aata — teen aur halat bhi pakdi jaati hain:

- runtime permission granted hai par **system settings me notifications off** (`areNotificationsEnabled()` false) → media notification chhup jaata hai.
- Android 9+ ka **"Background restricted"** switch on hai (`isBackgroundRestricted()`) → app background se foreground service start hi nahi kar sakti.

Dono par app `Blocked` dikhata hai, taaki dialog dikhaake time waste na ho.

Android "Do not ask again" ke baad dialog band kar deta hai. App tab
`Blocked` dikhata hai aur seedha relevant settings screen kholta hai:

- Notifications → *App notification settings*
- Battery → *App info* (Battery → Unrestricted) — ya *battery optimization list*,
  agar sirf Doze wali optimization on hai

Xiaomi / Realme / Vivo par extra step: **Settings → Apps → AnkitWave 09D →
Battery → No restrictions**, aur **Autostart** on.

## Kya nahi maangte

- `READ_MEDIA_AUDIO` / storage — app sirf YouTube streams chalata hai, local
  files nahi padhta.
- `RECORD_AUDIO` — Sound Lab DSP hai, recording nahi.
- Location / phone state / contacts — kabhi nahi.
- `FOREGROUND_SERVICE*` aur `WAKE_LOCK` — normal permissions hain, inka koi
  dialog nahi aata; background playback ke liye manifest me declared hain.
