# Termux se Keystore — Step by Step Commands

Bas copy-paste karo. Har block ke baad "Enter".

---

## Step 1 — Termux update + packages

```bash
pkg update -y && pkg upgrade -y
pkg install -y git openjdk-17 gh
```

Check karo:

```bash
keytool -help | head -3
java -version
gh --version
```

> ⚠️ Agar `openjdk-17` na mile to `pkg install openjdk-21` try karo.

---

## Step 2 — Repo clone karo

```bash
termux-setup-storage
```

(Permission popup aayega → **Allow**)

```bash
cd ~
git clone https://github.com/pushparaj9749/Msc.git
cd Msc
git checkout arena/fbd206e1-msc
```

---

## Step 3 — Keystore banao

```bash
bash scripts/make-keystore.sh
```

Output aayega:

```
✅  Ho gaya!
📁  Keystore   : /data/data/com.termux/files/home/ankitwave-keys/ankitwave-release.jks
🔑  Base64     : .../ankitwave-keys/keystore.b64
📄  Passwords  : .../ankitwave-keys/CREDENTIALS.txt
```

---

## Step 4 — GitHub login

```bash
gh auth login
```

Choice aayenge, ye chuno:

```
? What account do you want to log into?          → GitHub.com
? What is your preferred protocol for Git ops?   → HTTPS
? How would you like to authenticate?            → Login with a web browser
```

Ek **one-time code** (jaise `A1B2-C3D4`) dikhega → `github.com/login/device` pe daalo → **Authorize**.

Check:

```bash
gh auth status
```

---

## Step 5 — Secrets set karo (ek-ek karke)

```bash
cd ~/Msc

gh secret set KEYSTORE_BASE64 < ~/ankitwave-keys/keystore.b64

PW=$(awk '/^KEYSTORE_PASSWORD/{print $3}' ~/ankitwave-keys/CREDENTIALS.txt)
gh secret set KEYSTORE_PASSWORD --body "$PW"
gh secret set KEY_PASSWORD --body "$PW"
gh secret set KEY_ALIAS --body "ankitwave"
```

> Yahi trick ka fayda: base64 3.5 KB ka hota hai — copy-paste ka jhanjhat hi nahi. `gh` khud upload kar deta hai. ✅

---

## Step 6 — Verify (check)

```bash
gh secret list
```

Aisa dikhna chahiye:

```
KEYSTORE_BASE64     Updated 2026-12-01
KEYSTORE_PASSWORD   Updated 2026-12-01
KEY_ALIAS           Updated 2026-12-01
KEY_PASSWORD        Updated 2026-12-01
```

4 naam = ✅ sab set.

---

## Step 7 — Backup (ZAROORI!)

```bash
cp -r ~/ankitwave-keys ~/storage/downloads/ankitwave-keys-backup
```

Ab phone ke **Downloads** folder me backup hai. Usse Google Drive pe upload kar lo.

```bash
ls -lh ~/storage/downloads/ankitwave-keys-backup
```

---

## Step 8 — Confirm key valid hai

```bash
keytool -list -v -keystore ~/ankitwave-keys/ankitwave-release.jks -alias ankitwave
```

Password puchega → `CREDENTIALS.txt` se copy karo:

```bash
cat ~/ankitwave-keys/CREDENTIALS.txt
```

Dikhna chahiye:

```
Valid from: ... until: ... (10000 din)
Signature algorithm name: SHA256withRSA
```

---

# 🧯 Problem aaye to

| Problem | Fix |
|---|---|
| `keytool: command not found` | `pkg install openjdk-17` dobara, phir `hash -r` |
| Termux me `gh` install nahi hua | `pkg install -y gh` ya `termux-clipboard-set < keystore.b64` se copy karo |
| Secret me line break aa gaya | `gh secret set` use karo (Step 5) — manual paste se bachо |
| Clone me permission error | `git config --global credential.helper store` |
| `pkg` slow | `termux-change-repo` → Mirror → `Mirrors by Grimler` |

---

## Ek line summary

```bash
pkg install -y git openjdk-17 gh && git clone https://github.com/pushparaj9749/Msc.git && cd Msc && bash scripts/make-keystore.sh
```

Bas. Uske baad `gh secret set` wale 4 commands. 🔑
