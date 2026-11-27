# Ruang Tumbuh — Panduan Docker Development

Dokumen ini menjelaskan cara menjalankan, mengelola, dan mematikan seluruh *stack* Docker untuk pengembangan lokal Ruang Tumbuh.

---

## 📦 Arsitektur Layanan

| Layanan | Container | Port Internal | Port Eksternal | Keterangan |
|---------|-----------|---------------|----------------|------------|
| **Frontend (Next.js)** | `ruang-tumbuh-web` | 3000 | 3000 | Hot reload via Turbopack |
| **API HTTP (NestJS)** | `ruang-tumbuh-api` | 4000 | 4000 | Hot reload via tsc-watch |
| **API Worker (BullMQ)** | `ruang-tumbuh-api-worker` | 4000 | — | Proses antrean email & scheduled jobs |
| **PostgreSQL 16** | `ruang-tumbuh-postgres` | 5432 | 5432 | Data persisten di volume `pgdata` |
| **Redis 7** | `ruang-tumbuh-redis` | 6379 | 6379 | Cache, rate-limit, BullMQ |
| **LocalStack S3** | `ruang-tumbuh-s3` | 4566 | 4566 | S3-compatible storage (posters & legal docs) |
| **Mailpit** | `ruang-tumbuh-mailpit` | 1025/8025 | 1025/8025 | SMTP dev + Web UI (http://localhost:8025) |

---

## 🚀 Menjalankan Stack

### Prasyarat
- Docker Desktop / Docker Engine + Docker Compose v2
- **Windows**: Tambahkan entri host untuk admin panel (opsional):
  ```
  127.0.0.1 admin.localhost
  ```
  File: `C:\Windows\System32\drivers\etc\hosts` (butuh Administrator)

### 1. Siapkan Environment
```bash
# Salin template environment
cp .env.example .env

# Edit .env jika perlu (biasanya default sudah cukup untuk dev)
# Perhatikan: JWT_SECRET_PUBLIC dan JWT_SECRET_ADMIN HARUS berbeda & minimal 32 byte
```

### 2. Bangun & Jalankan Semua Layanan
```bash
# Bangun image & jalankan di background
docker compose up -d --build

# Atau jalankan dengan log terlihat (foreground)
docker compose up --build
```

### 3. Tunggu Semua *Healthy*
```bash
# Cek status
docker compose ps

# Semua seharusnya menampilkan STATUS "Up ... (healthy)"
```

### 4. Jalankan Migrasi Database (sekali saja / setelah schema berubah)
```bash
docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate
```

### 5. Seed Super Admin (opsional, untuk first-time setup)
```bash
docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed
```
Kredensial default (dari `.env`):
- Email: `admin@ruangtumbuh.id`
- Password: `AdminPass123!`

---

## 🌐 Akses Aplikasi

| Aplikasi | URL | Catatan |
|----------|-----|---------|
| **Frontend (Public)** | http://localhost:3000 | Katalog, daftar, login mahasiswa/organizer |
| **Admin Panel** | http://admin.localhost:3000/adm/login | Butuh entri `admin.localhost` di `/etc/hosts` |
| **API Health** | http://localhost:4000/api/v1/health | `{"data":{"status":"ok"}}` |
| **Mailpit Web UI** | http://localhost:8025 | Lihat email verifikasi, reset password, dll. |
| **LocalStack S3** | http://localhost:4566 | Endpoint S3-compatible (akses via AWS SDK) |

---

## 🛠 Perintah Harian

### Log Real-time
```bash
# Semua layanan
docker compose logs -f

# Layanan spesifik
docker compose logs -f api
docker compose logs -f api-worker
docker compose logs -f web
```

### Restart Layanan Tertentu (mis. setelah ubah env)
```bash
docker compose restart api api-worker web
```

### Rebuild Image (setelah ubah Dockerfile / package.json / dependency)
```bash
docker compose up -d --build api api-worker web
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
```
Lalu untuk memulai lagi:
```bash
docker compose start
```

### Hentikan & Hapus Container (Image & Volume Tetap)
```bash
docker compose down
```

### **Hati-hati: Reset Total (Hapus Semua Data)**
```bash
# ⚠️ MENGHAPUS DATABASE, REDIS, S3 DATA, SEMUA VOLUME
docker compose down -v
```
Gunakan hanya jika ingin *clean slate* penuh.

---

## 🔧 Troubleshooting

### Port Sudah Dipakai
```bash
# Cek port mana yang konflik
netstat -ano | findstr :3000
netstat -ano | findstr :4000
netstat -ano | findstr :5432
# Kill proses yang mengganggu atau ubah port di docker-compose.yml
```

### Container Tidak *Healthy*
```bash
# Lihat log detail
docker compose logs postgres
docker compose logs s3
docker compose logs mailpit

# LocalStack butuh waktu ~10-15 detik untuk siap
# Jika gagal terus, coba restart saja service s3
docker compose restart s3
```

### Database Error / Schema Mismatch
```bash
# Reset database & jalankan migrasi ulang
docker compose down -v
docker compose up -d --build
docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate
docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed
```

### Permission Denied (Volume Mount Windows)
```bash
# Pastikan Docker Desktop "File sharing" aktif untuk drive project
# Settings → Resources → File Sharing → Centang drive D: (atau drive project)
```

### Hot Reload Tidak Bekerja
```bash
# Pastikan volume mount benar di docker-compose.yml
# Volume source code harus mount ke /app/apps/api/src dst.
# Jika pakai WSL2, letakkan project di filesystem Linux (/home/...), bukan /mnt/d/...
```

---

## 📁 Struktur File Penting

```
ruang-tumbuh-davelop/
├── docker-compose.yml          # Orchestration utama
├── .env                        # Environment variables (local, tidak di-commit)
├── .env.example                # Template environment
├── .dockerignore               # File yang di-skip saat build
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
| Start semua | `docker compose up -d` |
| Start + rebuild | `docker compose up -d --build` |
| Stop semua | `docker compose stop` |
| Down (hapus container) | `docker compose down` |
| Down + hapus volume (data) | `docker compose down -v` |
| Logs API | `docker compose logs -f api` |
| Migrasi DB | `docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate` |
| Seed admin | `docker compose exec api pnpm --filter @ruang-tumbuh/db db:seed` |
| Health check API | `curl http://localhost:4000/api/v1/health` |
| Health check Web | `curl http://localhost:3000` |

---

*Terakhir diperbarui: 2026-11-27*