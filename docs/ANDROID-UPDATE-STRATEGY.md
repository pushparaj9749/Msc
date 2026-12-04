# APK Updates — "Uninstall kyun karna padta hai?" & Fix

**Sawaal:** GitHub Actions se APK banate hain. Bug aaya → naya build → user ko **uninstall karke
phir install** karna padta hai (data bhi chala jata hai). Solution?

**Jawab:** Problem **signature mismatch** hai. Ek baar **permanent keystore** bana ke GitHub Secrets
mein daal do → uske baad har update **normal upgrade** ki tarah install hoga, **bina uninstall**,
**bina data loss**. Bilkul Play Store jaisa.

---

## 1. Asli wajah kya hai (3 reasons)

| # | Reason | Kya hota hai |
|---|---|---|
| 1 | **Different signing key** | CI runner har baar naya debug keystore banata hai → signature alag → Android bolta hai *"App not installed / signature mismatch"* |
| 2 | **`applicationId` change** | Package name badla → Android samajhta hai **naya app** hai |
| 3 | **`versionCode` same ya kam** | Android purane pe naya install nahi karta → *"App not installed"* |

**Debug APK kabhi distribute nahi karna** — har CI run pe debug signature badal jata hai. Yahi #1 reason hai.

---

## 2. Solution — Permanent Release Keystore (one-time setup)

### Step 1: Ek baar keystore banao (apne laptop pe)

```bash
keytool -genkeypair -v \
  -keystore ankitwave-release.jks \
  -alias ankitwave \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "YOUR_STORE_PASSWORD" \
  -keypass "YOUR_KEY_PASSWORD" \
  -dname "CN=AnkitWave 09D, OU=Music, O=AnkitWave, L=Kolkata, S=West Bengal, C=IN"
```

> ⏳ `validity 10000` din (~27 saal) — taaki kabhi expire na ho.

### Step 2: Base64 mein convert karo (secret ke liye)

```bash
# macOS / Linux
base64 -i ankitwave-release.jks | tr -d '\n' > keystore.b64

# Windows (PowerShell)
[Convert]::ToBase64String([IO.File]::ReadAllBytes("ankitwave-release.jks")) | Set-Content keystore.b64
```

### Step 3: GitHub Secrets add karo

Repo → **Settings → Secrets and variables → Actions → New repository secret**

| Secret Name | Value |
|---|---|
| `KEYSTORE_BASE64` | `keystore.b64` ka pura content |
| `KEYSTORE_PASSWORD` | store password |
| `KEY_ALIAS` | `ankitwave` |
| `KEY_PASSWORD` | key password |

> 🔐 **Keystore file ko safe rakho** (pen drive + Google Drive + password manager).
> **Keystore kho gaya = future updates possible nahi.** Yeh app ki "identity" hai.

---

## 3. Gradle signing config

`android/app/build.gradle`

```gradle
android {
    namespace "com.ankitwave.app"          // ⚠️ kabhi na badlo
    defaultConfig {
        applicationId "com.ankitwave.app"   // ⚠️ kabhi na badlo
        versionCode 1
        versionName "1.0.0"
    }

    signingConfigs {
        release {
            storeFile file(System.getenv("KEYSTORE_PATH") ?: "release.jks")
            storePassword System.getenv("KEYSTORE_PASSWORD")
            keyAlias System.getenv("KEY_ALIAS")
            keyPassword System.getenv("KEY_PASSWORD")
        }
    }

    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
```

`android/app/build.gradle` me versionCode auto (niche dekho) ya manually badhao — **har release pe +1**.

---

## 4. GitHub Actions workflow (ready to use)

`.github/workflows/android.yml`

```yaml
name: Build APK

on:
  push:
    tags: ['v*']          # v1.0.1, v1.0.2 ... tag push pe build
  workflow_dispatch:       # ya manual run

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - uses: actions/setup-java@v4
        with:
          distribution: temurin
          java-version: 21

      - name: Install deps & build web
        run: |
          npm ci
          npm run build        # Vite → dist/
          npx cap sync android

      - name: Restore keystore
        env:
          KEYSTORE_BASE64: ${{ secrets.KEYSTORE_BASE64 }}
        run: echo "$KEYSTORE_BASE64" | base64 -d > android/app/release.jks

      - name: Bump versionCode
        run: |
          VC=${{ github.run_number }}
          sed -i "s/versionCode .*/versionCode $VC/" android/app/build.gradle

      - name: Build signed APK
        working-directory: android
        env:
          KEYSTORE_PATH: release.jks
          KEYSTORE_PASSWORD: ${{ secrets.KEYSTORE_PASSWORD }}
          KEY_ALIAS: ${{ secrets.KEY_ALIAS }}
          KEY_PASSWORD: ${{ secrets.KEY_PASSWORD }}
        run: ./gradlew assembleRelease

      - name: Rename APK
        run: |
          mkdir -p out
          cp android/app/build/outputs/apk/release/app-release.apk \
             out/AnkitWave-09D-${{ github.ref_name }}.apk

      - name: Upload to Release
        uses: softprops/action-gh-release@v2
        with:
          files: out/AnkitWave-09D-${{ github.ref_name }}.apk
          generate_release_notes: true
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

**Release kaise niklega:**

```bash
git tag v1.0.1 && git push origin v1.0.1
```

→ GitHub Release pe APK upload ho jayega, **same signature**, `versionCode` auto +1.

---

## 5. User ka update kaise hoga (bina uninstall)

| Tarika | Kaam | Cost |
|---|---|---|
| **Obtainium** (recommended) | Ye app GitHub Releases ko watch karta hai → naya APK khud download + install (update) karta hai. **Bilkul free, open-source.** | ₹0 |
| **Manual** | User naya APK download kare → install → Android *"Update"* bolega, data safe rahega | ₹0 |
| **PWA** | Browser se install → agla khulne pe **instant update**, koi APK hi nahi | ₹0 |
| Play Store | ₹25 one-time ($25) — user ne bola ₹0, so skip | ❌ |

**Obtainium setup:** user app me repo URL daalta hai → har naye release pe *"Update available"* → 2 tap me update.

---

## 6. Agar phir bhi uninstall karna pade — data bacha lo

Defense in depth:

1. **`android:allowBackup="true"`** — Android auto backup (Google account) on
2. **In-app Backup / Restore** — `Settings → Backup` → saare settings, playlists, journal, presets,
   stats ka **JSON file export**; naye install pe import
3. **Capacitor Preferences** (localStorage) → JSON me hi rehta hai, isliye export easy
4. **Auto-backup reminder** — har 7 din me ek soft toast: *"Backup le lo bhai"*

---

## 7. Versioning rules (yaad rakho)

| Rule | Detail |
|---|---|
| `applicationId` | **Kabhi na badlo** — `com.ankitwave.app` |
| `versionCode` | Har build pe **+1** (CI me `run_number` se auto) |
| `versionName` | User ko dikhne wala: `1.0.1`, `1.1.0` |
| Keystore | **Same** hamesha, backup 3 jagah |
| Signing scheme | v2 + v3 (Gradle default me on) |
| APK vs AAB | Sideload ke liye **APK** theek hai |

---

## 8. Checklist (ek baar karo, hamesha kaam karega)

- [ ] Release keystore generate
- [ ] Base64 → `KEYSTORE_BASE64` secret
- [ ] `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` secrets
- [ ] Keystore ki 2 backups (Drive + pen drive)
- [ ] `applicationId` fix: `com.ankitwave.app`
- [ ] Workflow me `versionCode = run_number`
- [ ] Pehla release tag `v1.0.0`
- [ ] README me Obtainium ka link

---

*Status: 🟡 Planned — APK pipeline abhi nahi bana (coding start nahi hui).*
