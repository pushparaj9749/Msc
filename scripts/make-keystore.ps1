<#
============================================================
  AnkitWave 09D — APK Release Keystore Generator (Windows)
  Chalane ka tarika:  powershell -ExecutionPolicy Bypass -File scripts\make-keystore.ps1
============================================================
#>

$ErrorActionPreference = "Stop"

$App     = "ankitwave-release"
$Alias   = "ankitwave"
$OutDir  = Join-Path $env:USERPROFILE "ankitwave-keys"
$DName   = "CN=AnkitWave 09D, OU=Music, O=AnkitWave, L=Kolkata, S=West Bengal, C=IN"

Write-Host ""
Write-Host "AnkitWave 09D - Release Keystore" -ForegroundColor Cyan
Write-Host "------------------------------------------------------------"

# --- 1. keytool check ---
$keytool = Get-Command keytool -ErrorAction SilentlyContinue
if (-not $keytool) {
    Write-Host "keytool nahi mila (Java JDK chahiye)." -ForegroundColor Red
    Write-Host ""
    Write-Host "Install karo:  winget install EclipseAdoptium.Temurin.21.JDK"
    Write-Host "Phir PowerShell band karke dobara kholo aur ye script chalao."
    Write-Host ""
    exit 1
}

# --- 2. output folder ---
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$JksPath = Join-Path $OutDir "$App.jks"

if (Test-Path $JksPath) {
    Write-Host "Pehle se keystore maujood hai: $JksPath" -ForegroundColor Yellow
    Write-Host "(Naya banane se purane APK updates kharab ho jayenge!)"
    $ans = Read-Host "Phir bhi naya banau? [y/N]"
    if ($ans -notmatch '^[yY]') {
        Write-Host "Theek hai, maujooda keystore hi use hoga. Bye."
        exit 0
    }
    Move-Item $JksPath (Join-Path $OutDir "$App.OLD-$(Get-Date -Format 'yyyyMMddHHmmss').jks")
}

# --- 3. strong random password ---
# Apna password chahiye to:
#   $env:KEYSTORE_PASS="mera_password"; .\scripts\make-keystore.ps1
if ($env:KEYSTORE_PASS) {
    $StorePass = $env:KEYSTORE_PASS
    Write-Host "Tumhara diya hua password use ho raha hai." -ForegroundColor Cyan
} else {
    $chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'.ToCharArray()
    $rnd = New-Object System.Security.Cryptography.RNGCryptoServiceProvider
    $buf = New-Object byte[] 28
    $rnd.GetBytes($buf)
    $StorePass = -join ($buf | ForEach-Object { $chars[$_ % $chars.Length] })
    Write-Host "Password khud generate kiya (28 chars) - CREDENTIALS.txt me milega." -ForegroundColor Cyan
}
$KeyPass = $StorePass

# --- 4. generate ---
Write-Host "Keystore ban raha hai..." -ForegroundColor DarkGray
& keytool -genkeypair -v `
    -keystore $JksPath `
    -alias $Alias `
    -keyalg RSA -keysize 2048 -validity 10000 `
    -storepass $StorePass -keypass $KeyPass `
    -dname $DName | Out-Null

if (-not (Test-Path $JksPath)) {
    Write-Host "Keystore banane me dikkat aayi." -ForegroundColor Red
    exit 1
}

# --- 5. base64 ---
$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($JksPath))
$b64Path = Join-Path $OutDir "keystore.b64"
Set-Content -Path $b64Path -Value $b64 -NoNewline

# --- 6. credentials file ---
$credPath = Join-Path $OutDir "CREDENTIALS.txt"
@"
ANKITWAVE 09D - APK SIGNING CREDENTIALS
Generated: $(Get-Date)
=====================================================

GitHub Secrets me ye daalne hain
(Repo -> Settings -> Secrets and variables -> Actions -> New repository secret):

KEYSTORE_BASE64    = <keystore.b64 file ka pura content>
KEYSTORE_PASSWORD  = $StorePass
KEY_ALIAS          = $Alias
KEY_PASSWORD       = $KeyPass

=====================================================
BACKUP ZAROORI:
  - $JksPath
  - Yeh CREDENTIALS.txt
Kam se kam 2 jagah rakho (Google Drive + pen drive).

Keystore kho gaya = future updates possible nahi.
Kabhi GitHub pe commit mat karna.
=====================================================
"@ | Set-Content -Path $credPath

Write-Host ""
Write-Host "Ho gaya!" -ForegroundColor Green
Write-Host "------------------------------------------------------------"
Write-Host "Keystore   : $JksPath"
Write-Host "Base64     : $b64Path"
Write-Host "Passwords  : $credPath"
Write-Host ""
Write-Host "Agla step:"
Write-Host "  1. CREDENTIALS.txt kholo"
Write-Host "  2. GitHub -> Settings -> Secrets -> Actions"
Write-Host "  3. 4 secrets add karo"
Write-Host ""
