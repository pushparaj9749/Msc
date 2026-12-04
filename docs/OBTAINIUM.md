# 📲 Auto-updates with Obtainium (₹0, no Play Store)

Obtainium watches a GitHub release page and installs new APKs for you — like a private Play Store.

## One-time setup (phone)

1. Install Obtainium — <https://github.com/ImranR98/Obtainium/releases> → latest `.apk`
2. Open Obtainium → **Add App**
3. Paste this URL:

   ```
   https://github.com/pushparaj9749/Msc
   ```

4. Tap **Add** → it reads the latest release (`AnkitWave-09D-vX.Y.Z.apk`)
5. Install → allow *install unknown apps* once

## After that

- Har naye release pe notification: **"Update available"**
- Tap → download → install → **data safe** (same signing key, so Android treats it as an update)

## Rules for the maintainer

| Rule | Why |
|---|---|
| Tag every release `vX.Y.Z` | Obtainium filters by tag |
| Attach `AnkitWave-09D-vX.Y.Z.apk` to the release | That's the asset it downloads |
| Keep `applicationId` = `com.ankitwave.app` | Else it's a different app |
| Keep the same keystore | Else updates refuse to install |
| `versionCode` must increase | CI does this automatically (`run_number`) |

## Manual alternative

Open <https://github.com/pushparaj9749/Msc/releases/latest> on the phone, download the APK, tap install.
Android shows **"Update"** instead of "Install" — because the signature matches.
