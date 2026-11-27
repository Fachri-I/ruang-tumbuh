# AGENTS.md — Ruang Tumbuh

Petunjuk komprehensif untuk agen AI (Antigravity, Claude Code, Cursor, Copilot, Codex, dll.) yang bekerja di repositori **Ruang Tumbuh**.

---

## 1. Ringkasan Proyek

**Ruang Tumbuh** adalah platform web terpusat bagi mahasiswa untuk menemukan dan mendaftar kegiatan (seminar, workshop, kepanitiaan) dari organisasi terverifikasi. Penyelenggara mengelola acara, form pendaftaran kustom, dan seleksi peserta. Super Admin memverifikasi legalitas organisasi dan memantau analitik platform.

### Aktor Utama & Batas Akses
- **Student (Mahasiswa):** Registrasi email umum, profil (nama, NIM), katalog acara, pendaftaran (1-klik atau seleksi), e-ticket dengan QR, pembatalan.
- **Organizer (Penyelenggara):** Registrasi email institusi (`@ac.id`), unggah dokumen legalitas (1–5 berkas, maks 5 MB), manajemen acara (draf, terbit, batal), form builder dinamis, seleksi peserta, ekspor pendaftar (CSV/XLSX). Terkunci sampai status `APPROVED`.
- **Super Admin:** Subdomain admin terpisah, verifikasi organisasi dengan pratinjau dokumen identitas aman, analitik platform, rotasi kata sandi.

---

## 2. Sumber Kebenaran Tunggal (*Source of Truth*)

Semua pekerjaan di repositori ini **harus** mengacu pada dokumen di folder `docs/`. **Dilarang keras membuat nama baru** (fitur, endpoint, status enum, kode galat, atau URL rute) di luar *Shared Contract*.

| Dokumen | Deskripsi & Peran |
|---|---|
| [`docs/DESIGN_PLAN_ruang-tumbuh.md`](docs/DESIGN_PLAN_ruang-tumbuh.md) | **Shared Contract Utama**: 22 fitur (`F-01`..`F-22`), 20 halaman (`P-01`..`P-20`), 43 endpoint API (`A-01`..`A-43`), format respons standar, kode error (`3.8.2`), dan keputusan arsitektur (`D-01`..`D-26`). |
| [`docs/task.md`](docs/task.md) | **Pelacak Tugas**: Roadmap 6 minggu, tugas `W<minggu>-<nomor>`, ketergantungan, status, dan *Definition of Done (DoD)*. Selalu rujuk dan perbarui dokumen ini saat menyelesaikan tugas. |
| [`docs/BACKEND_ruang-tumbuh.md`](docs/BACKEND_ruang-tumbuh.md) | Arsitektur backend `apps/api` (NestJS + Fastify), skema database `packages/db` (Drizzle ORM), strategi konkurensi (kuota & locking), worker BullMQ, dan pengujian Testcontainers. |
| [`docs/FRONTEND_ruang-tumbuh.md`](docs/FRONTEND_ruang-tumbuh.md) | Arsitektur frontend `apps/web` (Next.js App Router), middleware, state management (TanStack Query), form dinamis (`@dnd-kit`), dan integrasi PWA. |
| [`docs/UIUX_ruang-tumbuh.md`](docs/UIUX_ruang-tumbuh.md) & [`docs/DESIGN-v2.md`](docs/DESIGN-v2.md) | Design tokens (warna, spasi, tipografi Plus Jakarta Sans), aturan aksesibilitas (WCAG AA), status badge, mikro-kopi, dan spesifikasi 20 mockup halaman. |
| [`docs/security.md`](docs/security.md) | 40 aturan keamanan (`S-01`..`S-40`), 26 model ancaman (`T-01`..`T-26`), matriks IDOR, kebijakan retensi data pribadi (UU PDP), dan checklist rilis. |

---

## 3. Arsitektur Monorepo

Repositori ini menggunakan monorepo berbasis **pnpm workspaces + Turborepo**:

```text
ruang-tumbuh-davelop/
├── apps/
│   ├── web/                     # Next.js 15+ (App Router), Tailwind CSS, shadcn/ui, TanStack Query
│   └── api/                     # NestJS + Fastify (main.ts untuk HTTP, worker.ts untuk BullMQ)
├── packages/
│   ├── shared/                  # Zod schema, enum domain, helper status (deriveDisplayStatus), kontrak API
│   ├── db/                      # Skema Drizzle ORM, migrasi SQL, custom trigger/indeks, seeder
│   └── email-templates/         # Template email notifikasi (transaksional BullMQ)
├── docs/                        # Dokumentasi spesifikasi lengkap
└── docker-compose.yml           # Layanan dev: PostgreSQL 16, Redis 7, MinIO, Mailpit
```

### Aturan Batas Paket (*Boundary Rules*)
1. `apps/web` **TIDAK BOLEH** mengimpor `packages/db` secara langsung. Semua interaksi data harus melalui API HTTP atau Server Actions yang memanggil API internal.
2. `packages/shared` bebas dependensi berat (hanya TypeScript dan Zod) agar dapat diimpor aman oleh `apps/web` dan `apps/api`.
3. Skema validasi form di frontend **wajib** menggunakan Zod schema dari `packages/shared`.

---

## 4. Prinsip Kritis untuk Agen AI (*Golden Rules*)

Setiap agen AI yang menulis kode atau memodifikasi sistem wajib mematuhi aturan baku berikut:

### 4.1. Konsistensi Kontrak API & Tipe Data
- Format respons API **harus selalu** menggunakan amplop standar:
  - Sukses: `{ "data": ... }` atau `{ "data": [...], "meta": { "page": 1, "pageSize": 10, "total": 42 } }`
  - Galat: `{ "error": { "code": "EVENT_NOT_FOUND", "message": "...", "details": [...] } }`
- Kode galat **harus** mengambil dari daftar `DESIGN_PLAN` Bagian 3.8.2 (misal `QUOTA_EXCEEDED`, `UNAUTHORIZED`, `FORBIDDEN_ORGANIZER_NOT_VERIFIED`). Jangan membuat kode galat baru secara sepihak.

### 4.2. Konkurensi & Integritas Kuota (Anti Overselling)
- Pendaftaran acara dengan kuota (`F-13`) menggunakan strategi kunci deterministik:
  1. Kunci baris tabel `events` terlebih dahulu: `SELECT id, current_registered, quota FROM events WHERE id = $1 FOR UPDATE`.
  2. Periksa ketersediaan kuota.
  3. Sisipkan baris pada `event_registrations`.
  4. Perbarui `current_registered` pada `events`.
- **Dilarang** membalik urutan penguncian atau mengunci `event_registrations` sebelum `events` demi mencegah *deadlock*.

### 4.3. Keamanan (*Security by Design*)
- **Otentikasi:** Token JWT disimpan di cookie `HttpOnly`, `Secure`, `SameSite=Lax`. Cookie host publik dan host admin (`admin.domain.tld`) dipisahkan secara ketat.
- **Dua Secret JWT:** `JWT_SECRET_APP` dan `JWT_SECRET_ADMIN` wajib berbeda dan minimal 32 byte (S-31, S-35).
- **Otorisasi & Guard:** Jangan mengandalkan klaim JWT untuk status verifikasi atau perubahan izin. Guard (`VerifiedOrganizerGuard`, `EmailVerifiedGuard`) wajib memvalidasi status mutakhir melalui database (`AccountLoaderService`).
- **Pencegahan IDOR:** Periksa kepemilikan data (`organization_id` atau `student_id`) pada *service layer* di setiap endpoint mutasi/baca data privat.
- **File Upload:** Unggah berkas (poster / dokumen legalitas) dilakukan langsung dari browser ke S3/MinIO via **presigned PUT URL** (`A-22`) dengan tanda tangan `Content-Type` dan `Content-Length`. Backend memvalidasi berkas via `HEAD` dan pemeriksaan *magic bytes*.
- **Sanitasi Konten:** Markdown deskripsi acara wajib disanitasi menggunakan `rehype-sanitize` di frontend dan divalidasi di backend (mencegah XSS).
- **Efek Samping (Email/Job):** Pengiriman email dan *enqueue* BullMQ **hanya boleh dieksekusi setelah transaksi database berhasil commit** (`afterCommit` hook). Jangan pernah mengirim email di dalam blok transaksi DB.

### 4.4. UI & Desain Sistem
- Desain *mobile-first* (resolusi dasar 375px dan 1280px untuk desktop).
- Gunakan token CSS Tailwind yang telah didefinisikan di `UIUX_ruang-tumbuh.md` / `FRONTEND_ruang-tumbuh.md`. **Dilarang menggunakan nilai warna *hex* mentah (hardcoded)** di komponen.
- Gunakan `lucide-react` untuk ikon dan font *Plus Jakarta Sans*.

---

## 5. Alur Kerja & *Definition of Done (DoD)*

Sebelum menandai suatu tugas `Selesai` di `docs/task.md`, pastikan kriteria berikut terpenuhi:

1. **Kesesuaian Kontrak:** Input, output, status kode HTTP, dan perilaku galat sesuai dengan `DESIGN_PLAN_ruang-tumbuh.md` (3.8).
2. **Kepatuhan Keamanan:** Aturan keamanan terkait pada `docs/security.md` (Bagian 4) terpenuhi dan diuji.
3. **Kualitas Kode:** Lolos linting, type-check (`tsc --noEmit`), dan pengujian unit/integrasi tanpa galat.
4. **Preservasi Dokumentasi:** Pertahankan komentar dan struktur dokumen asli. Jika ada penyesuaian keputusan, catat pada *Riwayat Perubahan* dokumen terkait.
5. **Pembaruan Pelacak:** Perbarui status di `docs/task.md` dari `Belum` / `Sedang dikerjakan` menjadi `Selesai`.

---

## 6. Perintah Kerja Penting (CLI Reference)

### Lingkungan & Dependensi
```bash
# Instalasi seluruh dependensi monorepo
pnpm install

# Menjalankan kontainer layanan lokal (Postgres, Redis, MinIO, Mailpit)
docker compose up -d

# Menjalankan seluruh aplikasi dalam mode pengembangan
pnpm dev
```

### Database & Drizzle ORM
```bash
# Generate migrasi dari skema Drizzle
pnpm --filter @ruang-tumbuh/db db:generate

# Jalankan migrasi ke PostgreSQL lokal
pnpm --filter @ruang-tumbuh/db db:migrate

# Seed data awal (admin seed)
pnpm --filter @ruang-tumbuh/db db:seed
```

### Lint, Type Check & Test
```bash
# Type check semua paket
pnpm turbo run typecheck

# Lint seluruh codebase
pnpm turbo run lint

# Menjalankan pengujian (unit, integration Testcontainers)
pnpm turbo run test
```

### Menjalankan Service Tertentu
```bash
# Menjalankan frontend Next.js saja (apps/web)
pnpm --filter web dev

# Menjalankan backend Fastify API (apps/api)
pnpm --filter api dev

# Menjalankan background worker BullMQ (apps/api worker)
pnpm --filter api dev:worker
```

---

## 7. Komunikasi & Bahasa

- Seluruh kode, nama variabel, nama fungsi, tabel, dan kolom basis data menggunakan **Bahasa Inggris** (contoh: `event_registrations`, `current_registered`, `verifyToken`).
- Seluruh dokumentasi spesifikasi, catatan commit, pesan kesalahan user-facing, microcopy antarmuka, dan label status menggunakan **Bahasa Indonesia** sesuai glosarium di `docs/DESIGN_PLAN_ruang-tumbuh.md`.

- seluruh respon untuk saya berikan dalam bahasa indonesia

## RETRUKTUR TAMPILAN
1. Sumber kebenaran (urutan prioritas)
- docs/Stitch-design/*.html: tampilan setiap halaman. Ini hukum, bukan inspirasi.
- docs/Stitch-design/DESIGN.md (jika ada): design tokens (warna, font, spasi, radius, gerak).
- docs/DESIGN-MAP.md: peta halaman ke file desain sumber (lihat bagian 2).
- Skema database (database.md atau bagian skema di BACKEND_*.md): terkunci.
- Kontrak API dan glosarium (DESIGN_PLAN_*.md, BACKEND_*.md).
- task.md: daftar tugas dan urutan kerja.
- security.md: aturan keamanan.
- Untuk design masuk dan daftar jangan ada yang dirubah hingga saya memberikan perintah untuk mengubahnya.

Jika dua sumber bertentangan, ikuti urutan di atas dan laporkan pertentangannya. Jika sebuah file tidak ada, lewati dan laporkan, jangan mengarang isinya. 

2. Peta Desain

docs/DESIGN-MAP.md memasangkan setiap halaman dengan satu file HTML sumber:

| ID | Halaman | Route | File desain sumber | Data/API yang dipakai | Status port |
Sebelum mengerjakan halaman apa pun, cari halaman itu di peta ini.
Halaman yang tidak punya file sumber: berhenti dan tanyakan. Jangan mendesain sendiri.

3. Cara kerja per tugas
Buka task.md, ambil satu tugas dengan status Belum yang dependensinya sudah Selesai.
Ubah statusnya menjadi Sedang dikerjakan.
Baca semua "Sumber" yang tertulis di tugas itu sebelum menulis kode.
Kerjakan hanya tugas itu. Jangan menyentuh halaman atau modul lain.
Isi checklist tugas (bagian 4 dan 5). Jika ada yang tidak terpenuhi, perbaiki dulu.
Ubah status menjadi Review, tulis ringkasan singkat di Riwayat perubahan task.md, lalu berhenti dan lapor.

4. Aturan UI: PORT, bukan desain ulang

File HTML di docs/Stitch-design/ adalah desain statis. Tugasmu mengubahnya menjadi halaman yang sama persis secara visual, tetapi hidup.

Langkah wajib untuk setiap halaman:

Tulis daftar section dari file HTML sumber (nama dan urutan) sebelum menulis kode.
Salin struktur, class, dan gaya dari file sumber ke komponen. Jangan mengarang layout.
Ganti data contoh pada HTML (nama, angka, harga, daftar) dengan data nyata dari API/database.
Hubungkan semua elemen interaktif (lihat bagian 5).

Larangan:

Mengganti warna, font, spasi, radius, atau menambah, menghapus, dan mengurutkan ulang section.
Memakai nilai warna, font, atau spasi yang tidak ada di DESIGN.md atau file sumber.
"Memperbaiki" atau "menyederhanakan" desain.
Menambah library UI atau gerak di luar techstack.md.

Jika kemudahan teknis bertentangan dengan kesesuaian desain, pilih kesesuaian desain, atau berhenti dan tanyakan.

Gerak: ikuti spesifikasi gerak di UIUX_*.md bila ada. Setiap efek wajib punya fallback prefers-reduced-motion.

5. Aturan dinamis: tidak boleh statis

Sebuah halaman dianggap belum selesai jika masih berisi salah satu dari ini:

data contoh yang ditulis langsung di komponen (hardcode), padahal seharusnya berasal dari API/database
tombol, tautan, atau form yang tidak melakukan apa-apa
form tanpa validasi dan tanpa penanganan error
daftar/tabel tanpa state kosong, loading, dan error
halaman terproteksi tanpa pengecekan login/role di sisi klien dan server

Checklist dinamis (isi sebelum status menjadi Review):

[ ] Semua data tampil dari API/database, tidak ada data contoh tersisa
[ ] Setiap tombol dan form terhubung ke aksi nyata (panggilan API, navigasi, atau perubahan state)
[ ] Ada state loading, kosong, dan error sesuai desain
[ ] Validasi form berjalan dan pesan error tampil sesuai desain
[ ] Akses halaman dan endpoint mengikuti role (lihat security.md)

Jika API atau tabel yang dibutuhkan belum ada, jangan mengisi dengan data palsu lalu menandai Selesai. Kerjakan tugas Database/Backend terkait lebih dulu, atau tandai tugas UI sebagai Terblokir dan lapor.

Checklist kesesuaian (isi juga):

[ ] Semua section di file sumber ada, urutannya sama
[ ] Warna, font, radius, dan spasi sesuai file sumber / DESIGN.md
[ ] Tidak ada elemen tambahan yang tidak ada di sumber
[ ] Tampil benar di mobile dan desktop seperti sumber
6. Urutan kerja: database dulu

Fondasi (struktur, tokens) → Database (migrasi, seed) → Backend/API → UI per halaman → Integrasi → Testing dan keamanan.

7. Aturan Database
Skema mengikuti sumber persis. Dilarang menambah, menghapus, atau mengubah tabel, kolom, dan relasi sendiri.
Butuh perubahan skema? Berhenti, jelaskan alasannya, tunggu persetujuan user.
Migrasi harus bisa dijalankan ulang dan seed harus masuk akal untuk menguji tampilan.
8. Aturan umum
Jangan menebak untuk hal yang bisa dibaca dari file.
Jangan mengerjakan di luar task.md.
Jangan menandai tugas Selesai. Hanya user yang mengubah Review menjadi Selesai.
Jangan commit rahasia (token, kunci API, .env).
Satu sesi, satu tugas. Setelah melapor, berhenti.

## Aturan paralel (beberapa agen bekerja bersamaan di worktree terpisah)
- Kerjakan hanya halaman/tugas yang diberikan. Hanya ubah file milik halaman itu.
- DILARANG mengedit file bersama: task.md, CSS/tokens global, file router,
  layout bersama, package.json, skema/migrasi database. Jika perubahan di file
  itu dibutuhkan, berhenti dan tulis di laporan akhir apa yang perlu diubah.
- Jangan mengubah status di task.md. Tulis hasil dan checklist di laporan akhir.
- Jalankan server dev hanya di port yang diberikan user.
- Jangan menjalankan migrasi database kecuali tugasnya memang tugas Database.
