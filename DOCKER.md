# Ruang Tumbuh — Panduan Docker & Full Stack Development

Dokumen ini menjelaskan cara menjalankan, mengelola, dan mematikan seluruh *stack* untuk pengembangan lokal Ruang Tumbuh.

---

## 📦 Arsitektur Layanan

| Layanan | Container | Port Internal | Port Eksternal | Keterangan |
|---------|-----------|---------------|----------------|------------|
| **Frontend (Next.js)** | `ruang-tumbuh-web` | 3000 | **3001** | Hot reload via Turbopack (lokal host, **bukan Docker** di mode hybrid) |
| **API HTTP (NestJS)** | `ruang-tumbuh-api` | 4000 | **4000** | Hot reload via tsc-watch di container |
| **API Worker (BullMQ)** | `ruang-tumbuh-api-worker` | 4000 | — | Proses antrean email & scheduled jobs |
| **PostgreSQL 16** | `ruang-tumbuh-postgres` | 5432 | **5432** | Data persisten di volume `pgdata` |
| **Redis 7** | `ruang-tumbuh-redis` | 6379 | **6379** | Cache, rate-limit, BullMQ queue |
| **LocalStack S3** | `ruang-tumbuh-s3` | 4566 | **4566** | S3-compatible storage (posters & legal docs) |
| **Mailpit** | `ruang-tumbuh-mailpit` | 1025/8025 | **1025/8025** | SMTP dev + Web UI (http://localhost:8025) |

---

## 🚀 Dua Mode Menjalankan

### Mode A: Full Docker (Semua service di container)
```bash
cp .env.example .env
docker compose up -d --build
```
> Frontend jalan di container port 3000, akses via `localhost:3001` (nginx proxy).

### Mode B: Hybrid **Recommended untuk UI Dev** ⭐
**Backend di Docker + Frontend lokal host (port 3001)**
```bash
# 1. Backend services pakai .env.docker
docker compose --env-file .env.docker up -d --build api api-worker postgres redis mailpit s3

# 2. Frontend Next.js manual di host
pnpm install
pnpm --filter web dev --port 3001
```

> **Catatan**: `.env` (root) untuk `localhost:3001` + `localhost` service. `.env.docker` untuk container (service name: `postgres`, `redis`, `mailpit`, `s3`, `api`).

---

## ⚡ One-Command Full Stack (Baru!)

### Start Full Stack (Background + Auto-wait Ready)
```powershell
# Default: port 3001, with frontend
.\fullstack-start.ps1

# Opsi
.\fullstack-start.ps1 -ResetDB           # Hapus volume DB + migrasi ulang
.\fullstack-start.ps1 -NoFrontend        # Hanya Docker services
.\fullstack-start.ps1 -FrontendPort 3002 # Port custom
```

### Stop Full Stack (Frontend + Docker Satu Kali)
```powershell
.\fullstack-stop.ps1

# Hapus semua data (butuh konfirmasi "YES")
.\fullstack-stop.ps1 -RemoveVolumes
```

**File dibuat:**
- `.logs/frontend-3001-<timestamp>.log` — log frontend
- `.logs/frontend-3001.pid` — PID frontend untuk stop otomatis

---

## 🌐 Akses Aplikasi (Mode Hybrid/Full Stack)

| Aplikasi | URL | Catatan |
|----------|-----|---------|
| **Frontend (Public)** | http://localhost:3001 | Katalog, daftar, login mahasiswa/organizer |
| **Admin Panel** | http://admin.localhost:3001/adm/login | Butuh entri `admin.localhost` di `/etc/hosts` |
| **Backend API** | http://localhost:4000 | REST API (`/api/*`, `/admin/*`) |
| **API Health** | http://localhost:4000/api/v1/health | `{"data":{"status":"ok"}}` |
| **Mailpit Web UI** | **http://localhost:8025** | **Lihat email verifikasi, reset password, notifikasi admin** |
| **LocalStack S3** | http://localhost:4566 | Endpoint S3-compatible |
| **MinIO Console** | http://localhost:4566/_minio/console | Login: `minioadmin` / `minioadmin` |

---

## 🔄 Workflow Harian Frontend Developer (Mode B Recommended)

### Arsitektur Mode B (Hybrid)
- **Backend (API, Worker, DB, Redis, S3, Mailpit)** → **Docker containers** (background)
- **Frontend (Next.js)** → **Lokal host** (`pnpm dev`, port 3001) — **bukan Docker**
- **Artinya: TIDAK perlu `cd apps/api && pnpm dev`. API sudah jalan di container dengan hot reload otomatis.**

### Sesi Baru (Pagi / Pertama Kali) — Satu Terminal + Script

**Opsi 1: Script Full Stack (Recommended)**
```powershell
# Terminal 1 — Jalankan sekali, biarkan jalan
.\fullstack-start.ps1
# → Tunggu "FULL STACK READY", buka http://localhost:3001
```

**Opsi 2: Manual (2 Terminal)**
```bash
# Terminal 1 — Infrastructure + API (Docker)
docker compose --env-file .env.docker up -d postgres redis mailpit s3 api api-worker
curl http://localhost:4000/api/v1/health  # Verifikasi

# Terminal 2 — Frontend Next.js (Lokal)
pnpm --filter web dev --port 3001
```

### Saat Coding Frontend (`apps/web`)
- **Hot reload otomatis** (Turbopack) — **tidak perlu restart manual**
- Jika macet: **restart hanya Terminal 2** (Ctrl+C lalu `pnpm --filter web dev --port 3001`)
- **JANGAN** `docker compose restart web` — container web hanya untuk production

### Saat Coding Backend API (`apps/api`)
```bash
# API sudah jalan di Docker dengan hot reload (tsc-watch)
# Cukup restart container jika ubah env / dependency:
docker compose restart api api-worker
```

### Akhir Hari / Selesai
```powershell
# Script fullstack (hentikan frontend + Docker)
.\fullstack-stop.ps1

# Atau manual:
# Ctrl+C di Terminal 2 (frontend)
docker compose stop  # Terminal 1 (Docker)
```
Besok: tinggal `.\fullstack-start.ps1` (atau `docker compose start` + `pnpm --filter web dev --port 3001`)

---

### ❌ Yang TIDAK Dilakukan di Mode B
| Perintah | Alasan |
|----------|--------|
| `cd apps/api && pnpm dev` | API sudah jalan di Docker container |
| `docker compose up web` | Container web hanya untuk production |
| `pnpm dev` di root (tanpa filter) | Menjalankan semua workspace, tidak perlu |

---

## 🛠 Perintah Harian (Docker)

### Log Real-time
```bash
# Semua layanan
docker compose logs -f

# Layanan spesifik
docker compose logs -f api
docker compose logs -f api-worker
```

### Restart Layanan Tertentu
```bash
docker compose restart api api-worker
```

### Rebuild Image
```bash
docker compose up -d --build api api-worker
```

### Masuk ke Container (Debugging)
```bash
# API container
docker compose exec api sh

# Database
docker compose exec postgres psql -U postgres -d ruang_tumbuh

# Redis CLI
docker compose exec redis redis-cli
```

### Jalankan Perintah pnpm di Dalam Container API
```bash
# Migrasi
docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate

# Seed admin
docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed

# Generate OpenAPI
docker compose exec api pnpm --filter @ruang-tumbuh/api openapi:generate

# Type check
docker compose exec api pnpm --filter @ruang-tumbuh/api typecheck
```

---

## 🛑 Mematikan Stack

### Hentikan Sementara (Container Tetap Ada, Data Tetap)
```bash
docker compose stop
docker compose start  # untuk memulai lagi
```

### Hentikan & Hapus Container (Image & Volume Tetap)
```bash
docker compose down
```

### **Hati-hati: Reset Total (Hapus Semua Data)**
```bash
docker compose down -v
```
Gunakan hanya jika ingin *clean slate* penuh.

---

## 📧 Workflow Verifikasi Email (Full Stack)

```
1. USER REGISTER (Mahasiswa/Penyelenggara)
   POST /api/auth/signup → API
   
2. API GENERATE TOKEN & KIRIM EMAIL
   - Buat verification token (JWT, 24 jam expiry)
   - Simpan ke DB (users.verification_token, expires_at)
   - Kirim email via Nodemailer → Mailpit SMTP (localhost:1025)
   
3. MAILPIT MENERIMA EMAIL
   - Buka http://localhost:8025
   - Lihat email "Verifikasi email Anda"
   - Copy link: http://localhost:3001/verify-email?token=xxx
   
4. USER KLIK LINK / PASTE TOKEN
   GET /api/auth/verify?token=xxx → API
   
5. API VALIDASI TOKEN
   - Cek token di DB, belum expired, belum dipakai
   - Update users: email_verified_at = now(), verification_token = null
   - Set cookie session (rt_session)
   
6. REDIRECT KE HOMEPATH
   - Mahasiswa → /student/registrations
   - Penyelenggara APPROVED → /organizer
   - Penyelenggara PENDING → /organizer/verification
```

---

## 📁 Workflow Upload Dokumen Verifikasi (Full Stack)

```
1. PENYELENGGARA BUKA /organizer/verification
   - Frontend call GET /api/organizer/verification (A-20)
   
2. PILIH FILE (PDF/JPG/PNG, max 5MB, max 5 file)
   - Validasi client-side (Zod schema dari @ruang-tumbuh/shared)
   
3. REQUEST PRESIGNED URL
   POST /api/organizer/uploads/presign (A-22)
   Body: { purpose: "VERIFICATION_DOCUMENT", mimeType, sizeBytes, fileName }
   
4. API GENERATE PRESIGNED URL
   - Validasi: emailVerified=true, role=ORGANIZER
   - Generate S3 key: legal-documents/{orgId}/{uuid}.{ext}
   - Call MinIO (LocalStack) GeneratePresignedUrl (PUT, 5 menit)
   - Return: { uploadUrl, method: "PUT", headers, expiresAt, objectKey }
   
5. UPLOAD LANGSUNG KE MINIO (Browser → S3)
   PUT {uploadUrl} + file binary + headers (Content-Type, Content-Length)
   - **Bypass API**, langsung ke MinIO (localhost:4566)
   
6. NOTIFY API UPLOAD SELESAI
   POST /api/organizer/verification/documents (A-21)
   
7. API SIMPAN METADATA
   - Insert ke organizer_verification_documents
   - Update verification_request status → SUBMITTED
   - Enqueue BullMQ job: notifyAdminVerificationSubmitted
   
8. BULLMQ WORKER KIRIM EMAIL ADMIN
   - Worker ambil job dari Redis queue
   - Kirim email via Mailpit → admin melihat di http://localhost:8025
```

---

## 🔐 Perbedaan Mock vs Full Stack

| Fitur | Mock (MSW) | Full Stack (Docker) |
|-------|------------|---------------------|
| **Email verifikasi** | Log console saja | **Mailpit UI :8025** (lihat HTML email) |
| **File upload** | Simulasi memory | **MinIO S3 :4566** (file nyata) |
| **Presigned URL** | `/api/mock-storage/*` | **MinIO signed URL asli** |
| **Database** | Fixture JS statis | **PostgreSQL + migrasi Drizzle** |
| **Background job** | Tidak jalan | **BullMQ worker + Redis** |
| **Session cookie** | Masalah `Secure` di HTTP | **Same-origin, cookie work** |
| **Admin notifikasi** | Tidak ada | **Email ke Mailpit** |

---

## 🔧 Troubleshooting

### Port Sudah Dipakai
```bash
netstat -ano | findstr :3001
netstat -ano | findstr :4000
netstat -ano | findstr :5432
# Kill proses atau ubah port di docker-compose.yml
```

### Container Tidak *Healthy*
```bash
docker compose logs postgres
docker compose logs s3
docker compose logs mailpit
docker compose restart s3  # LocalStack butuh ~10-15 detik
```

### Database Error / Schema Mismatch
```bash
docker compose down -v
docker compose up -d --build
docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate
docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed
```

### Permission Denied (Volume Mount Windows)
- Docker Desktop → Settings → Resources → File Sharing → Centang drive project (D:)

### Hot Reload Tidak Bekerja
- Pastikan volume mount benar di docker-compose.yml
- WSL2: letakkan project di `/home/...`, bukan `/mnt/d/...`

---

## 📁 Struktur File Penting

```
ruang-tumbuh-davelop/
├── docker-compose.yml          # Orchestration utama
├── .env                        # Environment variables (local, tidak di-commit)
├── .env.example                # Template environment
├── .env.docker                 # Environment untuk container Docker
├── .dockerignore               # File yang di-skip saat build
├── fullstack-start.ps1         # Start full stack (Docker + Frontend background)
├── fullstack-stop.ps1          # Stop full stack (Frontend + Docker)
├── dev-start.ps1               # Legacy: Start hybrid (Docker + Foreground frontend)
├── dev-stop.ps1                # Legacy: Stop Docker only
├── apps/
│   ├── api/Dockerfile          # Multi-stage: base → development → runner
│   └── web/Dockerfile          # Multi-stage: base → development → runner
├── docker/
│   └── init-s3.sh              # Inisialisasi bucket & CORS LocalStack
└── DOCKER.md                   # File ini
```

---

## 🔐 Keamanan Development

> **Penting**: Konfigurasi `.env` default **hanya untuk development lokal**.
> - JWT secrets sudah beda & ≥32 byte (memenuhi S-31, S-35)
> - Cookie `SameSite=Lax`, `HttpOnly`, `Secure` (di production `Secure=true`)
> - Admin panel di subdomain terpisah (`admin.localhost`) → isolasi cookie (S-02)
> - Email via Mailpit (tidak keluar jaringan)
> - S3 via LocalStack (tidak butuh AWS credentials asli)

**JANGAN** gunakan `.env` ini untuk staging/production. Buat `.env.production` terpisah dengan secret yang di-*rotate* berkala.

---

## 📚 Referensi Cepat

| Kebutuhan | Perintah |
|-----------|----------|
| **Start Full Stack (Recommended)** | `.\fullstack-start.ps1` |
| **Start Full Stack + Reset DB** | `.\fullstack-start.ps1 -ResetDB` |
| **Stop Full Stack** | `.\fullstack-stop.ps1` |
| **Stop Full Stack + Hapus Data** | `.\fullstack-stop.ps1 -RemoveVolumes` |
| Start Docker only | `docker compose --env-file .env.docker up -d` |
| Stop Docker only | `docker compose stop` |
| Start Frontend only | `pnpm --filter web dev --port 3001` |
| Logs API | `docker compose logs -f api` |
| Migrasi DB | `docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate` |
| Seed admin | `docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed` |
| Health check API | `curl http://localhost:4000/api/v1/health` |
| Health check Frontend | `curl http://localhost:3001` |
| Lihat Email (Mailpit) | **http://localhost:8025** |
| MinIO Console | http://localhost:4566/_minio/console |

---

## 🧪 Testing Checklist Full Stack

```bash
# 1. Start full stack
.\fullstack-start.ps1

# 2. Verifikasi services
docker compose ps
# Semua harus "healthy" atau "Up"

# 3. Test flow penyelenggara
# - Buka http://localhost:3001
# - Register penyelenggara baru @ac.id
# - Buka http://localhost:8025 → klik link verifikasi email
# - Login → redirect ke /organizer/verification (PENDING)
# - Upload PDF/JPG/PNG → cek MinIO bucket ruang-tumbuh-legal

# 4. Test flow admin
# - Setup /etc/hosts: 127.0.0.1 admin.localhost
# - Buka http://admin.localhost:3001/adm/login
# - Login super admin → cek verifikasi penyelenggara

# 5. Cek email notifikasi
# - http://localhost:8025 → email "Verifikasi dokumen baru"
```

---

*Terakhir diperbarui: 2026-11-29 — Ditambahkan fullstack-start.ps1, fullstack-stop.ps1, workflow email/upload, perbandingan mock vs full stack*