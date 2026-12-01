# Proses Deploy Lengkap — Ruang Tumbuh

Dokumen ini mencatat **seluruh kronologi**, masalah nyata, dan troubleshooting yang ditemui saat deploy production (Nov–Des 2026). Tujuannya: bisa deploy ulang manual tanpa bantuan, dan menghindari mengulang kesalahan yang sama.

---

## 1. Ringkasan Akhir (Status 1 Des 2026)

| Komponen | Provider | URL/Detail |
|---|---|---|
| **Frontend** | Vercel Hobby | `https://ruangtumbuh-id.vercel.app` |
| **Backend API + Worker** | Railway (satu service) | `https://ruang-tumbuh-production.up.railway.app` |
| **Database** | Neon PostgreSQL | `ep-holy-pond-biivoc0u.c-5.ap-southeast-1.aws.neon.tech` / `neondb` |
| **Redis** | Upstash | REST + TCP (`rediss://`) |
| **Storage** | Supabase Storage | `mpvhuxojgtmnaaycruct` (ap-southeast-1), bucket `posters` (public), `legal-document` (private) |
| **Email** | Brevo HTTP API | Sender `fachri.skil@gmail.com` (rewrite ke brevosend.com) |
| **Domain** | *Belum ada* | Memakai `*.vercel.app` |

**Stack gratis tanpa kartu kredit**: Vercel + Railway ($5 kredit) + Neon + Upstash + Supabase + Brevo.

---

## 2. Kronologi Deploy (Step-by-Step)

### 2.1 Database (Neon) — Selesai

1. Buat project Neon: `ruang-tumbuh`, region Singapore (ap-southeast-1), Postgres 16.
2. Ambil **pooled connection string** (untuk aplikasi):
   ```
   postgresql://user:pass@ep-holy-pond-biivoc0u.c-5.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&pooler=true
   ```
3. Jalankan migrasi lokal ke production:
   ```bash
   DATABASE_URL="<pooled-url>" pnpm --filter @ruang-tumbuh/db db:migrate
   ```
4. Seed super admin:
   ```bash
   ADMIN_EMAIL=admin@ruangtumbuh.id ADMIN_PASSWORD=... ADMIN_FULL_NAME="Super Admin" \
   DATABASE_URL="<pooled-url>" pnpm --filter @ruang-tumbuh/db db:seed
   ```
5. Seed demo organizer & events (untuk uji tampilan):
   ```bash
   DATABASE_URL="<pooled-url>" pnpm --filter @ruang-tumbuh/db db:seed:demo
   ```
   → Membuat organizer `demo-organizer@ruangtumbuh.id` (APPROVED) + 6 acara.

> **Catatan**: File `neon.env` berisi connection string **dihapus** setelah selesai.

---

### 2.2 Redis (Upstash) — Selesai

1. Buat database Upstash: `ruang-tumbuh`, region Singapore, TLS **ON**.
2. Catat:
   - **REST URL**: `https://xxx.upstash.io` (untuk rate limit/analytics)
   - **REST Token**: `xxx` (untuk HTTP client)
   - **TCP URL**: `rediss://default:xxx@xxx.upstash.io:6379` (untuk BullMQ)
3. Set di Railway: `REDIS_URL=rediss://default:xxx@xxx.upstash.io:6379`

> Upstash Free: 10 MB, 10k request/hari, 200 koneksi — cukup untuk rate limit + email queue (~100 job/hari).

---

### 2.3 Storage (Supabase) — Selesai

1. Buat project Supabase: `ruang-tumbuh`, region Singapore (ap-southeast-1), Plan Free.
2. Project ref: `mpvhuxojgtmnaaycruct`.
3. Buat 2 bucket via dashboard Storage:
   - `posters` → **Public** ON
   - `legal-document` → Public OFF
4. Buat S3 Access Key: Storage → S3 → Access keys → New key `ruang-tumbuh-api`.
5. Environment variables (Railway & Vercel):
   ```env
   S3_ENDPOINT=https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/s3
   S3_PRESIGN_ENDPOINT=https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/s3
   S3_REGION=ap-southeast-1
   S3_ACCESS_KEY_ID=...
   S3_SECRET_ACCESS_KEY=...
   S3_BUCKET_POSTERS=posters
   S3_BUCKET_LEGAL=legal-document
   STORAGE_PUBLIC_BASE_URL=https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/object/public/posters
   ```

> **PENTING**: `STORAGE_PUBLIC_BASE_URL` sudah **termasuk nama bucket**. Backend cuma tambah `/<objectKey>`.

---

### 2.4 Email (Brevo) — Selesai

1. Daftar Brevo → Settings → API Keys → Generate **API key v3** (awalan `xkeysib-...`).
2. Settings → Senders → Add sender `fachri.skil@gmail.com` → klik verifikasi di email.
3. Environment variables (Railway):
   ```env
   EMAIL_PROVIDER=brevo
   BREVO_API_KEY=xkeysib-...
   EMAIL_FROM=Ruang Tumbuh <fachri.skil@gmail.com>
   # SMTP_URL dihapus
   ```

> **Mengapa tidak SMTP?** Railway blokir port 25/465/587/2525 di plan Free/Trial/Hobby → selalu timeout.
> **Mengapa tidak Resend?** Butuh domain diverifikasi. Tanpa domain, Brevo satu-satunya opsi.
> **Konsekuensi**: Brevo rewrite sender ke `fachri.skil@xxx.brevosend.com` → email masuk Spam.

---

### 2.5 Frontend (Vercel) — Selesai

1. Vercel → Import Git Repository → `Fachri-I/ruang-tumbuh`.
2. Configure:
   - Root Directory: `apps/web`
   - **Include source files outside Root Directory**: **ON** (wajib untuk `packages/shared`)
   - Install Command: `cd ../.. && pnpm install --frozen-lockfile`
   - Build Command: `cd ../.. && pnpm turbo run build --filter=@ruang-tumbuh/web`
   - Output Directory: (kosong)
3. Environment Variables (semua **Plain**):
   | Name | Value |
   |---|---|
   | `API_INTERNAL_URL` | `https://ruang-tumbuh-production.up.railway.app` |
   | `ADMIN_HOST` | `admin.localhost` |
   | `STORAGE_PUBLIC_BASE_URL` | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/object/public/posters` |
   | `WEB_URL` | `https://ruangtumbuh-id.vercel.app` |
4. **JANGAN isi**: `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_API_MOCKING`, `NEXT_PUBLIC_WEB_ORIGIN`, `NEXT_PUBLIC_ADMIN_ORIGIN`.
5. Deploy → domain acak `ruang-tumbuh-ochre.vercel.app` → rename di Settings → Domains → `ruangtumbuh-id.vercel.app`.

#### Masalah Build & Solusi

| Masalah | Penyebab | Solusi |
|---|---|---|
| Rewrite ke `http://127.0.0.1:4000` | `API_INTERNAL_URL` tidak terbaca saat build (Turborepo strict env) | Tambah ke `turbo.json` → `tasks.build.env` (commit `a7232c3`) |
| `@ruang-tumbuh/shared` not found | Build tidak jalan `tsup` dulu | Pakai `turbo run build --filter=@ruang-tumbuh/web` |
| Gambar poster tidak tampil | CSP `img-src` tidak include Supabase | `next.config.ts` CSP dihitung dari `STORAGE_PUBLIC_BASE_URL` → redeploy |

---

### 2.6 Backend API + Worker (Railway) — Selesai

1. Railway project `determined-creativity` → New Service → Dockerfile.
2. Repository: `Fachri-I/ruang-tumbuh`, Dockerfile Path: `apps/api/Dockerfile`, Root: `/`.
3. Start Command: `sh -c "node dist/worker.js & node dist/main.js"`
4. Environment Variables (semua **Secret** kecuali `NODE_ENV`):
   - Lihat `DEPLOY_GRATIS.md` bagian 12.2 untuk daftar lengkap.
   - Kunci: `WEB_ORIGIN=https://ruangtumbuh-id.vercel.app` (tanpa trailing slash)
   - `ADMIN_ORIGIN=https://admin.ruangtumbuh-id.vercel.app` (dummy, beda dari public)
   - `JWT_SECRET_APP` & `JWT_SECRET_ADMIN` **harus beda** (32+ byte each)
   - `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, `EMAIL_FROM`, hapus `SMTP_URL`
   - `JOBS_ENABLED=true` (worker jalan di container yang sama)
5. Deploy → tunggu build (3–6 menit).
6. Verifikasi:
   - Log: `🚀 Application is running on: http://0.0.0.0:4000`
   - Log: `🔧 BullMQ Worker started`
   - Log: `✅ Buckets ready: posters, legal-document` (warning `bucket_create_warn` OK)
   - Health: `curl https://ruang-tumbuh-production.up.railway.app/api/v1/health` → `{"status":"ok"}`

---

### 2.7 Integrasi End-to-End — Selesai

1. Login organizer di `https://ruangtumbuh-id.vercel.app` → cookie `rt_session` HttpOnly tersimpan.
2. `POST /api/v1/organizer/uploads/presign` → presigned PUT URL.
3. Browser `PUT` langsung ke Supabase → file tidak lewat Railway.
4. `POST /api/v1/organizer/events` dengan `posterKey`.
5. `POST /api/v1/organizer/events/<id>/publish`.
6. Halaman publik `/events/<id>` → poster tampil (Supabase public URL).
7. Email verifikasi → worker → Brevo → inbox (cek Spam).

---

## 3. Masalah Nyata & Troubleshooting (Ringkasan)

Detail lengkap di `DEPLOY_GRATIS.md` bagian 14.

| # | Masalah | Penyebab | Solusi |
|---|---|---|---|
| 1 | Build Vercel rewrite ke localhost | Turborepo strict env | Tambah env ke `turbo.json` `tasks.build.env` |
| 2 | Cookie tidak tersimpan | `NEXT_PUBLIC_API_BASE_URL` diisi / `WEB_ORIGIN` mismatch | Hapus `NEXT_PUBLIC_API_BASE_URL`, pastikan `WEB_ORIGIN` sama persis |
| 3 | Email timeout | Railway blokir port SMTP | Pakai Brevo HTTP API (`EMAIL_PROVIDER=brevo`) |
| 4 | Email masuk Spam | Brevo rewrite sender Gmail | Beli domain → autentikasi di Brevo / pindah Resend |
| 5 | `POST /presign` 404 | Endpoint salah (`/organizer/uploads/presign`) | Pakai path benar |
| 6 | `POST /presign` 401 | Cookie tidak terbawa | Gunakan session/cookie jar, pastikan `Origin` header |
| 7 | Gambar poster broken | CSP `img-src` / `STORAGE_PUBLIC_BASE_URL` salah | Perbaiki CSP via `next.config.ts`, redeploy Vercel |
| 8 | 403 FORBIDDEN semua POST | `Origin` tidak match `WEB_ORIGIN`/`ADMIN_ORIGIN` | Samakan persis, hapus trailing slash |
| 9 | Worker tidak jalan email | `JOBS_ENABLED=false` / `REDIS_URL` salah | `JOBS_ENABLED=true`, `REDIS_URL=rediss://` TLS |

---

## 4. Checklist Deploy Ulang (Manual)

```bash
# 1. Database (Neon)
[ ] Buat project Neon Singapore
[ ] Copy pooled DATABASE_URL
[ ] pnpm --filter @ruang-tumbuh/db db:migrate
[ ] pnpm --filter @ruang-tumbuh/db db:seed (admin)
[ ] pnpm --filter @ruang-tumbuh/db db:seed:demo (organizer + events)

# 2. Redis (Upstash)
[ ] Buat database Upstash TLS ON Singapore
[ ] Copy REST URL, REST Token, TCP URL (rediss://)
[ ] Set REDIS_URL di Railway

# 3. Storage (Supabase)
[ ] Buat project Supabase Singapore
[ ] Buat bucket: posters (public), legal-document (private)
[ ] Buat S3 Access Key
[ ] Set 8 env S3_* + STORAGE_PUBLIC_BASE_URL di Railway & Vercel

# 4. Email (Brevo)
[ ] Generate API key v3 (xkeysib-)
[ ] Verifikasi sender Gmail
[ ] Set EMAIL_PROVIDER=brevo, BREVO_API_KEY, EMAIL_FROM di Railway
[ ] Hapus SMTP_URL

# 5. Frontend (Vercel)
[ ] Import repo, Root: apps/web, Include outside: ON
[ ] Install: cd ../.. && pnpm install --frozen-lockfile
[ ] Build: cd ../.. && pnpm turbo run build --filter=@ruang-tumbuh/web
[ ] Set 4 env Plain: API_INTERNAL_URL, ADMIN_HOST, STORAGE_PUBLIC_BASE_URL, WEB_URL
[ ] JANGAN isi NEXT_PUBLIC_API_BASE_URL, NEXT_PUBLIC_API_MOCKING
[ ] Deploy, rename domain ke ruangtumbuh-id.vercel.app
[ ] Update WEB_URL di Vercel & Railway

# 6. Backend (Railway)
[ ] New Service Dockerfile, apps/api/Dockerfile
[ ] Start: sh -c "node dist/worker.js & node dist/main.js"
[ ] Set semua env Secret (lihat DEPLOY_GRATIS.md 12.2)
[ ] Deploy, cek log health & worker started

# 7. Verifikasi End-to-End
[ ] Login organizer → cookie tersimpan
[ ] Presign → PUT Supabase → create event → publish
[ ] Halaman publik poster tampil
[ ] Email verifikasi sampai (cek Spam)
```

---

## 5. Saran Selanjutnya (Backlog)

### 5.1 Wajib (Sebelum Launch Publik)

| Item | Deskripsi | Prioritas |
|---|---|---|
| **Beli domain `.id`** | `ruangtumbuh.id` → Cloudflare DNS → SSL Full Strict → update `WEB_ORIGIN`, `ADMIN_ORIGIN`, `WEB_URL` di Railway & Vercel | 🔴 Kritikal |
| **Cookie `__Host-` prefix (S-06)** | `COOKIE_NAME_PUBLIC=__Host-rt_session`, `COOKIE_NAME_ADMIN=__Host-rt_admin` — butuh domain sendiri & HTTPS only | 🔴 Kritikal |
| **Panel Super Admin** | Host `admin.ruangtumbuh.id` → Vercel project yang sama → guard admin aktif | 🔴 Kritikal |
| **Email deliverability** | Autentikasi domain di Brevo (SPF/DKIM/DMARC) ATAU pindah Resend dengan domain sendiri | 🟠 Tinggi |
| **Hapus akun uji** | `fachri.skil+rt-uji@gmail.com`, `fachri.skil+rt-uji2@gmail.com` (password `RuangTumbuh#2026`) | 🟠 Tinggi |

### 5.2 Perbaikan Keamanan (dari `docs/security.md`)

| Rule | Status | Catatan |
|---|---|---|
| S-06 `__Host-` prefix | ❌ Belum | Butuh domain sendiri |
| S-31/S-35 JWT secret beda | ✅ Sudah | `openssl rand -base64 32` |
| S-03 IDOR check | ✅ Service layer | Guard ownership check |
| S-07 Rate limit login | ✅ Upstash REST | `apps/api/src/common/guard/rate-limit.guard.ts` |
| S-15 File upload magic bytes | ✅ `storage.service.ts` | HEAD + 16 byte check |
| S-20 CSP | ✅ `next.config.ts` | `img-src` include Supabase |
| S-38 Data retention (UU PDP) | ⚠️ Perlu review | Belum implementasi auto-delete |

### 5.3 Fitur Produk (dari `docs/task.md`)

- [ ] **F-18**: Panel Super Admin (verifikasi org, analytics)
- [ ] **F-19**: Export pendaftar CSV/XLSX (organizer)
- [ ] **F-20**: E-ticket QR code (student)
- [ ] **F-21**: Notifikasi in-app + push (PWA)
- [ ] **F-22**: Analytics platform (Super Admin)
- [ ] **PWA**: `@serwist/next` sudah di config, butuh testing install & offline

### 5.4 Teknis / DX

- [ ] Revert `apps/api/Dockerfile` ke versi committed (saat ini modified)
- [ ] Hapus file untracked: `check-railway-vars.txt`, `railway-deploy-guide.txt`, `railway-missing-vars.txt`, `test-api.ps1`
- [ ] Setup GitHub Actions CI/CD (lint, typecheck, test, deploy preview)
- [ ] Monitoring: UptimeRobot (health check API & Web)
- [ ] Logging terstruktur: Pino + Loki/Grafana Cloud (gratis)

---

## 6. File Penting & Lokasi

| File | Lokasi | Fungsi |
|---|---|---|
| `turbo.json` | Root | `tasks.build.env` untuk Vercel build |
| `apps/api/Dockerfile` | `apps/api/` | Build Railway (saat ini modified, perlu revert) |
| `apps/api/railway.toml` | `apps/api/` | Start command, health check |
| `apps/api/railway.worker.toml` | `apps/api/` | Config worker terpisah (masa depan) |
| `apps/web/next.config.ts` | `apps/web/` | Rewrite, CSP, headers |
| `apps/web/src/proxy.ts` | `apps/web/src/` | Host split, cookie names |
| `packages/shared/src/schemas/` | `packages/shared/` | Zod schema (dipakai FE & BE) |
| `docs/DEPLOY_GRATIS.md` | `docs/` | Dokumentasi provider & env reference |
| `docs/proses_deploy.md` | `docs/` | **File ini** — kronologi & troubleshooting |
| `docs/auth_website.md` | `docs/` | Akun uji & URL lengkap |

---

## 7. Catatan Akhir

Deploy ini **berhasil end-to-end** tanpa kartu kredit, menggunakan stack gratis penuh. Semua komponen terverifikasi:

- ✅ API health 200
- ✅ Auth login/register 200/201, cookie HttpOnly
- ✅ Upload poster → Supabase → halaman publik tampil
- ✅ Email verifikasi → Brevo → inbox (Spam)
- ✅ Catalog 6 event demo tampil di home (ISR 60s)
- ✅ Organizer dashboard CRUD event

**Blokir utama saat ini**: tidak punya domain sendiri → tidak bisa bikin host admin, email masuk Spam, cookie tidak bisa pakai `__Host-` prefix.

> Dokumen ini ditulis 1 Desember 2026. Update saat ada perubahan infrastruktur.