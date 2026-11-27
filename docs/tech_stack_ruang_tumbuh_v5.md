# TECH STACK V5: Ruang Tumbuh

**Versi:** 5.0 (RP-10)  
**Tanggal:** 29 Oktober 2026  
**Mengacu pada:** PRD V4.0, Tech Stack V4.0, `DESIGN_PLAN_ruang-tumbuh.md` (Shared Contract), `FRONTEND_ruang-tumbuh.md` v1.0, `BACKEND_ruang-tumbuh.md` v1.0, dan `security.md` v1.0.  
**Status:** Terkunci (*Locked for Implementation*).

---

## 1. Ringkasan Arsitektur Monorepo

Ruang Tumbuh menggunakan struktur **Monorepo** berbasis **pnpm Workspaces + Turborepo**:

```text
ruang-tumbuh-davelop/
├── apps/
│   ├── web/                     # Frontend: Next.js 15+ (App Router), Tailwind CSS, shadcn/ui
│   └── api/                     # Backend: NestJS + Fastify (main.ts untuk HTTP, worker.ts untuk BullMQ)
├── packages/
│   ├── shared/                  # Zod schemas, domain enums, status helpers, konstanta bersama
│   ├── db/                      # Drizzle ORM, skema PostgreSQL, migrasi SQL, seeder
│   └── email-templates/         # Template email transaksional BullMQ
└── docker-compose.yml           # Layanan dev: PostgreSQL 16, Redis 7, MinIO, Mailpit
```

### Aturan Batas Paket (*Boundary Rules*)
1. `apps/web` **DILARANG KERAS** mengimpor `packages/db` secara langsung. Semua komunikasi data wajib melalui API HTTP internal atau Server Actions yang memanggil API.
2. `packages/shared` bebas dari dependensi berat (hanya TypeScript dan Zod) agar aman diimpor oleh frontend browser maupun backend Node.js.
3. Seluruh skema validasi form di frontend dan validasi payload di backend wajib merujuk skema Zod di `packages/shared`.

---

## 2. Riwayat Perubahan (Beda Tech Stack V4.0 ke V5.0)

| Komponen | Perubahan dari V4.0 ke V5.0 | Alasan & Rujukan |
|---|---|---|
| **Alur Transaksi Pendaftaran** | Diganti dari model sederhana menjadi **Alur A-15**: status awal `PENDING` pada acara dengan seleksi, status `REJECTED` bersifat final, urutan penguncian deterministik `events` lalu `event_registrations`. | `BACKEND` 6.2, `security.md` `S-12`: Anti-overselling dan pencegahan deadlock. |
| **Alur Registrasi Akun** | Sign up mahasiswa (`A-01`) dan penyelenggara (`A-02`) **tidak lagi otomatis menyisipkan baris pada tabel `organization_verifications`**. Baris verifikasi hanya dibuat saat dokumen legalitas diunggah di `A-21`. | Keputusan `D-16`, `BACKEND` 5.4. |
| **Proses Worker Terpisah** | Backend dibagi menjadi dua entry point dari satu image: `main.ts` (HTTP Fastify) dan `worker.ts` (BullMQ consumer). | Memastikan lonjakan beban war tiket pendaftaran tidak mengganggu antrean pengiriman email. |
| **Sanitasi Markdown** | Penambahan paket `react-markdown` dan `rehype-sanitize` di `apps/web`. | Keputusan `D-12`, `security.md` `S-15`: Perlindungan terhadap serangan XSS tersimpan pada deskripsi acara. |
| **Form Builder Dinamis** | Penambahan paket `@dnd-kit/core` dan `@dnd-kit/sortable` di `apps/web`. | `F-10`: Pengurutan pertanyaan formulir dinamis dengan dukungan drag-and-drop dan aksesibilitas keyboard (tombol Naik/Turun). |
| **Otentikasi & Sesi** | Dua secret JWT terpisah (`JWT_SECRET_PUBLIC` dan `JWT_SECRET_ADMIN`) minimal 32 byte dengan verifikasi status akun mutakhir dari basis data melalui `AccountLoaderService`. | `security.md` `S-02`, `S-31`, `S-35`: Isolasi total hak akses host admin dan host publik. |

---

## 3. Frontend Stack (`apps/web`)

| Kategori | Teknologi | Versi / Spesifikasi | Peran & Alasan |
|---|---|---|---|
| **Framework** | Next.js (App Router) | 15+ (React 19) | Server Components untuk guard otentikasi, ISR untuk katalog acara publik (FCP < 3s). |
| **Styling** | Tailwind CSS + CSS Variables | CSS-first (v4 token) | Mobile-first, pemetaan token warna terkunci dari `UIUX_ruang-tumbuh.md` tanpa nilai hex mentah. |
| **Komponen UI** | shadcn/ui + Radix UI | Standar Radix | Komponen aksesibel (WCAG AA), fokus keyboard, peran ARIA bawaan. |
| **Ikon** | `lucide-react` | 1.5–2px stroke | Menggantikan font icon, kompatibel dengan bundler dan SSR. |
| **State & Data** | TanStack Query | v5 | Cache data di sisi klien, invalidasi query otomatis pasca-mutasi. |
| **Form Handling** | React Hook Form + `@hookform/resolvers/zod` | Standar | Form performan tanpa re-render berlebih, validasi Zod dari `packages/shared`. |
| **PWA** | Serwist | Service Worker | F-19: Dukungan offline fallback dan manifest aplikasi web mobile. |
| **Grafik Analitik** | Recharts | Dimuat dinamis | P-17 (Dasbor Admin): Grafik garis pendaftaran harian + alternatif tabel data. |
| **Tiket QR** | `qrcode` | Dimuat dinamis | P-09: Rendering kode QR tiket di sisi klien (tampilan visual). |
| **Sanitasi Konten** | `react-markdown` + `rehype-sanitize` | Standar | Merender deskripsi acara Markdown tanpa mengizinkan HTML mentah (Anti-XSS). |
| **Drag & Drop** | `@dnd-kit/core` + `@dnd-kit/sortable` | Standar | P-13: Builder form pendaftaran dinamis ramah aksesibilitas. |
| **Font** | `next/font/google` | Plus Jakarta Sans | Font resmi brand Ruang Tumbuh. |

---

## 4. Backend Stack (`apps/api`)

| Kategori | Teknologi | Spesifikasi | Peran & Alasan |
|---|---|---|---|
| **Framework** | NestJS | v11 | Arsitektur modular berbasis controller, service, guard, interceptor, dan filter. |
| **HTTP Adapter** | Fastify | Fastify v5 | Performa tinggi, latensi rendah, `bodyLimit: 256 KB` untuk pencegahan DoS. |
| **ORM & Database** | Drizzle ORM + `pg` | PostgreSQL 16 | Type-safe SQL builder, koneksi pool efisien, kompatibel dengan PgBouncer mode transaksi. |
| **Background Jobs** | BullMQ + Redis | Redis 7 | Antrean email transaksional asynchronous dan pembersihan data berkala. |
| **Otentikasi & Hash** | Argon2id | `memoryCost: 19456`, `timeCost: 2` | Standar OWASP hashing kata sandi modern (`S-01`). |
| **Keamanan HTTP** | `@fastify/helmet` & `@fastify/cookie` | `HttpOnly`, `SameSite=Lax` | Header proteksi web dan manajemen cookie sesi host-only (`__Host-`). |
| **Validasi Input** | Zod (`ZodValidationPipe`) | Strict mode | Validasi ketat seluruh payload JSON, query string, dan route parameter (`422 VALIDATION_FAILED`). |
| **Penyimpanan Objek** | S3-Compatible (MinIO / R2 / AWS S3) | Presigned PUT URL | Unggah poster dan dokumen legalitas langsung dari browser ke bucket (A-22). |
| **Logging** | Pino | JSON terstruktur | Redaksi data sensitif (password, cookie, token) dan pelacakan `requestId`. |

---

## 5. Alur Transaksi Kritis & Konkurensi

### 5.1. Alur Pendaftaran Acara (`A-15`) & Anti-Overselling
Untuk mencegah *overselling* saat rebutan kuota (*war tiket*), transaksi backend wajib mengikuti urutan penguncian deterministik berikut:
1. Mulai transaksi database (`BEGIN`).
2. Kunci baris acara dengan klausa `FOR UPDATE`:
   ```sql
   SELECT id, current_registered, max_quota, status, registration_deadline, requires_selection
   FROM events WHERE id = $1 FOR UPDATE;
   ```
3. Evaluasi ketersediaan:
   - Jika `status <> 'PUBLISHED'` -> lempar `404 EVENT_NOT_FOUND`.
   - Jika `now() > registration_deadline` -> lempar `409 REGISTRATION_CLOSED`.
   - Jika `current_registered >= max_quota` -> lempar `409 QUOTA_FULL`.
4. Periksa apakah mahasiswa sudah pernah mendaftar:
   - Jika berstatus `REJECTED` -> lempar `409 REGISTRATION_REJECTED` (penolakan bersifat final).
   - Jika berstatus `REGISTERED` atau `PENDING` -> lempar `409 ALREADY_REGISTERED`.
   - Jika berstatus `CANCELLED` (daftar ulang) -> perbarui baris yang ada, kosongkan `cancelled_at`.
   - Jika belum ada -> sisipkan baris baru pada `event_registrations`.
5. Tentukan status pendaftaran:
   - Jika `requires_selection = true` -> status `PENDING` (kuota **tidak** bertambah).
   - Jika `requires_selection = false` -> status `REGISTERED` dan naikkan kuota:
     ```sql
     UPDATE events SET current_registered = current_registered + 1 WHERE id = $1;
     ```
6. Selesaikan transaksi (`COMMIT`).
7. **Setelah Commit (`afterCommit` hook):** Enqueue notifikasi email ke BullMQ (`registration-confirmed` atau `registration-submitted`). Dilarang mengirim email di dalam blok transaksi basis data.

---

## 6. Lingkungan Pengembangan Lokal

Layanan lokal diorkestrasi via `docker-compose.yml`:
- **PostgreSQL 16:** Port `5432` (`postgres:postgres@localhost:5432/ruang_tumbuh`).
- **Redis 7:** Port `6379`.
- **MinIO:** Port `9000` (S3 API) dan `9001` (Console Web) dengan inisialisasi bucket otomatis (`ruang-tumbuh-posters` dan `ruang-tumbuh-legal`).
- **Mailpit:** Port `1025` (SMTP) dan `8025` (Web UI peninjau email lokal).

