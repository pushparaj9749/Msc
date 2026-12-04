#!/usr/bin/env bash
# ============================================================
#  AnkitWave 09D — APK Release Keystore Generator
#  Linux / macOS / WSL / Git Bash ke liye
#  Chalane ka tarika:  bash scripts/make-keystore.sh
# ============================================================
set -euo pipefail

APP="ankitwave-release"
ALIAS="ankitwave"
OUT_DIR="${HOME}/ankitwave-keys"
DNAME="CN=AnkitWave 09D, OU=Music, O=AnkitWave, L=Kolkata, S=West Bengal, C=IN"

echo ""
echo "🔐  AnkitWave 09D — Release Keystore"
echo "------------------------------------------------------------"

# --- 1. keytool check -------------------------------------------------
if ! command -v keytool >/dev/null 2>&1; then
  echo "❌  keytool nahi mila (Java JDK chahiye)."
  echo ""
  echo "    Ubuntu/Debian : sudo apt install openjdk-21-jdk-headless"
  echo "    macOS         : brew install openjdk@21"
  echo "    Windows       : winget install EclipseAdoptium.Temurin.21.JDK"
  echo "                    (phir Git Bash khol ke dobara chalao)"
  echo ""
  exit 1
fi

# --- 2. output folder -------------------------------------------------
mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR" 2>/dev/null || true

if [ -f "$OUT_DIR/$APP.jks" ]; then
  echo "⚠️   Pehle se keystore maujood hai: $OUT_DIR/$APP.jks"
  echo "    (Naya banane se purane APK updates kharab ho jayenge!)"
  read -r -p "    Phir bhi naya banau? [y/N] " ans
  case "$ans" in
    [yY]*) mv "$OUT_DIR/$APP.jks" "$OUT_DIR/$APP.OLD-$(date +%s).jks" ;;
    *) echo "    Theek hai, maujooda keystore hi use hoga. Bye 👋"; exit 0 ;;
  esac
fi

# --- 3. strong random password ---------------------------------------
gen_pass() { LC_ALL=C tr -dc 'A-Za-z0-9' < /dev/urandom 2>/dev/null | head -c 28 || true; }

# Apna password chahiye to:
#   KEYSTORE_PASS="mera_password" bash scripts/make-keystore.sh
if [ -n "${KEYSTORE_PASS:-}" ]; then
  STORE_PASS="$KEYSTORE_PASS"
  echo "🔑  Tumhara diya hua password use ho raha hai."
else
  STORE_PASS="$(gen_pass)"
  echo "🎲  Password khud generate kiya (28 chars) — CREDENTIALS.txt me milega."
fi
KEY_PASS="$STORE_PASS"

# --- 4. generate ------------------------------------------------------
echo "⏳  Keystore ban raha hai..."
keytool -genkeypair -v \
  -keystore "$OUT_DIR/$APP.jks" \
  -alias "$ALIAS" \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -storepass "$STORE_PASS" -keypass "$KEY_PASS" \
  -dname "$DNAME" 2>/dev/null

# --- 5. base64 for GitHub Secrets ------------------------------------
base64 < "$OUT_DIR/$APP.jks" | tr -d '\n' > "$OUT_DIR/keystore.b64"

# --- 6. credentials file (repo ke BAHAR) -----------------------------
cat > "$OUT_DIR/CREDENTIALS.txt" <<EOF
ANKITWAVE 09D — APK SIGNING CREDENTIALS
Generated: $(date)
=====================================================

GitHub Secrets me ye daalne hain
(Repo → Settings → Secrets and variables → Actions → New repository secret):

KEYSTORE_BASE64    = <keystore.b64 file ka pura content>
KEYSTORE_PASSWORD  = $STORE_PASS
KEY_ALIAS          = $ALIAS
KEY_PASSWORD       = $KEY_PASS

=====================================================
⚠️  BACKUP ZAROORI:
  - $OUT_DIR/$APP.jks
  - Yeh CREDENTIALS.txt
  Kam se kam 2 jagah rakho (Google Drive + pen drive).

Keystore kho gaya = future updates possible nahi.
Kabhi GitHub pe commit mat karna.
=====================================================
EOF

chmod 600 "$OUT_DIR/CREDENTIALS.txt" 2>/dev/null || true

# --- 7. summary -------------------------------------------------------
echo ""
echo "✅  Ho gaya!"
echo "------------------------------------------------------------"
echo "📁  Keystore   : $OUT_DIR/$APP.jks"
echo "🔑  Base64     : $OUT_DIR/keystore.b64"
echo "📄  Passwords  : $OUT_DIR/CREDENTIALS.txt"
echo ""
echo "👉  Agla step:"
echo "    1. CREDENTIALS.txt kholo"
echo "    2. GitHub → Settings → Secrets → Actions"
echo "    3. 4 secrets add karo (naam file me likhe hain)"
echo ""
echo "🚀  Ho gaya! Ab har APK update bina uninstall install hoga."
echo "------------------------------------------------------------"
echo ""
