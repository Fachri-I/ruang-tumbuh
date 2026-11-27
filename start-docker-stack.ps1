# start-docker-stack.ps1
# Jalankan: .\start-docker-stack.ps1
# Atau: .\start-docker-stack.ps1 -SkipDocker -SkipMigrate -SkipSeed  (hanya cetak command)

param(
    [switch]$SkipDocker,
    [switch]$SkipMigrate,
    [switch]$SkipSeed
)

Write-Host "=== Ruang Tumbuh Docker Stack ===" -ForegroundColor Cyan

# 1. Docker Infrastructure (PostgreSQL, Redis, Mailpit)
if (-not $SkipDocker) {
    Write-Host "`n[1/5] Starting Docker services..." -ForegroundColor Yellow
    docker compose up -d
    Write-Host "    Waiting for healthchecks..."
    Start-Sleep -Seconds 10
    docker compose ps
}

# 2. Database Migration
if (-not $SkipMigrate) {
    Write-Host "`n[2/5] Running database migrations..." -ForegroundColor Yellow
    $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
    pnpm --filter @ruang-tumbuh/db db:migrate
}

# 3. Seed Super Admin
if (-not $SkipSeed) {
    Write-Host "`n[3/5] Seeding Super Admin..." -ForegroundColor Yellow
    $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
    $env:SEED_ADMIN_EMAIL = "admin@ruangtumbuh.id"
    $env:SEED_ADMIN_PASSWORD = "Rahasia#2026"
    pnpm --filter @ruang-tumbuh/db db:seed
}

# Common env vars for backend services
$commonEnv = @'
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
$env:NODE_ENV="development"
$env:PORT="4000"
$env:WEB_URL="http://localhost:3000"
$env:WEB_ORIGIN="http://localhost:3000"
$env:ADMIN_ORIGIN="http://admin.localhost:3000"
$env:ADMIN_HOST="admin.localhost"
$env:API_INTERNAL_URL="http://localhost:4000"
$env:JWT_SECRET_PUBLIC="dev_public_secret_do_not_use_in_prod_0123456789abcdef"
$env:JWT_SECRET_ADMIN="dev_admin_secret_do_not_use_in_prod_0123456789abcdef"
$env:COOKIE_NAME_PUBLIC="rt_session"
$env:COOKIE_NAME_ADMIN="rt_admin"
$env:EMAIL_PROVIDER="smtp"
$env:SMTP_URL="smtp://localhost:1025"
$env:EMAIL_FROM="Ruang Tumbuh <no-reply@ruangtumbuh.id>"
$env:REDIS_URL="redis://127.0.0.1:6379"
'@

# 4. Backend API (NestJS)
Write-Host "`n[4/5] Starting Backend API..." -ForegroundColor Yellow
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "BUKA TERMINAL BARU UNTUK BACKEND API (Terminal 2):" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host $commonEnv
Write-Host "pnpm --filter @ruang-tumbuh/api dev"
Write-Host ""

# 5. Email Worker (BullMQ) — WAJIB untuk email verifikasi & reset password
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "BUKA TERMINAL BARU UNTUK EMAIL WORKER (Terminal 3):" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "# Worker ini memproses antrean email (verifikasi, reset password, notifikasi)."
Write-Host "# Tanpa ini email TIDAK TERKIRIM ke Mailpit."
Write-Host $commonEnv
Write-Host "pnpm --filter @ruang-tumbuh/api dev:worker"
Write-Host ""

# 6. Frontend (Next.js)
$frontendEnv = @'
$env:NEXT_PUBLIC_API_MOCKING=""
$env:NEXT_PUBLIC_API_BASE_URL="http://localhost:4000/api/v1"
$env:COOKIE_NAME_PUBLIC="rt_session"
$env:COOKIE_NAME_ADMIN="rt_admin"
$env:ADMIN_HOST="admin.localhost"
'@

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "BUKA TERMINAL BARU UNTUK FRONTEND (Terminal 4):" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host $frontendEnv
Write-Host "pnpm --filter @ruang-tumbuh/web dev"
Write-Host ""

Write-Host "=== Stack Started ===" -ForegroundColor Green
Write-Host "Frontend:       http://localhost:3000" -ForegroundColor Cyan
Write-Host "Backend API:    http://localhost:4000/api/v1" -ForegroundColor Cyan
Write-Host "Email Worker:   (Terminal 3 - BullMQ worker)" -ForegroundColor Cyan
Write-Host "Admin:          http://admin.localhost:3000 (edit hosts file)" -ForegroundColor Cyan
Write-Host "Mailpit:        http://localhost:8025" -ForegroundColor Cyan
Write-Host "`nPress Ctrl+C in each terminal to stop." -ForegroundColor Yellow

Write-Host "`n=== QUICK COPY-PASTE UNTUK SEMUA TERMINAL ===" -ForegroundColor Magenta
Write-Host "" -ForegroundColor Magenta
Write-Host "# TERMINAL 1 (Docker + DB) - sudah jalan di sini" -ForegroundColor Gray
Write-Host "# TERMINAL 2 (Backend API):" -ForegroundColor Yellow
Write-Host $commonEnv
Write-Host "pnpm --filter @ruang-tumbuh/api dev" -ForegroundColor Yellow
Write-Host "" -ForegroundColor Magenta
Write-Host "# TERMINAL 3 (Email Worker):" -ForegroundColor Yellow
Write-Host $commonEnv
Write-Host "pnpm --filter @ruang-tumbuh/api dev:worker" -ForegroundColor Yellow
Write-Host "" -ForegroundColor Magenta
Write-Host "# TERMINAL 4 (Frontend):" -ForegroundColor Yellow
Write-Host $frontendEnv
Write-Host "pnpm --filter @ruang-tumbuh/web dev" -ForegroundColor Yellow
Write-Host "" -ForegroundColor Magenta
Write-Host "# Wajib: Tambah ke C:\Windows\System32\drivers\etc\hosts (Run as Admin):" -ForegroundColor Red
Write-Host "127.0.0.1   admin.localhost" -ForegroundColor Red