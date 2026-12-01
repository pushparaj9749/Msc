# 🔑 Keystore Setup — APK ki "Identity"

> ## ✅ STATUS: DONE (01 Dec 2026)
> User ne Termux se keystore generate kiya aur GitHub Secrets add kar diye.
> **Ab har APK build same key se sign hoga → update bina uninstall.**
> Bacha hua kaam: (1) backup confirm, (2) APK workflow file (app code banne ke baad).
>
> **Verified fingerprint (public info — safe to store):**
> - Alias: `ankitwave`
> - Type: 2048-bit RSA, SHA384withRSA, X.509 v3
> - Valid: 01 Dec 2026 → 18 Apr 2054 (10000 days)
> - Certificate SHA-256: `DC:63:1F:2D:CE:6C:2E:1A:A2:63:46:69:61:DC:6F:2E:98:0A:D0:CE:A8:27:38:9D:89:E2:C7:22:9A:EA:C7:5E`
> - Certificate SHA-1: `F6:90:2D:16:83:CE:01:84:7E:AA:E8:82:9C:5A:C2:12:0F:11:7E:30`
>
> Isse future me verify kar sakte hain ki APK sahi key se sign hua hai:
> `apksigner verify --print-certs app-release.apk` → same SHA-256 dikhna chahiye.

Yeh ek hi baar karna hai. **10–15 minute.**

> **Kya hai ye?** Android har app ko ek **digital signature** deta hai. Agar har build ka signature
> alag ho → phone bolta hai *"App not installed"* → user ko **uninstall** karna padta hai.
> Ek permanent key bana lo → har update **normal upgrade** ban jayega, **bina uninstall**, **bina data loss**.

---

## Tarika chuno

| Tarika | Chahiye | Best for |
|---|---|---|
| **A · PC script** | Java (JDK) install | Jise PC pe command chalana aata hai |
| **B · GitHub Actions** ⭐ | Kuch nahi, sirf browser | Jise kuch install **nahi** karna |

Dono se **same result** milta hai. Neeche dono likhe hain.

---

# 🅐 Tarika A — PC pe script

### Step 1: Java install (ek baar)
| OS | Command |
|---|---|
| Windows | `winget install EclipseAdoptium.Temurin.21.JDK` |
| macOS | `brew install openjdk@21` |
| Ubuntu | `sudo apt install openjdk-21-jdk-headless` |

### Step 2: Script chalao (repo folder me)
```bash
# Windows PowerShell
powershell -ExecutionPolicy Bypass -File scripts\make-keystore.ps1

# macOS / Linux / Git Bash
bash scripts/make-keystore.sh
```

### Step 2b: Apna password chahiye? (optional)

Default me script **khud random password** banata hai (28 chars) aur `CREDENTIALS.txt` me likh deta hai.
Apna password chahiye to:

```bash
# macOS / Linux / Termux
KEYSTORE_PASS="MeraPassword123" bash scripts/make-keystore.sh

# Windows PowerShell
$env:KEYSTORE_PASS="MeraPassword123"; powershell -ExecutionPolicy Bypass -File scripts\make-keystore.ps1
```

> Password **likh ke rakhna** — kho gaya to keystore kholna mushkil ho jayega.

### Step 3: Output
Script khud hi bana dega:
- `~/ankitwave-keys/ankitwave-release.jks` ← **asli key**
- `~/ankitwave-keys/keystore.b64` ← GitHub secret ke liye
- `~/ankitwave-keys/CREDENTIALS.txt` ← passwords + instructions

✅ **Yeh folder repo ke bahar hai** — galti se commit nahi hoga.

---

# 🅑 Tarika B — GitHub Actions se (zero install) ⭐

### Step 1: Workflow file rakho
`scripts/make-keystore.workflow.yml` ko copy karo → path: **`.github/workflows/make-keystore.yml`**

### Step 2: Commit + push
GitHub pe hi: *Add file → Upload files* se bhi ho jayega.

### Step 3: Run karo
GitHub → **Actions** tab → **"Make Keystore (one time)"** → **Run workflow**
→ ek **lamba password** daalo (likh ke rakhna!) → Run

### Step 4: Download
Run khatam hone pe neeche **Artifacts** → `ankitwave-keys.zip`
Usme milenge: `ankitwave-release.jks`, `keystore.b64`, `README-keys.txt`

### Step 5: Workflow delete kar do
`.github/workflows/make-keystore.yml` hata do (dobara zaroorat nahi).

---

# 📌 Dono tarikon ke baad — GitHub Secrets

Repo → **Settings → Secrets and variables → Actions → New repository secret**

| Secret Name | Value kahan se |
|---|---|
| `KEYSTORE_BASE64` | `keystore.b64` file ka **pura content** (ek hi line, bada hoga — normal hai) |
| `KEYSTORE_PASSWORD` | jo password banaya |
| `KEY_ALIAS` | `ankitwave` |
| `KEY_PASSWORD` | **wahi** password (keystore wala) |

Screenshot ki tarah: 4 rows, "Add secret" 4 baar.

---

# 💾 Backup — SABSE ZAROORI STEP

> **Keystore kho gaya = us app ka future update kabhi nahi ho payega.**
> Play Store pe bhi yeh rule hai — key kho gayi, app mar gaya.

Kahan rakho (kam se kam 2 jagah):
- [ ] Google Drive (private folder)
- [ ] Pen drive / hard disk
- [ ] Password manager (Bitwarden/1Password) me `CREDENTIALS.txt`
- [ ] Printed copy? Overkill, par safe 😐

**Kabhi mat karna:**
- ❌ `.jks` ya `.b64` GitHub pe commit
- ❌ Kisi ko bhejna
- ❌ Public folder / chat me daalna

---

# 🔁 Verify — sab sahi hai ya nahi

```bash
keytool -list -v -keystore ankitwave-release.jks -alias ankitwave
```

Output me dikhna chahiye:
```
Alias name: ankitwave
Creation date: ...
Valid from: ... until: ... (10000 din baad)
Signature algorithm name: SHA256withRSA
```

Agar yeh dikha → ✅ sab theek hai.

---

# 🚀 Uske baad kya

1. Hamara workflow (`docs/ANDROID-UPDATE-STRATEGY.md` me poora YAML) har build pe
   same key se sign karega, `versionCode` auto +1.
2. User naya APK install karega → Android **"Update"** bolega → **data safe**.
3. User **Obtainium** laga le to auto-update bhi ho jayega.

---

## Yaad rakhne wali 4 lines

```
applicationId  →  com.ankitwave.app   (kabhi na badlo)
versionCode    →  har build pe +1     (CI me auto)
keystore       →  same, hamesha       (backup 3 jagah)
private key    →  kabhi repo me nahi
```
