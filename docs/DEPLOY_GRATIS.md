# Dokumentasi Deploy Gratis — Ruang Tumbuh

Panduan lengkap deploy **end-to-end gratis** untuk monorepo Ruang Tumbuh (Next.js + NestJS + PostgreSQL + Redis + S3 + Worker + Email).

> **Status implementasi (1 Desember 2026)**: stack di dokumen ini **sudah berjalan di production**.
>
> | Komponen | Provider terpasang |
> |---|---|
> | Frontend | Vercel — `https://ruangtumbuh-id.vercel.app` |
> | Backend API + Worker | Railway (satu service) — `https://ruang-tumbuh-production.up.railway.app` |
> | Database | Neon PostgreSQL |
> | Redis | Upstash (REST + TCP) |
> | Object Storage | **Supabase Storage** (bukan Cloudflare R2) |
> | Email | **Brevo HTTP API** (bukan Resend, bukan SMTP) |
> | Domain | *belum ada* — memakai domain `*.vercel.app` |
>
> Rincian kronologi, masalah nyata, dan troubleshooting ada di [`docs/proses_deploy.md`](proses_deploy.md).
> Akun yang tersedia untuk uji coba ada di [`docs/auth_website.md`](auth_website.md).

### Riwayat revisi dokumen

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 2026-11-29 | Versi awal: Cloudflare R2 + Resend + domain `.id` + Cloudflare DNS |
| 1.1 | 2026-12-01 | R2 → **Supabase Storage**; Resend → **Brevo HTTP API**; SMTP tidak dipakai (Railway memblokir port SMTP); Vercel memakai `turbo run build` + catatan strict env; worker menyatu dengan API; domain ditunda |

---

## 📋 Daftar Isi

1. [Arsitektur & Topologi](#1-arsitektur--topologi)
2. [Pilihan Provider Gratis](#2-pilihan-provider-gratis)
3. [Persiapan Domain & DNS](#3-persiapan-domain--dns)
4. [Setup Database (PostgreSQL)](#4-setup-database-postgresql)
5. [Setup Redis](#5-setup-redis)
6. [Setup Object Storage (S3-compatible)](#6-setup-object-storage-s3-compatible)
7. [Setup Email Transaksional](#7-setup-email-transaksional)
8. [Deploy Frontend (Vercel)](#8-deploy-frontend-vercel)
9. [Deploy Backend API (Railway)](#9-deploy-backend-api-railway)
10. [Deploy Worker BullMQ](#10-deploy-worker-bullmq)
11. [CI/CD Pipeline (GitHub Actions)](#11-cicd-pipeline-github-actions)
12. [Environment Variables Reference](#12-environment-variables-reference)
13. [Post-Deploy Checklist](#13-post-deploy-checklist)
14. [Troubleshooting](#14-troubleshooting)
15. [Estimasi Biaya Pasca Free Tier](#15-estimasi-biaya-pasca-free-tier)
16. [Riwayat Keputusan Provider](#16-riwayat-keputusan-provider)

---

## 1. Arsitektur & Topologi

> Diagram ini menggambarkan **kondisi yang benar-benar terpasang** (1 Desember 2026), bukan target ideal.

```
Browser pengguna
   │  https://ruangtumbuh-id.vercel.app   (semua request same-origin)
   ▼
┌──────────────────────────────┐
│ VERCEL — apps/web            │  Next.js 16 App Router
│ ├─ halaman publik (ISR 60s)  │
│ └─ rewrite /api/v1/*         │ ──► API_INTERNAL_URL
└──────────────┬───────────────┘
               │
               ▼
┌───────────────────────────────────────────────┐
│ RAILWAY — satu service "ruang-tumbuh"         │
│   railway.toml → start:                       │
│   node dist/worker.js & node dist/main.js     │
│   (worker BullMQ + HTTP API dalam container)  │
└───┬───────────────┬──────────────┬────────────┘
    │               │              │
    ▼               ▼              ▼
┌────────┐   ┌────────────┐   ┌────────────────────────┐
│  NEON  │   │  UPSTASH   │   │  SUPABASE STORAGE      │
│Postgres│   │  Redis     │   │  posters       (public)│
│data    │   │ REST + TCP │   │  legal-document(private)│
└────────┘   └─────┬──────┘   └────────────────────────┘
                   │
                   ▼
            ┌──────────────┐
            │    BREVO     │
            │ HTTP API v3  │  email transaksional
            └──────────────┘
```

Yang **tidak** dipakai pada deployment saat ini: Cloudflare DNS/proxy, Cloudflare R2, Resend, domain `ruangtumbuh.id`, dan host admin `admin.*`.

### Alur Request

```
Browser
  ├─ GET  /                        → Vercel (ISR, cache 60 detik)
  ├─ POST /api/v1/auth/login       → Vercel rewrite → Railway API → Neon → Set-Cookie rt_session
  ├─ PUT  <presigned URL>          → langsung ke Supabase Storage (tidak melewati Railway)
  └─ GET  /organizer/*             → Vercel proxy.ts (cek cookie) → Server Component → API
```

### Data Flow

| Flow | Path |
|------|------|
| **Login** | Browser → Vercel → Railway API → Neon (`students`/`organizations`/`admins`) → cookie `HttpOnly` di domain Vercel |
| **Upload poster** | Browser → `POST /api/v1/organizer/uploads/presign` → presigned `PUT` → Supabase Storage → API verifikasi `HEAD` + magic bytes |
| **Email verifikasi** | API (setelah commit) → BullMQ di Upstash → worker → Brevo HTTP API → inbox pengguna |
| **Admin dashboard** | Belum aktif — butuh host `admin.*` yang tidak tersedia di domain `*.vercel.app` |

---

## 2. Pilihan Provider Gratis

| Layer | Provider terpasang | Free Tier | Alasan dipilih |
|-------|--------------------|-----------|----------------|
| **Frontend** | **Vercel Hobby** | 100 GB bandwidth/bln | Native Next.js, ISR, preview deploy, tanpa kartu kredit |
| **Backend** | **Railway** | kredit $5 / 30 hari | Docker native, API + worker dalam satu service, tanpa sleep |
| **Database** | **Neon** | 0,5 GB storage | Serverless Postgres, branching, PITR |
| **Redis** | **Upstash** | 10 MB, 10k req/hari | REST (rate limit/analytics) + TCP (BullMQ) |
| **Storage** | **Supabase Storage** | 1 GB | S3-compatible, bucket publik, **tidak butuh kartu kredit** |
| **Email** | **Brevo HTTP API** | 300 email/hari | Satu-satunya jalur yang tidak diblokir Railway (HTTPS, bukan SMTP) |
| **Domain** | *belum ada* | — | Menunggu keputusan; sementara memakai `ruangtumbuh-id.vercel.app` |
| **SSL** | Vercel/Railway | otomatis | Tidak perlu konfigurasi |
| **Monitoring** | UptimeRobot (opsional) | 50 monitor | Belum dipasang |

### Provider yang diganti dan alasannya

| Semula (v1.0) | Diganti | Alasan nyata di lapangan |
|---|---|---|
| Cloudflare R2 | **Supabase Storage** | R2 punya kuota gratis 10 GB, tetapi untuk mengaktifkan R2 **wajib menambahkan metode pembayaran**. Supabase bisa dipakai tanpa kartu. |
| Resend | **Brevo** | Resend hanya bisa mengirim dari domain yang sudah diverifikasi (butuh domain sendiri). Brevo bisa memakai satu alamat pengirim yang diverifikasi (`nama@gmail.com`), cukup untuk fase uji. |
| SMTP (Mailpit/nodemailer) | **Brevo HTTP API** | Railway memblokir port SMTP 25/465/587/2525 pada plan Free/Trial/Hobby → selalu `Connection timeout`. Jalur HTTPS tidak diblokir. |
| Domain `.id` + Cloudflare DNS | **domain `*.vercel.app`** | Menunda biaya domain. Konsekuensi: host admin belum bisa dibuat dan email lebih mudah masuk folder Spam. |
| Worker service terpisah | **satu container dengan API** | Kredit Railway terbatas ($5/30 hari); satu service lebih hemat. Konfigurasi split tetap disiapkan di `railway.worker.toml`. |

> **Catatan**: kombinasi **Vercel + Railway + Neon + Upstash + Supabase + Brevo** adalah stack gratis paling lengkap tanpa perlu kelola VPS dan tanpa kartu kredit.

---

## 3. Persiapan Domain & DNS

> **Status saat ini (1 Desember 2026)**: domain **belum dibeli**. Aplikasi berjalan di `https://ruangtumbuh-id.vercel.app` dan API di `https://ruang-tumbuh-production.up.railway.app`. Karena itu:
>
> - Tidak ada Cloudflare DNS/CDN pada deployment ini.
> - Host admin (`admin.domain`) belum bisa dibuat — Vercel tidak menyediakan wildcard subdomain gratis untuk domain `*.vercel.app`. Panel Super Admin baru bisa dipakai setelah punya domain sendiri.
> - Email lebih mudah masuk folder Spam (lihat Bagian 7).
>
> Ketika domain sudah dibeli, ikuti 3.1–3.4 di bawah, lalu **wajib** memperbarui `WEB_ORIGIN`, `ADMIN_ORIGIN`, `WEB_URL` di Railway dan `WEB_URL` di Vercel. Kalau tidak, semua `POST` akan ditolak `403 FORBIDDEN` oleh `OriginGuard`.
>
> Aturan penting saat memakai domain sendiri: `WEB_ORIGIN` harus **persis** origin yang dilihat API (skema + host + port, tanpa trailing slash). Domain `admin.*` harus mengarah ke project Vercel yang sama.

### 3.1 Beli Domain

| TLD | Harga/Tahun | Registrar Rekomendasi |
|-----|-------------|----------------------|
| `.id` | ~Rp 100.000 | Niagahoster, IDCloudHost, Dewaweb |
| `.com` | ~Rp 150.000 | Namecheap, Cloudflare Registrar |
| `.xyz` / `.tech` | ~Rp 20.000 | Namecheap, Porkbun |
| **Gratis** | `eu.org`, `pp.ua`, `cf` | eu.org (butuh verifikasi manual) |

> **Rekomendasi**: Beli `.id` untuk kepercayaan lokal Indonesia.

### 3.2 Setup Cloudflare

1. **Daftar** di [dash.cloudflare.com](https://dash.cloudflare.com)
2. **Add Site** → masukkan domain → pilih plan **Free**
3. **Nameservers** → ganti di registrar ke Cloudflare NS (contoh: `ns1.cloudflare.com`, `ns2.cloudflare.com`)
4. Tunggu propagasi (5–30 menit)

### 3.3 DNS Records (Setelah Deploy)

| Type | Name | Target | Proxy | TTL |
|------|------|--------|-------|-----|
| CNAME | `@` | `cname.vercel-dns.com` | 🟠 Proxied | Auto |
| CNAME | `www` | `cname.vercel-dns.com` | 🟠 Proxied | Auto |
| CNAME | `api` | `ruang-tumbuh-production.up.railway.app` | 🟠 Proxied | Auto |
| CNAME | `admin` | `cname.vercel-dns.com` | 🟠 Proxied | Auto |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@domain-anda` | 🔴 DNS Only | Auto |
| TXT | `@` | `v=spf1 include:_spf.brevo.com ~all` | 🔴 DNS Only | Auto |
| CNAME | `brevo._domainkey` | `brevo._domainkey.brevo.com` | 🔴 DNS Only | Auto |
| CNAME | `brevo1._domainkey` | `brevo1._domainkey.brevo.com` | 🔴 DNS Only | Auto |

> **Penting**: Record email (DKIM/SPF/DMARC) **jangan di-proxy** (cloud icon abu-abu) agar validasi DNS berhasil.
> Catatan: Ganti `resend` → `brevo` pada record DKIM/SPF. Gunakan domain Brevo untuk DKIM (`brevo._domainkey.brevo.com`).

### 3.4 SSL/TLS Settings (Cloudflare)

- **SSL/TLS Mode**: Full (Strict)
- **Always Use HTTPS**: ON
- **Automatic HTTPS Rewrites**: ON
- **Minimum TLS Version**: 1.2
- **Opportunistic Encryption**: ON

---

## 4. Setup Database (PostgreSQL) — Neon

### 4.1 Buat Project Neon

1. Buka [console.neon.tech](https://console.neon.tech) → Sign up (GitHub/Google)
2. **Create Project** → Nama: `ruang-tumbuh` → Region: `Singapore (ap-southeast-1)` → Postgres 16
3. Tunggu provisioning (~1 menit)

### 4.2 Connection String

```
# Pooled connection (untuk serverless/edge)
postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/ruang_tumbuh?sslmode=require&pooler=true

# Direct connection (untuk migrasi/prisma)
postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/ruang_tumbuh?sslmode=require
```

### 4.3 Migrasi Schema

```bash
# Local development
cd apps/api
DATABASE_URL="postgresql://..." pnpm --filter @ruang-tumbuh/db db:migrate

# Atau via GitHub Actions (lihat section CI/CD)
```

### 4.4 Seed Data (Super Admin)

```bash
# Set env di Neon dashboard atau local
SEED_ADMIN_EMAIL=admin@ruangtumbuh.id
SEED_ADMIN_PASSWORD=Rahasia#2026Production
SEED_ADMIN_NAME="Super Administrator"

pnpm --filter @ruang-tumbuh/db db:seed
```

### 4.5 Connection Pooling Settings (Neon Dashboard)

- **Pool Mode**: Transaction
- **Max Connections**: 100 (shared across all compute)
- **Idle Timeout**: 5 menit

### 4.6 Backup & Recovery

- **Point-in-Time Recovery**: 7 hari (gratis)
- **Branching**: Buat branch `staging` untuk test migrasi
- **Export**: `pg_dump` via Neon CLI jika butuh backup manual

---

## 5. Setup Redis — Upstash

### 5.1 Buat Database Upstash

1. Buka [console.upstash.com](https://console.upstash.com) → Sign up
2. **Create Database** → Nama: `ruang-tumbuh-redis` → Region: `Singapore (ap-southeast-1)`
3. **Type**: Regional (gratis) / Global (paid)
4. **TLS**: **Enable** (wajib untuk `rediss://`)

### 5.2 Connection Details

```
# REST URL (untuk HTTP client)
https://xxx.upstash.io

# Redis URL (untuk BullMQ/ioredis)
rediss://default:xxx@xxx.upstash.io:6379

# Token (untuk REST API)
xxx
```

### 5.3 Konfigurasi BullMQ

```typescript
// apps/api/src/common/queue/queue.config.ts
import { Queue } from 'bullmq';

export const emailQueue = new Queue('email', {
  connection: {
    url: process.env.REDIS_URL, // rediss://...
    maxRetriesPerRequest: null, // Required for BullMQ
  },
  defaultJobOptions: {
    removeOnComplete: 100,
    removeOnFail: 50,
    attempts: 3,
    backoff: { type: 'exponential', delay: 5000 },
  },
});
```

### 5.4 Limits (Free Tier)

| Limit | Value |
|-------|-------|
| Storage | 10 MB |
| Requests/day | 10.000 |
| Connections | 200 |
| Databases | 1 |

> **Cukup untuk**: Rate limiting login, email queue (~100 job/hari), session cache.

---

## 6. Setup Object Storage (S3-compatible) — Supabase Storage

> **Mengapa bukan Cloudflare R2?** R2 punya kuota gratis 10 GB dan bebas egress, tetapi fitur R2 hanya aktif setelah akun Cloudflare menambahkan metode pembayaran. Supabase Storage memberi 1 GB gratis tanpa kartu kredit dan mendukung S3 API (termasuk presigned URL) — cukup untuk poster acara dan dokumen legalitas.

### 6.1 Buat Project Supabase

1. Buka [supabase.com](https://supabase.com) → login dengan GitHub → **New project**
2. **Name**: `ruang-tumbuh` → **Region**: Southeast Asia (Singapore) `ap-southeast-1` → Plan **Free**
3. Tunggu provisioning ±2 menit

### 6.2 Buat Dua Bucket

**Storage → New bucket** (ulangi dua kali):

| Nama bucket | Public | Dipakai untuk |
|---|---|---|
| `posters` | **aktifkan** | poster acara, harus bisa dibaca publik |
| `legal-document` | jangan | dokumen legalitas organisasi, hanya lewat presigned GET (A-40) |

> Nama bucket bebas; cukup dipetakan ke `S3_BUCKET_POSTERS` dan `S3_BUCKET_LEGAL`.

### 6.3 Buat S3 Access Key

1. **Storage** → **S3** (bagian *Configuration*) → **Access keys**
2. **New access key** → nama `ruang-tumbuh-api` → **Create**
3. Salin **Access Key ID** dan **Secret Access Key** (secret hanya tampil sekali)

### 6.4 Environment Variables

```env
S3_ENDPOINT=https://<PROJECT_REF>.supabase.co/storage/v1/s3
S3_PRESIGN_ENDPOINT=https://<PROJECT_REF>.supabase.co/storage/v1/s3
S3_REGION=ap-southeast-1
S3_ACCESS_KEY_ID=<ACCESS_KEY_ID>
S3_SECRET_ACCESS_KEY=<SECRET_ACCESS_KEY>
S3_BUCKET_POSTERS=posters
S3_BUCKET_LEGAL=legal-document
STORAGE_PUBLIC_BASE_URL=https://<PROJECT_REF>.supabase.co/storage/v1/object/public/posters
```

> `S3_PRESIGN_ENDPOINT` boleh sama dengan `S3_ENDPOINT` karena Supabase diakses lewat internet (tidak ada endpoint internal seperti MinIO di Docker).
> `STORAGE_PUBLIC_BASE_URL` **sudah termasuk nama bucket**; backend menambahkan `/<objectKey>` di belakangnya.

### 6.5 Presigned URL Flow (Browser → Supabase Direct)

```
1. Browser  POST /api/v1/organizer/uploads/presign   (purpose=POSTER)
2. API      validasi role + kuota → presigned PUT (TTL 300 detik, Content-Type & Content-Length ditandatangani)
3. Browser  PUT <presigned URL> → Supabase Storage (file tidak melewati Railway)
4. API      HEAD + GET 16 byte pertama → cocokkan Content-Type, ukuran, dan magic bytes
5. Browser  POST /api/v1/organizer/events dengan posterKey
```

Catatan teknis:
- Klien S3 dibuat dengan `forcePathStyle: true` → cocok untuk Supabase.
- Supabase mengirim `Access-Control-Allow-Origin: *` untuk PUT maupun GET, jadi unggahan langsung dari browser tidak kena CORS.
- Saat boot, `StorageService.ensureBucketsAndCors()` mencoba `CreateBucket`/`PutBucketCors`. Pada Supabase panggilan ini gagal dan hanya dicatat sebagai warning (`[bucket_create_warn]`) — **bukan masalah**, karena bucket sudah dibuat manual dan publik.

### 6.6 Verifikasi Cepat

```bash
# 1. presign (butuh cookie organizer)
curl -X POST "$WEB/api/v1/organizer/uploads/presign" \
  -H "Origin: $WEB" -H "Content-Type: application/json" -b cookie.txt \
  -d '{"purpose":"POSTER","filename":"a.png","mimeType":"image/png","sizeBytes":70}'

# 2. unggah ke URL hasil presign
curl -X PUT "<uploadUrl>" -H "Content-Type: image/png" --data-binary @a.png

# 3. pastikan URL publik bisa dibuka
curl -I "$STORAGE_PUBLIC_BASE_URL/<objectKey>"   # harus 200 image/png
```

### 6.7 Limits (Free Tier)

| Limit | Value |
|-------|-------|
| Storage | 1 GB |
| Bandwidth/egress | 2 GB/bulan |
| Kartu kredit | tidak diperlukan |
| S3 API | presigned PUT/GET, HEAD, DELETE |

---

## 7. Setup Email Transaksional — Brevo (HTTP API)

> **Mengapa bukan Resend?** Resend hanya mengizinkan pengiriman dari domain yang sudah diverifikasi. Tanpa domain sendiri, alamat pengirim tidak bisa dipakai.
> **Mengapa bukan SMTP?** Railway memblokir port SMTP (25/465/587/2525) pada plan Free/Trial/Hobby. Percobaan ke `smtp-relay.brevo.com:587` selalu berakhir `Connection timeout` setelah 5 percobaan. Jalur **HTTPS ke `api.brevo.com`** tidak diblokir.

### 7.1 Jenis Key Brevo (Jangan Tertukar)

| Jenis | Awalan | Dipakai untuk | Kita pakai? |
|---|---|---|---|
| **API key v3** | `xkeysib-...` | `POST https://api.brevo.com/v3/smtp/email` | ya |
| SMTP key | `xsmtpsib-...` | login SMTP port 587/465 | tidak (port diblokir) |

Ambil API key di `https://app.brevo.com/settings/keys/api` → **Generate a new API key**.

### 7.2 Verifikasi Pengirim

1. Buka `https://app.brevo.com/settings/senders`
2. **Add a sender** → isi alamat Gmail yang Anda miliki (contoh `nama@gmail.com`)
3. Klik tautan verifikasi yang dikirim Brevo ke inbox tersebut

> Brevo tidak mengizinkan verifikasi *domain* `gmail.com`. Akibatnya Brevo menulis ulang pengirim menjadi `nama@<id>.brevosend.com` dan email lebih sering masuk folder **Spam**. Ini konsekuensi wajar dari opsi tanpa domain.

### 7.3 Environment Variables (Railway)

```env
EMAIL_PROVIDER=brevo
BREVO_API_KEY=xkeysib-...
EMAIL_FROM=Ruang Tumbuh <nama@gmail.com>
# SMTP_URL boleh dihapus — tidak dipakai saat EMAIL_PROVIDER=brevo
```

### 7.4 Perilaku di Kode

`apps/api/src/common/email/mailer.service.ts`:

```
EMAIL_PROVIDER=smtp    → nodemailer.createTransport(SMTP_URL)   (lokal/Mailpit)
EMAIL_PROVIDER=resend  → https://api.resend.com/emails          (butuh domain)
EMAIL_PROVIDER=brevo   → https://api.brevo.com/v3/smtp/email    (dipakai sekarang)
```

`EMAIL_FROM` dipecah menjadi `{ name, email }` sehingga format `Nama <alamat@domain>` tetap valid.

### 7.5 Alur Antrean

```
API (setelah transaksi commit)
   └─ EmailProducer → BullMQ "email" (Redis TCP Upstash)
        └─ worker dist/worker.js
             ├─ sukses → log [email_job_completed] template=verify-email
             └─ gagal  → log [email_job_failed] ... attempts=1..5
```

### 7.6 Verifikasi

1. Daftar akun uji lewat web → cek **Railway Deploy Logs** filter `email`
2. `[email_job_completed]` berarti Brevo menerima email
3. Cek Gmail dengan pencarian `in:anywhere Ruang Tumbuh` (termasuk folder Spam)

### 7.7 Limits (Free Tier)

| Limit | Value |
|-------|-------|
| Email/hari | 300 |
| Sender terverifikasi | 1 alamat (tanpa domain) |
| Kartu kredit | tidak diperlukan |

> Saat nanti sudah punya domain: autentikasi domain di Brevo (SPF/DKIM/DMARC) **atau** pindah ke Resend dengan `EMAIL_FROM=noreply@domain-anda`. Dengan begitu email berhenti masuk Spam.

---

## 8. Deploy Frontend (Vercel)

### 8.1 Persiapan Repo

- Repo: `Fachri-I/ruang-tumbuh` (publik/private, bebas)
- Default branch: `main`
- Turborepo 2 (strict env mode): **wajib** mendaftarkan variabel build di `turbo.json` → `tasks.build.env`

### 8.2 Import ke Vercel

1. Buka [vercel.com/new](https://vercel.com/new) → **Import Git Repository**
   - Jika repo tidak muncul: **Adjust GitHub App Permissions** → pilih repo `Fachri-I/ruang-tumbuh`
2. Isi layar **Configure Project**:

| Field | Nilai |
|---|---|
| Framework Preset | Next.js (otomatis) |
| **Root Directory** | `apps/web` |
| *Include source files outside of the Root Directory in the Build Step* | **aktifkan** (wajib: kode `packages/shared` ada di luar `apps/web`) |
| **Install Command** | `cd ../.. && pnpm install --frozen-lockfile` |
| **Build Command** | `cd ../.. && pnpm turbo run build --filter=@ruang-tumbuh/web` |
| **Output Directory** | kosongkan (`.next`) |

3. Klik **Deploy** (±2–6 menit)

> **Kenapa `cd ../..`?** Vercel menjalankan perintah di dalam `apps/web`, sedangkan `pnpm-lock.yaml`, `turbo.json`, dan `packages/shared` ada di root repo.
>
> **Kenapa bukan `next build` biasa?** `@ruang-tumbuh/shared` di-*build* lewat Turborepo (`tsup` → `dist/`). Tanpa `turbo`, Next.js akan gagal resolve `@ruang-tumbuh/shared`.

### 8.3 Environment Variables (Vercel Dashboard → Settings → Environment Variables)

Hanya variabel berikut yang dibutuhkan frontend. **Semua bertipe Plain** (bukan Secret).

| Name | Value | Environment |
|------|-------|-------------|
| `API_INTERNAL_URL` | `https://ruang-tumbuh-production.up.railway.app` | Production + Preview |
| `ADMIN_HOST` | `admin.localhost` | Production + Preview |
| `STORAGE_PUBLIC_BASE_URL` | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/object/public/posters` | Production + Preview |
| `WEB_URL` | `https://ruangtumbuh-id.vercel.app` | Production + Preview |

Aturan yang sering menjebak:

- **`NEXT_PUBLIC_API_BASE_URL` harus KOSONG atau tidak diisi.** Kalau diisi, browser memanggil API lintas origin dan cookie `HttpOnly` tidak akan tersimpan.
- **Jangan isi `NEXT_PUBLIC_API_MOCKING`.** Nilai `enabled` membuat aplikasi memakai data palsu (MSW), bukan API asli.
- **Jangan isi `NEXT_PUBLIC_WEB_ORIGIN` / `NEXT_PUBLIC_ADMIN_ORIGIN`** kecuali perlu. Kalau salah isi, `Origin` header yang dikirim ke API tidak match `WEB_ORIGIN` → `403`.
- `API_INTERNAL_URL` dan `STORAGE_PUBLIC_BASE_URL` dibaca saat **build** (rewrite dan CSP/`next/image`), jadi setelah diubah **wajib redeploy**.

> **Turborepo strict env mode (penting)**: Turborepo 2 hanya meneruskan variabel yang didaftarkan di `turbo.json` ke proses build. Variabel seperti `API_INTERNAL_URL` **wajib** ada di `tasks.build.env`, kalau tidak `next build` melihatnya sebagai `undefined`, rewrite memakai default `http://127.0.0.1:4000`, dan semua `/api/v1/*` di production berakhir `404 DNS_HOSTNAME_RESOLVED_PRIVATE`. Daftar lengkapnya sudah ditambahkan di `turbo.json` (commit `a7232c3`).

### 8.4 Domains (Vercel Dashboard → Settings → Domains)

1. Domain `*.vercel.app` pertama biasanya **sudah terpakai** akun lain → Vercel memberi sufiks acak, mis. `ruang-tumbuh-ochre.vercel.app`.
2. Untuk mengganti: **Settings → Domains** → klik **⋯ / Edit** pada domain tersebut → ketik nama baru (mis. `ruangtumbuh-id`) → **Save**.
3. **Catat domain final**. Nilai ini harus sama dengan:
   - `WEB_ORIGIN` dan `WEB_URL` di Railway
   - `WEB_URL` di Vercel
4. Domain `admin.*` tidak tersedia di `*.vercel.app`.

### 8.5 Vercel Config (next.config.ts — sudah ada di repo)

```typescript
// apps/web/next.config.ts
const nextConfig: NextConfig = {
  rewrites: async () => [{
    source: "/api/v1/:path*",
    destination: `${apiInternalUrl}/api/v1/:path*`,
  }],
  headers: async () => [ /* CSP, HSTS, X-Frame-Options, dll */ ],
};
```

`apiInternalUrl` dibaca dari `API_INTERNAL_URL` **saat build**. Header CSP `img-src` juga dihitung dari `STORAGE_PUBLIC_BASE_URL`, sehingga gambar poster Supabase tidak diblokir browser.

### 8.6 Catatan Build

- `next build --webpack` dipakai karena PWA (`@serwist/next`) hanya berjalan pada build webpack.
- Halaman publik memakai ISR (`revalidate = 60`), sehingga saat build Vercel **memanggil API production**. Pastikan `API_INTERNAL_URL` sudah benar sebelum deploy pertama, kalau tidak build bisa gagal atau halaman menampilkan state kosong.
- Node.js di Vercel sebaiknya **22.x** agar sama dengan container Railway (`node:22`). Build tetap berhasil di versi lebih baru, tetapi menyamakan versi mengurangi risiko "jalan di lokal, gagal di server".

---

## 9. Deploy Backend API (Railway)

### 9.1 Persiapan Repo

- Repo: `Fachri-I/ruang-tumbuh`
- Service name: `ruang-tumbuh` (dalam project `determined-creativity`)
- Build: Dockerfile di `apps/api/Dockerfile`

### 9.2 Buat Service di Railway

1. Dashboard Railway → project `determined-creativity` → **New Service** → **Dockerfile**
2. **Repository**: `Fachri-I/ruang-tumbuh`
3. **Dockerfile Path**: `apps/api/Dockerfile`
4. **Root Directory**: `/` (root monorepo)
5. **Start Command**: `sh -c "node dist/worker.js & node dist/main.js"`
   > Worker dan API jalan di satu container (hemat kredit). Jika nanti ingin pisah, gunakan `railway.worker.toml`.

### 9.3 Environment Variables (Railway → Service → Variables)

Semua variabel berikut **Secret** (kecuali `NODE_ENV` yang Plain).

| Variable | Value (Contoh Produksi) | Keterangan |
|---|---|---|
| `NODE_ENV` | `production` | |
| `PORT` | `4000` | Railway inject otomatis |
| `LOG_LEVEL` | `info` | |
| `WEB_URL` | `https://ruangtumbuh-id.vercel.app` | Harus sama persis dengan domain Vercel |
| `WEB_ORIGIN` | `https://ruangtumbuh-id.vercel.app` | Harus sama persis (Origin header) |
| `ADMIN_ORIGIN` | `https://admin.ruangtumbuh-id.vercel.app` | Dummy agar public host tidak kena guard admin |
| `ADMIN_HOST` | `admin.localhost` | Sama di Vercel |
| `TRUSTED_PROXIES` | `10.0.0.0/8,172.16.0.0/12` | CIDR Railway internal |
| `DATABASE_URL` | `postgresql://...@ep-holy-pond.../neondb?sslmode=require` | Neon pooled |
| `DB_POOL_MAX` | `20` | |
| `REDIS_URL` | `rediss://default:...@upstash.io:6379` | Upstash TLS |
| `JOBS_ENABLED` | `true` | Worker jalan di container yang sama |
| `JWT_SECRET_APP` | *32+ byte random* | `openssl rand -base64 32` |
| `JWT_SECRET_ADMIN` | *32+ byte random* | **Harus beda** dari `JWT_SECRET_APP` (S-31, S-35) |
| `JWT_EXPIRES_IN` | `15m` | Access token |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Refresh token |
| `COOKIE_NAME_PUBLIC` | `rt_session` | |
| `COOKIE_NAME_ADMIN` | `rt_admin` | |
| `S3_ENDPOINT` | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/s3` | Supabase S3 API |
| `S3_PRESIGN_ENDPOINT` | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/s3` | Sama di atas |
| `S3_REGION` | `ap-southeast-1` | |
| `S3_ACCESS_KEY_ID` | *dari Supabase* | |
| `S3_SECRET_ACCESS_KEY` | *dari Supabase* | |
| `S3_BUCKET_POSTERS` | `posters` | |
| `S3_BUCKET_LEGAL` | `legal-document` | |
| `STORAGE_PUBLIC_BASE_URL` | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/object/public/posters` | Sudah termasuk bucket |
| `EMAIL_PROVIDER` | `brevo` | |
| `BREVO_API_KEY` | `xkeysib-...` | API key v3, **bukan** SMTP key |
| `EMAIL_FROM` | `Ruang Tumbuh <nama@gmail.com>` | Format `Nama <email>` |
| `SMTP_URL` | *(kosongkan/hapus)* | Tidak dipakai saat `EMAIL_PROVIDER=brevo` |

### 9.4 Variabel yang WAJIB Sama di Vercel & Railway

| Variable | Vercel | Railway |
|---|---|---|
| `WEB_URL` | ✅ | ✅ |
| `WEB_ORIGIN` | ❌ (jangan isi) | ✅ |
| `ADMIN_ORIGIN` | ❌ (jangan isi) | ✅ |
| `ADMIN_HOST` | ✅ | ✅ |
| `API_INTERNAL_URL` | ✅ | ❌ |
| `STORAGE_PUBLIC_BASE_URL` | ✅ | ✅ |

### 9.5 Railway Config (railway.toml — sudah ada di repo)

```toml
# apps/api/railway.toml
[build]
dockerfilePath = "Dockerfile"

[deploy]
startCommand = "sh -c \"node dist/worker.js & node dist/main.js\""
healthcheckPath = "/api/v1/health"
healthcheckTimeout = 300
restartPolicyType = "ON_FAILURE"
```

### 9.6 Deploy & Verifikasi

1. **Deploy** → tunggu image build (3–6 menit)
2. Cek log: harus muncul
   - `🚀 Application is running on: http://0.0.0.0:4000`
   - `🔧 BullMQ Worker started`
   - `✅ Buckets ready: posters, legal-document` (warning `bucket_create_warn` OK)
3. Test health: `curl https://ruang-tumbuh-production.up.railway.app/api/v1/health` → `{"status":"ok"}`
4. Test auth: login via Vercel domain → cookie `rt_session` HttpOnly → `/student/registrations` redirect 307

### 9.7 Troubleshooting Railway

| Gejala | Penyebab | Solusi |
|---|---|---|
| Build gagal `pnpm: command not found` | Base image tidak punya pnpm | Dockerfile sudah pakai `corepack enable && pnpm install` |
| Health check gagal | Port tidak 4000 | `PORT=4000` di env, `EXPOSE 4000` di Dockerfile |
| `bucket_create_warn` di log | Supabase tidak izinkan `CreateBucket` via S3 | **Normal** — bucket sudah dibuat manual, abaikan |
| Cookie tidak tersimpan di browser | `WEB_ORIGIN` ≠ origin request | Pastikan sama persis (tanpa trailing slash) |
| Email timeout | `SMTP_URL` dipakai tapi port diblokir | Pastikan `EMAIL_PROVIDER=brevo`, hapus `SMTP_URL` |

---

## 10. Deploy Worker BullMQ

> **Implementasi saat ini**: Worker **menyatu** dengan API di satu container Railway (hemat kredit $5/30 hari).
> Konfigurasi terpisah tetap disiapkan di `railway.worker.toml` untuk masa depan.

### 10.1 Arsitektur Sekarang

```
Railway Service "ruang-tumbuh"
   ├─ node dist/main.js      → HTTP API (NestJS + Fastify)
   └─ node dist/worker.js    → BullMQ Worker (email queue)
       └─ Redis (Upstash TCP) → rediss://...
```

Start command di `railway.toml`:
```toml
startCommand = "sh -c \"node dist/worker.js & node dist/main.js\""
```

### 10.2 Worker Entry Point (apps/api/src/worker.ts)

```typescript
// apps/api/src/worker.ts
import { NestFactory } from '@nestjs/core';
import { WorkerModule } from './worker.module';

async function bootstrap() {
  const app = await NestFactory.create(WorkerModule);
  await app.init();
  console.log('🔧 BullMQ Worker started');
}

bootstrap();
```

### 10.3 Queue Processing (apps/api/src/modules/email/email.processor.ts)

```typescript
@Processor('email')
export class EmailProcessor {
  constructor(private readonly mailer: MailerService) {}

  @Process('send')
  async handleSend(job: Job<EmailJobData>) {
    const { template, to, params } = job.data;
    await this.mailer.send(template, to, params);
  }
}
```

### 10.4 Alur Email

```
API (POST /auth/register, dll)
   └─ setelah transaksi DB commit
        └─ EmailProducer.add('email', 'send', { template, to, params })
             └─ BullMQ → Redis (Upstash TCP)
                  └─ Worker (dist/worker.js)
                       ├─ sukses → log [email_job_completed] template=verify-email
                       └─ gagal  → retry (exponential backoff, max 3x) → log [email_job_failed]
```

### 10.5 Jika Ingin Pisah Service (Masa Depan)

1. Railway → **New Service** → Same repo
2. **Root Directory**: `apps/api`
3. **Dockerfile Path**: `apps/api/Dockerfile`
4. **Start Command**: `node dist/worker.js`
5. **Environment Variables**: Sama persis dengan API (shared Redis, DB, S3, Brevo)

File `railway.worker.toml` sudah disiapkan:

```toml
# apps/api/railway.worker.toml
[build]
dockerfilePath = "Dockerfile"

[deploy]
startCommand = "node dist/worker.js"
healthcheckPath = "/health"
restartPolicyType = "ON_FAILURE"
```

> Catatan: Worker terpisah butuh health check sendiri. Tambahkan endpoint `/health` di `WorkerModule` kalau mau dipakai.

### 10.6 Verifikasi Worker

```bash
# Cek log Railway filter "email"
[email_job_completed] template=verify-email to=...
[email_job_completed] template=organizer-approved to=...
```

Kalau log tidak muncul → cek `JOBS_ENABLED=true` dan `REDIS_URL` (harus `rediss://` TLS).

---

## 11. CI/CD Pipeline (GitHub Actions)

### 11.1 Workflow File (`.github/workflows/deploy.yml`)

```yaml
name: Deploy Production

on:
  push:
    branches: [main]
  workflow_dispatch:

env:
  PNPM_VERSION: '9'
  NODE_VERSION: '20'

jobs:
  # ==========================================
  # 1. Install & Build Shared Packages
  # ==========================================
  build-shared:
    name: Build Shared Packages
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile

      - name: Build Shared
        run: |
          pnpm --filter @ruang-tumbuh/shared build
          pnpm --filter @ruang-tumbuh/db build
          pnpm --filter @ruang-tumbuh/email-templates build

      - name: Upload Shared Artifacts
        uses: actions/upload-artifact@v4
        with:
          name: shared-dist
          path: |
            packages/shared/dist
            packages/db/dist
            packages/email-templates/dist
          retention-days: 1

  # ==========================================
  # 2. Database Migration (Neon)
  # ==========================================
  db-migrate:
    name: Database Migration
    needs: build-shared
    runs-on: ubuntu-latest
    environment: production
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'

      - name: Download Shared Artifacts
        uses: actions/download-artifact@v4
        with:
          name: shared-dist
          path: .

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile --prod

      - name: Run Migration
        env:
          DATABASE_URL: ${{ secrets.DATABASE_URL }}
        run: pnpm --filter @ruang-tumbuh/db db:migrate

  # ==========================================
  # 3. Deploy Frontend (Vercel)
  # ==========================================
  deploy-web:
    name: Deploy Frontend (Vercel)
    needs: build-shared
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'

      - name: Download Shared Artifacts
        uses: actions/download-artifact@v4
        with:
          name: shared-dist
          path: .

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile

      - name: Build Web
        working-directory: ./apps/web
        run: pnpm build

      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v25
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          vercel-args: '--prod'
          working-directory: ./apps/web

  # ==========================================
  # 4. Deploy Backend API (Railway)
  # ==========================================
  deploy-api:
    name: Deploy Backend (Railway)
    needs: [build-shared, db-migrate]
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'

      - name: Download Shared Artifacts
        uses: actions/download-artifact@v4
        with:
          name: shared-dist
          path: .

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile

      - name: Build API
        working-directory: ./apps/api
        run: pnpm build

      - name: Deploy to Railway
        uses: railway-actions/deploy@v1
        with:
          token: ${{ secrets.RAILWAY_TOKEN }}
          service: api
          environment: production

  # ==========================================
  # 5. Deploy Worker (Railway)
  # ==========================================
  deploy-worker:
    name: Deploy Worker (Railway)
    needs: [build-shared, db-migrate]
    runs-on: ubuntu-latest
    steps:
      - name: Checkout
        uses: actions/checkout@v4

      - name: Setup pnpm
        uses: pnpm/action-setup@v4
        with:
          version: ${{ env.PNPM_VERSION }}

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: ${{ env.NODE_VERSION }}
          cache: 'pnpm'

      - name: Download Shared Artifacts
        uses: actions/download-artifact@v4
        with:
          name: shared-dist
          path: .

      - name: Install Dependencies
        run: pnpm install --frozen-lockfile

      - name: Build API (includes worker)
        working-directory: ./apps/api
        run: pnpm build

      - name: Deploy to Railway
        uses: railway-actions/deploy@v1
        with:
          token: ${{ secrets.RAILWAY_TOKEN }}
          service: worker
          environment: production

  # ==========================================
  # 6. Smoke Tests
  # ==========================================
  smoke-tests:
    name: Smoke Tests
    needs: [deploy-web, deploy-api]
    runs-on: ubuntu-latest
    steps:
      - name: Wait for Deployment
        run: sleep 30

      - name: Test Health Endpoint
        run: |
          curl -f https://api.ruangtumbuh.id/api/v1/health || exit 1

      - name: Test Frontend
        run: |
          curl -f https://ruangtumbuh.id/ || exit 1

      - name: Test Admin
        run: |
          curl -f https://admin.ruangtumbuh.id/login || exit 1

      - name: Notify Success
        if: success()
        run: echo "✅ Deployment successful!"
```

### 11.2 GitHub Secrets (Settings → Secrets → Actions)

| Secret | Value | Source |
|--------|-------|--------|
| `VERCEL_TOKEN` | `vercel_xxx` | Vercel Account → Tokens |
| `VERCEL_ORG_ID` | `team_xxx` | Vercel Project → Settings |
| `VERCEL_PROJECT_ID` | `prj_xxx` | Vercel Project → Settings |
| `RAILWAY_TOKEN` | `railway_xxx` | Railway Account → Tokens |
| `DATABASE_URL` | `postgresql://...` | Neon Connection String |
| `REDIS_URL` | `rediss://...` | Upstash Redis URL |
| `JWT_SECRET_PUBLIC` | `openssl rand -hex 32` | Generate lokal |
| `JWT_SECRET_ADMIN` | `openssl rand -hex 32` | Generate lokal (berbeda!) |
| `S3_ACCESS_KEY_ID` | `...` | R2 API Token |
| `S3_SECRET_ACCESS_KEY` | `...` | R2 API Token |
| `RESEND_API_KEY` | `re_...` | Resend API Key |
| `EMAIL_FROM` | `noreply@mg.ruangtumbuh.id` | Resend verified domain |

### 11.3 Generate Secrets Lokal

```bash
# JWT Secrets (32 bytes = 64 hex chars)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Run twice untuk PUBLIC dan ADMIN (HARUS BERBEDA)
```

---

## 12. Environment Variables Reference

### 12.1 Frontend (Vercel) — `apps/web`

Semua **Plain** (bukan Secret). Hanya 4 variabel yang benar-benar dipakai:

| Variable | Required | Value (Produksi) | Description |
|---|---|---|---|
| `API_INTERNAL_URL` | ✅ | `https://ruang-tumbuh-production.up.railway.app` | Internal API URL untuk rewrite `/api/v1/*` |
| `ADMIN_HOST` | ✅ | `admin.localhost` | Host admin (server-side), dummy karena belum ada domain admin |
| `STORAGE_PUBLIC_BASE_URL` | ✅ | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/object/public/posters` | Base URL gambar poster untuk CSP & next/image |
| `WEB_URL` | ✅ | `https://ruangtumbuh-id.vercel.app` | URL web utama, dipakai di email & redirect |

**JANGAN diisi** (biarkan kosong/hapus):

| Variable | Alasan |
|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Kalau diisi → lintas origin → cookie HttpOnly tidak tersimpan |
| `NEXT_PUBLIC_API_MOCKING` | Kalau `enabled` → pakai data MSW palsu |
| `NEXT_PUBLIC_WEB_ORIGIN` | Kalau salah → `Origin` mismatch → 403 |
| `NEXT_PUBLIC_ADMIN_ORIGIN` | Kalau salah → `Origin` mismatch → 403 |

> **Turborepo strict env**: Variabel di atas **wajib** terdaftar di `turbo.json` → `tasks.build.env` agar tersedia saat `next build`. Commit `a7232c3` sudah memperbaikinya.

### 12.2 Backend API + Worker (Railway) — `apps/api`

Semua **Secret** (kecuali `NODE_ENV`, `PORT`, `LOG_LEVEL`).

| Variable | Required | Value (Produksi) | Description |
|---|---|---|---|
| `NODE_ENV` | ✅ | `production` | |
| `PORT` | ✅ | `4000` | Railway inject otomatis |
| `LOG_LEVEL` | | `info` | |
| `WEB_URL` | ✅ | `https://ruangtumbuh-id.vercel.app` | URL web, dipakai di email verifikasi |
| `WEB_ORIGIN` | ✅ | `https://ruangtumbuh-id.vercel.app` | Origin header untuk CORS/CSRF |
| `ADMIN_ORIGIN` | ✅ | `https://admin.ruangtumbuh-id.vercel.app` | Dummy, agar public host tidak kena guard admin |
| `ADMIN_HOST` | ✅ | `admin.localhost` | Host admin (server-side) |
| `TRUSTED_PROXIES` | ✅ | `10.0.0.0/8,172.16.0.0/12` | CIDR Railway internal |
| `DATABASE_URL` | ✅ | `postgresql://...@ep-holy-pond.../neondb?sslmode=require` | Neon pooled connection |
| `DB_POOL_MAX` | | `20` | |
| `REDIS_URL` | ✅ | `rediss://default:...@upstash.io:6379` | Upstash TLS (TCP untuk BullMQ) |
| `JOBS_ENABLED` | ✅ | `true` | Worker jalan di container yang sama |
| `JWT_SECRET_APP` | ✅ | *32+ byte random* | `openssl rand -base64 32` |
| `JWT_SECRET_ADMIN` | ✅ | *32+ byte random* | **Harus beda** dari `JWT_SECRET_APP` (S-31, S-35) |
| `JWT_EXPIRES_IN` | | `15m` | Access token |
| `JWT_REFRESH_EXPIRES_IN` | | `7d` | Refresh token |
| `COOKIE_NAME_PUBLIC` | ✅ | `rt_session` | |
| `COOKIE_NAME_ADMIN` | ✅ | `rt_admin` | |
| `S3_ENDPOINT` | ✅ | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/s3` | Supabase S3 API |
| `S3_PRESIGN_ENDPOINT` | ✅ | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/s3` | Sama dengan atas |
| `S3_REGION` | ✅ | `ap-southeast-1` | |
| `S3_ACCESS_KEY_ID` | ✅ | *dari Supabase* | |
| `S3_SECRET_ACCESS_KEY` | ✅ | *dari Supabase* | |
| `S3_BUCKET_POSTERS` | ✅ | `posters` | |
| `S3_BUCKET_LEGAL` | ✅ | `legal-document` | |
| `STORAGE_PUBLIC_BASE_URL` | ✅ | `https://mpvhuxojgtmnaaycruct.supabase.co/storage/v1/object/public/posters` | Sudah termasuk bucket |
| `EMAIL_PROVIDER` | ✅ | `brevo` | |
| `BREVO_API_KEY` | ✅ | `xkeysib-...` | API key v3, **bukan** SMTP key |
| `EMAIL_FROM` | ✅ | `Ruang Tumbuh <nama@gmail.com>` | Format `Nama <email>` |
| `SMTP_URL` | ❌ | *(hapus)* | Tidak dipakai saat `EMAIL_PROVIDER=brevo` |

### 12.3 Variabel yang WAJIB Sama di Vercel & Railway

| Variable | Vercel | Railway | Catatan |
|---|---|---|---|
| `WEB_URL` | ✅ | ✅ | Harus identik |
| `ADMIN_HOST` | ✅ | ✅ | Harus identik |
| `STORAGE_PUBLIC_BASE_URL` | ✅ | ✅ | Harus identik |

---

## 13. Post-Deploy Checklist

### 13.1 Functional Tests

| Test | Command | Expected |
|------|---------|----------|
| Health API | `curl https://api.ruangtumbuh.id/api/v1/health` | `{"data":{"status":"ok"}}` |
| Frontend Home | `curl https://ruangtumbuh.id/` | HTML 200 |
| Admin Login Page | `curl https://admin.ruangtumbuh.id/login` | HTML 200 |
| Catalog API | `curl https://api.ruangtumbuh.id/api/v1/events?page=1` | JSON 200 + data |
| Auth Register | POST `/api/v1/auth/register` | 201 + verification email sent |
| Email Verify | Click link in email | Redirect to login + success |
| Login Student | POST `/api/v1/auth/login` | 200 + cookie `rt_session` |
| Login Organizer | POST `/api/v1/auth/login` | 200 + cookie `rt_session` |
| Login Admin | POST `/api/v1/admin/auth/login` (Host: admin) | 200 + cookie `rt_admin` |
| Upload Poster | POST `/api/v1/upload/presigned` → PUT R2 | 200 + file accessible |
| Create Event | POST `/api/v1/organizer/events` (auth) | 201 + event created |

### 13.2 Security Checks

- [ ] **HTTPS Only**: Semua endpoint redirect HTTP → HTTPS (Cloudflare Always Use HTTPS)
- [ ] **Cookie Secure**: `Secure=true`, `SameSite=Lax`, `HttpOnly=true`
- [ ] **Cookie Domain**: `Domain=.ruangtumbuh.id` (subdomain sharing)
- [ ] **CORS**: Hanya `WEB_ORIGIN` & `ADMIN_ORIGIN` yang diizinkan (no wildcard)
- [ ] **Rate Limit**: Login throttle 5 percobaan/15 menit per email (terverifikasi)
- [ ] **CSRF**: OriginGuard aktif di API non-GET
- [ ] **Host Guard**: Admin routes hanya akses via `admin.ruangtumbuh.id`
- [ ] **SPF/DKIM/DMARC**: Valid di [mxtoolbox.com](https://mxtoolbox.com)
- [ ] **Security Headers**: CSP, HSTS, X-Frame-Options, Referrer-Policy (via `next.config.ts`)

### 13.3 Monitoring Setup

| Tool | Config | Alert Channel |
|------|--------|---------------|
| **UptimeRobot** | Monitor `https://api.ruangtumbuh.id/api/v1/health` tiap 5 menit | Email, Telegram, Slack |
| **Vercel Analytics** | Enable di Vercel Dashboard | Dashboard |
| **Railway Metrics** | CPU, Memory, Network, Requests | Dashboard |
| **Neon Monitoring** | Connections, Storage, Query Duration | Dashboard |
| **Upstash Metrics** | Commands, Memory, Connections | Dashboard |
| **Resend Dashboard** | Delivery rate, Bounce, Complaint | Email weekly |

### 13.4 Backup Strategy

| Data | Frequency | Retention | Method |
|------|-----------|-----------|--------|
| PostgreSQL | Continuous | 7 hari | Neon PITR (Point-in-Time Recovery) |
| PostgreSQL | Daily | 30 hari | `pg_dump` via GitHub Actions scheduled |
| Redis | N/A | N/A | Ephemeral (rebuild from DB) |
| R2 Objects | Versioning | 90 hari | R2 Object Versioning enabled |
| Email Templates | Git | Forever | Git history |

---

## 14. Troubleshooting

### 14.1 Build Vercel Gagal: `DNS_HOSTNAME_RESOLVED_PRIVATE` / Rewrite ke localhost

**Gejala**: Deploy Vercel sukses, tapi halaman `/` atau `/events/...` menampilkan error 404/500, log build menunjukkan rewrite ke `http://127.0.0.1:4000`.

**Penyebab**: `API_INTERNAL_URL` tidak terbaca saat build karena Turborepo 2 strict env mode — hanya variabel yang didaftar di `turbo.json` → `tasks.build.env` yang dilewatkan ke proses build.

**Solusi**:
1. Tambahkan ke `turbo.json`:
```json
{
  "tasks": {
    "build": {
      "env": [
        "API_INTERNAL_URL",
        "STORAGE_PUBLIC_BASE_URL",
        "WEB_URL",
        "ADMIN_HOST"
      ]
    }
  }
}
```
2. Commit & push → Vercel auto-redeploy.
3. Verifikasi: log build harus menampilkan `rewrite destination: https://ruang-tumbuh-production.up.railway.app/api/v1/:path*`.

> Referensi commit: `a7232c3` (1 Des 2026).

---

### 14.2 Cookie `rt_session` Tidak Tersimpan di Browser

**Gejala**: Login `POST /api/v1/auth/login` → 200, response body benar, tapi browser **tidak menyimpan cookie**. Request berikutnya (mis. `GET /student/registrations`) tidak membawa cookie → 401/307 ke login.

**Penyebab**:
- `NEXT_PUBLIC_API_BASE_URL` diisi di Vercel → browser memanggil API langsung (lintas origin) → cookie `SameSite=Lax` tidak dikirim.
- Atau `WEB_ORIGIN` di Railway ≠ origin request (mis. trailing slash, http vs https, subdomain beda).

**Solusi**:
1. Hapus `NEXT_PUBLIC_API_BASE_URL` dari Vercel Environment Variables.
2. Pastikan `WEB_ORIGIN` di Railway = `https://ruangtumbuh-id.vercel.app` **tanpa trailing slash**.
3. Pastikan request dari browser mengirim header `Origin: https://ruangtumbuh-id.vercel.app` (sudah di-handle `apps/web/src/lib/api/client.ts`).
4. Kalau pakai domain sendiri: `WEB_ORIGIN` harus **persis** origin yang dilihat API (skema + host + port).

---

### 14.3 Email Tidak Terkirim / Timeout / Masuk Spam

#### 14.3.1 Timeout SMTP (Railway)

**Gejala**: Log worker `[email_job_failed] ... connect ETIMEDOUT` / `Connection timeout` ke `smtp-relay.brevo.com:587`.

**Penyebab**: Railway memblokir **semua port SMTP** (25, 465, 587, 2525) pada plan Free/Trial/Hobby.

**Solusi**: Gunakan **Brevo HTTP API** (HTTPS ke `api.brevo.com`), bukan SMTP.
- `EMAIL_PROVIDER=brevo`
- `BREVO_API_KEY=xkeysib-...` (API key v3, awalan `xkeysib-`)
- Hapus `SMTP_URL` dari env Railway.

#### 14.3.2 Email Masuk Folder Spam

**Gejala**: Email verifikasi sampai tapi di folder Spam/Junk Gmail.

**Penyebab**: Brevo menulis ulang pengirim dari `nama@gmail.com` → `nama@<id>.brevosend.com` karena domain `gmail.com` tidak bisa diverifikasi. Tanpa SPF/DKIM/DMARC di domain sendiri, reputasi pengirim rendah.

**Solusi Jangka Panjang**:
1. Beli domain (mis. `ruangtumbuh.id`).
2. Autentikasi domain di Brevo (tambahkan record SPF/DKIM/DMARC di Cloudflare DNS).
3. Atau pindah ke Resend dengan `EMAIL_FROM=noreply@ruangtumbuh.id` (butuh domain diverifikasi).

**Solusi Sekarang**: Instruksikan user cek folder Spam dengan pencarian `in:anywhere Ruang Tumbuh`.

---

### 14.4 `POST /api/v1/organizer/uploads/presign` → 404 / 401

**Gejala**: 404 `Cannot POST /api/v1/uploads/presign` atau 401 `UNAUTHENTICATED`.

**Penyebab & Solusi**:
- 404: Endpoint sebenarnya `/api/v1/organizer/uploads/presign` (bukan `/api/v1/uploads/presign`). Controller di `@Controller("organizer/uploads")`.
- 401: Cookie tidak terbawa. Gunakan `WebRequestSession` (PowerShell) atau pastikan browser mengirim cookie `rt_session` (SameSite=Lax, Secure, HttpOnly).

---

### 14.5 Gambar Poster Tidak Tampil di Halaman Publik

**Gejala**: Halaman `/events/<id>` load 200, tapi `<img>` broken / tidak muncul.

**Penyebab & Solusi**:
1. CSP `img-src` tidak include domain Supabase → cek `next.config.ts` header CSP, pastikan `img-src` mengandung `https://mpvhuxojgtmnaaycruct.supabase.co`. **Build ulang** Vercel setelah ubah CSP.
2. `STORAGE_PUBLIC_BASE_URL` salah / tidak include bucket → harus `https://<ref>.supabase.co/storage/v1/object/public/posters` (sudah termasuk nama bucket).
3. Object Key di DB double prefix `posters/posters/...` → cek `storage.service.ts` apakah menambahkan bucket dua kali. Saat ini sudah benar.

---

### 14.6 `403 FORBIDDEN` saat POST dari Frontend

**Gejala**: Semua `POST`/`PATCH`/`DELETE` dari browser → 403 `{ "code": "FORBIDDEN", "message": "Origin tidak diizinkan" }`.

**Penyebab**: `Origin` header request tidak match `WEB_ORIGIN` (public) atau `ADMIN_ORIGIN` (admin) di Railway.

**Solusi**:
1. Cek `WEB_ORIGIN` di Railway = `https://ruangtumbuh-id.vercel.app` (tanpa trailing slash).
2. Cek `ADMIN_ORIGIN` di Railway = `https://admin.ruangtumbuh-id.vercel.app` (dummy, beda dari public).
3. Pastikan browser mengirim header `Origin` yang benar (sudah di-handle `client.ts`).
4. Kalau pakai domain sendiri: `WEB_ORIGIN` & `ADMIN_ORIGIN` harus **persis** origin yang dilihat API.

---

### 14.7 Database Migration Gagal / Schema Mismatch

**Gejala**: `pnpm --filter @ruang-tumbuh/db db:migrate` gagal, atau API error kolom tidak ditemukan.

**Solusi**:
1. Pastikan `DATABASE_URL` pakai **pooled connection** Neon (parameter `pooler=true`).
2. Jalankan migrasi dari lokal dengan `DATABASE_URL` production: `pnpm --filter @ruang-tumbuh/db db:migrate`.
3. Kalau sudah ada data production: backup dulu (`pg_dump`), lalu migrasi.
4. Seed admin: `pnpm --filter @ruang-tumbuh/db db:seed` (butuh `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_FULL_NAME` di env).

---

### 14.8 Redis / BullMQ Connection Error

**Gejala**: API start OK tapi worker log `ECONNREFUSED` / `TLS handshake failed` ke Redis.

**Solusi**:
- `REDIS_URL` harus pakai `rediss://` (TLS) untuk Upstash.
- Format: `rediss://default:<password>@<host>:6379`
- Jangan pakai `redis://` (non-TLS) — Upstash menolak koneksi non-TLS.
- Upstash Free tier: max 200 koneksi, 10 MB storage, 10k request/hari — cukup untuk rate limit + email queue.

---


## 16. Riwayat Keputusan Provider

Dokumen ini mencatat **kenapa** setiap provider dipilih/diganti, berdasarkan pengalaman nyata saat deploy (Nov–Des 2026). Bukan spesifikasi ideal, tapi catatan lapangan.

| Layer | Pilihan Awal (v1.0) | Pilihan Final (v1.1) | Alasan Nyata |
|---|---|---|---|
| **Object Storage** | Cloudflare R2 | **Supabase Storage** | R2 butuh kartu kredit untuk diaktifkan. Supabase 1 GB gratis tanpa kartu, S3-compatible, presigned URL OK, CORS `*` default. |
| **Email** | Resend → SMTP (Brevo/Mailpit) | **Brevo HTTP API** | Resend butuh domain diverifikasi. SMTP diblokir Railway (port 25/465/587/2525). Brevo HTTPS API tidak diblokir, 300 email/hari gratis, sender Gmail diverifikasi (tapi rewrite ke brevosend.com → Spam). |
| **Domain** | `.id` + Cloudflare DNS | **`*.vercel.app`** (sementara) | Menunda biaya ~Rp 100k/tahun. Konsekuensi: tidak ada host admin, email lebih Spam. Vercel sufiks acak → rename manual di dashboard. |
| **Worker** | Service terpisah Railway | **Satu container dengan API** | Kredit Railway $5/30 hari. Satu service lebih hemat. `railway.worker.toml` siap untuk split masa depan. |
| **Redis** | Upstash REST only | **Upstash REST + TCP** | Rate limit/analytics pakai REST. BullMQ butuh TCP (`rediss://`). Keduanya dari database Upstash yang sama. |
| **Build Vercel** | `next build` | **`turbo run build --filter=@ruang-tumbuh/web`** | `@ruang-tumbuh/shared` butuh `tsup` build dulu. Turborepo strict env → variabel build wajib di `turbo.json`. |
| **Cookie** | Default | **`rt_session` / `rt_admin`** (HttpOnly, Secure, SameSite=Lax) | Dua host (public + admin) → dua cookie terpisah. Belum pakai `__Host-` prefix (S-06) karena domain `*.vercel.app` tidak memenuhi syarat. |
| **Admin Host** | `admin.domain` | **`admin.localhost` (dummy)** | Tidak bisa buat subdomain di `*.vercel.app`. Guard admin butuh `ADMIN_HOST` & `ADMIN_ORIGIN` beda dari public → pakai dummy. |

### Catatan Teknis Penting

1. **`ADMIN_ORIGIN` dummy**: Di-set ke `https://admin.ruangtumbuh-id.vercel.app` (tidak exist) agar `OriginGuard` tidak pernah menganggap request dari `ruangtumbuh-id.vercel.app` sebagai admin. Kalau sama, admin guard akan tolak request public.

2. **`NEXT_PUBLIC_API_BASE_URL` kosong**: Wajib. Kalau diisi, browser call API langsung → lintas origin → cookie `HttpOnly` tidak tersimpan. Proxy lewat Vercel rewrite (`/api/v1/*` → `API_INTERNAL_URL`) menjaga same-origin.

3. **Turborepo strict env**: Variabel yang dibaca saat **build** (`API_INTERNAL_URL`, `STORAGE_PUBLIC_BASE_URL`, `WEB_URL`, `ADMIN_HOST`) **wajib** di `turbo.json` → `tasks.build.env`. Kalau tidak, `next build` melihat `undefined` → rewrite default ke localhost.

4. **Supabase bucket CORS**: Saat boot, `StorageService.ensureBucketsAndCors()` coba `CreateBucket`/`PutBucketCors` via S3 API. Di Supabase ini gagal (warning `[bucket_create_warn]`) karena bucket sudah dibuat manual via dashboard dan public bucket sudah CORS `*`. **Bukan bug**, abaikan.

5. **Magic bytes verification**: Backend verifikasi file upload via `HEAD` + ambil 16 byte pertama → cocokkan MIME type & magic bytes (PNG: `89 50 4E 47`, JPEG: `FF D8 FF`, PDF: `25 50 44 46`). Mencegah upload file berbahaya yang rename ekstensi.

6. **Email queue after commit**: `EmailProducer` hanya `add` job **setelah** transaksi DB commit (pakai `@Transactional` + `afterCommit` hook). Jangan pernah kirim email di dalam transaksi — kalau rollback, email sudah terkirim.

---

### Checklist Saat Ganti Provider di Masa Depan

| Jika Ganti | Yang Harus Diubah |
|---|---|
| **Storage** (mis. ke R2 kalau sudah punya kartu) | `S3_ENDPOINT`, `S3_PRESIGN_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET_POSTERS`, `S3_BUCKET_LEGAL`, `STORAGE_PUBLIC_BASE_URL` (R2 custom domain), CORS bucket, `turbo.json` (STORAGE_PUBLIC_BASE_URL), `next.config.ts` CSP `img-src` |
| **Email** (mis. ke Resend kalau sudah punya domain) | `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM=noreply@domain-anda`, hapus `BREVO_API_KEY`, `turbo.json` (jika ada env baru), Cloudflare DNS: DKIM/SPF/DMARC Resend |
| **Domain** (beli `.id`) | Cloudflare DNS (3.3), `WEB_ORIGIN`, `WEB_URL`, `ADMIN_ORIGIN`, `ADMIN_HOST` di Railway & Vercel, `COOKIE_NAME_PUBLIC` → `__Host-rt_session` (S-06), CSP `frame-ancestors` untuk admin |
| **Worker terpisah** | Railway new service, `railway.worker.toml`, `JOBS_ENABLED=false` di API service, health check `/health` di worker |

---

## 15. Estimasi Biaya Pasca Free Tier

### 15.1 Skala Kecil (1.000 User Aktif/Bulan)

| Service | Free Limit | Usage | Over Cost |
|---------|------------|-------|-----------|
| Vercel | 100 GB BW | ~10 GB | $0 |
| Railway | 500 hrs | 720 hrs (24/7) | ~$5/bln |
| Neon | 0.5 GB | 200 MB | $0 |
| Upstash | 10 MB / 10k req | 5 MB / 5k req | $0 |
| R2 | 10 GB | 2 GB | $0 |
| Resend | 3.000 email | 800 email | $0 |
| **Total** | | | **~$5/bln** |

### 15.2 Skala Menengah (10.000 User Aktif/Bulan)

| Service | Estimated Cost |
|---------|----------------|
| Vercel Pro | $20/bln (1 TB BW) |
| Railway | $20/bln (dedicated CPU) |
| Neon Scale | $19/bln (2 GB + compute) |
| Upstash | $5/bln (256 MB) |
| R2 | $0 (masih < 10 GB) |
| Resend Pro | $20/bln (50k email) |
| **Total** | **~$84/bln** |

### 15.3 Alternatif Hemat: Oracle Always Free

| Resource | Spec | Cost |
|----------|------|------|
| 2x AMD EPYC | 1/8 OCPU, 1 GB RAM | Free |
| 4x ARM Ampere | 24 GB RAM total | Free |
| Block Volume | 200 GB | Free |
| **Total** | **Self-host semua (Docker Compose)** | **$0/bln** |

> **Trade-off**: Butuh DevOps skill (Nginx, Certbot, Backup, Monitoring, Security hardening)

---

## 📚 Referensi & Link Berguna

### Dokumentasi Provider
- [Vercel Next.js Deployment](https://vercel.com/docs/frameworks/nextjs)
- [Railway Docker Deploy](https://docs.railway.app/deploy/docker)
- [Neon Serverless Postgres](https://neon.tech/docs)
- [Upstash Redis](https://upstash.com/docs/redis)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)
- [Resend Email API](https://resend.com/docs)
- [Cloudflare DNS](https://developers.cloudflare.com/dns/)

### Tools & Testing
- [MXToolbox DNS Check](https://mxtoolbox.com)
- [Mail Tester](https://mail-tester.com)
- [Security Headers](https://securityheaders.com)
- [SSL Labs Test](https://ssllabs.com/ssltest)

### Repo Internal
- `docs/DESIGN_PLAN_ruang-tumbuh.md` — Kontrak API & Fitur
- `docs/BACKEND_ruang-tumbuh.md` — Arsitektur Backend
- `docs/FRONTEND_ruang-tumbuh.md` — Arsitektur Frontend
- `docs/security.md` — 40 Aturan Keamanan (S-01..S-40)
- `docs/task.md` — Task Tracker

---

## 🎯 Quick Start Checklist (Copy-Paste)

```bash
# 1. Domain & DNS
[ ] Beli domain .id
[ ] Setup Cloudflare (nameserver, SSL Full Strict)

# 2. Database
[ ] Buat project Neon
[ ] Copy DATABASE_URL (pooled)
[ ] Run migration: pnpm --filter @ruang-tumbuh/db db:migrate
[ ] Seed admin: pnpm --filter @ruang-tumbuh/db db:seed

# 3. Redis
[ ] Buat database Upstash (TLS ON)
[ ] Copy REDIS_URL (rediss://)

# 4. Storage
[ ] Buat 2 bucket R2 (posters public, docs private)
[ ] Buat API Token R2
[ ] Setup custom domain public bucket

# 5. Email
[ ] Daftar Resend
[ ] Add domain mg.ruangtumbuh.id
[ ] Tambah 4 DNS record ke Cloudflare (DNS Only)
[ ] Verifikasi domain
[ ] Buat API Key Resend

# 6. Frontend (Vercel)
[ ] Import repo → Root: apps/web
[ ] Set 10 env variables (Production + Preview)
[ ] Add domains: ruangtumbuh.id, www, admin

# 7. Backend (Railway)
[ ] Deploy from GitHub → Dockerfile apps/api
[ ] Set 25+ env variables
[ ] Add custom domain api.ruangtumbuh.id
[ ] Deploy worker service (same repo)

# 8. CI/CD
[ ] Tambah 12 GitHub Secrets
[ ] Push ke main → watch Actions

# 9. Verifikasi
[ ] Health check API
[ ] Login student/organizer/admin
[ ] Upload poster
[ ] Kirim email verifikasi → cek inbox
[ ] Security headers check

# 10. Monitoring
[ ] UptimeRobot monitor API health
[ ] Vercel Analytics ON
[ ] Resend weekly digest ON
```

---

**Dokumen ini adalah living document** — update saat ada perubahan provider, fitur baru, atau lesson learned dari production.

**Versi**: 1.0  
**Terakhir Update**: 2026-11-29  
**Maintainer**: Tim Ruang Tumbuh