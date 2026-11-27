# RESTORE POINT: Design Plan Ruang Tumbuh

**Checkpoint:** RP-11
**Tanggal:** 29 Oktober 2026
**Status:** Fase 0 sampai 5 selesai. Keputusan K-1..K-6 dan D-21..D-26 disetujui 5 November 2026. PDM V5.1 (`purged_at`) dan penyeragaman `ENDED` selesai. **Berikutnya: matriks keterlacakan 3.9 dan penutupan sisa temuan Fase 6.**
**Skill:** design-plan-builder (Bahasa Indonesia, istilah teknis tetap Inggris)
**Aturan kerja dari user:** buat restore point baru di setiap respon.

---

## 1. Cara memakai file ini

Jika chat terputus atau token habis:

1. Buka chat baru di Project "Ruang Tumbuh".
2. Unggah ulang file sumber: `prd_ruang_tumbuh_v4.md`, `pdm_ruang_tumbuh_v4.md`, `tech_stack_ruang_tumbuh_v4.md`.
3. Unggah file ini, `DESIGN_PLAN_ruang-tumbuh.md` (**v0.10, memuat kontrak API di Bagian 3.8**), `UIUX_ruang-tumbuh.md` (**v1.1**), `FRONTEND_ruang-tumbuh.md` (**v1.0**), `BACKEND_ruang-tumbuh.md` (**v1.0**), `security.md` (**v1.0**), `task.md` (**v1.0**), `KOREKSI_STITCH_ruang-tumbuh.md`, dan `mockups.zip`.
4. (Zip Stitch tidak diperlukan lagi.)
5. Tempel prompt pada Bagian 10.

---

## 2. Konteks proyek

* **Proyek:** Ruang Tumbuh, platform pendaftaran kegiatan mahasiswa.
* **Dokumen sumber:** PRD V4.0, PDM V4.0, Tech Stack V4.0 (26 Oktober 2026).
* **Stack:** TypeScript, pnpm + Turborepo, Next.js (App Router) + Tailwind + shadcn/ui, NestJS (Fastify), PostgreSQL, Drizzle ORM, Zod (shared), Redis + BullMQ, S3-compatible storage, email via Resend/Nodemailer.
* **Akun:** tiga tabel terpisah (`students`, `organizations`, `admins`). Role `STUDENT`, `ORGANIZER`, `SUPER_ADMIN`. JWT memuat `sub`, `account_type`, `role`. Status organizer diturunkan dari `organizations.verification_status = 'APPROVED'`.
* **Target output akhir:**

```
ruang-tumbuh-design-plan/
├── DESIGN_PLAN_ruang-tumbuh.md
├── UIUX_ruang-tumbuh.md
├── FRONTEND_ruang-tumbuh.md
├── BACKEND_ruang-tumbuh.md
├── task.md
├── security.md
└── mockups/ (index.html, styles.css, satu file per halaman P-xx)
```

---

## 3. Status fase

| Fase | Isi | Status |
|---|---|---|
| 0 | Pengecekan input | Selesai |
| 1 | Shared Contract (fitur dan halaman) | Selesai, terkunci |
| 2 | UI/UX + design tokens + mockup HTML | **Selesai (RP-05).** Tokens terkunci. |
| 3 | Kontrak API | **Selesai.** 43 endpoint di `DESIGN_PLAN` 3.8. D-10 sampai D-12 disetujui. |
| 4 | Frontend dan Backend | **Selesai.** Frontend (RP-08), Backend (RP-09). |
| 5 | `security.md` dan `task.md` | **Selesai (RP-10).** Menunggu persetujuan D-21 sampai D-26 |
| 6 | Matriks keterlacakan dan pengecekan konsistensi | Belum |

File hasil yang ada: `DESIGN_PLAN_ruang-tumbuh.md` (v0.10, berisi kontrak API), `UIUX_ruang-tumbuh.md` (v1.1), `FRONTEND_ruang-tumbuh.md` (v1.0), `BACKEND_ruang-tumbuh.md` (v1.0), `security.md` (v1.0), `task.md` (v1.0), `KOREKSI_STITCH_ruang-tumbuh.md`, `mockups/` (index, `styles.css`, p01 sampai p20, 4 halaman sistem), dan restore point ini.

---

## 4. Keputusan terkunci (dari RP-01, tetap berlaku)

**Cakupan fitur (dari user):**
* Lupa password dan kirim ulang email verifikasi masuk MVP (Must).
* Katalog acara hanya daftar, urut terbaru. Tanpa pencarian dan filter.
* Mahasiswa dapat mengedit nama dan NIM di profil.

**Login dan akun (dari user):**
* Halaman login publik hanya untuk mahasiswa dan penyelenggara. Server menentukan jenis akun dari email, dan hanya memeriksa tabel `students` dan `organizations`.
* Login Super Admin berada di **subdomain terpisah** (halaman P-18), tidak tampil di login publik.
* Lupa password tidak berlaku untuk Super Admin (akun dibuat lewat seed).
* Kirim ulang email verifikasi ada di P-05 dan di banner dasbor.
* Halaman sistem (404, 403, error, maintenance) tidak diberi ID P-xx, tetapi tetap didesain.

**Usulan yang diterima (menyelesaikan temuan dokumen sumber):**
1. Baris `organization_verifications` dibuat **saat dokumen diunggah** (setelah email terverifikasi), bukan saat sign up. Sebelum itu UI menampilkan "belum mengunggah dokumen", diturunkan dari ketiadaan baris pengajuan, tanpa mengubah enum.
2. Mahasiswa yang emailnya belum terverifikasi tidak boleh mendaftar acara.
3. Status `ATTENDED` ada di enum tetapi tidak dipakai di UI MVP.
4. Jenis field form dinamis: `text`, `textarea`, `number`, `dropdown`, `checkbox`.
5. Saat mengedit acara `PUBLISHED`, kuota tidak boleh di bawah `current_registered`.

**Rancangan subdomain admin (rekomendasi Claude, mengikuti rencana user):**
* Cookie sesi admin **host-only** (tanpa atribut `Domain`), nama berbeda dari cookie publik (contoh `__Host-rt_admin`).
* Endpoint login admin terpisah. Endpoint login publik menolak kredensial admin dengan pesan generik yang sama seperti salah password.
* Rute admin hanya dilayani di host admin. Di host publik, `/admin/*` mengembalikan 404.
* API tetap memaksa `account_type = ADMIN` dan `role = SUPER_ADMIN`.
* CORS menambahkan origin admin. Rate limit login admin lebih ketat. Opsi: allowlist IP atau VPN.
* MVP tetap satu codebase `apps/web` dengan routing berbasis host di `middleware.ts`.

---

## 5. Referensi desain: Stitch (BARU di RP-02)

**Sumber:** tiga zip buatan user, dibuat sebelum PRD. Total 38 layar, desktop saja (tidak ada versi mobile).

| Paket | Isi | Layar |
|---|---|---|
| Mahasiswa dan penyelenggara | Beranda, kegiatan, kampus, pendaftaran saya, profil mahasiswa; dasbor, tambah kegiatan (3 langkah dan pop-up), kelola kegiatan (dan pop-up hapus, tutup), data pendaftar, profil penyelenggara | 16 |
| Admin | Dasbor analitik, verifikasi penyelenggara (antrean, terverifikasi, ditolak, modal review), laporan masalah, pengaturan sistem (4 tab) | 12 |
| Login | Login, sign up (mahasiswa dan penyelenggara), unggah berkas, pending verifikasi, lupa, link terkirim, buat sandi baru, sandi diubah, maintenance | 10 |

**Status pemetaan ke 18 halaman terkunci** (detail di `KOREKSI_STITCH_ruang-tumbuh.md`):

* **Sesuai:** P-06, P-07.
* **Ada, perlu koreksi:** P-01, P-03, P-04, P-08, P-10, P-11 (sebagian), P-12, P-13, P-14, P-15, P-16, P-17.
* **Belum ada desain:** P-02, P-05, P-09, P-18. Juga form builder (F-10), dialog batalkan acara (F-09), dialog batalkan pendaftaran (F-14), tombol Tolak di review, state `NEED_MORE_DOCS` dan `REJECTED` di P-11, dan seluruh versi mobile.
* **10 layar di luar peta:** kampus, dasbor penyelenggara, profil penyelenggara, laporan masalah (2), pengaturan sistem (4), maintenance. `beranda_mahasiwa` digabung ke P-01.

**Temuan terbesar:** alur seleksi (Menunggu, Diterima, Ditolak, berkas dari mahasiswa), konsep per kampus, kategori/lokasi/biaya/tanggal yang tidak ada di PDM, unggah dokumen yang menempel di sign up, "hapus permanen" yang bertentangan dengan soft delete.

**Token dari Stitch:** font Plus Jakarta Sans; dua palet bercampur (Material `#1D6AE5` dan slate Tailwind `#2563EB`); ikon Material Symbols (stack memakai lucide-react). **Usulan** (belum dikunci): primary `#2563EB`, primary-soft `#EFF6FF`, canvas `#F8FAFC`, text `#0F172A`, text-muted `#475569`. Empat pemakaian warna Stitch gagal kontras dan harus diganti (amber, emerald, slate-400, merah).

---

## 6. Keputusan D-1 sampai D-9

### 6.1. Jawaban user (RP-03, 27 Okt 2026)

| # | Jawaban user | Tafsiran | Dampak |
|---|---|---|---|
| D-1 | "pertahankan" | **Alur seleksi pendaftar dipertahankan** (usulan awal adalah membuangnya). Perlu konfirmasi detail. | PRD dan PDM berubah: status pendaftaran, kuota, berkas mahasiswa, UI P-02, P-08, P-13, P-14 |
| D-2 | "ya" | Tambah `events.category` (label, tanpa filter) | PDM berubah |
| D-3 | "ya" | Tambah `events.location`. Tanggal selesai dan tanggal buka tetap tidak dipakai (default). | PDM berubah |
| D-4 | "sesuaikan PDM" | **Banyak berkas per pengajuan verifikasi**: PDM disesuaikan dengan tabel baru `organization_verification_documents` | PDM dan Tech Stack berubah |
| D-5 sampai D-9 | belum dijawab | Default sementara dipakai (lihat 6.2), kecuali user mengoreksi | D-5 bergantung pada D-1 (tabel pendaftar) |

**Jawaban detail seleksi (RP-04):**
* Seleksi **opsional per acara** (toggle "Butuh Seleksi?").
* Berkas CV/Transkrip/Portofolio di Stitch **hanya tampilan, bukan data asli**. Tidak ada unggah berkas dari mahasiswa. Informasi tambahan diminta lewat form dinamis (F-10).
* Pendaftar yang menunggu seleksi **tidak mengurangi kuota**. Kuota terisi saat diterima.
* D-5 sampai D-9: **pakai semua default** (Bagian 6.2).

**Implikasi D-1 yang harus dirancang** (setelah jawaban detail): enum `registration_status` bertambah (usulan `PENDING`, `ACCEPTED`, `REJECTED` selain `REGISTERED`/`CANCELLED`, atau pemetaan ulang), kolom `events.requires_selection`, tabel berkas pendaftar bila dipertahankan, email hasil seleksi (F-17), dan aksi Terima/Tolak (serta catatan) di P-14. Pendaftaran 1-klik di P-02 hanya berlaku untuk acara tanpa seleksi.

### 6.2. Usulan awal RP-02 (D-5 sampai D-9 masih berlaku sebagai default)

| # | Keputusan | Default usulan |
|---|---|---|
| D-1 | Alur seleksi pendaftar | Buang dari MVP |
| D-2 | Kategori acara | Tambah `events.category` (label saja) |
| D-3 | Lokasi, tanggal selesai, tanggal buka pendaftaran | Tambah `events.location` saja |
| D-4 | Dokumen verifikasi | Satu berkas per pengajuan |
| D-5 | Data kampus, fakultas, prodi mahasiswa | Buang |
| D-6 | Dasbor dan profil penyelenggara | Tambah sebagai P-19 dan P-20 versi ringan |
| D-7 | Ubah kata sandi saat login | Tambah ke P-10 dan P-20 |
| D-8 | "Ingat saya" | Buang |
| D-9 | Kebijakan password (8 karakter, huruf besar, angka, karakter khusus) | Jadikan resmi |

**Masih terbuka dari RP-01:**
* Nama domain produksi dan subdomain admin (placeholder `admin.<domain>`).
* Satu codebase atau `apps/admin` terpisah (default satu codebase).
* Pencarian katalog ditunda, indeks `tsvector` tidak dibuat di MVP.
* Mode gelap: belum ditanyakan, Stitch tidak memakainya. Default: mode terang saja.

---

## 7. Daftar fitur (terkunci, belum berubah)

| ID | Fitur | Prioritas | Role |
|---|---|---|---|
| F-01 | Sign up mahasiswa (email biasa) | Must | Student |
| F-02 | Sign up penyelenggara (email institusi, validasi domain `@ac.id` di API) | Must | Organizer |
| F-03 | Verifikasi email dan kirim ulang tautan | Must | Student, Organizer |
| F-04 | Login dan logout mahasiswa dan penyelenggara (JWT di HttpOnly cookie) | Must | Student, Organizer |
| F-05 | Lupa dan reset password | Must | Student, Organizer |
| F-06 | Pengajuan verifikasi organizer: unggah dokumen, lihat status dan catatan, unggah ulang saat `NEED_MORE_DOCS` | Must | Organizer |
| F-07 | Review verifikasi oleh admin: lihat dokumen, setujui, tolak, minta dokumen tambahan (catatan wajib) | Must | Super Admin |
| F-08 | Kelola acara: buat draf, unggah poster, edit, publikasikan, hapus draf (milik sendiri saja) | Must | Organizer |
| F-09 | Pembatalan acara dengan alasan wajib, email ke pendaftar aktif | Must | Organizer |
| F-10 | Form pendaftaran dinamis (builder dan renderer) | Must | Organizer, Student |
| F-11 | Daftar pendaftar dan ekspor CSV/Excel | Must | Organizer |
| F-12 | Katalog dan detail acara (daftar saja, urut terbaru) | Must | Publik, Student |
| F-13 | Pendaftaran acara 1-klik dengan kuota aman (`FOR UPDATE`) | Must | Student |
| F-14 | Batalkan pendaftaran dan daftar ulang | Must | Student |
| F-15 | Dasbor mahasiswa: riwayat pendaftaran dan e-ticket | Must | Student |
| F-16 | Edit profil mahasiswa (nama dan NIM) | Should | Student |
| F-17 | Notifikasi email lewat antrean | Must | Semua |
| F-18 | Dasbor analitik admin (pendaftaran harian student dan organizer) | Should | Super Admin |
| F-19 | PWA dan tampilan mobile-first | Should | Semua |
| F-20 | Login Super Admin di subdomain terpisah | Must | Super Admin |

Jika D-6 dan D-7 diterima, F-21 (dasbor dan profil penyelenggara) dan penambahan ubah kata sandi ke F-05 menjadi usulan perubahan daftar fitur. Belum dikunci.

---

## 8. Peta halaman (terkunci, belum berubah)

| ID | Halaman | Host | Route | Fitur |
|---|---|---|---|---|
| P-01 | Katalog | publik | `/` | F-12 |
| P-02 | Detail acara dan pendaftaran | publik | `/events/[id]` | F-12, F-13, F-10 |
| P-03 | Sign up (2 tab) | publik | `/signup` | F-01, F-02 |
| P-04 | Login (mahasiswa dan penyelenggara) | publik | `/login` | F-04 |
| P-05 | Verifikasi email | publik | `/verify-email` | F-03 |
| P-06 | Lupa password | publik | `/forgot-password` | F-05 |
| P-07 | Reset password | publik | `/reset-password` | F-05 |
| P-08 | Riwayat pendaftaran | publik | `/student/registrations` | F-14, F-15 |
| P-09 | E-ticket | publik | `/student/registrations/[id]` | F-15 |
| P-10 | Profil mahasiswa | publik | `/student/profile` | F-16 |
| P-11 | Status verifikasi dan unggah dokumen | publik | `/organizer/verification` | F-06 |
| P-12 | Daftar acara saya | publik | `/organizer/events` | F-08, F-09 |
| P-13 | Buat/edit acara (termasuk form builder) | publik | `/organizer/events/new`, `/organizer/events/[id]/edit` | F-08, F-10 |
| P-14 | Pendaftar acara dan ekspor | publik | `/organizer/events/[id]/registrations` | F-11 |
| P-15 | Antrean verifikasi | **admin** | `/verifications` | F-07 |
| P-16 | Detail review verifikasi | **admin** | `/verifications/[id]` | F-07 |
| P-17 | Dasbor analitik | **admin** | `/` | F-18 |
| P-18 | Login admin | **admin** | `/login` | F-20 |

Route group di `apps/web`: `(public)`, `(auth)`, `(student)`, `(organizer)`, `(admin)`. Route group `(admin)` hanya dilayani pada host admin.

Catatan dari Stitch untuk Fase 2: P-16 di Stitch berbentuk modal, bukan halaman penuh. Jika dipertahankan sebagai modal, route `/verifications/[id]` tetap ada (modal ber-URL) agar tautan dapat dibagikan. Perlu konfirmasi saat menulis `UIUX`.

---

## 9. Catatan temuan dokumen sumber (untuk Fase 6)

* Tech Stack bagian sign up menyisipkan baris `organization_verifications (PENDING)` saat sign up, bertentangan dengan `document_key NOT NULL` di PDM dan alur PRD. Sudah diputuskan: baris dibuat saat unggah dokumen. Tech Stack dan PDM perlu disesuaikan.
* `events.poster_url VARCHAR(255)` perlu dipastikan menyimpan object key (alur presigned URL), bukan URL penuh.
* Endpoint dan fitur baru yang belum ada di PRD V4: lupa/reset password, kirim ulang verifikasi, edit profil mahasiswa, login admin terpisah. Tabel DB tambahan diperlukan untuk token reset password dan token verifikasi email (belum ada di PDM). `[PERLU KONFIRMASI]` di Fase 3/4.
* **Baru dari Stitch:** setelah reset password, layar menjanjikan semua sesi dinonaktifkan. JWT stateless belum mendukungnya. Perlu `password_changed_at` atau versi token. Putuskan di Fase 3/4.
* **Baru dari Stitch:** `events` belum punya kolom lokasi. Acara tanpa lokasi atau tautan online tidak lengkap. Usulan D-3.
* **Baru dari Stitch:** pesan layar "link reset terkirim" menampilkan email target. Pesan di API wajib sama baik email terdaftar maupun tidak (anti-enumerasi). Masukkan ke `security.md`.
* **Baru dari Stitch:** layar review memuat KTM ketua. Dokumen identitas pribadi harus berada di bucket privat dan masuk kebijakan retensi di `security.md`.
* **Baru dari Stitch:** kredensial SMTP tidak boleh diatur dari UI admin. Tetap di environment.

---

## 9A. Perubahan Shared Contract (RP-05, TERKUNCI)

### Fitur baru dan berubah

| ID | Fitur | Prioritas | Role | Catatan |
|---|---|---|---|---|
| F-21 (baru) | Seleksi pendaftar opsional: penyelenggara menerima atau menolak pendaftar (catatan opsional), email hasil seleksi | Must | Organizer, Student | Dari D-1 |
| F-22 (baru) | Dasbor penyelenggara (ringkasan) dan profil penyelenggara (lihat identitas, ubah kata sandi) | Should | Organizer | Dari D-6 |
| F-05 (diperluas) | Lupa/reset password **ditambah ubah kata sandi saat login** (mahasiswa di P-10, penyelenggara di P-20) | Must | Student, Organizer | Dari D-7. Kebijakan password resmi: min 8 karakter, huruf besar, angka, karakter khusus (D-9). |
| F-13 (berubah) | Pendaftaran acara. Tanpa seleksi: 1-klik, langsung terdaftar. Dengan seleksi: "Ajukan pendaftaran", status Menunggu. | Must | Student | |
| F-14 (berubah) | Batalkan pendaftaran (juga saat Menunggu) dan daftar ulang | Must | Student | Setelah ditolak tidak boleh mendaftar ulang (usulan) |
| F-06 (berubah) | Pengajuan verifikasi: **banyak berkas** per pengajuan (maks 5 berkas, 5 MB per berkas, usulan) | Must | Organizer | Dari D-4 |
| F-10 (catatan) | Form dinamis menjadi satu-satunya cara meminta informasi tambahan ke pendaftar (menggantikan "berkas wajib" Stitch) | Must | Organizer, Student | |

Dibuang dari kontrak: login lewat NIM, "Ingat saya", pemilih kampus, bookmark, lonceng in-app, 2FA, laporan masalah, pengaturan sistem, fakultas/prodi mahasiswa, pengelolaan SMTP dari UI, aksi batch tolak, hapus permanen arsip.

### Halaman baru

| ID | Halaman | Host | Route | Fitur |
|---|---|---|---|---|
| P-19 | Dasbor penyelenggara | publik | `/organizer` | F-22 |
| P-20 | Profil penyelenggara | publik | `/organizer/profile` | F-22, F-05 |

Halaman lain tetap. Perubahan perilaku: P-02 (tombol sesuai ada tidaknya seleksi), P-08 (status Terdaftar/Diterima, Menunggu, Ditolak, Dibatalkan), P-10 (ubah sandi), P-11 (multi berkas), P-13 (toggle seleksi, kategori, lokasi, form builder), P-14 (Terima/Tolak, tanpa kolom kampus dan prodi), P-12 (label status turunan, dialog batalkan).

### Model seleksi (usulan)

* `events.requires_selection BOOLEAN NOT NULL DEFAULT false`. Hanya bisa diubah selama `DRAFT` (terkunci setelah `PUBLISHED`).
* Enum `registration_status` menjadi: `PENDING`, `REGISTERED`, `REJECTED`, `ATTENDED`, `CANCELLED`. `REGISTERED` berarti terdaftar atau diterima dan **memakai kuota**. Label UI untuk `REGISTERED`: "Terdaftar" (tanpa seleksi) atau "Diterima" (dengan seleksi). `ATTENDED` tetap tidak dipakai di UI.
* Kolom baru `event_registrations.decision_note TEXT NULL` (catatan opsional penyelenggara) dan `decided_at TIMESTAMPTZ NULL`.
* Alur: acara tanpa seleksi, daftar langsung `REGISTERED` (`FOR UPDATE`, kuota +1). Acara dengan seleksi, daftar menjadi `PENDING` (kuota tidak berubah). Aksi Terima mengunci baris acara, memeriksa kuota, mengubah ke `REGISTERED`, kuota +1. Jika kuota penuh, Terima ditolak. Aksi Tolak mengubah ke `REJECTED`.
* Pembatalan oleh mahasiswa: dari `PENDING` tanpa mengubah kuota, dari `REGISTERED` kuota -1.
* Menerima atau menolak masih boleh setelah `registration_deadline` (selama acara belum lewat dan `PUBLISHED`).
* Email (F-17): pendaftaran diterima sistem (`PENDING`), hasil Diterima, hasil Ditolak (dengan catatan), pembatalan acara ke `PENDING` dan `REGISTERED`.
* Status turunan di daftar acara penyelenggara tidak ada enum baru (K-4 di laporan koreksi). Kartu "Menunggu Seleksi" di P-19 = jumlah `PENDING`.

### Perubahan PDM yang akan diteruskan ke Fase 3/4

1. `events.category` (ENUM `event_category`: `SEMINAR`, `PELATIHAN`, `KEPANITIAAN`, `ASISTEN_DOSEN`, `PERTUKARAN`, `ORGANISASI`, `KOMPETISI`) berfungsi sebagai label dan warna kartu, **tanpa filter**.
2. `events.location VARCHAR(255) NOT NULL` (alamat atau tautan online).
3. `events.requires_selection`, perubahan enum `registration_status`, `event_registrations.decision_note`, `decided_at`.
4. Tabel baru `organization_verification_documents` (`id`, `verification_id` FK, `document_key`, `original_filename`, `mime_type`, `size_bytes`, `created_at`). Kolom `organization_verifications.document_key` dihapus. Satu pengajuan wajib memiliki minimal 1 berkas. Pengecekan "semua berkas valid" di modal review adalah gerbang UI, tidak disimpan.
5. `events.poster_url` menjadi object key. Tabel token verifikasi email dan reset password. Mekanisme pencabutan sesi setelah reset password (dari RP-01 dan RP-02).
6. Tech Stack: baris sign up tidak lagi menyisipkan `organization_verifications`.

### Usulan design tokens (belum dikunci)

Nuansa mengikuti Stitch: bersih, ramah, modern SaaS dengan aksen warna. Mode terang saja untuk MVP. Font Plus Jakarta Sans (`next/font`), ikon `lucide-react` (pengganti Material Symbols).

| Token | Nilai |
|---|---|
| `--color-primary` | `#2563EB` (putih di atasnya 5,17:1) |
| `--color-primary-soft` | `#EFF6FF`, teks di atasnya `#1D4ED8` |
| `--color-canvas` / `--color-surface` | `#F8FAFC` / `#FFFFFF` |
| `--color-border` | `#E2E8F0` |
| `--color-text` / `--color-text-muted` | `#0F172A` / `#475569` |
| `--color-text-subtle` (placeholder, metadata) | `#64748B` (bukan `#94A3B8`) |
| Kategori | biru `#2563EB` Seminar, ungu `#9333EA` Pelatihan, oranye `#EA580C` Kepanitiaan, teal, slate, dan dua lainnya diturunkan. Teks di atas blok poster memakai putih hanya jika kontras ≥ 4,5:1. |
| Status | sukses teks `#047857` di atas `#ECFDF5`; peringatan teks `#B45309` di atas `#FFFBEB`; bahaya teks `#B91C1C` di atas `#FEF2F2` |
| Radius | `sm 4px`, `md 8px`, `lg 12px`, `xl 16px`, `full` untuk pill dan avatar |
| Layout | sidebar 260 px (desktop), rail 80 px (tablet), drawer (mobile); katalog dan detail publik memakai header tanpa sidebar |
| Breakpoint | `sm 640`, `md 768`, `lg 1024`, `xl 1280` |

---

## 9B. Hasil Fase 2 (RP-05)

**Dikunci karena user menyetujui dua usulan (ditolak tidak dapat mendaftar lagi) dan menyatakan kategori di Stitch hanya tampilan:**
* Bagian 9A (F-21, F-22, P-19, P-20, model seleksi, perubahan PDM) dan design tokens dianggap disetujui. Tokens final identik dengan usulan RP-04 (primary `#2563EB`, Plus Jakarta Sans, mode terang saja).
* **Kategori** dibuat mengikuti PRD: `SEMINAR`, `WORKSHOP`, `KEPANITIAAN`, `LAINNYA` (label saja, tanpa filter). Daftar final masih `[PERLU KONFIRMASI]`.
* Pendaftar `REJECTED` bersifat final (tidak dapat mendaftar lagi pada acara yang sama).

**File dibuat:** `DESIGN_PLAN_ruang-tumbuh.md` (Shared Contract), `UIUX_ruang-tumbuh.md`, `mockups/` (24 halaman HTML, tanpa JavaScript, satu `styles.css`). Pemeriksaan otomatis di lebar 375 dan 1280 px: tidak ada scroll horizontal dan tidak ada galat skrip.

**Catatan insiden:** saat membangun mockup ditemukan file mockup lama (sisa proses sebelumnya, tanggal 27 Okt 17.03 sampai 17.10, termasuk `app.js` dan `sys-*.html`) di folder yang sama. `styles.css` lama tertimpa. File lama dipindahkan (tidak dihapus) ke `mockups/_arsip-sebelum-RP-05/`. Tidak dipakai di desain final. Boleh dihapus oleh user.

**Bertambah di `[PERLU KONFIRMASI]`:**
1. Daftar final kategori.
2. `events.published_at` untuk urutan "terbaru" di katalog.
3. Akses P-20 (ubah kata sandi) bagi penyelenggara belum terverifikasi.
4. Mekanisme pencabutan sesi setelah reset password.
5. Batas berkas verifikasi (usulan 5 berkas, 5 MB per berkas, PDF/PNG/JPG).
6. Domain produksi, subdomain admin, satu codebase atau `apps/admin`.

**Fase 3 harus mencakup (daftar endpoint awal):** auth (sign up dua jenis, verifikasi email, kirim ulang, login, logout, lupa dan reset, ubah kata sandi, login admin), katalog dan detail acara, pendaftaran (daftar, batal, daftar ulang, riwayat, tiket), seleksi (terima, tolak), acara penyelenggara (CRUD draf, terbitkan, batalkan, daftar pendaftar, ekspor), form dinamis (skema dan validasi), verifikasi (unggah berkas lewat presigned URL, status, riwayat, review admin, pratinjau berkas), profil mahasiswa, statistik admin harian.

---

## 9C. Hasil Fase 3: Kontrak API (RP-06)

**Lokasi:** `DESIGN_PLAN_ruang-tumbuh.md` Bagian 3.8 (3.8.1 konvensi, 3.8.2 kode error, 3.8.3 objek bersama, 3.8.4 daftar endpoint, 3.8.5 detail, 3.8.6 pemicu email, 3.8.7 keputusan). Bagian 3.6, 4, dan 5 di file itu ikut diperbarui. Kontrak **tidak** disalin ke file ini; sumber tunggalnya `DESIGN_PLAN`.

**Ringkasan bentuk:** REST `/api/v1`, JSON `camelCase`, waktu ISO UTC. Sukses `{data, meta?}`, error `{error:{code,message,details?,requestId}}`. Paginasi offset, `meta.counts` untuk tab. Cookie `__Host-rt_session` (publik) dan `__Host-rt_admin` (admin, host admin saja). Pengalihan pasca login lewat `Account.homePath`.

**43 endpoint (A-01 sampai A-43):**

| Kelompok | ID | Isi |
|---|---|---|
| Auth | A-01 sampai A-10 | sign up mahasiswa dan penyelenggara, verifikasi email, kirim ulang, login, logout, me, lupa, reset, ubah kata sandi |
| Katalog | A-11, A-12 | daftar dan detail acara (publik) |
| Mahasiswa | A-13 sampai A-18 | profil (lihat, ubah), daftar acara, daftar pendaftaran, tiket, batal |
| Penyelenggara | A-19 sampai A-23 | profil, status verifikasi, ajukan verifikasi, presigned upload, dasbor |
| Acara | A-24 sampai A-30 | daftar, buat draf, detail, ubah, terbitkan, batalkan, hapus draf |
| Pendaftar | A-31 sampai A-34 | daftar, terima, tolak, ekspor CSV/XLSX |
| Admin | A-35 sampai A-42 | login, logout, me, antrean, detail, pratinjau berkas, keputusan, analitik harian |
| Operasional | A-43 | health |

**Turunan yang dihitung server:** `displayStatus` acara (`DRAFT`, `OPEN`, `QUOTA_FULL`, `REGISTRATION_CLOSED`, `ENDED`, `CANCELLED`, urutan evaluasi di 3.8.1) dan `verificationState` (`NOT_SUBMITTED` ditambah empat nilai enum). Tab P-12 (`draft`, `open` = OPEN+QUOTA_FULL, `closed`, `ended`, `cancelled`) dipetakan dari `displayStatus`.

**Aturan kunci yang ditetapkan:**
* Login hanya memeriksa `students` dan `organizations`. Pesan gagal generik. Anti-enumerasi di login, lupa, dan kirim ulang (sign up sengaja eksplisit "email sudah terdaftar").
* Pendaftaran (A-15): kunci `events` dulu, lalu `event_registrations`. Tanpa seleksi `REGISTERED` (+1 kuota), dengan seleksi `PENDING` (kuota tetap). `CANCELLED` dipulihkan di baris yang sama, `REJECTED` final.
* Terima (A-32) mengunci baris acara dan memeriksa kuota. Tolak (A-33) final. Batal acara (A-29) tidak mengubah baris pendaftaran, email ke `PENDING` dan `REGISTERED`.
* Verifikasi: baris pengajuan dibuat saat A-21, 1 sampai 5 berkas, `objectKey` harus berawalan folder organisasi pemanggil dan diperiksa `HEAD`. Pratinjau admin berupa presigned GET 120 detik dan dicatat. Keputusan (A-41) satu transaksi, notes wajib untuk `REJECTED` dan `NEED_MORE_DOCS`.
* Sumber daya milik orang lain dijawab 404.
* `verification_status` tidak ada di JWT, dibaca dari DB.

**Keputusan D-10 sampai D-20 (detail di 3.8.7):**

| # | Keputusan | Status |
|---|---|---|
| D-10 | Draf parsial: kolom acara `NULL`-able selama `DRAFT` (CHECK wajib terisi saat terbit) | **Disetujui user (28 Okt)** |
| D-11 | Form dinamis terkunci begitu acara terbit punya baris pendaftaran apa pun (opsi A murni, tanpa pengecualian `label`) | **Disetujui user (28 Okt, opsi A)** |
| D-12 | `description` acara berupa Markdown tanpa HTML mentah | **Disetujui user (28 Okt)** |
| D-13 | Sesi publik 7 hari, admin 8 jam, pencabutan lewat `password_changed_at` | Default |
| D-14 | Sumber daya orang lain dijawab 404 | Default |
| D-15 | Acara seleksi: pengajuan ditolak `QUOTA_FULL` bila kuota diterima penuh | Default |
| D-16 | Poster JPG/PNG/WebP maks 2 MB | Default |
| D-17 | Sign up penyelenggara menolak domain email gratis, selebihnya lolos ke verifikasi manual | Default |
| D-18 | "2 hari kerja" = Senin sampai Jumat WIB tanpa libur | Default |
| D-19 | Analitik admin per hari WIB | Default |
| D-20 | P-20, A-19, A-10 terbuka untuk penyelenggara belum `APPROVED` | Default |

**Perubahan PDM dan Tech Stack baru** (3.6 nomor 7 sampai 13): `password_changed_at` di tiga tabel, draf parsial, bentuk `dynamic_form_schema` (`field`, `label`, `type`, `required`, `options`), tabel token (`email_verification_tokens`, `password_reset_tokens`), transaksi pendaftaran Tech Stack diganti alur A-15, pengalihan organizer belum `APPROVED` dilakukan di layout bukan `middleware.ts`, `description` Markdown.

**Temuan awal untuk Fase 6** (10 butir, lengkap di `DESIGN_PLAN` Bagian 4): konflik draf parsial dengan PDM, state P-14 "bukan milik penyelenggara" menjadi 404, state "belum terverifikasi" di P-12/P-13/P-19 menjadi pengalihan, enumerasi di sign up, retensi dokumen identitas, state "acara dibatalkan" diturunkan dari status acara.

**Penyesuaian UIUX yang tertunda** (dikerjakan sambil Fase 4, tidak mengubah token): teks state P-14 (jadi halaman 404) dan state "belum terverifikasi" di P-12, P-13, P-19.

---

## 9D. Hasil Fase 4 bagian Frontend (RP-08)

**Lokasi:** `FRONTEND_ruang-tumbuh.md` v1.0 (12 bagian). Tidak ada perubahan token atau nama di Shared Contract.

**Isi:** (1) stack dan dua paket tambahan, (2) struktur folder `apps/web`, (3) routing, guard, `middleware.ts`, (4) token ke Tailwind v4 dan shadcn, (5) komponen dan kode kunci, (6) TanStack Query, kunci, galat global, ISR, (7) klien API, pemetaan **43 endpoint ke hook dan halaman**, invalidasi per mutasi, upload, ekspor, (8) form dan Zod bersama, form dinamis, (9) auth sisi klien, (10) performa, SEO, PWA, a11y, (11) konvensi, lint, testing, (12) pertanyaan terbuka.

**Keputusan Frontend yang ditetapkan:**
* Satu codebase `apps/web`. Route admin berada di folder fisik `app/(admin)/adm/...` dan di-*rewrite* oleh `middleware.ts` berdasarkan host agar `/` dan `/login` (P-01/P-04 vs P-17/P-18) tidak bertabrakan. `/adm` dan `/admin` dijawab 404 di host mana pun.
* `middleware.ts` hanya guard kasar untuk UX (cookie ada, jenis akun dari payload JWT tanpa verifikasi). Guard otoritatif ada di layout (`GET /auth/me`) dan API. `verification_status` tidak ada di JWT, pengalihan ke P-11 dilakukan di layout `(organizer)`.
* Token memakai nama persis seperti UIUX 3.4 di dalam `@theme static` (Tailwind v4). Padanan v3 dijelaskan.
* Server state hanya TanStack Query. Tanpa *optimistic update*. P-01 dan P-02 ISR 60 detik tanpa cookie, kartu pendaftaran dimuat klien.
* Kartu pendaftaran P-02: 13 state UIUX dikelompokkan menjadi 10 `kind` lewat fungsi murni `resolveCardState` (urutan evaluasi: acara dibatalkan, penyelenggara, status pendaftaran, ditutup, kuota penuh, belum login, email belum terverifikasi, boleh daftar).
* Wizard P-13: draf pertama lewat A-25, selanjutnya A-27 hanya field yang berubah. Galat `EVENT_INCOMPLETE` dipetakan ke langkah pemilik field. Builder form dikunci bila `status = PUBLISHED` dan `hasRegistrations` (D-11).
* Upload: presign lalu `PUT` via XHR (progres). Ekspor: `fetch` blob (agar `429` dapat ditangani).
* PWA: hanya katalog publik di-cache (*StaleWhileRevalidate* 60 detik). Semua endpoint lain NetworkOnly. Host admin tanpa service worker. Tiket offline tidak ada di MVP.
* Paket tambahan di luar Tech Stack: `react-markdown` + `rehype-sanitize` (D-12) dan `@dnd-kit/*` (urut ulang pertanyaan).

**Perubahan kontrak dari Fase 4 (sudah masuk `DESIGN_PLAN` v0.8):** `OrganizerEvent` mendapat `hasRegistrations` (A-26, A-27). D-11 dikunci opsi A. Temuan Bagian 4 nomor 11 sampai 13 ditambahkan.

**Perubahan UIUX 1.1** (tanpa token): state P-14 "bukan milik penyelenggara" jadi 404, state "belum terverifikasi" di P-12/P-13/P-19 jadi pengalihan, kartu P-02 ditulis 13 state (10 jenis), builder P-13 hanya baca saat terkunci. **Mockup P-12, P-13, P-14, P-19 belum diperbarui** dan masih memuat state lama.

**Diminta dari BACKEND:** `hasRegistrations` di A-26/A-27, header `Retry-After` pada `429`, `requestId` di setiap error, `Content-Disposition` di A-34, CORS bucket untuk `PUT` dari origin web, `Host` asli diteruskan proxy ke API (pemisah host publik dan admin).

**Terbuka (di `FRONTEND` Bagian 12):** pendekatan folder `adm` vs `apps/admin`, pembatalan cache katalog via `/api/revalidate`, pencatatan paket tambahan di Tech Stack, nama domain produksi untuk CORS dan `remotePatterns`, pembaruan mockup.

---

## 9E. Hasil Fase 4 bagian Backend (RP-09)

**Lokasi:** `BACKEND_ruang-tumbuh.md` v1.0 (16 bagian). Tidak ada perubahan nama di Shared Contract.

**Isi:** (1) prinsip, (2) struktur `apps/api` dan `packages/db`, (3) **DDL gabungan** (PDM V4 + 3.6 + D-10..D-20), Drizzle, query kunci, (4) konvensi API dan penanganan galat, (5) auth, cookie, guard, login, token, (6) alur bisnis per modul dengan urutan evaluasi galat dan transaksi, (7) validasi dan sanitasi Markdown, (8) email dan antrean, (9) storage dan unggah, (10) rate limit, (11) keamanan, (12) logging dan health, (13) env, migrasi, seed, PgBouncer, (14) pengujian, (15) **pemetaan 43 endpoint ke modul, guard, tabel, efek samping** dan pemetaan fitur, (16) perubahan yang diteruskan dan pertanyaan terbuka.

**Keputusan Backend yang ditetapkan:**
* Skema akhir: `events` dengan `category`, `location`, `requires_selection`, `published_at`, `poster_key`. Kolom wajib boleh `NULL` selama `DRAFT`, dijaga `chk_complete`. `dynamic_form_schema` dan `dynamic_form_responses` `NOT NULL` dengan default. Tabel baru: `organization_verification_documents`, `email_verification_tokens`, `password_reset_tokens`. `password_changed_at` di tiga tabel akun. Pagar tambahan: `chk_published_at`, `chk_draft_delete`, `chk_form_array`, `chk_reg_cancelled`, `chk_reg_rejected`, trigger `events_lock_selection`.
* Dua proses dari satu image: `main.ts` (HTTP) dan `worker.ts` (BullMQ + job terjadwal).
* JWT HS256 dengan dua rahasia dan `aud` berbeda (publik dan admin). Guard membaca akun dari DB tiap request (status verifikasi, email, `password_changed_at`), bukan dari JWT. Urutan guard: Host, Throttler, Origin, JWT, Roles, EmailVerified, VerifiedOrganizer.
* Urutan kunci transaksi: baris `events` dulu, lalu `event_registrations`. Urutan galat A-15 final: email terverifikasi, acara, pendaftaran yang ada, kuota, validasi form.
* Login: hitung hanya percobaan gagal (Redis, kunci email ter-hash dan IP), hash tiruan agar waktu seragam, Argon2id 19 MiB, timeCost 2.
* Presigned `PUT` menandatangani `Content-Type` dan `Content-Length` persis (kontrak A-22 disesuaikan). Server memeriksa ulang lewat `HEAD` dan magic bytes saat objek dirujuk.
* Email: job hanya berisi ID, data dibaca saat diproses, `jobId` deterministik, dikirim setelah commit. Risiko diterima: email dapat hilang antara commit dan antre (opsi tabel outbox).
* Cache katalog: Redis 15 detik, versi naik hanya saat terbit, ubah, batal, hapus (bukan saat pendaftaran).
* Job terjadwal: `purge-tokens`, `purge-orphan-uploads`, `reconcile-quota` (hanya melaporkan selisih).
* Analitik per hari WIB, deret tanpa celah. "Terlambat" = `PENDING` lebih dari 2 hari kerja Senin sampai Jumat WIB tanpa libur (`overdueCutoff`).
* Sanitasi `description`: buang HTML mentah dan skema tautan berbahaya (D-12), Frontend lapisan kedua.

**Perubahan kontrak (sudah masuk `DESIGN_PLAN` v0.9):** A-22 (ukuran ditandatangani persis), A-15 (urutan galat final), temuan Bagian 4 nomor 14 sampai 17.

**Perlu diteruskan:** `pdm_ruang_tumbuh_v4.md` naik ke V5 dan Tech Stack V4 diperbarui (daftar di `BACKEND` 16.1). Belum dikerjakan, bisa dibuat atas permintaan.

**Terbuka (`BACKEND` 16.2):** penyedia storage dan CDN, Resend atau SMTP dan domain pengirim, retensi log dan dokumen verifikasi, jalur pemulihan akun terhapus lunak, batas 10.000 karakter Markdown dan 100.000 kuota.

---

## 9F. Hasil Fase 5 (RP-10)

**Lokasi:** `security.md` v1.0 dan `task.md` v1.0. Tidak ada perubahan nama di Shared Contract.

**`security.md`** (11 bagian): (1) aset AS-1..8, aktor, batas kepercayaan, (2) 26 ancaman T-01..T-26, (3) **40 kontrol S-01..S-40** per kelompok (autentikasi dan sesi, otorisasi dan integritas, input dan web, upload dan storage, data dan retensi, secret dan infrastruktur, logging, rantai pasok dan ketersediaan) dengan kolom endpoint/halaman, implementasi, dan uji, (4) matriks akses dan aturan untuk **43 endpoint**, (5) **angka rate limit final** (sama dengan `DESIGN_PLAN` 3.8.1, dikunci), (6) kebijakan retensi, (7) 13 risiko diterima R-01..R-13 dengan kontrol penahan dan pemicu tinjau ulang, (8) respons insiden ringkas, (9) temuan 18 sampai 26 dan keputusan baru, (10) daftar periksa rilis, (11) pemetaan F-xx ke S-xx.

**`task.md`** (9 bagian): 89 tugas di 6 minggu sesuai timeline PRD (W1 17, W2 16, W3 17, W4 13, W5 13, W6 13), kolom ID, fitur, peran, deskripsi, **dependensi**, **kriteria selesai**, status, penanggung jawab, catatan. Definisi Selesai, gerbang G1 sampai G6, **indeks per fitur F-01..F-22**, jalur kritis, **jalur potong** (F-19, F-18, F-22, F-16, urutan itu), riwayat perubahan. Status awal: 5 `Selesai` (W1-01, W1-02, W1-05, W1-06, W1-07), 2 `Review` (`security.md`, `task.md`), 7 `Terblokir` (menunggu K-1..K-6 atau D-21..D-26), sisanya `Belum`. Penanggung jawab kosong.

**Keputusan baru (default berlaku sampai diubah):**

| # | Keputusan | Default |
|---|---|---|
| D-21 | Retensi dokumen verifikasi dan akun terhapus lunak | `REJECTED` 90 hari, `APPROVED` 12 bulan, organisasi terhapus 30 hari. Objek dihapus, baris tetap (`purged_at`). Anonimisasi akun manual |
| D-22 | Retensi jawaban form dinamis, peringatan di builder P-13 | Dikosongkan 365 hari setelah `event_date`. Peringatan data sensitif di P-13 |
| D-23 | Retensi log dan backup | Log aplikasi 30 hari, log keamanan 12 bulan, backup 30 hari |
| D-24 | CSP MVP | `'unsafe-inline'` pada `script-src`, Report-Only dulu (R-07) |
| D-25 | Allowlist IP atau VPN host admin | Direkomendasikan, tidak wajib di MVP |
| D-26 | Halaman Kebijakan Privasi statis | Ya |

**Pemetaan nama K-1..K-6** (item terbuka lama, dipakai di `task.md`): K-1 storage dan CDN, K-2 Resend atau SMTP dan domain pengirim, K-3 domain produksi dan subdomain admin, K-4 daftar final kategori, K-5 `published_at`, K-6 satu codebase atau `apps/admin`.

**Temuan baru** (`DESIGN_PLAN` Bagian 4 nomor 18 sampai 26): admin tidak punya jalur ganti kata sandi (skrip `rotate-admin-password`), retensi butuh `purged_at`, log ekspor dan login admin belum ada di `BACKEND` 12, contoh form "riwayat penyakit" di PRD adalah data kesehatan, CSP bentrok dengan ISR, tidak ada halaman kebijakan privasi, **beda akses A-36** (`A` di 3.8.4 dan `BACKEND` 5.3, `P` di `BACKEND` 15), staging wajib HTTPS untuk cookie `__Host-`, beban baca akun per request.

**Pemeriksaan otomatis yang dijalankan:** 43 endpoint semuanya ada di matriks akses `security.md`; 40 S, 26 T, 13 R terdefinisi tanpa rujukan yatim; tiap F-01..F-22 punya tugas; semua dependensi `task.md` menunjuk ID yang ada.

**Perlu diteruskan:** PDM V5 (+ `purged_at` bila D-21), Tech Stack V5, `BACKEND` (skrip rotasi admin, 3 event log, A-36), `UIUX` (peringatan P-13, state berkas terhapus P-16, halaman privasi), mockup P-12/P-13/P-14/P-19 (belum selaras UIUX 1.1).

**Terbuka:** tinjauan hukum UU PDP sebelum rilis (di luar kemampuan dokumen), ukuran tim dan tanggal mulai untuk `task.md`, apakah Frontend dimulai di Minggu 3.

---

## 10. Prompt untuk melanjutkan

```
/design-plan-builder

Lanjutkan dari RESTORE_POINT_ruang-tumbuh-design-plan.md (RP-10).
File PRD, PDM, Tech Stack V4.0, DESIGN_PLAN_ruang-tumbuh.md (v0.10), UIUX_ruang-tumbuh.md (v1.1), FRONTEND_ruang-tumbuh.md (v1.0), BACKEND_ruang-tumbuh.md (v1.0), security.md (v1.0), task.md (v1.0), KOREKSI_STITCH_ruang-tumbuh.md, dan mockups.zip saya unggah ulang.
Fase 0 sampai 5 selesai. Keputusan D-10 sampai D-20 final. D-21 sampai D-26: [tulis setuju, atau ubah].
Mulai Fase 6: matriks keterlacakan (fitur, halaman, komponen, endpoint, tabel DB, aturan keamanan), pengecekan konsistensi (termasuk temuan 18 sampai 26), lalu PDM V5 dan Tech Stack V5. Buat restore point baru di setiap respon.
```

---

## 11. Riwayat checkpoint

| Checkpoint | Tanggal | Isi |
|---|---|---|
| RP-01 | 27 Okt 2026 | Fase 0 dan 1 selesai, 20 fitur dan 18 halaman terkunci, keputusan login admin subdomain |
| RP-02 | 27 Okt 2026 | Stitch (3 zip, 38 layar) dibaca dan dikoreksi terhadap PRD, PDM, Tech Stack. Hasil: 2 sesuai, 12 perlu koreksi, 4 halaman belum ada desain, 10 layar di luar peta. 9 keputusan (D-1 sampai D-9) menunggu user. Tokens belum dikunci. |
| RP-03 | 27 Okt 2026 | User menjawab D-1 (seleksi dipertahankan), D-2 dan D-3 (tambah `category` dan `location`), D-4 (PDM disesuaikan untuk banyak berkas). D-5 sampai D-9 belum dijawab, default sementara. Tiga detail seleksi ditanyakan sebelum tokens dikunci. |
| RP-04 | 27 Okt 2026 | Detail seleksi dijawab: opsional per acara, berkas mahasiswa di Stitch hanya tampilan (dibuang), kuota hanya dari yang Diterima. D-5 sampai D-9 pakai default. Bagian 9A ditulis: F-21, F-22, P-19, P-20, model seleksi, perubahan PDM, usulan tokens. Menunggu persetujuan user. |
| RP-05 | 28 Okt 2026 | Fase 2 selesai: Shared Contract dan tokens terkunci (`DESIGN_PLAN`), `UIUX`, 20 mockup dan 4 halaman sistem dibuat dan diperiksa. Kategori mengikuti PRD. Ditolak tidak dapat mendaftar lagi. File mockup lama diarsipkan. Berikutnya Fase 3. |
| RP-06 | 28 Okt 2026 | Fase 3 selesai: kontrak API 43 endpoint di `DESIGN_PLAN` 3.8 (konvensi, kode error, objek bersama, detail per endpoint, pemicu email). `DESIGN_PLAN` naik ke v0.6 (3.6, 4, 5 diperbarui). Keputusan D-10 sampai D-20 ditulis, D-10 sampai D-12 menunggu user. Berikutnya Fase 4. |
| RP-07 | 28 Okt 2026 | User menyetujui D-10 (draf parsial) dan D-12 (Markdown). D-11 diminta dijelaskan ulang, opsi A/B/C diberikan, menunggu pilihan. `DESIGN_PLAN` naik ke v0.7. Belum mulai Fase 4. |
| RP-08 | 28 Okt 2026 | User memilih D-11 opsi A. Kontrak dikunci (`DESIGN_PLAN` v0.8: `hasRegistrations`, temuan 11 sampai 13). `UIUX` naik ke v1.1. `FRONTEND_ruang-tumbuh.md` v1.0 selesai (43 endpoint dipetakan ke hook dan halaman). Berikutnya BACKEND. |
| RP-09 | 28 Okt 2026 | `BACKEND_ruang-tumbuh.md` v1.0 selesai (DDL gabungan, guard, transaksi, email, storage, uji, 43 endpoint dipetakan). `DESIGN_PLAN` naik ke v0.9 (A-22, A-15, temuan 14 sampai 17). Fase 4 selesai. Berikutnya Fase 5. |
| RP-10 | 29 Okt 2026 | Fase 5 selesai: `security.md` v1.0 (40 kontrol, 26 ancaman, matriks 43 endpoint, rate limit final, retensi, 13 risiko diterima, checklist rilis) dan `task.md` v1.0 (89 tugas, 6 minggu, gerbang G1 sampai G6, indeks per fitur, jalur potong). `DESIGN_PLAN` naik ke v0.10 (temuan 18 sampai 26, D-21 sampai D-26, 3.6 nomor 14 dan 15). Berikutnya Fase 6. |
| RP-11 | 5 Nov 2026 | Keputusan K-1..K-6 (R2+CDN, Resend, placeholder domain, 4 kategori, `published_at`, satu codebase) dan D-21..D-26 disetujui. PDM V5.1 menambah `purged_at`; `COMPLETED` menjadi `ENDED`; status tugas terblokir dibuka; W6-04 tetap menunggu domain produksi. Fase 6 lanjut ke matriks 3.9. |
