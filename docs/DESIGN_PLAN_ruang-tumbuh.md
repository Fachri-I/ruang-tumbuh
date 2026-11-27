# DESIGN PLAN: Ruang Tumbuh

**Versi:** 0.10 (RP-10)
**Tanggal:** 28 Oktober 2026
**Sumber:** PRD V4.0, PDM V4.0, Tech Stack V4.0 (26 Okt 2026), desain Stitch (dikoreksi di `KOREKSI_STITCH_ruang-tumbuh.md`)
**Status fase:** Fase 0 sampai 5 selesai. Keputusan D-10 sampai D-20 final; D-21 sampai D-26 disetujui 5 November 2026. Fase 6 sedang dikerjakan: keputusan K-1 sampai K-6 sudah dicatat, penutupan temuan konsistensi ada di Bagian 4.1, matriks keterlacakan (3.9) menyusul.

Dokumen ini adalah **Shared Contract**: satu sumber untuk nama fitur, halaman, istilah, dan design tokens. File `UIUX`, `FRONTEND`, dan `BACKEND` merujuk ke sini dan tidak boleh menamai ulang hal yang sama.

---

## 1. Ringkasan proyek

Ruang Tumbuh adalah web terpusat bagi mahasiswa untuk menemukan dan mendaftar kegiatan (seminar, workshop, kepanitiaan) dari organisasi terverifikasi. Penyelenggara mengelola acara, form pendaftaran, dan seleksi (opsional) sendiri. Super Admin memverifikasi organisasi dan memantau pertumbuhan platform.

**Stack:** TypeScript, pnpm + Turborepo, Next.js (App Router) + Tailwind + shadcn/ui, NestJS (Fastify), PostgreSQL, Drizzle ORM, Zod (shared), Redis + BullMQ, S3-compatible storage, email via Resend/Nodemailer.

## 2. Daftar file dan urutan kerja

| File | Fungsi | Status |
|---|---|---|
| `DESIGN_PLAN_ruang-tumbuh.md` | Induk: Shared Contract, matriks, hasil pengecekan | Bagian 1 sampai 6 terisi, termasuk 3.8 Kontrak API (Fase 3) |
| `KOREKSI_STITCH_ruang-tumbuh.md` | Hasil pemeriksaan desain Stitch terhadap PRD | Selesai |
| `UIUX_ruang-tumbuh.md` | Tokens, komponen, per halaman, alur, aksesibilitas | Selesai (Fase 2), revisi 1.1 di Fase 4 |
| `mockups/` | 20 halaman, 4 halaman sistem, `styles.css` | Selesai (Fase 2) |
| `FRONTEND_ruang-tumbuh.md` | Rencana frontend | Selesai (Fase 4, RP-08) |
| `BACKEND_ruang-tumbuh.md` | Rencana backend dan skema | Selesai (Fase 4, RP-09) |
| `security.md`, `task.md` | Keamanan (40 aturan, 26 ancaman, retensi, risiko diterima) dan pelacak tugas (89 tugas, 6 minggu) | Selesai (Fase 5, RP-10), menunggu persetujuan |

Urutan: UI/UX, kontrak API, Frontend dan Backend paralel, integrasi, pengujian. Posisi sekarang: kontrak API, Frontend, Backend, `security.md`, dan `task.md` selesai, berikutnya Fase 6 (matriks keterlacakan dan pengecekan konsistensi).

---

## 3. Shared Contract

### 3.1. Daftar fitur (terkunci)

| ID | Fitur | Prioritas | Role |
|---|---|---|---|
| F-01 | Sign up mahasiswa (email biasa) | Must | Student |
| F-02 | Sign up penyelenggara (email institusi, validasi domain `@ac.id` di API) | Must | Organizer |
| F-03 | Verifikasi email dan kirim ulang tautan | Must | Student, Organizer |
| F-04 | Login dan logout mahasiswa dan penyelenggara (JWT di HttpOnly cookie) | Must | Student, Organizer |
| F-05 | Lupa dan reset password, serta ubah kata sandi saat login. Kebijakan: minimal 8 karakter, huruf besar, angka, karakter khusus | Must | Student, Organizer |
| F-06 | Pengajuan verifikasi organizer: unggah banyak berkas (maks 5, 5 MB per berkas), lihat status dan catatan, unggah ulang saat `NEED_MORE_DOCS` | Must | Organizer |
| F-07 | Review verifikasi oleh admin: lihat berkas, setujui, tolak, minta dokumen tambahan (catatan wajib untuk dua yang terakhir) | Must | Super Admin |
| F-08 | Kelola acara: buat draf, unggah poster, edit, terbitkan, hapus draf (milik sendiri saja) | Must | Organizer |
| F-09 | Pembatalan acara dengan alasan wajib, email ke pendaftar aktif | Must | Organizer |
| F-10 | Form pendaftaran dinamis (builder dan renderer) | Must | Organizer, Student |
| F-11 | Daftar pendaftar dan ekspor CSV/Excel | Must | Organizer |
| F-12 | Katalog dan detail acara (daftar saja, urut terbaru) | Must | Publik, Student |
| F-13 | Pendaftaran acara: 1-klik tanpa seleksi, atau pengajuan dengan seleksi. Kuota aman (`FOR UPDATE`) | Must | Student |
| F-14 | Batalkan pendaftaran dan daftar ulang (tidak berlaku setelah ditolak) | Must | Student |
| F-15 | Dasbor mahasiswa: riwayat pendaftaran dan e-ticket | Must | Student |
| F-16 | Edit profil mahasiswa (nama dan NIM) | Should | Student |
| F-17 | Notifikasi email lewat antrean | Must | Semua |
| F-18 | Dasbor analitik admin (pendaftaran akun harian mahasiswa dan penyelenggara) | Should | Super Admin |
| F-19 | PWA dan tampilan mobile-first | Should | Semua |
| F-20 | Login Super Admin di subdomain terpisah | Must | Super Admin |
| F-21 | Seleksi pendaftar opsional per acara: terima atau tolak (catatan opsional), email hasil | Must | Organizer, Student |
| F-22 | Dasbor penyelenggara dan profil penyelenggara (lihat identitas, ubah kata sandi) | Should | Organizer |

### 3.2. Peta halaman (terkunci)

| ID | Halaman | Host | Route | Fitur | Mockup |
|---|---|---|---|---|---|
| P-01 | Katalog | publik | `/` | F-12 | `p01-katalog.html` |
| P-02 | Detail acara dan pendaftaran | publik | `/events/[id]` | F-12, F-13, F-10 | `p02-detail-acara.html` |
| P-03 | Sign up (2 tab) | publik | `/signup` | F-01, F-02 | `p03-signup.html` |
| P-04 | Login | publik | `/login` | F-04 | `p04-login.html` |
| P-05 | Verifikasi email | publik | `/verify-email` | F-03 | `p05-verifikasi-email.html` |
| P-06 | Lupa password | publik | `/forgot-password` | F-05 | `p06-lupa-password.html` |
| P-07 | Reset password | publik | `/reset-password` | F-05 | `p07-reset-password.html` |
| P-08 | Pendaftaran saya | publik | `/student/registrations` | F-14, F-15 | `p08-riwayat.html` |
| P-09 | E-ticket | publik | `/student/registrations/[id]` | F-15 | `p09-eticket.html` |
| P-10 | Profil mahasiswa | publik | `/student/profile` | F-16, F-05 | `p10-profil-mahasiswa.html` |
| P-11 | Status verifikasi dan unggah dokumen | publik | `/organizer/verification` | F-06 | `p11-verifikasi-organizer.html` |
| P-12 | Acara saya | publik | `/organizer/events` | F-08, F-09 | `p12-acara-saya.html` |
| P-13 | Buat/edit acara (termasuk form builder) | publik | `/organizer/events/new`, `/organizer/events/[id]/edit` | F-08, F-10 | `p13-buat-acara.html` |
| P-14 | Pendaftar acara, seleksi, dan ekspor | publik | `/organizer/events/[id]/registrations` | F-11, F-21 | `p14-pendaftar.html` |
| P-15 | Antrean verifikasi | admin | `/verifications` | F-07 | `p15-antrean-verifikasi.html` |
| P-16 | Review verifikasi | admin | `/verifications/[id]` | F-07 | `p16-review-verifikasi.html` |
| P-17 | Dasbor analitik | admin | `/` | F-18 | `p17-dasbor-admin.html` |
| P-18 | Login admin | admin | `/login` | F-20 | `p18-login-admin.html` |
| P-19 | Dasbor penyelenggara | publik | `/organizer` | F-22 | `p19-dasbor-penyelenggara.html` |
| P-20 | Profil penyelenggara | publik | `/organizer/profile` | F-22, F-05 | `p20-profil-penyelenggara.html` |

Halaman sistem (tanpa ID P-xx, tetap didesain): 404, 403, error (500), pemeliharaan. Route group di `apps/web`: `(public)`, `(auth)`, `(student)`, `(organizer)`, `(admin)`. Group `(admin)` hanya dilayani pada host admin.

### 3.3. Glosarium dan penamaan

| Istilah (UI, Indonesia) | Nama kode (Inggris) | Catatan |
|---|---|---|
| Mahasiswa | `student` / tabel `students` | Role `STUDENT` |
| Penyelenggara, organisasi | `organizer` (peran), `organization` (entitas) / tabel `organizations` | Role `ORGANIZER`. Penyelenggara terverifikasi = `verification_status = 'APPROVED'` |
| Super Admin | `admin` / tabel `admins` | Role `SUPER_ADMIN`. Tidak ada sign up publik |
| Acara, kegiatan | `event` / tabel `events` | Di UI dipakai "acara". Judul halaman publik memakai "kegiatan". |
| Pendaftaran | `registration` / tabel `event_registrations` | |
| Pendaftar | `registrant` | Mahasiswa pada daftar pendaftar suatu acara |
| Pengajuan verifikasi | `organization_verification` | Satu pengajuan memiliki banyak berkas |
| Berkas verifikasi | `organization_verification_document` | Satu baris per berkas |
| Seleksi | `requires_selection` | Opsional per acara |
| Kategori | `event.category` | Label saja: `SEMINAR`, `WORKSHOP`, `KEPANITIAAN`, `LAINNYA`. `[PERLU KONFIRMASI]` daftar final |
| Batas pendaftaran | `registration_deadline` | |
| Kuota | `max_quota`, `current_registered` | `current_registered` hanya menghitung status yang memakai kuota |

**Konvensi:** route dan file Next.js `kebab-case`; komponen React `PascalCase`; tabel dan kolom `snake_case` jamak untuk tabel; endpoint `kebab-case`; ENUM `UPPER_SNAKE_CASE`; token CSS `--color-*`, `--space-*`, `--radius-*`, `--shadow-*`, `--text-*`.

### 3.4. Status dan label

| Objek | Nilai di database | Label di UI |
|---|---|---|
| Status acara | `DRAFT`, `PUBLISHED`, `CANCELLED` | Draf, Dibuka, Dibatalkan. Label turunan (tanpa enum baru): **Dibuka** (`PUBLISHED`, belum lewat batas, kuota tersisa), **Kuota Penuh** (`PUBLISHED`, kuota habis), **Pendaftaran Ditutup** (`PUBLISHED`, lewat `registration_deadline`), **Selesai** (lewat `event_date`) |
| Status pendaftaran | `PENDING`, `REGISTERED`, `REJECTED`, `ATTENDED`, `CANCELLED` | Menunggu seleksi, Terdaftar (tanpa seleksi) atau Diterima (dengan seleksi), Ditolak, (tidak dipakai di MVP), Dibatalkan |
| Status verifikasi | `PENDING`, `APPROVED`, `REJECTED`, `NEED_MORE_DOCS` | Menunggu verifikasi, Terverifikasi, Ditolak, Perlu dokumen tambahan. Tanpa baris pengajuan: "Belum mengunggah dokumen" |

Status yang memakai kuota: `REGISTERED` dan `ATTENDED`. `PENDING` tidak memakai kuota. `REJECTED` bersifat final (tidak dapat mendaftar lagi pada acara yang sama).

### 3.5. Aturan perilaku lintas halaman

1. Mahasiswa yang emailnya belum terverifikasi dapat login, tetapi tidak dapat mendaftar acara.
2. Penyelenggara belum `APPROVED` hanya melihat P-11 dan P-20. Rute lain dialihkan ke P-11. `[PERLU KONFIRMASI]` apakah P-20 (ubah kata sandi) boleh diakses.
3. Hanya acara `DRAFT` yang dapat dihapus. Acara `PUBLISHED` dibatalkan dengan alasan wajib.
4. Pilihan seleksi dikunci begitu acara terbit. Kuota tidak boleh di bawah `current_registered`.
5. Katalog hanya menampilkan acara `PUBLISHED` yang batas pendaftarannya belum lewat, diurutkan terbaru. Tidak ada pencarian dan filter. `[PERLU KONFIRMASI]` "terbaru" diukur dari `created_at` atau kolom baru `published_at` (usulan: tambah `published_at`).
6. Pesan login, lupa password, dan kirim ulang verifikasi tidak membocorkan apakah email terdaftar.
7. Login admin hanya di host admin. Rute `/admin/*` di host publik mengembalikan 404.

### 3.6. Perubahan yang harus diteruskan ke PDM dan Tech Stack

1. `events.category` (ENUM `event_category`), `events.location VARCHAR(255) NOT NULL`, `events.requires_selection BOOLEAN NOT NULL DEFAULT false`, `[usulan]` `events.published_at TIMESTAMPTZ`.
2. `registration_status` menjadi `PENDING`, `REGISTERED`, `REJECTED`, `ATTENDED`, `CANCELLED`. Tambah `event_registrations.decision_note TEXT`, `decided_at TIMESTAMPTZ`.
3. Tabel baru `organization_verification_documents` (`id`, `verification_id`, `document_key`, `original_filename`, `mime_type`, `size_bytes`, `created_at`). Hapus `organization_verifications.document_key`.
4. Tabel token verifikasi email dan token reset password. Mekanisme pencabutan sesi setelah reset (`password_changed_at` atau versi token).
5. `events.poster_url` menjadi object key (`poster_key`).
6. Tech Stack: baris sign up tidak menyisipkan `organization_verifications`. Pendaftaran dengan seleksi: Terima mengunci baris acara (`FOR UPDATE`) dan memeriksa kuota.
7. **(Fase 3)** `password_changed_at TIMESTAMPTZ NULL` pada `students`, `organizations`, `admins` untuk pencabutan sesi (D-13).
8. **(Fase 3)** Draf parsial (D-10): `events.category`, `location`, `description`, `event_date`, `registration_deadline`, `max_quota` menjadi `NULL`-able, dengan CHECK `status = 'DRAFT' OR (semua kolom itu NOT NULL)`. CHECK tanggal dan kuota yang ada hanya berlaku bila kolomnya terisi.
9. **(Fase 3)** Bentuk `dynamic_form_schema` pada PDM (contoh hanya `field`, `type`, `required`) diperluas: `field`, `label`, `type`, `required`, `options` (lihat 3.8.3). `dynamic_form_responses` berkunci `field`.
10. **(Fase 3)** Tabel token (detail kolom diputuskan di `BACKEND`): `email_verification_tokens` dan `password_reset_tokens`, masing-masing menyimpan `account_type`, `account_id`, `token_hash` (SHA-256), `expires_at`, `used_at`, `created_at`.
11. **(Fase 3)** Tech Stack: contoh transaksi pendaftaran diganti alur A-15 (status `PENDING` pada acara seleksi, `REJECTED` final, urutan kunci `events` lalu `event_registrations`). Tambahkan alur Terima/Tolak (A-32, A-33) dan pembatalan acara (A-29, tanpa mengubah baris pendaftaran).
12. **(Fase 3)** Tech Stack `middleware.ts`: `verification_status` tidak ada di JWT (dibaca dari DB), sehingga pengalihan penyelenggara belum `APPROVED` ke P-11 dilakukan di layout `(organizer)` lewat `GET /auth/me`, bukan di `middleware.ts`. `middleware.ts` cukup memeriksa `account_type` dan host.
13. **(Fase 3)** `events.description` disimpan sebagai Markdown tanpa HTML mentah (D-12).
14. **(Fase 5)** Bila D-21 disetujui: `organization_verification_documents.purged_at TIMESTAMPTZ NULL` (objek berkas dihapus sesuai retensi, baris dan metadata tetap). A-40 menjawab `404` untuk berkas terhapus, A-20 dan A-39 menandai berkas `purged`. Masuk PDM V5.
15. **(Fase 5)** Bila D-22 disetujui: job `scrub-form-responses` mengosongkan `event_registrations.dynamic_form_responses` menjadi `{}` 365 hari setelah `events.event_date`. Tidak ada perubahan skema.

### 3.7. Design tokens (terkunci)

Nilai lengkap, tabel, dan blok CSS ada di `UIUX_ruang-tumbuh.md` bagian 3 dan di `mockups/styles.css`. Frontend wajib memakai nama token yang sama.

### 3.8. Kontrak API (Fase 3)

Sumber tunggal bagi `FRONTEND` dan `BACKEND`. Bentuknya REST (sesuai Tech Stack: NestJS + Fastify, validasi Zod dari `packages/shared`). Jika ada beda antara bagian ini dan file lain, bagian ini yang benar. Item bertanda `[PERLU KONFIRMASI]` memakai nilai default yang tertulis sampai user memutuskan lain (daftar di Bagian 5 dan 3.8.7).

#### 3.8.1. Konvensi umum

| Hal | Aturan |
|---|---|
| Base URL | `/api/v1`. Web dan API satu *site* (proxy `/api`), sesuai Tech Stack Bagian 4 (CSRF). |
| Host | Host publik melayani semua endpoint **kecuali** `/admin/*`. Host admin (`admin.<domain>`) hanya melayani `/admin/*` dan `/health`. `/admin/*` di host publik dan endpoint publik di host admin menjawab `404 NOT_FOUND` (aturan 3.5 nomor 7). |
| Format | JSON UTF-8. Nama field JSON `camelCase`. Nama tabel dan kolom DB tetap `snake_case` (pemetaan oleh service). ENUM `UPPER_SNAKE_CASE`. |
| ID | UUID string. |
| Waktu | ISO 8601 UTC dengan `Z` (contoh `2026-11-14T06:00:00.000Z`). Penampilan WIB/WITA/WIT dilakukan Frontend. Pengecualian: agregasi harian admin memakai tanggal WIB (A-42). |
| Autentikasi | JWT di cookie `HttpOnly; Secure; SameSite=Lax; Path=/` tanpa atribut `Domain`. Nama cookie: `__Host-rt_session` (mahasiswa dan penyelenggara) dan `__Host-rt_admin` (admin, hanya di host admin). Klaim: `sub`, `account_type` (`STUDENT`/`ORGANIZER`/`ADMIN`), `role` (`STUDENT`/`ORGANIZER`/`SUPER_ADMIN`), `iat`, `exp`. Role tidak pernah dibaca dari body. |
| Masa sesi | Publik 7 hari, admin 8 jam, tanpa refresh token. `[PERLU KONFIRMASI]` D-13 |
| Pencabutan sesi | Tabel `students`, `organizations`, `admins` mendapat kolom `password_changed_at`. Guard menolak JWT dengan `iat` lebih lama dari `password_changed_at` (`401 UNAUTHENTICATED`). Guard membaca baris akun dari DB pada tiap request terproteksi (juga untuk `deleted_at`, `email_verified_at`, `verification_status`). `[PERLU KONFIRMASI]` D-13 |
| Perlindungan CSRF | Semua method selain GET/HEAD memeriksa header `Origin` terhadap allowlist (origin web dan origin admin). Origin tidak cocok: `403 FORBIDDEN`. |
| Sukses | `{ "data": <objek atau array>, "meta": { ... }? }`. Tanpa isi: `204`. |
| Error | `{ "error": { "code": "STRING", "message": "Bahasa Indonesia, aman ditampilkan", "details": [ { "field": "email", "code": "EMAIL_TAKEN", "message": "..." } ]?, "requestId": "uuid" } }`. `details` hanya untuk `422`. Pesan error tidak membocorkan detail internal. |
| Paginasi | Offset: `?page=1&pageSize=12`. `meta`: `{ "page", "pageSize", "totalItems", "totalPages" }`. Default dan batas `pageSize` tertulis per endpoint. Nilai di luar batas: `422`. |
| Hitungan tab | Endpoint daftar yang punya tab menambah `meta.counts` (objek jumlah per tab, tidak terpengaruh filter tab aktif). |
| Kode sukses | `200` baca dan aksi, `201` membuat sumber daya, `202` diterima tanpa membocorkan hasil (lupa password, kirim ulang), `204` tanpa isi. |
| Validasi | Zod di `packages/shared`, dipakai sama oleh Frontend. Field tak dikenal ditolak (`strict`). String di-*trim*. Email dinormalisasi `trim` lalu huruf kecil. |
| Kebijakan password | 8 sampai 128 karakter, minimal satu huruf besar, satu angka, satu karakter khusus (F-05). Argon2id. |
| Idempotensi | Tidak memakai `Idempotency-Key` di MVP. Pengaman ganda ada di `UNIQUE (event_id, student_id)` dan indeks unik parsial `PENDING`. |
| Kunci transaksi | Urutan kunci selalu **baris `events` dulu**, baru baris `event_registrations`. Mencegah *deadlock* antara daftar, batal, dan terima. |
| Kepemilikan | Sumber daya penyelenggara lain, atau mahasiswa lain, dijawab `404 NOT_FOUND` (bukan 403) agar ID tidak dapat dienumerasi. `[PERLU KONFIRMASI]` D-14 |
| Dokumentasi | OpenAPI dibangkitkan dari skema Zod, dimatikan di production. |

**Status turunan (dihitung server, tidak ada enum DB baru).**

`displayStatus` acara, dievaluasi berurutan, yang pertama cocok dipakai:

| Urutan | Syarat | `displayStatus` | Label UI |
|---|---|---|---|
| 1 | `status = CANCELLED` | `CANCELLED` | Dibatalkan |
| 2 | `status = DRAFT` | `DRAFT` | Draf |
| 3 | `now >= eventDate` | `ENDED` | Selesai |
| 4 | `now >= registrationDeadline` | `REGISTRATION_CLOSED` | Pendaftaran Ditutup |
| 5 | `currentRegistered >= maxQuota` | `QUOTA_FULL` | Kuota Penuh |
| 6 | lainnya | `OPEN` | Dibuka |

`verificationState` organisasi: `NOT_SUBMITTED` (belum ada baris `organization_verifications`), atau salah satu `PENDING`, `NEED_MORE_DOCS`, `REJECTED`, `APPROVED` (dari `organizations.verification_status`). `NOT_SUBMITTED` hanya ada di API dan UI, bukan nilai enum DB.

Tab daftar acara penyelenggara (P-12), parameter `tab`: `draft` (DRAFT), `open` (`OPEN` dan `QUOTA_FULL`), `closed` (`REGISTRATION_CLOSED`), `ended` (`ENDED`), `cancelled` (`CANCELLED`). Tanpa `tab` berarti Semua.

**Pembatasan laju (rate limit).** Angka awal, dikunci final di `security.md`. Kunci hitung: IP, ditambah email atau akun bila ada. Pelanggaran: `429 RATE_LIMITED` dengan header `Retry-After` (detik).

| Endpoint | Batas awal |
|---|---|
| A-05 login | 5 percobaan gagal per 10 menit per email, dan 20 per 10 menit per IP |
| A-35 login admin | 5 percobaan gagal per 15 menit per email, dan 10 per 15 menit per IP |
| A-01, A-02 sign up | 5 per jam per IP |
| A-04 kirim ulang verifikasi | 1 per 60 detik dan 5 per jam per email |
| A-08 lupa password | 3 per jam per email dan 10 per jam per IP |
| A-03, A-09 token | 10 per 10 menit per IP |
| A-10 ubah password | 5 per 10 menit per akun |
| A-15 daftar acara | 10 per menit per akun |
| A-22 presign | 20 per 10 menit per akun |
| A-40 pratinjau berkas | 30 per 10 menit per admin |
| A-34 ekspor | 5 per menit per akun |
| Lainnya | 120 per menit per akun, 300 per menit per IP |

#### 3.8.2. Kode error

| HTTP | `code` | Arti |
|---|---|---|
| 400 | `BAD_REQUEST` | JSON rusak atau parameter tidak terbaca |
| 401 | `UNAUTHENTICATED` | Belum login, sesi berakhir, atau dicabut |
| 401 | `INVALID_CREDENTIALS` | Email atau kata sandi salah (pesan sama untuk email tidak terdaftar, akun dihapus, dan kredensial admin di login publik) |
| 400 | `TOKEN_INVALID_OR_EXPIRED` | Token verifikasi email atau reset password tidak valid, kedaluwarsa, atau sudah dipakai (tidak dibedakan) |
| 403 | `FORBIDDEN` | Jenis akun atau role tidak berhak, atau `Origin` tidak diizinkan |
| 403 | `EMAIL_NOT_VERIFIED` | Aksi memerlukan email terverifikasi |
| 403 | `ORGANIZER_NOT_APPROVED` | Aksi memerlukan `verification_status = APPROVED` |
| 404 | `NOT_FOUND` | Tidak ada, bukan milik pemanggil, atau tidak boleh diketahui |
| 409 | `EMAIL_TAKEN` | Email sudah dipakai di salah satu dari tiga tabel akun |
| 409 | `ALREADY_REGISTERED` | Pendaftaran aktif (`PENDING`, `REGISTERED`, `ATTENDED`) sudah ada |
| 409 | `REGISTRATION_REJECTED` | Pendaftar pernah ditolak, tidak dapat mendaftar lagi |
| 409 | `REGISTRATION_CLOSED` | Lewat `registrationDeadline` |
| 409 | `QUOTA_FULL` | Kuota habis (daftar, daftar ulang, atau Terima) |
| 409 | `EVENT_CANCELLED` | Acara sudah dibatalkan |
| 409 | `EVENT_ENDED` | Acara sudah lewat `eventDate` |
| 409 | `EVENT_NOT_EDITABLE` | Acara `CANCELLED` atau `ENDED` tidak dapat diubah atau dibatalkan |
| 409 | `EVENT_NOT_DELETABLE` | Hanya `DRAFT` yang dapat dihapus |
| 409 | `FIELD_LOCKED` | Mengubah `requiresSelection` pada acara `PUBLISHED` |
| 409 | `FORM_LOCKED` | Mengubah `dynamicFormSchema` pada acara `PUBLISHED` yang sudah punya pendaftaran (D-11, opsi A, disetujui) |
| 409 | `QUOTA_BELOW_REGISTERED` | `maxQuota` lebih kecil dari `currentRegistered` |
| 409 | `SELECTION_NOT_ENABLED` | Terima atau Tolak pada acara tanpa seleksi |
| 409 | `REGISTRATION_NOT_PENDING` | Terima atau Tolak pada pendaftaran yang bukan `PENDING` |
| 409 | `REGISTRATION_NOT_CANCELLABLE` | Batal pada status selain `PENDING`/`REGISTERED`, atau acara sudah dibatalkan atau selesai |
| 409 | `VERIFICATION_ALREADY_PENDING` | Sudah ada pengajuan `PENDING` |
| 409 | `VERIFICATION_NOT_RESUBMITTABLE` | Unggah ulang hanya untuk `NOT_SUBMITTED` dan `NEED_MORE_DOCS` (`REJECTED` dan `APPROVED` ditolak) |
| 409 | `VERIFICATION_ALREADY_DECIDED` | Pengajuan sudah diputuskan (admin lain lebih dulu) |
| 422 | `VALIDATION_FAILED` | Input tidak valid. `details[]` memuat `field` dan `code`. Kode detail: `required`, `too_small`, `too_big`, `invalid_format`, `invalid_enum`, `unrecognized_key`, `PASSWORD_POLICY`, `PASSWORD_MISMATCH`, `CURRENT_PASSWORD_INCORRECT`, `EMAIL_DOMAIN_NOT_ALLOWED`, `FILE_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE`, `FILE_NOT_UPLOADED`, `DEADLINE_AFTER_EVENT`, `DATE_IN_PAST`, `EVENT_INCOMPLETE`, `FORM_SCHEMA_INVALID`, `ANSWER_INVALID`, `NOTES_REQUIRED` |
| 429 | `RATE_LIMITED` | Lihat tabel laju |
| 500 | `INTERNAL_ERROR` | Galat server, hanya `requestId` yang dibagikan |
| 503 | `SERVICE_UNAVAILABLE` | Mode pemeliharaan atau dependensi mati |

Frontend memetakan `403 ORGANIZER_NOT_APPROVED` ke pengalihan ke P-11, `403 EMAIL_NOT_VERIFIED` ke banner verifikasi, `401 UNAUTHENTICATED` ke P-04 dengan pesan "sesi berakhir".

#### 3.8.3. Objek bersama

**`Account`** (A-05, A-07, A-37)
```json
{
  "id": "uuid",
  "accountType": "STUDENT",
  "role": "STUDENT",
  "email": "nabila.r@gmail.com",
  "displayName": "Nabila Rahma",
  "emailVerified": true,
  "verificationState": null,
  "homePath": "/student/registrations"
}
```
`verificationState` hanya terisi untuk `ORGANIZER`. `homePath` mengikuti alur UI/UX Bagian 6: mahasiswa `/student/registrations`, penyelenggara `APPROVED` `/organizer`, penyelenggara lainnya `/organizer/verification`, admin `/`.

**`DynamicFormField`** (elemen `dynamicFormSchema`, maksimal 10)
```json
{ "field": "motivasi", "label": "Alasan mengikuti", "type": "textarea", "required": true, "options": null }
```
| Atribut | Aturan |
|---|---|
| `field` | Kunci mesin, unik per acara, `^[a-z][a-z0-9_]{0,39}$`. Dibuat otomatis dari `label` oleh builder. Menjadi kunci pada `dynamicFormResponses`. |
| `label` | 1 sampai 120 karakter |
| `type` | `text` (maks 255), `textarea` (maks 2000), `number` (angka hingga, bukan string), `dropdown` (nilai harus salah satu `options`), `checkbox` (boolean; bila `required` harus `true`) |
| `options` | Hanya `dropdown`: 2 sampai 20 item, tiap 1 sampai 80 karakter, unik. Selain itu `null`. |
| `required` | boolean |

`dynamicFormResponses`: objek `{ "<field>": string | number | boolean | null }`. Field `required` wajib ada dan tidak kosong. Field tidak wajib boleh dihilangkan atau `null`. Kunci yang tidak ada di skema ditolak (`422`, kode `ANSWER_INVALID`).

**`EventSummary`** (katalog, daftar acara, tertanam di pendaftaran)
```json
{
  "id": "uuid",
  "title": "Seminar Karier: Jalur Beasiswa Luar Negeri",
  "category": "SEMINAR",
  "posterUrl": "https://cdn.example/posters/<orgId>/<uuid>.jpg",
  "location": "Aula Kampus 3 UIN Walisongo",
  "eventDate": "2026-11-15T03:00:00.000Z",
  "registrationDeadline": "2026-11-13T16:59:00.000Z",
  "maxQuota": 150,
  "currentRegistered": 88,
  "requiresSelection": false,
  "status": "PUBLISHED",
  "displayStatus": "OPEN",
  "organizer": { "id": "uuid", "name": "HMJ Ekonomi Syariah UIN Walisongo" }
}
```
`posterUrl` diturunkan dari `poster_key` (CDN atau bucket publik). `null` bila tidak ada poster (Frontend memakai gradien kategori).

**`EventDetail`** = `EventSummary` ditambah `description` (Markdown, lihat A-25), `dynamicFormSchema` (array `DynamicFormField`, atau `[]`), `cancellationReason` (hanya bila `CANCELLED`), `publishedAt`.

**`OrganizerEvent`** = `EventDetail` ditambah `posterKey`, `pendingCount`, `hasRegistrations` (boolean, `true` bila ada baris pendaftaran berstatus apa pun; dipakai Frontend untuk mengunci builder form, D-11), `createdAt`, `updatedAt`. Field yang masih kosong pada draf bernilai `null` (lihat D-10).

**`StudentRegistration`**
```json
{
  "id": "uuid",
  "status": "REGISTERED",
  "registrationDate": "2026-10-27T05:12:00.000Z",
  "cancelledAt": null,
  "decidedAt": null,
  "decisionNote": null,
  "dynamicFormResponses": { "motivasi": "Ingin belajar." },
  "event": { "...": "EventSummary ditambah cancellationReason" }
}
```
Label UI untuk `REGISTERED` ditentukan Frontend dari `event.requiresSelection`: "Terdaftar" bila `false`, "Diterima" bila `true`.

**`Registrant`** (sisi penyelenggara)
```json
{
  "id": "uuid",
  "status": "PENDING",
  "registrationDate": "2026-10-25T08:10:00.000Z",
  "cancelledAt": null,
  "decidedAt": null,
  "decisionNote": null,
  "dynamicFormResponses": { "alasan": "Ingin belajar mengelola acara kampus." },
  "student": { "fullName": "Nabila Rahma", "email": "nabila.r@gmail.com", "nim": "2206012345" }
}
```

**`VerificationSubmission`**
```json
{
  "id": "uuid",
  "status": "PENDING",
  "notes": null,
  "createdAt": "2026-10-27T02:20:00.000Z",
  "reviewedAt": null,
  "documents": [
    { "id": "uuid", "originalFilename": "sk-kepengurusan.pdf", "mimeType": "application/pdf", "sizeBytes": 482113, "createdAt": "2026-10-27T02:20:00.000Z" }
  ]
}
```
Objek ini tidak pernah memuat `document_key` maupun URL berkas.

#### 3.8.4. Daftar endpoint

Legenda akses: **Publik** tanpa login. **S** mahasiswa login. **S✓** mahasiswa dengan email terverifikasi. **O** penyelenggara login (status apa pun). **O✓** penyelenggara `APPROVED` (`VerifiedOrganizerGuard`, status dibaca dari DB). **A** Super Admin (host admin).

| ID | Method dan path | Akses | Fitur | Halaman |
|---|---|---|---|---|
| A-01 | `POST /auth/signup/student` | Publik | F-01, F-03 | P-03 |
| A-02 | `POST /auth/signup/organizer` | Publik | F-02, F-03 | P-03 |
| A-03 | `POST /auth/verify-email` | Publik | F-03 | P-05 |
| A-04 | `POST /auth/resend-verification` | Publik | F-03 | P-05, banner P-08/P-10/P-11 |
| A-05 | `POST /auth/login` | Publik | F-04 | P-04 |
| A-06 | `POST /auth/logout` | S, O | F-04 | P-10, P-20 |
| A-07 | `GET /auth/me` | S, O | F-04, F-19 | semua halaman terproteksi |
| A-08 | `POST /auth/forgot-password` | Publik | F-05 | P-06 |
| A-09 | `POST /auth/reset-password` | Publik | F-05 | P-07 |
| A-10 | `POST /auth/change-password` | S, O | F-05 | P-10, P-20 |
| A-11 | `GET /events` | Publik | F-12 | P-01 |
| A-12 | `GET /events/:eventId` | Publik | F-12, F-10 | P-02 |
| A-13 | `GET /student/profile` | S | F-16 | P-10 |
| A-14 | `PATCH /student/profile` | S | F-16 | P-10 |
| A-15 | `POST /events/:eventId/registrations` | S✓ | F-13, F-10, F-14 | P-02, P-08 |
| A-16 | `GET /student/registrations` | S | F-15, F-14 | P-08, P-02 |
| A-17 | `GET /student/registrations/:registrationId` | S | F-15 | P-09 |
| A-18 | `POST /student/registrations/:registrationId/cancel` | S | F-14 | P-08, P-02 |
| A-19 | `GET /organizer/profile` | O | F-22 | P-20 |
| A-20 | `GET /organizer/verification` | O | F-06 | P-11 |
| A-21 | `POST /organizer/verification` | O (email terverifikasi) | F-06 | P-11 |
| A-22 | `POST /organizer/uploads/presign` | O (poster: O✓) | F-06, F-08 | P-11, P-13 |
| A-23 | `GET /organizer/dashboard` | O✓ | F-22 | P-19 |
| A-24 | `GET /organizer/events` | O✓ | F-08 | P-12 |
| A-25 | `POST /organizer/events` | O✓ | F-08, F-10 | P-13 |
| A-26 | `GET /organizer/events/:eventId` | O✓ | F-08 | P-13, P-14 |
| A-27 | `PATCH /organizer/events/:eventId` | O✓ | F-08, F-10 | P-13 |
| A-28 | `POST /organizer/events/:eventId/publish` | O✓ | F-08 | P-13, P-12 |
| A-29 | `POST /organizer/events/:eventId/cancel` | O✓ | F-09 | P-12 |
| A-30 | `DELETE /organizer/events/:eventId` | O✓ | F-08 | P-12 |
| A-31 | `GET /organizer/events/:eventId/registrations` | O✓ | F-11, F-21 | P-14 |
| A-32 | `POST /organizer/events/:eventId/registrations/:registrationId/accept` | O✓ | F-21 | P-14 |
| A-33 | `POST /organizer/events/:eventId/registrations/:registrationId/reject` | O✓ | F-21 | P-14 |
| A-34 | `GET /organizer/events/:eventId/registrations/export` | O✓ | F-11 | P-14 |
| A-35 | `POST /admin/auth/login` | Publik (host admin) | F-20 | P-18 |
| A-36 | `POST /admin/auth/logout` | A | F-20 | semua halaman admin |
| A-37 | `GET /admin/auth/me` | A | F-20 | semua halaman admin |
| A-38 | `GET /admin/verifications` | A | F-07 | P-15 |
| A-39 | `GET /admin/verifications/:verificationId` | A | F-07 | P-16 |
| A-40 | `POST /admin/verifications/:verificationId/documents/:documentId/preview-url` | A | F-07 | P-16 |
| A-41 | `POST /admin/verifications/:verificationId/decision` | A | F-07, F-17 | P-16 |
| A-42 | `GET /admin/analytics/daily-signups` | A | F-18 | P-17 |
| A-43 | `GET /health` | Publik | (operasional, tanpa fitur) | tanpa halaman |

F-17 (email lewat antrean) tidak punya endpoint sendiri. Pemicunya ada di A-01, A-02, A-04, A-08, A-15, A-29, A-32, A-33, A-41 (rincian di 3.8.6). F-19 (PWA) tidak punya endpoint khusus.

#### 3.8.5. Detail endpoint

Setiap endpoint mengikuti konvensi 3.8.1 dan kode error 3.8.2. Bagian "Error" hanya menyebut kode **khusus** endpoint itu. Error umum (`401`, `403 FORBIDDEN`, `422`, `429`, `500`) berlaku di semua endpoint terproteksi dan tidak diulang.

##### Auth dan akun

**A-01 `POST /auth/signup/student`** (F-01, F-03, P-03). Akses publik.

Request:
```json
{ "fullName": "Nabila Rahma", "email": "nabila.r@gmail.com", "nim": "2206012345", "password": "Tumbuh#2026" }
```
`fullName` 1 sampai 255. `email` format valid, maks 255. `nim` opsional, 1 sampai 50 (kosong disimpan `null`). `password` sesuai kebijakan. Konfirmasi kata sandi hanya divalidasi di Frontend (skema Zod bersama punya varian dengan `passwordConfirm` untuk form).

`201`:
```json
{ "data": { "email": "nabila.r@gmail.com", "accountType": "STUDENT", "emailVerificationSent": true } }
```
Tidak ada cookie sesi. Frontend menuju P-05 ("periksa email").

Error: `409 EMAIL_TAKEN` (detail `email`).

Aturan: satu transaksi dengan `pg_advisory_xact_lock(hashtext(lower(email)))`, cek `lower(email)` di `students`, `organizations`, `admins`, lalu insert ke `students`. Setelah commit: buat token verifikasi dan antrekan email. Pesan "email sudah terdaftar" sengaja eksplisit (kebutuhan UX P-03), dibatasi rate limit sign up.

**A-02 `POST /auth/signup/organizer`** (F-02, F-03, P-03). Akses publik.

Request:
```json
{ "name": "HIMTI UIN Walisongo", "email": "himti@walisongo.ac.id", "password": "Tumbuh#2026" }
```
`name` 1 sampai 255.

`201`:
```json
{ "data": { "email": "himti@walisongo.ac.id", "accountType": "ORGANIZER", "emailVerificationSent": true } }
```
Error: `409 EMAIL_TAKEN`, `422` detail `EMAIL_DOMAIN_NOT_ALLOWED` pada `email`.

Aturan domain: domain `ac.id` dan subdomainnya (contoh `walisongo.ac.id`, `students.undip.ac.id`) lolos validasi otomatis. Domain penyedia email gratis (daftar blokir di `packages/shared/constants`: gmail, yahoo, outlook, hotmail, icloud, proton, dan sejenisnya) ditolak. Domain lain **lolos** dan keabsahannya ditentukan verifikasi dokumen manual (PRD 5.5). `[PERLU KONFIRMASI]` D-17 (daftar blokir dan domain pendidikan resmi lain seperti `sch.id`). Insert ke `organizations` dengan `verification_status = PENDING`. **Tidak** menyisipkan `organization_verifications` (keputusan RP-01: baris dibuat saat unggah, A-21). Selebihnya sama seperti A-01.

**A-03 `POST /auth/verify-email`** (F-03, P-05). Akses publik.

Request: `{ "token": "string (43 karakter base64url)" }`

`200`:
```json
{ "data": { "accountType": "ORGANIZER", "verified": true } }
```
Error: `400 TOKEN_INVALID_OR_EXPIRED`.

Aturan: token acak 32 byte, disimpan hanya sebagai hash SHA-256, berlaku 24 jam, sekali pakai, token baru membatalkan token lama. Mengisi `email_verified_at` di tabel sesuai jenis akun. Verifikasi untuk akun yang sudah terverifikasi tetap dijawab `200` bila token sah. Tidak membuat sesi. Frontend: mahasiswa ke P-04, penyelenggara ke P-04 dengan tujuan `/organizer/verification` (atau langsung ke sana bila sudah login).

**A-04 `POST /auth/resend-verification`** (F-03, P-05 dan banner). Akses publik.

Request: `{ "email": "nabila.r@gmail.com" }`

`202`:
```json
{ "data": { "message": "Jika alamat itu terdaftar dan belum terverifikasi, kami telah mengirim tautan baru." } }
```
Respons identik untuk email tidak terdaftar, sudah terverifikasi, atau terdaftar (aturan 3.5 nomor 6). Email hanya dikirim bila akun ada dan belum terverifikasi. Jeda 60 detik per email, pelanggaran: `429` dengan `Retry-After` (Frontend memakai untuk hitung mundur). Banner dasbor memanggil endpoint ini dengan email dari `GET /auth/me`.

**A-05 `POST /auth/login`** (F-04, P-04). Akses publik.

Request: `{ "email": "nabila.r@gmail.com", "password": "..." }`

`200` + `Set-Cookie: __Host-rt_session=<jwt>`:
```json
{ "data": { "account": { "...Account": "..." } } }
```
Error: `401 INVALID_CREDENTIALS` (pesan "Email atau kata sandi salah"), `429 RATE_LIMITED` (pesan "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.").

Aturan: server menentukan jenis akun dari email dengan memeriksa **hanya** `students` dan `organizations` (tidak pernah `admins`). Akun `deleted_at` tidak dapat login. Hash dibandingkan juga untuk email tidak ditemukan (hash tiruan) agar waktu respons seragam. Login diizinkan walau email belum terverifikasi (3.5 nomor 1) dan walau penyelenggara belum `APPROVED`. Frontend memakai `account.homePath` untuk pengalihan.

**A-06 `POST /auth/logout`** (F-04). Akses S atau O.

`204` + `Set-Cookie` penghapusan `__Host-rt_session`. Idempotent: tanpa cookie pun `204`. Tidak ada daftar sesi di server (JWT stateless), pencabutan ada di `password_changed_at`.

**A-07 `GET /auth/me`** (F-04, F-19). Akses S atau O.

`200`: `{ "data": <Account> }`. Dipakai Frontend untuk header, route guard di layout (status verifikasi penyelenggara dibaca dari DB, tidak ada di JWT), dan banner verifikasi email. `401` bila tidak login.

**A-08 `POST /auth/forgot-password`** (F-05, P-06). Akses publik.

Request: `{ "email": "nabila.r@gmail.com" }`

`202`:
```json
{ "data": { "message": "Jika alamat itu terdaftar, kami telah mengirim tautan pengaturan ulang." } }
```
Respons dan waktu respons sama untuk email terdaftar atau tidak. Hanya `students` dan `organizations`; email admin diperlakukan sebagai tidak terdaftar. Token acak 32 byte, hash disimpan, berlaku 1 jam, sekali pakai, token lama dibatalkan. Error khusus: `422` hanya untuk format email.

**A-09 `POST /auth/reset-password`** (F-05, P-07). Akses publik.

Request: `{ "token": "string", "newPassword": "Baru#2026" }`

`200`: `{ "data": { "reset": true } }`. Error: `400 TOKEN_INVALID_OR_EXPIRED`, `422` detail `PASSWORD_POLICY`.

Aturan: dalam satu transaksi ubah `password_hash`, isi `password_changed_at = now()`, tandai token terpakai. Semua sesi lama berhenti berlaku (UI P-07 menyebutnya). Tidak membuat sesi baru: pengguna menuju P-04. Antrekan email pemberitahuan "kata sandi diubah" `[usulan, bukan di PRD]`.

**A-10 `POST /auth/change-password`** (F-05, P-10 dan P-20). Akses S atau O (penyelenggara status apa pun, lihat D-20).

Request: `{ "currentPassword": "Lama#2026", "newPassword": "Baru#2026" }`

`200` + `Set-Cookie` sesi baru (agar sesi ini tidak ikut dicabut):
```json
{ "data": { "changed": true } }
```
Error: `422` detail `CURRENT_PASSWORD_INCORRECT` (field `currentPassword`) atau `PASSWORD_POLICY`. Kata sandi baru tidak boleh sama dengan yang lama (`PASSWORD_POLICY`). Isi `password_changed_at`, sesi lain berhenti berlaku. Laju 5 per 10 menit per akun.

##### Katalog dan detail

**A-11 `GET /events`** (F-12, P-01). Akses publik, dapat di-cache (ISR dan Redis).

Query: `page` (default 1), `pageSize` (default 12, maks 24). **Tanpa** pencarian dan filter (keputusan terkunci).

`200`:
```json
{ "data": [ { "...EventSummary": "..." } ], "meta": { "page": 1, "pageSize": 12, "totalItems": 27, "totalPages": 3 } }
```
Aturan: hanya `status = PUBLISHED`, `deleted_at IS NULL`, `registration_deadline > now()`. Urut `published_at DESC`, lalu `id` sebagai pemecah seri (3.5 nomor 5, `[PERLU KONFIRMASI]` `published_at`; bila ditolak, ganti `created_at`). Acara `QUOTA_FULL` tetap tampil. Mendukung `ETag`. Cache dibatalkan saat acara terbit, berubah, atau batal.

**A-12 `GET /events/:eventId`** (F-12, F-10, P-02). Akses publik.

`200`: `{ "data": <EventDetail> }`.

Aturan: terlihat untuk `PUBLISHED` (termasuk yang sudah ditutup atau selesai) dan `CANCELLED` (memuat `cancellationReason`, UI P-02 menampilkannya). `DRAFT`, acara terhapus, dan ID tidak dikenal: `404 NOT_FOUND`. Penyelenggara melihat drafnya lewat A-26, bukan di sini. Deskripsi dikembalikan sebagai Markdown aman (lihat A-25). Data personal pemanggil (status pendaftaran) **tidak** ada di respons ini agar dapat di-cache; Frontend memanggil A-16 dengan `eventId`.

##### Mahasiswa

**A-13 `GET /student/profile`** (F-16, P-10). Akses S.

`200`:
```json
{ "data": { "id": "uuid", "email": "nabila.r@gmail.com", "fullName": "Nabila Rahma", "nim": "2206012345", "emailVerifiedAt": "2026-10-25T08:00:00.000Z", "createdAt": "2026-10-25T07:50:00.000Z" } }
```

**A-14 `PATCH /student/profile`** (F-16, P-10). Akses S.

Request (sebagian atau semua): `{ "fullName": "Nabila Rahma Putri", "nim": "2206012345" }`. `nim: null` atau string kosong menghapus NIM. `email` tidak dapat diubah (field itu ditolak `unrecognized_key`).

`200`: `{ "data": <profil seperti A-13> }`. Error: `422` (nama kosong, UI P-10 "nama kosong").

##### Pendaftaran mahasiswa

**A-15 `POST /events/:eventId/registrations`** (F-13, F-14, F-10, P-02). Akses S✓ (mahasiswa dengan email terverifikasi).

Request: `{ "dynamicFormResponses": { "motivasi": "Ingin belajar." } }` (opsional bila acara tanpa form; wajib sesuai skema bila ada).

`201`:
```json
{ "data": { "id": "uuid", "status": "REGISTERED", "registrationDate": "2026-10-28T03:00:00.000Z", "event": { "...": "..." } } }
```
Bentuk lengkap `StudentRegistration`. `status` adalah `REGISTERED` (tanpa seleksi) atau `PENDING` (dengan seleksi).

Error: `403 EMAIL_NOT_VERIFIED`, `404 NOT_FOUND` (acara `DRAFT`, terhapus, atau tidak ada), `409 EVENT_CANCELLED`, `409 REGISTRATION_CLOSED`, `409 QUOTA_FULL`, `409 ALREADY_REGISTERED`, `409 REGISTRATION_REJECTED`, `422` detail `ANSWER_INVALID` (field `dynamicFormResponses.<field>`).

Urutan evaluasi galat (final): `EMAIL_NOT_VERIFIED`, lalu acara (`404`, `EVENT_CANCELLED`, `REGISTRATION_CLOSED`), lalu pendaftaran yang ada (`ALREADY_REGISTERED`, `REGISTRATION_REJECTED`), lalu `QUOTA_FULL`, lalu validasi form (`422`). Penjelasan lengkap di `BACKEND` 6.2.

Transaksi (menyempurnakan contoh Tech Stack):
1. `SELECT ... FOR UPDATE` pada baris `events` (kunci pertama).
2. Validasi: `status = PUBLISHED`, `now < registration_deadline`, bukan `CANCELLED`. Tidak `ENDED` (tercakup `REGISTRATION_CLOSED` karena `deadline <= event_date`).
3. Validasi `dynamicFormResponses` terhadap `dynamic_form_schema` (Zod dinamis, kunci asing dibuang jadi galat).
4. Cek baris `(event_id, student_id)`:
   - `PENDING`, `REGISTERED`, `ATTENDED`: `409 ALREADY_REGISTERED`.
   - `REJECTED`: `409 REGISTRATION_REJECTED` (final).
   - `CANCELLED`: pulihkan baris yang sama (`cancelled_at = NULL`, `registration_date = now()`, `dynamic_form_responses` diganti, `decision_note` dan `decided_at` dikosongkan), **bukan** insert baru.
   - tidak ada: insert.
5. Tanpa seleksi: cek `current_registered < max_quota` (`QUOTA_FULL`), status `REGISTERED`, `current_registered + 1`.
   Dengan seleksi: status `PENDING`, kuota tidak berubah. Bila kuota sudah penuh (`current_registered >= max_quota`), ditolak `QUOTA_FULL` karena tidak ada kursi untuk diterima. `[PERLU KONFIRMASI]` D-15.
6. Setelah commit, antrekan email: tanpa seleksi "pendaftaran berhasil", dengan seleksi "pendaftaran diterima sistem, menunggu seleksi" (F-17).

Daftar ulang (F-14) memakai endpoint yang sama dan syarat yang sama (pendaftaran masih dibuka, kuota tersedia).

**A-16 `GET /student/registrations`** (F-15, F-14, P-08, P-02). Akses S.

Query: `status` (`PENDING`, `REGISTERED`, `REJECTED`, `CANCELLED`; `REGISTERED` mencakup `ATTENDED`; kosong = semua), `eventId` (UUID, untuk mengambil pendaftaran pada satu acara di P-02), `page` (1), `pageSize` (default 20, maks 50). Urut `registration_date DESC`.

`200`:
```json
{
  "data": [ { "...StudentRegistration": "..." } ],
  "meta": { "page": 1, "pageSize": 20, "totalItems": 4, "totalPages": 1,
            "counts": { "all": 4, "PENDING": 1, "REGISTERED": 1, "REJECTED": 1, "CANCELLED": 1 } }
}
```
Hanya milik pemanggil. Acara yang dibatalkan penyelenggara tetap muncul; `event.status = CANCELLED` dan `event.cancellationReason` dipakai UI untuk state "acara dibatalkan".

**A-17 `GET /student/registrations/:registrationId`** (F-15, P-09). Akses S.

`200`:
```json
{
  "data": {
    "...StudentRegistration": "...",
    "student": { "fullName": "Nabila Rahma", "nim": "2206012345" },
    "ticket": { "code": "RT-3F2A91BC04D7", "available": true }
  }
}
```
`ticket` selalu ada. `available = true` hanya untuk `REGISTERED` dan `ATTENDED` pada acara bukan `CANCELLED`. Selain itu `available = false` dan `code = null` (Frontend menampilkan state "menunggu seleksi", "dibatalkan atau ditolak", "acara dibatalkan"). `code` = `RT-` + 12 karakter heksadesimal huruf besar pertama dari `id` (diturunkan, tidak disimpan, tampilan saja). QR dirender Frontend dari `code`. QR bukan alat check-in (di luar cakupan MVP). Pendaftaran milik mahasiswa lain: `404`.

**A-18 `POST /student/registrations/:registrationId/cancel`** (F-14, P-08, P-02). Akses S.

Tanpa body. `200`: `{ "data": <StudentRegistration dengan status CANCELLED> }`.

Error: `404 NOT_FOUND`, `409 REGISTRATION_NOT_CANCELLABLE`.

Aturan: hanya dari `PENDING` atau `REGISTERED`, dan hanya bila acara `PUBLISHED` serta belum `ENDED`. Transaksi: kunci `events`, lalu baris pendaftaran. Dari `REGISTERED`: `current_registered - 1`. Dari `PENDING`: kuota tidak berubah. Isi `cancelled_at`. Setelah commit, antrekan email konfirmasi pembatalan.

##### Penyelenggara: profil, verifikasi, unggah

**A-19 `GET /organizer/profile`** (F-22, P-20). Akses O (status apa pun, D-20).

`200`:
```json
{ "data": { "id": "uuid", "name": "HIMTI UIN Walisongo", "email": "himti@walisongo.ac.id", "createdAt": "2026-10-20T03:00:00.000Z", "emailVerifiedAt": "2026-10-20T03:10:00.000Z", "verificationState": "APPROVED", "approvedAt": "2026-10-22T04:00:00.000Z" } }
```
`approvedAt` = `reviewed_at` pengajuan `APPROVED` terakhir, atau `null`. Nama dan email hanya dapat diubah admin (di luar cakupan MVP).

**A-20 `GET /organizer/verification`** (F-06, P-11). Akses O.

`200`:
```json
{
  "data": {
    "verificationState": "NEED_MORE_DOCS",
    "emailVerified": true,
    "canSubmit": true,
    "current": { "...VerificationSubmission": "..." },
    "history": [ { "...VerificationSubmission": "..." } ],
    "limits": { "maxFiles": 5, "maxFileSizeBytes": 5242880, "allowedMimeTypes": ["application/pdf", "image/png", "image/jpeg"] }
  }
}
```
`current` = pengajuan terbaru atau `null` (`NOT_SUBMITTED`). `history` = semua pengajuan sebelumnya (terbaru dulu), berkas lama tetap tercantum. `canSubmit` = `emailVerified` dan `verificationState` adalah `NOT_SUBMITTED` atau `NEED_MORE_DOCS`. Catatan admin ada di `current.notes`.

**A-21 `POST /organizer/verification`** (F-06, P-11). Akses O dengan email terverifikasi.

Request:
```json
{ "documents": [ { "objectKey": "legal-documents/<orgId>/<uuid>.pdf", "originalFilename": "sk-kepengurusan.pdf", "mimeType": "application/pdf", "sizeBytes": 482113 } ] }
```
1 sampai 5 berkas. Berkas didapat dari A-22 (`purpose = VERIFICATION_DOCUMENT`).

`201`: `{ "data": <VerificationSubmission> }` (status `PENDING`).

Error: `403 EMAIL_NOT_VERIFIED`, `409 VERIFICATION_ALREADY_PENDING`, `409 VERIFICATION_NOT_RESUBMITTABLE` (status `REJECTED` atau `APPROVED`), `422` detail `FILE_NOT_UPLOADED` (objek tidak ada di bucket), `FILE_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE`, `too_big` (lebih dari 5 berkas).

Aturan: `objectKey` harus berawalan `legal-documents/<organizationId pemanggil>/` (cegah IDOR) dan belum pernah dipakai. Server memeriksa objek lewat `HEAD` (ada, ukuran dan tipe cocok, bukan sekadar percaya klien). Satu transaksi: insert `organization_verifications` (`PENDING`), insert `organization_verification_documents`, `organizations.verification_status = PENDING`. Pada `NEED_MORE_DOCS` ini membuat baris pengajuan **baru**, baris lama tetap sebagai riwayat. Tidak ada email ke penyelenggara; admin melihat di antrean.

**A-22 `POST /organizer/uploads/presign`** (F-06, F-08, P-11, P-13). Akses O dengan email terverifikasi untuk `VERIFICATION_DOCUMENT`, O✓ untuk `POSTER`.

Request: `{ "purpose": "POSTER", "filename": "poster.jpg", "mimeType": "image/jpeg", "sizeBytes": 812345 }`

`200`:
```json
{
  "data": {
    "objectKey": "posters/<orgId>/<uuid>.jpg",
    "uploadUrl": "https://storage.example/...",
    "method": "PUT",
    "headers": { "Content-Type": "image/jpeg" },
    "expiresAt": "2026-10-28T03:10:00.000Z"
  }
}
```
Batas: `POSTER` JPG, PNG, WebP, maks 2 MB (`[PERLU KONFIRMASI]` D-16). `VERIFICATION_DOCUMENT` PDF, PNG, JPG, maks 5 MB (`[PERLU KONFIRMASI]` dari RP-05). Pelanggaran: `422` detail `FILE_TYPE_NOT_ALLOWED` atau `FILE_TOO_LARGE` pada field `mimeType` atau `sizeBytes`. Presigned URL berlaku 5 menit. `Content-Type` dan `Content-Length` ikut ditandatangani, sehingga unggahan harus memakai tipe dan ukuran persis seperti yang dinyatakan di permintaan (presigned `PUT` tidak mendukung rentang ukuran). Server memeriksa ulang saat objek dirujuk (A-21, A-25, A-27). Nama berkas asli tidak dipakai sebagai bagian key (UUID acak). Satu panggilan untuk satu berkas; Frontend memanggil paralel untuk beberapa berkas.

##### Penyelenggara: dasbor dan acara

**A-23 `GET /organizer/dashboard`** (F-22, P-19). Akses O✓.

`200`:
```json
{
  "data": {
    "counts": { "totalEvents": 6, "openEvents": 2, "totalRegistered": 97, "pendingSelection": 14 },
    "recentEvents": [ { "...OrganizerEventListItem": "..." } ]
  }
}
```
Definisi: `totalEvents` = acara milik pemanggil yang tidak terhapus (semua status). `openEvents` = acara `displayStatus` `OPEN` atau `QUOTA_FULL`. `totalRegistered` = jumlah `current_registered` seluruh acara. `pendingSelection` = jumlah pendaftaran `PENDING` pada acara `PUBLISHED` yang belum `ENDED`. `recentEvents` = 5 acara terbaru (urut `updated_at DESC`).

**`OrganizerEventListItem`** (A-23, A-24): `id`, `title`, `category`, `posterUrl`, `requiresSelection`, `eventDate`, `registrationDeadline`, `maxQuota`, `currentRegistered`, `pendingCount`, `status`, `displayStatus`, `updatedAt`. Pada draf, `eventDate`, `registrationDeadline`, `maxQuota` bisa `null`.

**A-24 `GET /organizer/events`** (F-08, P-12). Akses O✓.

Query: `tab` (`draft`, `open`, `closed`, `ended`, `cancelled`; kosong = semua), `page` (1), `pageSize` (default 20, maks 50). Urut `updated_at DESC`.

`200`:
```json
{
  "data": [ { "...OrganizerEventListItem": "..." } ],
  "meta": { "page": 1, "pageSize": 20, "totalItems": 6, "totalPages": 1,
            "counts": { "all": 6, "draft": 1, "open": 3, "closed": 0, "ended": 1, "cancelled": 1 } }
}
```
Hanya acara milik pemanggil dan `deleted_at IS NULL`.

**A-25 `POST /organizer/events`** (F-08, F-10, P-13). Akses O✓. Membuat **draf**.

Request (hanya `title` wajib; sisanya boleh menyusul lewat A-27, D-10):
```json
{
  "title": "Open Recruitment Panitia Literasi Digital",
  "category": "KEPANITIAAN",
  "location": "Gedung Fakultas Sains dan Teknologi, Ruang 301",
  "description": "Kami membuka **30 posisi** panitia...",
  "posterKey": "posters/<orgId>/<uuid>.jpg",
  "eventDate": "2026-11-28T01:00:00.000Z",
  "registrationDeadline": "2026-11-20T16:59:00.000Z",
  "maxQuota": 25,
  "requiresSelection": true,
  "dynamicFormSchema": [ { "field": "alasan", "label": "Alasan bergabung", "type": "textarea", "required": true, "options": null } ]
}
```
| Field | Aturan |
|---|---|
| `title` | 1 sampai 255 |
| `category` | `SEMINAR`, `WORKSHOP`, `KEPANITIAAN`, `LAINNYA` (daftar final `[PERLU KONFIRMASI]`) |
| `location` | 1 sampai 255, alamat atau tautan online |
| `description` | Markdown, maks 10.000 karakter. Server membuang tag HTML mentah dan skema tautan selain `http`/`https`. Frontend merender dengan renderer Markdown yang aman. Instruksi transfer manual untuk acara berbayar ditulis di sini (PRD 7). Disetujui (D-12) |
| `posterKey` | Harus berawalan `posters/<organizationId pemanggil>/` dan objeknya ada. `null` = tanpa poster |
| `eventDate` | Harus di masa depan |
| `registrationDeadline` | Tidak boleh melewati `eventDate` (detail `DEADLINE_AFTER_EVENT`), harus di masa depan saat terbit |
| `maxQuota` | Bilangan bulat 1 sampai 100.000 |
| `requiresSelection` | boolean, default `false` |
| `dynamicFormSchema` | Maks 10 `DynamicFormField`, `field` unik. Default `[]`. Kesalahan: `FORM_SCHEMA_INVALID` |

`201`: `{ "data": <OrganizerEvent> }` dengan `status = DRAFT`, `currentRegistered = 0`.

Error: `403 ORGANIZER_NOT_APPROVED`, `422`.

**A-26 `GET /organizer/events/:eventId`** (F-08, P-13, P-14). Akses O✓.

`200`: `{ "data": <OrganizerEvent> }`. Acara milik penyelenggara lain atau tidak ada: `404`.

**A-27 `PATCH /organizer/events/:eventId`** (F-08, F-10, P-13). Akses O✓.

Request: subset field dari A-25 (JSON *merge*, hanya field yang dikirim berubah). Pada `DRAFT`, `null` mengosongkan field opsional.

`200`: `{ "data": <OrganizerEvent> }`.

Aturan menurut status:

| Status saat ini | Perilaku |
|---|---|
| `DRAFT` | Semua field boleh diubah |
| `PUBLISHED` (belum `ENDED`) | Boleh: `title`, `category`, `location`, `description`, `posterKey`, `eventDate`, `registrationDeadline`, `maxQuota`, `dynamicFormSchema` (dengan syarat di bawah). Terkunci: `requiresSelection` (`409 FIELD_LOCKED`). `maxQuota` tidak boleh di bawah `currentRegistered` (`409 QUOTA_BELOW_REGISTERED`). `dynamicFormSchema` hanya boleh diubah selama belum ada baris pendaftaran apa pun pada acara itu. Baris berstatus apa pun dihitung (`PENDING`, `REGISTERED`, `REJECTED`, `CANCELLED`) dan tidak ada pengecualian untuk `label` (`409 FORM_LOCKED`, D-11 opsi A, disetujui) |
| `PUBLISHED` dan `ENDED`, atau `CANCELLED` | `409 EVENT_NOT_EDITABLE` |

Validasi silang selalu memakai nilai gabungan (nilai lama + perubahan): `registrationDeadline <= eventDate`. Field yang wajib untuk terbit tidak boleh dikosongkan pada acara `PUBLISHED`. Perubahan `eventDate` atau lokasi pada acara terbit tidak mengirim email otomatis di MVP.

**A-28 `POST /organizer/events/:eventId/publish`** (F-08, P-13, P-12). Akses O✓.

Tanpa body. `200`: `{ "data": <OrganizerEvent> }` dengan `status = PUBLISHED`, `publishedAt = now()`.

Error: `409 EVENT_NOT_EDITABLE` (bukan `DRAFT`), `422 VALIDATION_FAILED` dengan `details[].code = EVENT_INCOMPLETE` untuk setiap field wajib yang kosong (`title`, `category`, `location`, `description`, `eventDate`, `registrationDeadline`, `maxQuota`), `DATE_IN_PAST` (`eventDate` atau `registrationDeadline` sudah lewat), `DEADLINE_AFTER_EVENT`. `403 ORGANIZER_NOT_APPROVED` diperiksa dari DB.

**A-29 `POST /organizer/events/:eventId/cancel`** (F-09, P-12). Akses O✓.

Request: `{ "reason": "Pembicara berhalangan hadir, acara dijadwalkan ulang." }` (`reason` wajib, 1 sampai 1.000 karakter setelah trim, kosong: `422` detail `NOTES_REQUIRED`; pesan UI "Alasan pembatalan wajib diisi.").

`200`: `{ "data": { "event": <OrganizerEvent dengan status CANCELLED>, "notifiedCount": 23 } }`.

Error: `409 EVENT_NOT_EDITABLE` (acara `DRAFT`, sudah `CANCELLED`, atau `ENDED`; draf dihapus lewat A-30).

Aturan: hanya `PUBLISHED` dan belum `ENDED`. Isi `status`, `cancellation_reason`, `cancelled_at` (dijaga CHECK). Baris pendaftaran dan `current_registered` **tidak** diubah (riwayat tetap utuh; UI menurunkan state dari status acara). Setelah commit, antrekan satu email per pendaftar berstatus `PENDING` dan `REGISTERED` berisi alasan (F-17, F-09). `notifiedCount` = jumlah email yang diantrekan. Aksi tidak dapat dibatalkan.

**A-30 `DELETE /organizer/events/:eventId`** (F-08, P-12). Akses O✓.

`204`. Soft delete (`deleted_at = now()`), hanya `DRAFT`. Error: `409 EVENT_NOT_DELETABLE` (`PUBLISHED` atau `CANCELLED`; pesan "Hanya draf yang dapat dihapus. Acara yang sudah terbit hanya dapat dibatalkan."). Poster di bucket tidak dihapus seketika (dibersihkan oleh pekerjaan terjadwal, Fase 4).

##### Penyelenggara: pendaftar dan seleksi

**A-31 `GET /organizer/events/:eventId/registrations`** (F-11, F-21, P-14). Akses O✓.

Query: `status` (`PENDING`, `REGISTERED` termasuk `ATTENDED`, `REJECTED`, `CANCELLED`; kosong = semua), `page` (1), `pageSize` (default 20, maks 50). Urut: `PENDING` dulu bila `status` kosong atau `PENDING`, selebihnya `registration_date DESC`.

`200`:
```json
{
  "data": [ { "...Registrant": "..." } ],
  "meta": {
    "page": 1, "pageSize": 20, "totalItems": 48, "totalPages": 3,
    "counts": { "all": 48, "PENDING": 14, "REGISTERED": 9, "REJECTED": 3, "CANCELLED": 2 },
    "event": { "id": "uuid", "title": "Open Recruitment Panitia Literasi Digital", "requiresSelection": true, "maxQuota": 25, "currentRegistered": 9, "status": "PUBLISHED", "displayStatus": "OPEN", "dynamicFormSchema": [ { "...": "..." } ] }
  }
}
```
Kartu ringkasan P-14 (diterima / kuota, menunggu, ditolak, dibatalkan) diambil dari `counts` dan `meta.event`. Acara bukan milik pemanggil: `404`. Jawaban form dikembalikan inline di `dynamicFormResponses`; label diambil dari `meta.event.dynamicFormSchema`.

**A-32 `POST /organizer/events/:eventId/registrations/:registrationId/accept`** (F-21, P-14). Akses O✓.

Tanpa body. `200`: `{ "data": <Registrant dengan status REGISTERED> }`.

Error: `404`, `409 SELECTION_NOT_ENABLED`, `409 REGISTRATION_NOT_PENDING`, `409 QUOTA_FULL` (pesan "Kuota sudah penuh"), `409 EVENT_CANCELLED`, `409 EVENT_ENDED`.

Transaksi: kunci baris `events`, lalu baris pendaftaran. Syarat: acara `requires_selection = true`, `status = PUBLISHED`, belum `ENDED`. Pendaftaran harus `PENDING`. Cek `current_registered < max_quota`. Ubah ke `REGISTERED`, isi `decided_at`, `current_registered + 1`. Boleh dilakukan setelah `registration_deadline` (RP-04). Setelah commit: antrekan email "Diterima" (F-17). Dua penyelenggara menekan Terima bersamaan pada kursi terakhir: yang kedua menerima `QUOTA_FULL`.

**A-33 `POST /organizer/events/:eventId/registrations/:registrationId/reject`** (F-21, P-14). Akses O✓.

Request: `{ "note": "Kuota divisi sudah terpenuhi." }` (`note` opsional, maks 1.000 karakter).

`200`: `{ "data": <Registrant dengan status REJECTED> }`. Error sama seperti A-32 kecuali `QUOTA_FULL`.

Aturan: `PENDING` menjadi `REJECTED`, isi `decided_at` dan `decision_note`, kuota tidak berubah. Bersifat **final**: mahasiswa tidak dapat mendaftar ulang (`REGISTRATION_REJECTED` di A-15). Email "Ditolak" memuat catatan bila ada.

**A-34 `GET /organizer/events/:eventId/registrations/export`** (F-11, P-14). Akses O✓.

Query: `format` (`csv` atau `xlsx`, wajib), `status` (opsional, nilai sama seperti A-31).

`200`, isi berkas (bukan JSON), streaming:
- `csv`: `Content-Type: text/csv; charset=utf-8` dengan BOM UTF-8 agar terbaca di Excel. `xlsx`: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.
- `Content-Disposition: attachment; filename="pendaftar-<slug-judul>-<yyyymmdd>.csv"`. `Cache-Control: no-store`.

Kolom: `No`, `Nama`, `Email`, `NIM`, `Status`, `Tanggal Daftar (WIB)`, `Catatan Seleksi`, lalu satu kolom per `label` pada `dynamicFormSchema` (urut sesuai skema). Sel yang diawali `=`, `+`, `-`, `@`, tab, atau CR diberi awalan `'` (cegah *formula injection*). Status memakai label UI. Acara kosong tetap menghasilkan berkas berisi kepala kolom. UI "ekspor disiapkan" ditangani Frontend sebagai status unduhan (tanpa pekerjaan latar di MVP).

##### Super Admin (host admin)

**A-35 `POST /admin/auth/login`** (F-20, P-18). Akses publik, hanya host admin.

Request: `{ "email": "admin@ruangtumbuh.id", "password": "..." }`

`200` + `Set-Cookie: __Host-rt_admin=<jwt>` (8 jam): `{ "data": { "account": <Account dengan accountType ADMIN, role SUPER_ADMIN, homePath "/"> } }`.

Error: `401 INVALID_CREDENTIALS` (pesan generik), `429` (dikunci sementara; laju lebih ketat, tabel 3.8.1). Hanya memeriksa tabel `admins`. Tidak ada endpoint daftar, lupa, atau reset password untuk admin. Kata sandi admin diatur lewat skrip seed. Opsi allowlist IP atau VPN di Fase 5.

**A-36 `POST /admin/auth/logout`** (F-20). Akses A. `204` + penghapusan cookie `__Host-rt_admin`.

**A-37 `GET /admin/auth/me`** (F-20). Akses A. `200`: `{ "data": <Account> }`.

**A-38 `GET /admin/verifications`** (F-07, P-15). Akses A.

Query: `status` (`PENDING`, `NEED_MORE_DOCS`, `APPROVED`, `REJECTED`; default `PENDING`), `page` (1), `pageSize` (default 20, maks 50). Urut: `PENDING` dari `created_at ASC` (paling lama menunggu dulu), lainnya `reviewed_at DESC`.

`200`:
```json
{
  "data": [
    {
      "id": "uuid",
      "status": "PENDING",
      "createdAt": "2026-10-27T02:20:00.000Z",
      "reviewedAt": null,
      "documentCount": 2,
      "isOverdue": false,
      "organization": { "id": "uuid", "name": "HIMTI UIN Walisongo", "email": "himti@walisongo.ac.id" }
    }
  ],
  "meta": { "page": 1, "pageSize": 20, "totalItems": 48, "totalPages": 3,
            "counts": { "PENDING": 48, "NEED_MORE_DOCS": 18, "APPROVED": 245, "REJECTED": 13 },
            "overdueCount": 3 }
}
```
Satuan daftar adalah **pengajuan** (baris `organization_verifications`). `isOverdue` = `PENDING` lebih dari 2 hari kerja (KPI PRD 3.2), dihitung Senin sampai Jumat WIB tanpa libur nasional (`[PERLU KONFIRMASI]` D-18). `overdueCount` memberi data banner peringatan P-15. Tab `APPROVED` dan `REJECTED` menghitung pengajuan, bukan organisasi. Tidak ada aksi batch.

**A-39 `GET /admin/verifications/:verificationId`** (F-07, P-16). Akses A.

`200`:
```json
{
  "data": {
    "...VerificationSubmission": "...",
    "reviewedBy": { "id": "uuid", "fullName": "Admin Ruang Tumbuh" },
    "organization": {
      "id": "uuid", "name": "HIMTI UIN Walisongo", "email": "himti@walisongo.ac.id",
      "emailDomain": "walisongo.ac.id", "domainAutoValidated": true,
      "createdAt": "2026-10-20T03:00:00.000Z", "emailVerifiedAt": "2026-10-20T03:10:00.000Z"
    },
    "history": [ { "...VerificationSubmission": "..." } ]
  }
}
```
`domainAutoValidated` = domain berakhiran `ac.id` (PRD 5.5). `history` = pengajuan lain milik organisasi yang sama. Tanpa URL berkas. ID tidak dikenal: `404`.

**A-40 `POST /admin/verifications/:verificationId/documents/:documentId/preview-url`** (F-07, P-16). Akses A.

Tanpa body. `200`:
```json
{ "data": { "url": "https://storage.example/legal-documents/...?X-Amz-Signature=...", "expiresAt": "2026-10-28T03:02:00.000Z", "mimeType": "application/pdf", "originalFilename": "ktm-ketua.png" } }
```
Presigned GET berlaku 120 detik, `response-content-disposition=inline` dengan nama berkas aman, `Cache-Control: no-store`. `documentId` harus milik `verificationId` (cegah IDOR antar pengajuan). Setiap penerbitan dicatat di log keamanan (siapa, berkas apa, kapan), karena berkas memuat dokumen identitas pribadi. UI "tautan berkas kedaluwarsa" meminta tautan baru lewat endpoint ini. "Tandai valid" adalah gerbang UI semata dan **tidak disimpan** (RP-05).

**A-41 `POST /admin/verifications/:verificationId/decision`** (F-07, F-17, P-16). Akses A.

Request:
```json
{ "decision": "NEED_MORE_DOCS", "notes": "Mohon unggah SK kepengurusan yang berlaku tahun 2026." }
```
`decision`: `APPROVED`, `REJECTED`, `NEED_MORE_DOCS`. `notes` 1 sampai 2.000 karakter, **wajib** untuk `REJECTED` dan `NEED_MORE_DOCS` (`422` detail `NOTES_REQUIRED`), opsional untuk `APPROVED`.

`200`: `{ "data": <detail seperti A-39, status sudah diperbarui> }`.

Error: `404`, `409 VERIFICATION_ALREADY_DECIDED` (sudah bukan `PENDING`, misalnya diputuskan admin lain; UI "diproses admin lain").

Transaksi (Tech Stack Bagian 3.2): kunci baris pengajuan (`FOR UPDATE`), pastikan masih `PENDING`, ubah `status`, `notes`, `reviewed_by`, `reviewed_at`, dan `organizations.verification_status` bersamaan. Setelah commit, antrekan email hasil ke organisasi (diterima, ditolak dengan catatan, perlu dokumen tambahan dengan catatan). Admin tidak dapat mengubah keputusan lewat endpoint ini (tidak ada "buka kembali" di MVP).

**A-42 `GET /admin/analytics/daily-signups`** (F-18, P-17). Akses A.

Query: `days` (`7`, `30`, atau `90`, default `30`).

`200`:
```json
{
  "data": {
    "range": { "from": "2026-09-29", "to": "2026-10-28", "timezone": "Asia/Jakarta" },
    "series": [ { "date": "2026-10-28", "students": 12, "organizers": 2 } ],
    "totals": { "newStudents": 311, "newOrganizers": 24, "totalStudents": 1820, "pendingVerifications": 48 }
  }
}
```
Pengelompokan per hari kalender WIB (`[PERLU KONFIRMASI]` D-19). `series` lengkap tanpa celah (hari tanpa data bernilai 0), urut naik. Sumber: `students.created_at` dan `organizations.created_at`. Tabel data 7 hari terakhir di UI diambil dari `series`. `totalStudents` tidak menghitung akun `deleted_at`. `pendingVerifications` = jumlah pengajuan `PENDING`.

**A-43 `GET /health`** (operasional). Akses publik, juga di host admin.

`200`: `{ "data": { "status": "ok" } }`. Memeriksa DB dan Redis ringan. Bila salah satu gagal: `503 SERVICE_UNAVAILABLE`. Dipakai Uptime Kuma, k6, dan *healthcheck* Docker. Tidak membocorkan versi atau detail.

#### 3.8.6. Pemicu email (F-17)

Semua email diantrekan (BullMQ) **setelah commit** transaksi dan tidak memblokir respons.

| Template | Pemicu | Penerima | Isi kunci |
|---|---|---|---|
| `verify-email` | A-01, A-02, A-04 | Pemilik akun | Tautan ke P-05 dengan token, berlaku 24 jam |
| `reset-password` | A-08 | Pemilik akun | Tautan ke P-07 dengan token, berlaku 1 jam |
| `password-changed` | A-09, A-10 | Pemilik akun | Pemberitahuan perubahan kata sandi (usulan) |
| `registration-confirmed` | A-15 tanpa seleksi | Mahasiswa | Ringkasan acara, tautan ke P-09 |
| `registration-submitted` | A-15 dengan seleksi | Mahasiswa | Pendaftaran diterima sistem, menunggu seleksi |
| `registration-accepted` | A-32 | Mahasiswa | Diterima, tautan tiket |
| `registration-rejected` | A-33 | Mahasiswa | Ditolak, catatan bila ada |
| `registration-cancelled` | A-18 | Mahasiswa | Konfirmasi pembatalan |
| `event-cancelled` | A-29 | Pendaftar `PENDING` dan `REGISTERED` | Alasan pembatalan |
| `verification-approved` | A-41 `APPROVED` | Organisasi | Akses penuh aktif |
| `verification-rejected` | A-41 `REJECTED` | Organisasi | Catatan admin |
| `verification-need-more-docs` | A-41 `NEED_MORE_DOCS` | Organisasi | Catatan admin, tautan ke P-11 |

#### 3.8.7. Keputusan dan usulan baru dari Fase 3

Nilai di kolom "Default" berlaku sampai user mengubahnya. D-10, D-11 (opsi A), dan D-12 **sudah disetujui user (28 Okt 2026)**. D-13 sampai D-20 adalah default aman yang dapat diubah murah.

| # | Keputusan | Default | Dampak bila diubah |
|---|---|---|---|
| D-10 | Draf parsial: kolom `category`, `location`, `description`, `event_date`, `registration_deadline`, `max_quota` boleh `NULL` selama `DRAFT`, dijaga CHECK agar wajib terisi saat `PUBLISHED`/`CANCELLED` | **Disetujui user.** Ya (UI P-13 "Simpan draf" di tiap langkah menuntutnya) | PDM, A-25, A-27, A-28. Alternatif: draf baru disimpan setelah langkah 1 dan 2 lengkap |
| D-11 | Form dinamis terkunci setelah acara punya pendaftaran | **Disetujui user, opsi A.** Ya (`FORM_LOCKED`) | A-27. Alternatif: terkunci sejak `PUBLISHED`, atau bebas diubah (jawaban lama bisa tidak cocok skema) |
| D-12 | Format `description` | **Disetujui user.** Markdown tanpa HTML mentah, dirender aman di Frontend | A-25, A-12, P-13 (editor), P-02 (renderer). Alternatif: teks polos, atau HTML hasil editor kaya yang disanitasi server |
| D-13 | Masa sesi publik 7 hari, admin 8 jam; pencabutan lewat `password_changed_at` | Ya | PDM (kolom baru di tiga tabel), guard |
| D-14 | Sumber daya milik orang lain dijawab `404`, bukan `403` | Ya. Layar "acara bukan milik penyelenggara" (UI P-14) tampil sebagai halaman 404 | UIUX P-14 |
| D-15 | Pada acara dengan seleksi, pengajuan ditolak `QUOTA_FULL` saat kuota diterima sudah penuh | Ya | A-15, P-02 |
| D-16 | Poster: JPG, PNG, WebP, maks 2 MB | Ya | A-22, P-13 |
| D-17 | Sign up penyelenggara menolak domain email gratis (daftar blokir), selebihnya lolos ke verifikasi manual | Ya | A-02, `packages/shared/constants` |
| D-18 | "2 hari kerja" = Senin sampai Jumat WIB tanpa libur nasional | Ya | A-38 |
| D-19 | Agregasi analitik admin per hari WIB | Ya | A-42 |
| D-20 | P-20 (profil, ubah kata sandi) dan A-19, A-10 terbuka untuk penyelenggara belum `APPROVED` | Ya (menjawab `[PERLU KONFIRMASI]` nomor 3) | Guard A-19 |


### 3.9. Matriks keterlacakan

Diselesaikan di Fase 6. Kolom: Fitur, Halaman, Komponen, Endpoint, Tabel DB, Aturan keamanan.

---

## 4. Hasil pengecekan konsistensi

Pengecekan Fase 6 dijalankan 5 November 2026. Temuan 1 sampai 26 dipertahankan sebagai riwayat; status penyelesaiannya ada di 4.1. Pemeriksaan otomatis: setiap F-01 sampai F-22 punya minimal satu tugas, setiap A-01 sampai A-43 muncul di matriks akses `security.md`, dan setiap dependensi `task.md` menunjuk ID yang ada.

**Temuan awal dari Fase 3** (untuk diselesaikan di Fase 4 sampai 6):

1. UI/UX P-13 ("Simpan draf" di tiap langkah) bertentangan dengan PDM V4 (kolom acara `NOT NULL`). Usulan penyelesaian: D-10 (3.6 nomor 8).
2. UI/UX P-14 punya state "acara bukan milik penyelenggara". API menjawab `404` (D-14), jadi state ini tampil sebagai halaman 404. Perlu penyesuaian teks di UIUX saat revisi.
3. UI/UX P-12, P-13, P-19 punya state "belum terverifikasi", sedangkan aturan 3.5 nomor 2 mengalihkan ke P-11. Kontrak: Frontend bereaksi pada `403 ORGANIZER_NOT_APPROVED` dengan pengalihan. State itu hanya terlihat sekilas atau dihapus dari mockup.
4. Tech Stack: contoh transaksi pendaftaran dan pembatalan belum mencakup `PENDING`, `REJECTED`, dan Terima/Tolak (3.6 nomor 11).
5. Tech Stack: `middleware.ts` tidak dapat membaca status verifikasi dari JWT (3.6 nomor 12).
6. PDM: contoh `dynamic_form_schema` tidak memuat `label` dan `options` (3.6 nomor 9).
7. Sign up menjawab "email sudah terdaftar" secara eksplisit (kebutuhan UI P-03). Ini membuka enumerasi email, dimitigasi rate limit. Catat sebagai risiko yang diterima di `security.md`.
8. Berkas verifikasi memuat dokumen identitas pribadi (KTM ketua). Pratinjau admin dicatat di log keamanan (A-40). Kebijakan retensi masuk `security.md`.
9. Tidak ada endpoint untuk: mengubah nama atau email organisasi, membuka kembali keputusan verifikasi, menghapus akun. Tidak ada di PRD, sengaja dilewati.
10. Efek samping A-29 (batal acara) tidak mengubah baris pendaftaran. UI P-08 harus menurunkan state "acara dibatalkan" dari `event.status`, bukan dari `registration.status`.
11. **(Fase 4)** Kolom form di A-26/A-27: `OrganizerEvent` mendapat `hasRegistrations` agar Frontend tahu kapan builder form harus dikunci. Kontrak sudah diperbarui.
12. **(Fase 4)** Satu codebase `apps/web` bertabrakan di route `/` dan `/login` (P-01 dan P-04 di host publik, P-17 dan P-18 di host admin). Penyelesaian di `FRONTEND` Bagian 3: folder fisik admin `(admin)/adm/...` dengan *rewrite* berbasis host di `middleware.ts`. Bila ditolak, fallback ke `apps/admin` terpisah.
13. **(Fase 4)** UIUX P-02 menyebut "12 state" kartu pendaftaran, padahal daftarnya 13 butir (default dan "dengan form tambahan" adalah satu state dengan isi berbeda). Frontend memakai 10 `kind` dengan varian (`FRONTEND` Bagian 5.3). Angka di UIUX dikoreksi di revisi 1.1.
14. **(Fase 4 Backend)** PDM V4.0 harus naik ke V5: DDL gabungan ada di `BACKEND` 3.2 (draf parsial, enum baru, tabel dokumen dan token, `password_changed_at`, CHECK dan trigger tambahan).
15. **(Fase 4 Backend)** Presigned `PUT` tidak dapat membatasi rentang ukuran, jadi ukuran ditandatangani persis dan diperiksa ulang lewat `HEAD` dan *magic bytes* (A-22, A-21). Kontrak diperbarui.
16. **(Fase 4 Backend)** Email setelah commit dapat hilang bila proses mati di antara commit dan antre. Risiko diterima untuk MVP, opsi tabel *outbox* di `BACKEND` 16.1 nomor 4. Catat di `security.md`.
17. **(Fase 4 Backend)** Katalog dapat menampilkan `currentRegistered` basi sampai 15 detik (cache Redis) ditambah 60 detik (ISR web). Kuota sebenarnya hanya diputuskan di transaksi A-15, jadi aman, tetapi tampilan "Kuota Penuh" dapat terlambat.
18. **(Fase 5)** Admin tidak punya cara mengganti kata sandi (A-10 hanya S/O, seed tidak menimpa admin yang ada). Tambah skrip `rotate-admin-password` di `BACKEND` 13.3 (mengisi `password_changed_at`). `security.md` S-07.
19. **(Fase 5)** Retensi dokumen verifikasi membutuhkan `purged_at`, perilaku A-40 untuk berkas terhapus, dan state baru di P-16 (D-21, 3.6 nomor 14).
20. **(Fase 5)** Log keamanan `BACKEND` 12 belum memuat `registrants_export`, `admin_login_success`, `admin_login_failed`. Tambahkan (S-34).
21. **(Fase 5)** PRD 5.2 memberi contoh form "riwayat penyakit" (data kesehatan, data pribadi spesifik). Tambah peringatan di builder P-13 (UIUX) dan retensi jawaban form (D-22). PRD 6 "data historis tidak dihapus permanen" dibaca sebagai: baris dipertahankan, isi jawaban boleh dikosongkan.
22. **(Fase 5)** CSP berbasis nonce bentrok dengan ISR di P-01 dan P-02. MVP memakai `'unsafe-inline'` pada `script-src` (R-07, D-24).
23. **(Fase 5)** Tidak ada halaman Kebijakan Privasi di peta halaman. Usulan halaman statis tanpa ID P-xx dan tanpa endpoint (D-26).
24. **(Fase 5)** Beda akses A-36: 3.8.4 dan `BACKEND` 5.3 menulis `A`, `BACKEND` 15 menulis `P (host admin)`. Rekomendasi: `@Public()` idempoten seperti A-06 (sesi kedaluwarsa tetap dapat menghapus cookie). `security.md` memakai rekomendasi ini. Perlu diputuskan saat Fase 6.
25. **(Fase 5)** Cookie berawalan `__Host-` memerlukan HTTPS. Staging wajib HTTPS agar uji cookie dan host admin bermakna.
26. **(Fase 5)** Pencabutan sesi lewat `password_changed_at` membuat tiap request terproteksi membaca baris akun. Ukur di k6, cache Redis 15 detik hanya dengan pembatalan eksplisit (`BACKEND` 5.2).

### 4.1. Status temuan (5 November 2026)

| # | Status | Catatan |
|---|---|---|
| 1–3 | Selesai | D-10, D-14, D-11 dan revisi `UIUX` 1.1 |
| 4–6 | Selesai | Tech Stack V5 dan PDM V5 |
| 7 | Diterima | Enumerasi sign up dimitigasi rate limit (S-01); dicatat sebagai risiko |
| 8 | Diterima | Dokumen identitas dilindungi S-25, S-27, dan D-21 |
| 9 | Diterima | Tidak ada endpoint hapus akun, ubah email organisasi, atau buka ulang keputusan di MVP |
| 10, 13 | Selesai | `FRONTEND` 5.3 dan `UIUX` 1.1 |
| 11, 12 | Selesai | `hasRegistrations` dan K-6 satu codebase |
| 14–17 | Selesai | PDM V5, kontrak A-22/A-15, risiko email/outbox dan cache diterima |
| 18 | Selesai | Skrip `rotate-admin-password` ditambahkan ke `BACKEND` 13.3 |
| 19 | Selesai | `purged_at` masuk PDM V5.1, skema Drizzle, dan migrasi 0001 |
| 20 | Selesai | Tiga event log ditambahkan ke `BACKEND` 12 |
| 21 | Diputuskan | D-22; teks peringatan P-13 dikerjakan di W1-04 |
| 22 | Diputuskan | D-24; CSP Report-Only |
| 23 | Diputuskan | D-26; halaman `/privacy` dikerjakan di W1-04 dan W5-08 |
| 24 | Diputuskan | A-36 memakai `@Public()` idempoten; `BACKEND` 15 diselaraskan |
| 25 | Diputuskan | Staging HTTPS; sementara `*.sslip.io` (K-3) |
| 26 | Diterima | Diukur di W6-01 |

---

## 5. Keputusan yang sudah dikunci

**Sudah diputuskan user (28 Okt 2026):** D-10 (draf parsial, kolom acara `NULL`-able selama `DRAFT`), D-11 (opsi A: form dinamis terkunci begitu ada baris pendaftaran, tanpa pengecualian label), D-12 (deskripsi berformat Markdown).

**Default berlaku (3.8.7):** D-13 sampai D-20. D-13 menjawab pencabutan sesi; D-20 menjawab akses P-20 bagi penyelenggara belum terverifikasi.

### 5.1. Keputusan infrastruktur K-1 sampai K-6 (5 November 2026)

| # | Keputusan | Nilai final | Dampak |
|---|---|---|---|
| K-1 | Penyedia storage dan CDN | **Cloudflare R2 + CDN Cloudflare** untuk produksi; **MinIO** tetap untuk pengembangan. Bucket `ruang-tumbuh-posters` (publik lewat CDN) dan `ruang-tumbuh-legal` (privat, presigned GET 120 detik). `S3_REGION=auto`. Versioning bucket legal dimatikan agar retensi D-21 benar-benar menghapus objek | `S3_ENDPOINT`, `STORAGE_PUBLIC_BASE_URL`, CORS bucket; A-22, A-40 |
| K-2 | Email produksi dan domain pengirim | **Resend** untuk produksi; **Mailpit** tetap untuk pengembangan. Pengirim `no-reply@<domain>` setelah domain tersedia; sebelum itu memakai pengirim uji Resend | `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, `EMAIL_FROM`, SPF/DKIM/DMARC |
| K-3 | Domain produksi dan subdomain admin | **Belum tersedia; placeholder dipakai.** Pengembangan `ruangtumbuh.local` dan `admin.ruangtumbuh.local`. Staging memakai `*.sslip.io` dengan TLS Caddy. Domain produksi dan `admin.<domain>` ditetapkan sebelum W6-04 | `WEB_ORIGIN`, `ADMIN_ORIGIN`, `ADMIN_HOST`, CORS, CSP, HSTS. W6-04 tetap terblokir |
| K-4 | Daftar final kategori acara | **`SEMINAR`, `WORKSHOP`, `KEPANITIAAN`, `LAINNYA`** (label saja, tanpa filter). Istilah "Pelatihan" pada `DESIGN-v2.md` diseragamkan menjadi **Workshop** | `event_category`; A-11, A-12, A-24 sampai A-28 |
| K-5 | `published_at` untuk urutan katalog | **Dipakai.** Diisi saat A-28 pertama kali menerbitkan acara; `NULL` selama `DRAFT`; katalog "terbaru" memakai `published_at DESC, id DESC` | `events.published_at`, indeks `idx_events_catalog`; A-11 |
| K-6 | Satu codebase atau `apps/admin` | **Satu codebase `apps/web`** dengan rewrite host di `middleware.ts`; route admin di `app/(admin)/adm/...`; `/adm` dan `/admin` dijawab `404` | `FRONTEND` 3.2, 3.3; W4-01, W4-02, W5-06 |

### 5.2. Keputusan retensi dan privasi D-21 sampai D-26 (disetujui 5 November 2026)

| # | Keputusan | Nilai final |
|---|---|---|
| D-21 | Retensi dokumen verifikasi dan akun terhapus lunak | `REJECTED` 90 hari, `APPROVED` 12 bulan, organisasi terhapus 30 hari. Objek dihapus, baris tetap (`purged_at`). Anonimisasi akun manual |
| D-22 | Retensi jawaban form dinamis, peringatan di builder P-13 | Dikosongkan 365 hari setelah `event_date`. Peringatan data sensitif di P-13 |
| D-23 | Retensi log dan backup | Log aplikasi 30 hari, log keamanan 12 bulan, backup 30 hari |
| D-24 | CSP MVP | `'unsafe-inline'` pada `script-src`, mulai Report-Only (R-07) |
| D-25 | Allowlist IP atau VPN host admin | Direkomendasikan, tidak wajib di MVP |
| D-26 | Halaman Kebijakan Privasi statis | Ya (`/privacy`, tanpa endpoint) |

Tidak ada `[PERLU KONFIRMASI]` yang tersisa untuk K-1 sampai K-6 dan D-21 sampai D-26. Yang masih terbuka hanya **tinjauan hukum UU PDP** sebelum rilis dan **nilai domain produksi** pada K-3.
