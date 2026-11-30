# Harness perbandingan visual: design-stitch (statis) vs React (localhost:3000)
# Memakai Microsoft Edge headless — tanpa perlu install Playwright.
#
# Pemakaian:
#   powershell -ExecutionPolicy Bypass -File tests/e2e/visual/compare.ps1 -Pages P-01
#   powershell -ExecutionPolicy Bypass -File tests/e2e/visual/compare.ps1 -Pages P-01,P-04

param(
  [string]$Pages = "P-01",
  [string]$BaseUrl = "http://localhost:3000",
  [string]$Edge = "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
)

$pageList = $Pages -split ',\s*'

$ErrorActionPreference = "Continue"

$repo = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..")).Path
$outRoot = Join-Path $repo "tests\e2e\screenshots\student\compare"
$stitchRoot = Join-Path $repo "docs\design-stitch\mahasiswa"

if (-not (Test-Path $Edge)) {
  throw "Edge tidak ditemukan di: $Edge"
}

# Peta halaman: id -> folder stitch + route React.
# Route dinamis (P-02, P-09) butuh id nyata; lewati bila tidak disediakan.
$pageMap = @{
  "P-01" = @{ dir = "P-01_katalog"; react = "/" }
  "P-02" = @{ dir = "P-02_detail-acara"; react = "/events/f0d16f10-b6f8-4320-8318-3a44efb7d794" }
  "P-03" = @{ dir = "P-03_daftar-akun"; react = "/signup" }
  "P-04" = @{ dir = "P-04_login"; react = "/login" }
  "P-05" = @{ dir = "P-05_verifikasi-email"; react = "/verify-email" }
  "P-06" = @{ dir = "P-06_lupa-kata-sandi"; react = "/forgot-password" }
  "P-07" = @{ dir = "P-07_reset-kata-sandi"; react = "/reset-password" }
  "P-08" = @{ dir = "P-08_pendaftaran-saya"; react = "/student/registrations" }
  "P-10" = @{ dir = "P-10_profil-mahasiswa"; react = "/student/profile" }
}

$viewports = @(
  @{ name = "desktop"; width = 1280; height = 2600 }
  @{ name = "mobile"; width = 375; height = 2600 }
)

function Invoke-Shot {
  param([string]$Url, [string]$OutFile, [int]$Width, [int]$Height)

  if (Test-Path $OutFile) { Remove-Item $OutFile -Force -ErrorAction SilentlyContinue }
  $profile = Join-Path $env:TEMP ("edge-shot-" + [guid]::NewGuid().ToString("N"))

  $cmd = '"' + $Edge + '"' +
    ' --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1' +
    ' --window-size=' + $Width + ',' + $Height +
    ' --virtual-time-budget=9000' +
    ' --user-data-dir="' + $profile + '"' +
    ' --screenshot="' + $OutFile + '"' +
    ' "' + $Url + '"'

  cmd /c $cmd 2>$null | Out-Null
  Start-Sleep -Milliseconds 500
  Remove-Item $profile -Recurse -Force -ErrorAction SilentlyContinue

  if (-not (Test-Path $OutFile)) {
    Write-Warning "Gagal membuat screenshot: $OutFile"
    return $false
  }
  if ((Get-Item $OutFile).Length -lt 1000) {
    Write-Warning "Screenshot terlalu kecil: $OutFile"
    return $false
  }
  return $true
}

function ConvertTo-FileUrl {
  param([string]$Path)
  return ([System.Uri]::new($Path)).AbsoluteUri
}

$created = @()

foreach ($page in $pageList) {
  if (-not $pageMap.ContainsKey($page)) {
    Write-Warning "Halaman $page tidak ada di peta; lewati."
    continue
  }
  $info = $pageMap[$page]
  $stitchDir = Join-Path $stitchRoot $info.dir
  $outDir = Join-Path $outRoot $page
  New-Item -ItemType Directory -Force -Path $outDir | Out-Null

  $reactUrl = "$BaseUrl$($info.react)"

  foreach ($vp in $viewports) {
    $stitchVariant = if ($vp.name -eq "mobile") { "mobile-375" } else { "desktop" }
    $stitchHtml = Join-Path (Join-Path $stitchDir $stitchVariant) "index.html"

    if (Test-Path $stitchHtml) {
      $stitchOut = Join-Path $outDir "$page-$($vp.name)-stitch.png"
      $stitchUrl = ConvertTo-FileUrl $stitchHtml
      if (Invoke-Shot -Url $stitchUrl -OutFile $stitchOut -Width $vp.width -Height $vp.height) {
        Write-Host "OK  stitch $page $($vp.name)" -ForegroundColor Green
      }
    } else {
      Write-Warning "Stitch $($vp.name) tidak ada: $stitchHtml"
    }

    $reactOut = Join-Path $outDir "$page-$($vp.name)-react.png"
    if (Invoke-Shot -Url $reactUrl -OutFile $reactOut -Width $vp.width -Height $vp.height) {
      Write-Host "OK  react  $page $($vp.name)" -ForegroundColor Green
    }
  }
  $created += $page
}

# Bangun halaman pembanding berdampingan.
if ($created.Count -gt 0) {
  $rows = ""
  foreach ($page in $created) {
    foreach ($vp in $viewports) {
      $stitchPath = Join-Path $outRoot "$page\$page-$($vp.name)-stitch.png"
      $reactPath = Join-Path $outRoot "$page\$page-$($vp.name)-react.png"
      if ((Test-Path $stitchPath) -and (Test-Path $reactPath)) {
        $rel = "$page/$page-$($vp.name)"
        $rows += @"
  <section class="pair">
    <h2>$page — $($vp.name) ($($vp.width)px)</h2>
    <div class="cols">
      <figure><figcaption>Design-stitch</figcaption><img src="$rel-stitch.png" alt="stitch $page $($vp.name)"></figure>
      <figure><figcaption>React (localhost)</figcaption><img src="$rel-react.png" alt="react $page $($vp.name)"></figure>
    </div>
  </section>
"@
      }
    }
  }

  $html = @"
<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<title>Banding Visual — Stitch vs React</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; background:#0f172a; color:#e2e8f0; }
  header { position: sticky; top:0; background:#111827; padding:12px 20px; border-bottom:1px solid #334155; z-index:10; }
  h1 { font-size:16px; margin:0; }
  section.pair { padding:20px; border-bottom:1px solid #1e293b; }
  section.pair h2 { font-size:14px; margin:0 0 12px; color:#93c5fd; }
  .cols { display:grid; grid-template-columns:1fr 1fr; gap:16px; }
  figure { margin:0; background:#1e293b; border:1px solid #334155; border-radius:8px; overflow:hidden; }
  figcaption { padding:8px 12px; font-size:12px; font-weight:600; background:#0b1220; color:#cbd5e1; }
  figure img { display:block; width:100%; height:auto; }
</style>
</head>
<body>
<header><h1>Banding Visual — Design-stitch (kiri) vs React (kanan)</h1></header>
$rows
</body>
</html>
"@
  $viewer = Join-Path $outRoot "index.html"
  Set-Content -Path $viewer -Value $html -Encoding UTF8
  Write-Host "`nPembanding dibuat: $viewer" -ForegroundColor Cyan
  Write-Host "Buka file itu di browser untuk melihat stitch vs React berdampingan." -ForegroundColor Cyan
}
