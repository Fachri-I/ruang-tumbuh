# Dokumentasi Deploy Gratis — Ruang Tumbuh

Panduan lengkap deploy **end-to-end gratis** untuk monorepo Ruang Tumbuh (Next.js + NestJS + PostgreSQL + Redis + S3 + Worker + Email).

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

---

## 1. Arsitektur & Topologi

```
┌─────────────────────────────────────────────────────────────────────┐
│                        CLOUDFLARE (DNS + CDN + WAF)                 │
│  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  │
│  │ ruangtumbuh.id   │  │ api.ruangtumbuh.id│  │ admin.ruangtumbuh.id│ │
│  │ (Frontend Web)   │  │ (Backend API)    │  │ (Admin Dashboard) │  │
│  └────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘  │
└───────────┼─────────────────────┼─────────────────────┼────────────┘
            │                     │                     │
    ┌───────┴───────┐     ┌───────┴───────┐     ┌───────┴───────┐
    │   VERCEL      │     │   RAILWAY     │     │   VERCEL      │
    │  (Frontend)   │     │  (API + Worker)│     │  (Admin)      │
    └───────┬───────┘     └───────┬───────┘     └───────┬───────┘
            │                     │                     │
            │     ┌───────────────┼───────────────┐     │
            │     ▼               ▼               ▼     │
            │ ┌────────┐    ┌──────────┐    ┌──────────┐  │
            │ │ NEON   │    │ UPSTASH  │    │  CLOUDFLARE R2 │
            │ │PostgreSQL│  │  Redis   │    │  (S3)    │  │
            │ └────────┘    └──────────┘    └──────────┘  │
            │                                        │
            │                                 ┌────────┴────────┐
            │                                 │    RESEND       │
            │                                 │  (Email API)    │
            │                                 └─────────────────┘
            └────────────────────────────────────────────────────┘
```

### Alur Request

```
User Browser
    │
    ▼
Cloudflare DNS (Proxy ON) ──→ SSL/TLS Termination ──→ WAF Protection
    │
    ├─→ ruangtumbuh.id     ──→ Vercel Edge Network ──→ Next.js App Router
    ├─→ api.ruangtumbuh.id ──→ Railway Load Balancer ──→ NestJS (Fastify)
    └─→ admin.ruangtumbuh.id ──→ Vercel Edge Network ──→ Next.js (Admin Host)
```

### Data Flow

| Flow | Path |
|------|------|
| **Auth Login** | Browser → Vercel → API (Railway) → Neon (users) → Upstash (session) → Cookie HttpOnly |
| **Upload Poster** | Browser → API → Presigned URL → Cloudflare R2 (direct upload) |
| **Email Verifikasi** | API Worker → Upstash Queue → Resend API → User Inbox |
| **Admin Dashboard** | Browser → Vercel (admin host) → API (Railway, x-forwarded-host) → Neon (admins) |

---

## 2. Pilihan Provider Gratis

| Layer | Provider | Free Tier | Keuntungan |
|-------|----------|-----------|------------|
| **Frontend Hosting** | **Vercel Hobby** | 100 GB BW/bln, 10s func | Native Next.js, ISR, Edge, Preview deploy |
| **Backend Hosting** | **Railway** | 500 jam/bln, $5 kredit | Docker native, managed DB/Redis, no sleep |
| **Alternatif Backend** | Render Free | 750 jam/bln | Sleep after 15 min idle |
| **PostgreSQL** | **Neon** | 0.5 GB storage | Serverless, branching, PITR 7 hari |
| **Alternatif DB** | Supabase | 500 MB | Auth built-in, Realtime |
| **Redis** | **Upstash** | 10 MB, 10k req/hari | Serverless, HTTP/REST, BullMQ compatible |
| **Object Storage** | **Cloudflare R2** | 10 GB, **gratis egress** | S3 API, custom domain, no egress fee |
| **Email** | **Resend** | 3.000 email/bln | React Email, DKIM/SPF/DMARC auto |
| **Alternatif Email** | Brevo | 300/hari (9k/bln) | Marketing + transaksional |
| **Domain & DNS** | **Cloudflare** | Gratis | Proxy, WAF, Cache, Analytics |
| **SSL** | Cloudflare/Vercel/Railway | Auto | Let's Encrypt managed |
| **CI/CD** | GitHub Actions | 2.000 min/bln | Matrix build, secrets, environments |
| **Monitoring** | UptimeRobot | 50 monitor | 5 menit interval, multi-channel alert |

> **Catatan**: Kombinasi **Vercel + Railway + Neon + Upstash + R2 + Resend** adalah stack "managed" paling lengkap tanpa perlu kelola VPS.

---

## 3. Persiapan Domain & DNS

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
| CNAME | `api` | `xxx.railway.app` | 🟠 Proxied | Auto |
| CNAME | `admin` | `cname.vercel-dns.com` | 🟠 Proxied | Auto |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@ruangtumbuh.id` | 🔴 DNS Only | Auto |
| TXT | `@` | `v=spf1 include:_spf.resend.com ~all` | 🔴 DNS Only | Auto |
| CNAME | `resend._domainkey` | `xxx.dkim.resend.com` | 🔴 DNS Only | Auto |
| CNAME | `resend1._domainkey` | `xxx.dkim.resend.com` | 🔴 DNS Only | Auto |

> **Penting**: Record email (DKIM/SPF/DMARC) **jangan di-proxy** (cloud icon abu-abu) agar validasi DNS berhasil.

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

## 6. Setup Object Storage (S3-compatible) — Cloudflare R2

### 6.1 Buat Bucket R2

1. Buka [dash.cloudflare.com](https://dash.cloudflare.com) → R2 → **Create Bucket**
2. Buat 2 bucket:
   - `ruang-tumbuh-posters` (public)
   - `ruang-tumbuh-docs` (private)
3. **Public Access**: Enable untuk `posters` → custom domain `pub-xxx.r2.dev`

### 6.2 API Token

1. **My Profile** → **API Tokens** → **Create Token**
2. **Permissions**: Object Read & Write → **Specific buckets** → pilih kedua bucket
3. Copy **Account ID**, **Access Key ID**, **Secret Access Key**

### 6.3 Environment Variables

```env
S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
S3_REGION=auto
S3_ACCESS_KEY_ID=<ACCESS_KEY>
S3_SECRET_ACCESS_KEY=<SECRET_KEY>
S3_BUCKET_POSTERS=ruang-tumbuh-posters
S3_BUCKET_DOCS=ruang-tumbuh-docs
S3_PUBLIC_BASE_URL=https://pub-xxx.r2.dev  # Public bucket domain
```

### 6.4 Presigned URL Flow (Frontend → R2 Direct)

```
1. Frontend request POST /api/v1/upload/presigned
2. API validate → generate presigned PUT URL (5 menit expiry)
3. Frontend PUT file directly to R2 (bypass API bandwidth)
4. API verify via HEAD request → save metadata to DB
```

### 6.5 Limits (Free Tier)

| Limit | Value |
|-------|-------|
| Storage | 10 GB |
| Class A Operations | 1 juta/bln |
| Class B Operations | 10 juta/bln |
| **Egress** | **GRATIS** (unlike AWS S3) |

---

## 7. Setup Email Transaksional — Resend

### 7.1 Buat Akun Resend

1. Buka [resend.com](https://resend.com) → Sign up (GitHub)
2. **Domains** → **Add Domain** → `mg.ruangtumbuh.id` (subdomain recommended)
3. Copy 4 DNS records yang diberikan Resend

### 7.2 Setup DNS di Cloudflare

| Type | Name | Content | Proxy |
|------|------|---------|-------|
| TXT | `@` | `v=spf1 include:_spf.resend.com ~all` | 🔴 DNS Only |
| CNAME | `resend._domainkey` | `xxx.dkim.resend.com` | 🔴 DNS Only |
| CNAME | `resend1._domainkey` | `xxx.dkim.resend.com` | 🔴 DNS Only |
| TXT | `_dmarc` | `v=DMARC1; p=quarantine; rua=mailto:dmarc@ruangtumbuh.id` | 🔴 DNS Only |

> **Tunggu verifikasi** (biasanya 5–30 menit, kadang sampai 24 jam).

### 7.3 API Key

1. **API Keys** → **Create API Key** → Name: `ruang-tumbuh-production`
2. Permission: **Sending access**
3. Copy `re_xxx` → simpan ke env `RESEND_API_KEY`

### 7.4 From Address

```env
EMAIL_FROM=noreply@mg.ruangtumbuh.id
EMAIL_REPLY_TO=support@ruangtumbuh.id
```

### 7.5 Template Email (Sudah Ada di Repo)

```
packages/email-templates/
├── src/
│   ├── verification-email.tsx      # Verifikasi email mahasiswa/organizer
│   ├── password-reset-email.tsx    # Reset password
│   ├── organizer-approved-email.tsx # Organizer disetujui
│   ├── event-confirmation-email.tsx # Konfirmasi pendaftaran
│   └── welcome-email.tsx           # Selamat datang
```

### 7.6 Limits (Free Tier)

| Limit | Value |
|-------|-------|
| Emails/month | 3.000 |
| Contacts | 1.000 |
| Domains | 1 |
| **Credit Card** | **Tidak diperlukan** |

---

## 8. Deploy Frontend (Vercel)

### 8.1 Persiapan Repo

```bash
# Pastikan monorepo structure:
ruang-tumbuh-davelop/
├── apps/web/          # Next.js App Router
├── apps/api/          # NestJS
├── packages/shared/   # Zod schemas
├── packages/db/       # Drizzle ORM
└── packages/email-templates/
```

### 8.2 Import ke Vercel

1. Buka [vercel.com/new](https://vercel.com/new) → Import Git Repository
2. Pilih repo GitHub → **Continue**
3. **Framework Preset**: Next.js (auto-detect)
4. **Root Directory**: `apps/web` ⚠️ **PENTING**
5. **Build Command**: `pnpm install && pnpm --filter web build` (atau default)
6. **Output Directory**: `.next/standalone` (sudah di `next.config.ts`)

### 8.3 Environment Variables (Vercel Dashboard → Settings → Environment Variables)

#### Production

| Name | Value | Environment |
|------|-------|-------------|
| `NEXT_PUBLIC_API_BASE_URL` | `https://api.ruangtumbuh.id` | Production |
| `NEXT_PUBLIC_ADMIN_HOST` | `admin.ruangtumbuh.id` | Production |
| `NEXT_PUBLIC_ADMIN_ORIGIN` | `https://admin.ruangtumbuh.id` | Production |
| `NEXT_PUBLIC_WEB_ORIGIN` | `https://ruangtumbuh.id` | Production |
| `ADMIN_HOST` | `admin.ruangtumbuh.id` | Production |
| `WEB_URL` | `https://ruangtumbuh.id` | Production |
| `API_INTERNAL_URL` | `https://api.ruangtumbuh.id` | Production |
| `COOKIE_NAME_ADMIN` | `rt_admin` | Production |
| `COOKIE_NAME_PUBLIC` | `rt_session` | Production |
| `NODE_ENV` | `production` | Production |

#### Preview (Branch Deploy)

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_API_BASE_URL` | `https://api-staging.ruangtumbuh.id` |
| `NEXT_PUBLIC_ADMIN_HOST` | `admin-staging.ruangtumbuh.id` |
| `NEXT_PUBLIC_ADMIN_ORIGIN` | `https://admin-staging.ruangtumbuh.id` |
| `NEXT_PUBLIC_WEB_ORIGIN` | `https://staging.ruangtumbuh.id` |
| `ADMIN_HOST` | `admin-staging.ruangtumbuh.id` |
| `WEB_URL` | `https://staging.ruangtumbuh.id` |
| `API_INTERNAL_URL` | `https://api-staging.ruangtumbuh.id` |

### 8.4 Domains (Vercel Dashboard → Settings → Domains)

1. **Add** → `ruangtumbuh.id` → **Add**
2. **Add** → `www.ruangtumbuh.id` → **Add** (redirect ke apex)
3. **Add** → `admin.ruangtumbuh.id` → **Add** (untuk admin host)
4. Vercel akan memberikan **CNAME target** → tambah ke Cloudflare DNS

### 8.5 Vercel Config (next.config.ts — Sudah Ada)

```typescript
// apps/web/next.config.ts
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  output: 'standalone',  // Required for Vercel
  turbopack: { root: workspaceRoot },
  rewrites: async () => [{
    source: '/api/:path*',
    destination: `${apiInternalUrl}/api/:path*`,
  }],
  // ... headers, images, webpack config
};
```

### 8.6 Build Optimizations

```json
// apps/web/package.json
{
  "scripts": {
    "build": "next build",
    "start": "node server.js",  // Vercel uses this
    "lint": "next lint"
  }
}
```

---

## 9. Deploy Backend API (Railway)

### 9.1 Persiapan Dockerfile (apps/api/Dockerfile)

```dockerfile
# apps/api/Dockerfile
FROM node:20-alpine AS base
WORKDIR /app
RUN npm i -g pnpm@9

# Install dependencies
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY packages/db/package.json ./packages/db/
COPY packages/email-templates/package.json ./packages/email-templates/
COPY apps/api/package.json ./apps/api/
RUN pnpm install --frozen-lockfile --prod

# Build
FROM base AS builder
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN pnpm --filter @ruang-tumbuh/shared build
RUN pnpm --filter @ruang-tumbuh/db build
RUN pnpm --filter api build

# Production
FROM base AS runner
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/db/dist ./packages/db/dist
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json

WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
```

### 9.2 Deploy ke Railway

1. Buka [railway.app](https://railway.app) → **New Project** → **Deploy from GitHub**
2. Pilih repo → **Deploy Now**
3. Railway akan auto-detect Dockerfile di `apps/api/Dockerfile`
4. **Service Name**: `api`

### 9.3 Environment Variables (Railway Dashboard → Variables)

| Variable | Value | Description |
|----------|-------|-------------|
| `NODE_ENV` | `production` | |
| `PORT` | `3000` | Railway assign otomatis |
| `LOG_LEVEL` | `info` | |
| `DATABASE_URL` | `postgresql://...` | Neon pooled connection |
| `REDIS_URL` | `rediss://...` | Upstash Redis |
| `JWT_SECRET_PUBLIC` | `openssl rand -hex 32` | Min 32 char |
| `JWT_SECRET_ADMIN` | `openssl rand -hex 32` | **Berbeda dari PUBLIC** |
| `COOKIE_NAME_PUBLIC` | `rt_session` | |
| `COOKIE_NAME_ADMIN` | `rt_admin` | |
| `SESSION_TTL_PUBLIC_DAYS` | `7` | |
| `SESSION_TTL_ADMIN_HOURS` | `8` | |
| `WEB_ORIGIN` | `https://ruangtumbuh.id` | CORS |
| `ADMIN_ORIGIN` | `https://admin.ruangtumbuh.id` | CORS |
| `WEB_URL` | `https://ruangtumbuh.id` | |
| `ADMIN_HOST` | `admin.ruangtumbuh.id` | HostGuard |
| `TRUSTED_PROXIES` | `127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12` | Railway IPs |
| `S3_ENDPOINT` | `https://<id>.r2.cloudflarestorage.com` | R2 |
| `S3_REGION` | `auto` | |
| `S3_ACCESS_KEY_ID` | `...` | R2 Token |
| `S3_SECRET_ACCESS_KEY` | `...` | R2 Token |
| `S3_BUCKET_POSTERS` | `ruang-tumbuh-posters` | |
| `S3_BUCKET_DOCS` | `ruang-tumbuh-docs` | |
| `S3_PUBLIC_BASE_URL` | `https://pub-xxx.r2.dev` | Public bucket |
| `RESEND_API_KEY` | `re_...` | Resend |
| `EMAIL_FROM` | `noreply@mg.ruangtumbuh.id` | |
| `JOBS_ENABLED` | `true` | Worker enabled |

### 9.4 Health Check

```typescript
// apps/api/src/common/health/health.controller.ts
@Get('health')
@HttpCode(200)
health() {
  return { status: 'ok', timestamp: new Date().toISOString() };
}
```

Railway akan auto-ping `/api/v1/health` untuk liveness.

### 9.5 Custom Domain (Railway Dashboard → Settings → Domains)

1. **Custom Domain** → `api.ruangtumbuh.id`
2. Railway memberikan CNAME target (contoh: `xxx.railway.app`)
3. Tambah ke Cloudflare DNS: `api` CNAME `xxx.railway.app` → **Proxy ON**

### 9.6 Scaling (Free Tier)

- **500 jam/bulan** gratis
- **Sleep**: Tidak sleep (berbeda Render)
- **RAM**: 512 MB default, bisa naik ke 1 GB
- **CPU**: Shared

---

## 10. Deploy Worker BullMQ

### 10.1 Opsi 1: Same Service (Railway)

```json
// apps/api/package.json
{
  "scripts": {
    "start": "node dist/main.js",
    "start:worker": "node dist/worker.js"
  }
}
```

Di Railway: **Add Service** → **Worker** → Same repo, command: `pnpm --filter api start:worker`

### 10.2 Opsi 2: Separate Service (Recommended)

1. **New Service** di Railway → Same repo
2. **Root Directory**: `apps/api`
3. **Start Command**: `node dist/worker.js`
4. **Environment Variables**: Sama dengan API (shared Redis, DB)

### 10.3 Worker Entry Point (apps/api/src/worker.ts)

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

### 10.4 Queue Processing

```typescript
// apps/api/src/modules/email/email.processor.ts
@Processor('email')
export class EmailProcessor {
  @Process('send-verification')
  async sendVerification(job: Job<VerificationEmailJob>) {
    await this.emailService.sendVerificationEmail(job.data);
  }

  @Process('send-password-reset')
  async sendPasswordReset(job: Job<PasswordResetEmailJob>) {
    await this.emailService.sendPasswordResetEmail(job.data);
  }
}
```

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

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `NEXT_PUBLIC_API_BASE_URL` | ✅ | Base URL API (tanpa /api/v1) | `https://api.ruangtumbuh.id` |
| `NEXT_PUBLIC_ADMIN_HOST` | ✅ | Host admin untuk x-forwarded-host | `admin.ruangtumbuh.id` |
| `NEXT_PUBLIC_ADMIN_ORIGIN` | ✅ | Origin admin untuk CSRF | `https://admin.ruangtumbuh.id` |
| `NEXT_PUBLIC_WEB_ORIGIN` | ✅ | Origin web untuk CSRF | `https://ruangtumbuh.id` |
| `ADMIN_HOST` | ✅ | Host admin (server-side) | `admin.ruangtumbuh.id` |
| `WEB_URL` | ✅ | URL web utama | `https://ruangtumbuh.id` |
| `API_INTERNAL_URL` | ✅ | Internal API URL untuk rewrite | `https://api.ruangtumbuh.id` |
| `COOKIE_NAME_ADMIN` | ✅ | Cookie name admin | `rt_admin` |
| `COOKIE_NAME_PUBLIC` | ✅ | Cookie name public | `rt_session` |
| `NODE_ENV` | ✅ | Environment | `production` |

### 12.2 Backend API (Railway) — `apps/api`

| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `NODE_ENV` | ✅ | Environment | `production` |
| `PORT` | ✅ | Port (Railway assign) | `3000` |
| `LOG_LEVEL` | | Log level | `info` |
| `DATABASE_URL` | ✅ | Neon PostgreSQL | `postgresql://...` |
| `REDIS_URL` | ✅ | Upstash Redis | `rediss://...` |
| `JWT_SECRET_PUBLIC` | ✅ | JWT secret public (32+ char) | `xxx` |
| `JWT_SECRET_ADMIN` | ✅ | JWT secret admin (32+ char, berbeda) | `yyy` |
| `COOKIE_NAME_PUBLIC` | ✅ | Cookie public | `rt_session` |
| `COOKIE_NAME_ADMIN` | ✅ | Cookie admin | `rt_admin` |
| `SESSION_TTL_PUBLIC_DAYS` | | Cookie TTL public | `7` |
| `SESSION_TTL_ADMIN_HOURS` | | Cookie TTL admin | `8` |
| `WEB_ORIGIN` | ✅ | CORS origin web | `https://ruangtumbuh.id` |
| `ADMIN_ORIGIN` | ✅ | CORS origin admin | `https://admin.ruangtumbuh.id` |
| `WEB_URL` | ✅ | Web URL | `https://ruangtumbuh.id` |
| `ADMIN_HOST` | ✅ | Admin host untuk HostGuard | `admin.ruangtumbuh.id` |
| `TRUSTED_PROXIES` | ✅ | Trusted proxy CIDR | `127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12` |
| `S3_ENDPOINT` | ✅ | R2 S3 endpoint | `https://<id>.r2.cloudflarestorage.com` |
| `S3_REGION` | ✅ | R2 region | `auto` |
| `S3_ACCESS_KEY_ID` | ✅ | R2 access key | `xxx` |
| `S3_SECRET_ACCESS_KEY` | ✅ | R2 secret key | `yyy` |
| `S3_BUCKET_POSTERS` | ✅ | Bucket poster | `ruang-tumbuh-posters` |
| `S3_BUCKET_DOCS` | ✅ | Bucket dokumen | `ruang-tumbuh-docs` |
| `S3_PUBLIC_BASE_URL` | ✅ | Public bucket URL | `https://pub-xxx.r2.dev` |
| `RESEND_API_KEY` | ✅ | Resend API key | `re_xxx` |
| `EMAIL_FROM` | ✅ | From email address | `noreply@mg.ruangtumbuh.id` |
| `JOBS_ENABLED` | ✅ | Enable BullMQ worker | `true` |

### 12.3 Database Seeding — `packages/db`

| Variable | Required | Description |
|----------|----------|-------------|
| `SEED_ADMIN_EMAIL` | ✅ | Super admin email |
| `SEED_ADMIN_PASSWORD` | ✅ | Super admin password (min 8 char) |
| `SEED_ADMIN_NAME` | | Super admin name |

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

### 14.1 API Returns 404 on Admin Routes

**Gejala**: `GET /api/v1/admin/auth/me` → 404

**Penyebab**: `x-forwarded-host` tidak terbaca oleh HostGuard

**Solusi**:
1. Cek `TRUSTED_PROXIES` di Railway env → tambahkan CIDR Railway (`10.0.0.0/8,172.16.0.0/12`)
2. Cek Cloudflare Proxy **ON** untuk `api` subdomain
3. Cek `ADMIN_HOST` env sama persis dengan host request (`admin.ruangtumbuh.id`)

### 14.2 CORS Error di Browser

**Gejala**: `blocked by CORS policy`

**Penyebab**: `Origin` header tidak match `WEB_ORIGIN`/`ADMIN_ORIGIN`

**Solusi**:
1. Pastikan `WEB_ORIGIN=https://ruangtumbuh.id` (tanpa trailing slash)
2. Pastikan `ADMIN_ORIGIN=https://admin.ruangtumbuh.id`
3. Cek `Origin` header dikirim oleh frontend (`client.ts` sudah handle)

### 14.3 Cookie Tidak Tersimpan

**Gejala**: Login sukses tapi redirect kembali ke login

**Penyebab**: Cookie `Secure`/`SameSite`/`Domain` mismatch

**Solusi**:
1. Pastikan `COOKIE_NAME_ADMIN`/`PUBLIC` sama di frontend & backend
2. Pastikan `Domain=.ruangtumbuh.id` di `session.service.ts`
3. Pastikan `SameSite=Lax` (bukan `Strict` untuk cross-subdomain)

### 14.4 Email Masuk Spam

**Gejala**: Email verifikasi tidak sampai inbox

**Penyebab**: DKIM/SPF/DMARC tidak valid

**Solusi**:
1. Cek di [mxtoolbox.com](https://mxtoolbox.com) → `ruangtumbuh.id`
2. Pastikan 4 record Resend sudah di Cloudflare (DNS Only, bukan Proxied)
3. Tunggu propagasi DNS (max 24 jam)
4. Test kirim ke [mail-tester.com](https://mail-tester.com)

### 14.5 Upload File Gagal (Presigned URL)

**Gejala**: PUT ke R2 return 403

**Penyebab**: Token R2 salah scope / bucket private

**Solusi**:
1. Cek R2 API Token permission: **Object Read & Write** pada bucket `posters`
2. Cek `S3_PUBLIC_BASE_URL` benar (custom domain public bucket)
3. Cek expiry presigned URL (default 5 menit, jangan terlalu pendek)

### 14.6 Database Migration Gagal di CI/CD

**Gejala**: `pnpm db:migrate` timeout / connection refused

**Penyebab**: Neon cold start / connection limit

**Solusi**:
1. Tambah `pooler=true` di `DATABASE_URL` GitHub Actions
2. Tambah retry logic di workflow
3. Gunakan `DATABASE_URL_UNPOOLED` untuk migrasi (direct connection)

### 14.7 Worker Tidak Memproses Job

**Gejala**: Email tidak terkirim, job stuck di `waiting`

**Penyebab**: Worker tidak jalan / Redis connection gagal

**Solusi**:
1. Cek Railway worker service logs
2. Cek `REDIS_URL` sama di API & Worker
3. Cek `JOBS_ENABLED=true` di env
4. Cek BullMQ dashboard (kalau pakai `@bull-board`)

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