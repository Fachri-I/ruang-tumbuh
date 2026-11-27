# Live Server Docker — Panduan Menjalankan Server Lengkap dengan Backend Nyata

Dokumen ini menjelaskan cara menjalankan **seluruh stack Ruang Tumbuh** (PostgreSQL, Redis, Mailpit, NestJS API, Next.js Web) menggunakan Docker untuk infrastruktur dan binary lokal untuk aplikasi. Server **tidak mati** saat logout atau berganti peran.

---

## 1. Prasyarat

- Node.js ≥ 20 (termasuk `pnpm`)
- Docker Desktop / Docker Engine + Docker Compose v2
- Sudah `pnpm install` di root repositori
- **Port bebas**: 3000 (web), 4000 (api), 5432 (postgres), 6379 (redis), 1025/8025 (mailpit), 9000/9001 (minio — *opsional, lihat catatan*)

> **Catatan MinIO:** Image MinIO resmi butuh Docker Hub login. Stack ini jalan **tanpa MinIO** (fitur upload file tidak tersedia). Jika butuh S3 lokal, login ke Docker Hub lalu uncomment service `minio` + `minio-init` di `docker-compose.yml`.

---

## 2. Quick Command (Satu Baris per Terminal)

### Terminal 1 — Infrastructure (Docker)
```bash
docker compose up -d
```

### Terminal 2 — Database Migration & Seed
```bash
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
$env:SEED_ADMIN_EMAIL="admin@ruangtumbuh.id"
$env:SEED_ADMIN_PASSWORD="Rahasia#2026"
pnpm --filter @ruang-tumbuh/db db:migrate
pnpm --filter @ruang-tumbuh/db db:seed
```

### Terminal 3 — Backend API (NestJS)
Di PowerShell:
```powershell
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
pnpm --filter @ruang-tumbuh/api dev
```

### Terminal 4 — Email Worker (BullMQ) — **Wajib untuk Email**
Worker ini memproses antrean email (verifikasi, reset password, notifikasi). Tanpa ini email **tidak terkirim** ke Mailpit.
Di PowerShell:
```powershell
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
pnpm --filter @ruang-tumbuh/api dev:worker
```

Di Command Prompt (cmd):
```cmd
set "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
set "NODE_ENV=development"
set "PORT=4000"
set "WEB_URL=http://localhost:3000"
set "WEB_ORIGIN=http://localhost:3000"
set "ADMIN_ORIGIN=http://admin.localhost:3000"
set "ADMIN_HOST=admin.localhost"
set "API_INTERNAL_URL=http://localhost:4000"
set "JWT_SECRET_PUBLIC=dev_public_secret_do_not_use_in_prod_0123456789abcdef"
set "JWT_SECRET_ADMIN=dev_admin_secret_do_not_use_in_prod_0123456789abcdef"
set "COOKIE_NAME_PUBLIC=rt_session"
set "COOKIE_NAME_ADMIN=rt_admin"
set "EMAIL_PROVIDER=smtp"
set "SMTP_URL=smtp://localhost:1025"
set "EMAIL_FROM=Ruang Tumbuh <no-reply@ruangtumbuh.id>"
set "REDIS_URL=redis://127.0.0.1:6379"
pnpm --filter @ruang-tumbuh/api dev:worker
```

> **PENTING:** `REDIS_URL=redis://127.0.0.1:6379` **harus pakai IPv4** (`127.0.0.1`), bukan `localhost` (resolve ke IPv6 `::1` → `ECONNREFUSED`). `SMTP_URL=smtp://localhost:1025` wajib di-set agar email verifikasi & reset password terkirim ke Mailpit.

Di Command Prompt (cmd):
```cmd
set "DATABASE_URL=postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
set "NODE_ENV=development"
set "PORT=4000"
set "WEB_URL=http://localhost:3000"
set "WEB_ORIGIN=http://localhost:3000"
set "ADMIN_ORIGIN=http://admin.localhost:3000"
set "ADMIN_HOST=admin.localhost"
set "API_INTERNAL_URL=http://localhost:4000"
set "JWT_SECRET_PUBLIC=dev_public_secret_do_not_use_in_prod_0123456789abcdef"
set "JWT_SECRET_ADMIN=dev_admin_secret_do_not_use_in_prod_0123456789abcdef"
set "COOKIE_NAME_PUBLIC=rt_session"
set "COOKIE_NAME_ADMIN=rt_admin"
set "EMAIL_PROVIDER=smtp"
set "SMTP_URL=smtp://localhost:1025"
set "EMAIL_FROM=Ruang Tumbuh <no-reply@ruangtumbuh.id>"
pnpm --filter @ruang-tumbuh/api dev
```

> **PENTING:** `SMTP_URL=smtp://localhost:1025` wajib di-set agar email verifikasi & reset password terkirim ke Mailpit. Tanpa ini, email tidak terkirim (error `SMTP_URL belum dikonfigurasi`).

### Terminal 5 — Frontend (Next.js)
Di PowerShell:
```powershell
$env:NEXT_PUBLIC_API_MOCKING=""
$env:NEXT_PUBLIC_API_BASE_URL="http://localhost:4000/api/v1"
$env:COOKIE_NAME_PUBLIC="rt_session"
$env:COOKIE_NAME_ADMIN="rt_admin"
$env:ADMIN_HOST="admin.localhost"
pnpm --filter @ruang-tumbuh/web dev
```

Di Command Prompt (cmd):
```cmd
set "NEXT_PUBLIC_API_MOCKING="
set "NEXT_PUBLIC_API_BASE_URL=http://localhost:4000/api/v1"
set "COOKIE_NAME_PUBLIC=rt_session"
set "COOKIE_NAME_ADMIN=rt_admin"
set "ADMIN_HOST=admin.localhost"
pnpm --filter @ruang-tumbuh/web dev
```

---

## 3. Script Otomatis (Windows PowerShell)

Buat file `start-docker-stack.ps1` di root repo:

```powershell
# start-docker-stack.ps1
param(
    [switch]$SkipDocker,
    [switch]$SkipMigrate,
    [switch]$SkipSeed
)

Write-Host "=== Ruang Tumbuh Docker Stack ===" -ForegroundColor Cyan

# 1. Docker Infrastructure
if (-not $SkipDocker) {
    Write-Host "`n[1/4] Starting Docker services..." -ForegroundColor Yellow
    docker compose up -d
    Write-Host "    Waiting for healthchecks..."
    Start-Sleep -Seconds 10
    docker compose ps
}

# 2. Database Migration
if (-not $SkipMigrate) {
    Write-Host "`n[2/4] Running database migrations..." -ForegroundColor Yellow
    $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
    pnpm --filter @ruang-tumbuh/db db:migrate
}

# 3. Seed Admin
if (-not $SkipSeed) {
    Write-Host "`n[3/4] Seeding Super Admin..." -ForegroundColor Yellow
    $env:DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
    $env:SEED_ADMIN_EMAIL = "admin@ruangtumbuh.id"
    $env:SEED_ADMIN_PASSWORD = "Rahasia#2026"
    pnpm --filter @ruang-tumbuh/db db:seed
}

# 4. Start Apps (manual - buka terminal baru masing-masing)
Write-Host "`n[4/4] Starting Backend & Frontend manually..." -ForegroundColor Yellow
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "BUKA TERMINAL BARU UNTUK BACKEND (Terminal 2):" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host '$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"'
Write-Host '$env:NODE_ENV="development"'
Write-Host '$env:PORT="4000"'
Write-Host '$env:WEB_URL="http://localhost:3000"'
Write-Host '$env:WEB_ORIGIN="http://localhost:3000"'
Write-Host '$env:ADMIN_ORIGIN="http://admin.localhost:3000"'
Write-Host '$env:ADMIN_HOST="admin.localhost"'
Write-Host '$env:API_INTERNAL_URL="http://localhost:4000"'
Write-Host '$env:JWT_SECRET_PUBLIC="dev_public_secret_do_not_use_in_prod_0123456789abcdef"'
Write-Host '$env:JWT_SECRET_ADMIN="dev_admin_secret_do_not_use_in_prod_0123456789abcdef"'
Write-Host '$env:COOKIE_NAME_PUBLIC="rt_session"'
Write-Host '$env:COOKIE_NAME_ADMIN="rt_admin"'
Write-Host '$env:EMAIL_PROVIDER="smtp"'
Write-Host '$env:SMTP_URL="smtp://localhost:1025"'
Write-Host '$env:EMAIL_FROM="Ruang Tumbuh <no-reply@ruangtumbuh.id>"'
Write-Host "pnpm --filter @ruang-tumbuh/api dev"
Write-Host ""
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host "BUKA TERMINAL BARU UNTUK FRONTEND (Terminal 3):" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Cyan
Write-Host '$env:NEXT_PUBLIC_API_MOCKING=""'
Write-Host '$env:NEXT_PUBLIC_API_BASE_URL="http://localhost:4000/api/v1"'
Write-Host '$env:COOKIE_NAME_PUBLIC="rt_session"'
Write-Host '$env:COOKIE_NAME_ADMIN="rt_admin"'
Write-Host '$env:ADMIN_HOST="admin.localhost"'
Write-Host "pnpm --filter @ruang-tumbuh/web dev"
Write-Host ""
Write-Host "=== Stack Started ===" -ForegroundColor Green
Write-Host "Frontend:  http://localhost:3000" -ForegroundColor Cyan
Write-Host "Backend:   http://localhost:4000/api/v1" -ForegroundColor Cyan
Write-Host "Admin:     http://admin.localhost:3000 (edit hosts file)" -ForegroundColor Cyan
Write-Host "Mailpit:   http://localhost:8025" -ForegroundColor Cyan
Write-Host "`nPress Ctrl+C in each terminal to stop." -ForegroundColor Yellow
```

Jalankan:
```powershell
.\start-docker-stack.ps1
```

> **Catatan:** Script ini **tidak** otomatis membuka terminal baru untuk backend/frontend. Copy-paste command yang dicetak ke terminal baru masing-masing (lebih andal & cross-shell).

---

## 4. Akun Default

| Peran | Email | Password | Catatan |
|-------|-------|----------|---------|
| **Super Admin** | `admin@ruangtumbuh.id` | `Rahasia#2026` | Di-seed otomatis |
| **Mahasiswa** | (daftar via `/auth/signup/student`) | — | Verifikasi email via Mailpit |
| **Penyelenggara** | (daftar via `/auth/signup/organizer`) | — | Butuh verifikasi admin |

> **Mailpit UI:** `http://localhost:8025` — cek email verifikasi / reset password di sini.

---

## 5. Host & Routing

| Host | URL | Area |
|------|-----|------|
| **Publik** | `http://localhost:3000` | Katalog (P-01), Detail (P-02), Login (P-04), Daftar (P-03), Verifikasi Email (P-05), Lupa Kata Sandi (P-06), Reset Kata Sandi (P-07) |
| **Mahasiswa** | `http://localhost:3000/student/...` | Pendaftaran (P-08), Profil (P-10) |
| **Penyelenggara** | `http://localhost:3000/organizer/...` | Dasbor (P-19), Acara (P-12–P-16), Verifikasi (P-11), Profil (P-20) |
| **Super Admin** | `http://admin.localhost:3000` | Analitik (P-17), Antrean Verifikasi (P-18) |

> **Wajib:** Tambahkan ke `C:\Windows\System32\drivers\etc\hosts` (butuh Administrator):
> ```
> 127.0.0.1   admin.localhost
> ```
> Atau gunakan `lvh.me` (resolve ke 127.0.0.1): `http://admin.lvh.me:3000`

---

## 6. Alur Uji Coba Manual (Smoke Test)

### 6.1 Tamu → Mahasiswa
1. Buka `http://localhost:3000` → katalog tampil (ISR 60s)
2. Klik **Daftar** → isi form mahasiswa → submit
3. Buka Mailpit (`http://localhost:8025`) → klik email verifikasi → link `/verify-email?token=...`
4. Kembali ke `/login` → masuk kredensial → redirect ke `/student/registrations`
5. Buka `/student/profile` → lihat profil → **Keluar** → kembali ke katalog

### 6.2 Tamu → Penyelenggara
1. `/login` → **Daftar** → pilih "Penyelenggara" → isi form + upload dokumen legalitas
2. Login → redirect ke `/organizer/verification` (status `PENDING`)
3. Admin approve via `/admin/verifications` → status jadi `APPROVED`
4. Login ulang → redirect ke `/organizer` (dasbor)

### 6.3 Super Admin
1. Buka `http://admin.localhost:3000` → login `admin@ruangtumbuh.id` / `Rahasia#2026`
2. Redirect ke `/` (P-17 analitik)
3. Buka `/verifications` (P-18) → approve/reject pengajuan

---

## 7. Arsitektur Runtime

```
┌─────────────────────────────────────────────────────────────┐
│                      Docker Network                         │
│  ┌─────────────┐  ┌─────────┐  ┌─────────────────────────┐  │
│  │ PostgreSQL  │  │  Redis  │  │       Mailpit           │  │
│  │   :5432     │  │  :6379  │  │  :1025 (SMTP)           │  │
│  │             │  │         │  │  :8025  (Web UI)        │  │
│  └──────┬──────┘  └────┬────┘  └────────────┬────────────┘  │
│         │            │                      │               │
│         ▼            ▼                      ▼               │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           NestJS API (localhost:4000)               │   │
│  │  - JWT auth (rt_session / rt_admin cookies)         │   │
│  │  - Drizzle ORM (PostgreSQL)                         │   │
│  │  - Nodemailer → Mailpit                             │   │
│  └──────────────────────┬──────────────────────────────┘   │
│                         │                                    │
│         ┌───────────────┼───────────────┐                   │
│         ▼               ▼               ▼                   │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────┐  │
│  │ Email Worker│ │  Scheduler  │ │   Next.js Web       │  │
│  │ (dev:worker)│ │ (cron jobs) │ │   :3000             │  │
│  │ BullMQ proc │ │ (same proc) │ │ - App Router        │  │
│  │ Redis cons. │ │             │ │ - Proxy /api/*      │  │
│  └─────────────┘ └─────────────┘ └─────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## 8. Environment Variables Quick Reference

### Backend (`.env` atau inline)
| Var | Default (Dev) | Deskripsi |
|-----|---------------|-----------|
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/ruang_tumbuh` | PostgreSQL connection |
| `REDIS_URL` | `redis://localhost:6379` | Redis untuk BullMQ & cache |
| `JWT_SECRET_PUBLIC` | 32+ char random | Token mahasiswa/penyelenggara |
| `JWT_SECRET_ADMIN` | 32+ char random | Token super admin (harus beda) |
| `COOKIE_NAME_PUBLIC` | `rt_session` | Cookie name public |
| `COOKIE_NAME_ADMIN` | `rt_admin` | Cookie name admin |
| `WEB_URL` | `http://localhost:3000` | Origin frontend |
| `ADMIN_HOST` | `admin.localhost` | Host admin subdomain |
| `EMAIL_PROVIDER` | `smtp` | `smtp` (Mailpit) atau `resend` (produksi) |
| `SMTP_URL` | `smtp://localhost:1025` | **Wajib** untuk Mailpit; tanpa ini email tidak terkirim |
| `EMAIL_FROM` | `Ruang Tumbuh <no-reply@ruangtumbuh.id>` | Sender email |
| `S3_ENDPOINT` | *(kosong)* | MinIO endpoint (opsional) |

### Frontend
| Var | Default | Deskripsi |
|-----|---------|-----------|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:4000/api/v1` | Backend API base |
| `NEXT_PUBLIC_API_MOCKING` | *(kosong)* | `enabled` = pakai MSW mock |
| `COOKIE_NAME_PUBLIC` | `rt_session` | Harus sama dengan backend |
| `COOKIE_NAME_ADMIN` | `rt_admin` | Harus sama dengan backend |

---

## 9. Menghentikan Server

### Cara 1: Ctrl+C di Masing-masing Terminal
```bash
# Terminal Frontend (Next.js)
Ctrl+C

# Terminal Backend (NestJS)
Ctrl+C

# Terminal Docker
docker compose down
```

### Cara 2: Script `stop-docker-stack.ps1`
```powershell
# stop-docker-stack.ps1
Write-Host "Stopping Ruang Tumbuh stack..." -ForegroundColor Yellow

# Kill Node processes on ports 3000, 4000
$ports = @(3000, 4000)
foreach ($port in $ports) {
    $pid = (netstat -ano | Select-String ":$port " | Select-Object -First 1).ToString().Split(" ", [StringSplitOptions]::RemoveEmptyEntries)[-1]
    if ($pid) {
        Write-Host "Killing PID $pid on port $port"
        taskkill /PID $pid /F
    }
}

# Stop Docker
docker compose down
Write-Host "Stack stopped." -ForegroundColor Green
```

### Cara 3: Nuclear Option (Bersihkan Semua)
```bash
# Stop & hapus container + volume (hapus data DB!)
docker compose down -v

# Hapus node_modules & build cache (opsional)
pnpm clean
rm -rf .turbo node_modules apps/web/.next apps/api/dist packages/db/dist
```

---

## 10. Troubleshooting

| Gejala | Penyebab | Solusi |
|--------|----------|--------|
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL belum healthy | `docker compose ps` → tunggu `healthy`, cek `docker logs ruang-tumbuh-postgres` |
| `ENOTFOUND postgres.ensaohxay...` | `DATABASE_URL` ke Supabase | Override: `$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"` |
| `JWT_SECRET_PUBLIC` / `ADMIN` error | Secret < 32 char | Pakai 32+ char random (lihat default di atas) |
| Admin 404 / "Tidak ditemukan" | Host `admin.localhost` tidak resolve | Edit `C:\Windows\System32\drivers\etc\hosts` tambah `127.0.0.1 admin.localhost` |
| Login gagal "Email atau kata sandi salah" | Belum verifikasi email | Cek Mailpit `http://localhost:8025`, klik link verifikasi |
| Email verifikasi / reset password tidak muncul di Mailpit | `SMTP_URL` tidak di-set di backend | Tambah `$env:SMTP_URL="smtp://localhost:1025"` (Mailpit SMTP port) ke env backend |
| Email tidak terkirim (tidak ada di Mailpit) | Email Worker (BullMQ) tidak jalan | Jalankan `pnpm --filter @ruang-tumbuh/api dev:worker` di terminal terpisah dengan `REDIS_URL=redis://127.0.0.1:6379` |
| `ECONNREFUSED ::1:6379` di worker log | `REDIS_URL` pakai `localhost` (IPv6) | Ganti ke `REDIS_URL=redis://127.0.0.1:6379` (IPv4) |
| Upload poster gagal | MinIO tidak jalan | Fitur upload butuh S3; login Docker Hub & uncomment minio di compose |
| `mockServiceWorker.js` 404 di console | `MockProvider` aktif tapi mock off | Hapus `<MockProvider>` dari `apps/web/src/app/layout.tsx` atau set `NEXT_PUBLIC_API_MOCKING=enabled` |
| Port 3000/4000 sudah dipakai | Proses lama belum mati | `taskkill /PID <pid> /F` atau reboot |

---

## 11. Perintah Berguna

```bash
# Logs Docker
docker compose logs -f postgres
docker compose logs -f redis
docker compose logs -f mailpit

# Reset DB total (hapus data + migrasi ulang)
docker compose down -v
docker compose up -d
# tunggu healthy, lalu:
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/ruang_tumbuh"
pnpm --filter @ruang-tumbuh/db db:migrate
pnpm --filter @ruang-tumbuh/db db:seed

# Type-check & test
pnpm turbo run typecheck
pnpm --filter @ruang-tumbuh/web test
pnpm --filter @ruang-tumbuh/api test

# Build production
pnpm turbo run build
```

---

## 12. Catatan Penting

- **Data persist** di volume `pgdata` & `minio_data` → `docker compose down` **tidak** hapus data. Pakai `down -v` untuk reset total.
- **JWT Secret** harus beda (`JWT_SECRET_PUBLIC` ≠ `JWT_SECRET_ADMIN`) — S-31, S-35.
- **Cookie** `HttpOnly`, `Secure`, `SameSite=Lax` — di localhost `Secure` diabaikan browser, tapi nama cookie harus beda host (public vs admin).
- **Rate limit** login: 5 gagal/15 menit per email (A-35, A-05).
- **Konkurensi kuota**: `SELECT ... FOR UPDATE` pada tabel `events` → anti overselling (D-12).
- **File upload** butuh MinIO/S3. Tanpa itu endpoint `/organizer/uploads/presign` return 503.

---

*Terakhir diperbarui: 2026-11-27 — sesuai AGENTS.md §5 (DoD) & §7 (Urutan kerja DB → Backend → UI).*