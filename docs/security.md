# SECURITY: Ruang Tumbuh

**Versi:** 1.0 (RP-10)
**Tanggal:** 29 Oktober 2026
**Mengacu pada:** `DESIGN_PLAN_ruang-tumbuh.md` v0.10 (Shared Contract dan Kontrak API 3.8), `BACKEND_ruang-tumbuh.md` v1.0 (Bagian 5, 9, 10, 11, 12, 14), `FRONTEND_ruang-tumbuh.md` v1.0 (Bagian 3, 9, 10), PRD V4.0, PDM V4.0, Tech Stack V4.0
**Ruang lingkup:** `apps/web`, `apps/api` (HTTP dan worker), `packages/db`, storage S3-compatible, Redis, PostgreSQL, email, infrastruktur VPS (Docker Compose, Caddy/Nginx, PgBouncer).

Dokumen ini tidak menamai ulang fitur, endpoint, status, atau keputusan. ID `F-xx`, `P-xx`, `A-xx`, kode error, dan `D-xx` dirujuk apa adanya. Aturan diberi ID `S-xx`, ancaman `T-xx`, risiko diterima `R-xx`. Bila ada beda dengan dokumen lain, kontrak API 3.8 yang berlaku untuk perilaku endpoint, dan dokumen ini yang berlaku untuk **angka batas, kebijakan retensi, dan daftar periksa rilis**.

> Catatan: dokumen ini rancangan teknis, bukan nasihat hukum. Kewajiban menurut UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (misalnya batas waktu pemberitahuan insiden dan pemenuhan hak subjek data) perlu dipastikan oleh penasihat hukum sebelum rilis (lihat Bagian 9 nomor 5).

---

## 1. Aset, aktor, dan batas kepercayaan

### 1.1. Aset yang dilindungi

| ID | Aset | Sensitivitas | Lokasi |
|---|---|---|---|
| AS-1 | Kredensial (hash kata sandi, token verifikasi dan reset, JWT) | Tinggi | `students`, `organizations`, `admins`, tabel token, cookie |
| AS-2 | Dokumen legalitas penyelenggara, termasuk dokumen identitas pribadi (contoh: KTM ketua, kasus di mockup Stitch) | **Sangat tinggi** | Bucket privat `legal-documents/` |
| AS-3 | Data pendaftar: nama, email, NIM, jawaban form dinamis | Tinggi. **Jawaban form bisa memuat data kesehatan** (PRD 5.2 memberi contoh "riwayat penyakit"), yang termasuk data pribadi spesifik | `event_registrations`, ekspor CSV/XLSX |
| AS-4 | Integritas kuota dan status pendaftaran | Tinggi (KPI PRD 3.2: 0 overselling) | `events.current_registered`, `event_registrations` |
| AS-5 | Legitimasi status verifikasi organizer | Tinggi (reputasi platform) | `organizations.verification_status`, `organization_verifications` |
| AS-6 | Rahasia sistem (`JWT_SECRET_*`, kunci S3, kunci email, URL database, kata sandi seed admin) | Sangat tinggi | Variabel lingkungan, secret CI |
| AS-7 | Ketersediaan layanan saat lonjakan (war tiket) | Sedang sampai tinggi (PRD 6: 500 koneksi) | API, PostgreSQL, Redis |
| AS-8 | Log dan jejak aksi sensitif | Sedang | Tujuan log, Sentry |

### 1.2. Aktor

| Aktor | Kepercayaan | Catatan |
|---|---|---|
| Anonim (internet) | Tidak dipercaya | Katalog, detail acara, sign up, login, lupa kata sandi |
| Student | Rendah | Email biasa (Gmail dan sejenisnya), siapa pun bisa membuat akun |
| Organizer belum `APPROVED` | Rendah | Hanya P-11 dan P-20 (D-20) |
| Organizer `APPROVED` | Sedang | Lolos verifikasi manual, tetap dapat menyalahgunakan data pendaftar (R-09) |
| Super Admin | Tinggi, tetapi satu-satunya titik kompromi bernilai tertinggi | Akses pratinjau dokumen identitas (AS-2) |
| Operator infrastruktur | Tinggi | Akses server, database, backup, secret |
| Pihak ketiga (Resend, S3/R2, Sentry, CDN) | Dipercaya terbatas | Memproses email, berkas, galat |

### 1.3. Batas kepercayaan

```
Internet ──TLS──> Caddy/Nginx ──> apps/web (Next.js)  ──(API_INTERNAL_URL)──> apps/api (NestJS)
                      │                                                         │      │
                      └── /api/* ───────────────────────────────────────────────┘      ├── PostgreSQL (lewat PgBouncer)
Host publik : seluruh endpoint kecuali /admin/*                                          ├── Redis (rate limit, antrean, cache)
Host admin  : hanya /admin/* dan /health, cookie host-only terpisah                      └── S3 (posters/ publik, legal-documents/ privat)
Browser ──PUT presigned──> S3 (tanpa melewati API)               worker.ts (BullMQ) ──> Resend/SMTP
```

Batas yang paling penting: (1) browser dan API (semua input tidak dipercaya), (2) host publik dan host admin, (3) bucket publik dan bucket privat, (4) aplikasi dan database (aplikasi tidak boleh punya hak DDL).

---

## 2. Model ancaman

Kolom "Aset" merujuk 1.1. "Kontrol" merujuk Bagian 3. "Sisa risiko" merujuk Bagian 7.

| ID | Ancaman (skenario) | Aset | Dampak | Kontrol | Sisa risiko |
|---|---|---|---|---|---|
| T-01 | Credential stuffing atau tebak kata sandi pada login mahasiswa, penyelenggara, atau admin | AS-1 | Pengambilalihan akun | S-01, S-03, S-04, S-40 | R-02 |
| T-02 | Enumerasi email lewat sign up ("email sudah terdaftar"), login, lupa kata sandi, kirim ulang verifikasi | AS-1 | Daftar email valid untuk phishing dan stuffing | S-04, S-40 | R-01 |
| T-03 | Pencurian sesi lewat XSS atau cookie bocor | AS-1 | Pengambilalihan sesi | S-02, S-15, S-19, S-22 | R-03, R-07 |
| T-04 | CSRF pada aksi yang mengubah data (daftar, batal, terima, tolak, keputusan verifikasi) | AS-4, AS-5 | Aksi atas nama korban | S-20, S-21 | - |
| T-05 | Eskalasi hak: mahasiswa memakai endpoint penyelenggara, penyelenggara belum `APPROVED` menerbitkan acara, token publik dipakai di host admin | AS-5 | Penyalahgunaan platform | S-02, S-06, S-08, S-10 | - |
| T-06 | IDOR: penyelenggara B membaca, mengubah, membatalkan, mengekspor acara atau pendaftar milik A. Mahasiswa B membaca atau membatalkan pendaftaran A. Admin mengambil berkas lintas pengajuan | AS-2, AS-3, AS-4 | Kebocoran dan manipulasi data | S-09, S-12, S-39 | - |
| T-07 | Overselling: banyak pendaftar atau penerimaan serentak pada kuota terakhir | AS-4 | Kuota melebihi kapasitas (KPI 0 insiden) | S-12 | R-11 |
| T-08 | Penyalahgunaan massal: banyak akun email gratis memborong kuota acara populer, atau bot sign up | AS-4, AS-7 | Kuota habis oleh akun palsu | S-03, S-40, gerbang `EMAIL_NOT_VERIFIED` | R-05 |
| T-09 | Organizer palsu atau menyamar sebagai institusi (domain non-`ac.id` lolos validasi otomatis) | AS-5 | Acara penipuan di platform terverifikasi | S-06, S-25, S-34 | R-04 |
| T-10 | Dokumen legalitas bocor: bucket publik salah konfigurasi, presigned URL tersebar, admin menyalahgunakan akses | AS-2 | Kebocoran dokumen identitas | S-24, S-25, S-26, S-29, S-34 | R-06 |
| T-11 | Akun Super Admin diambil alih (kata sandi lemah, phishing, perangkat kompromi) | AS-2, AS-5 | Persetujuan palsu, pencurian dokumen | S-06, S-07, S-34, S-36 | R-06, R-13 |
| T-12 | Unggah berkas berbahaya: tipe palsu, polyglot, SVG dengan skrip, malware pada PDF | AS-2, AS-5 | Eksekusi di browser admin, penyebaran | S-24, S-19 | R-08 |
| T-13 | XSS tersimpan lewat deskripsi acara (Markdown), jawaban form, nama organisasi, catatan admin, alasan pembatalan | AS-1 | Pencurian sesi, defacement | S-15, S-22 | R-07 |
| T-14 | Formula injection pada ekspor CSV/XLSX (sel `=HYPERLINK(...)`) yang dibuka penyelenggara | AS-3 | Eksekusi formula di komputer penyelenggara | S-16 | - |
| T-15 | Injeksi SQL | AS-1 sampai AS-5 | Kebocoran dan perusakan data | S-13, S-14 | - |
| T-16 | Mass assignment dan kebocoran field (`password_hash`, `document_key`, `token_hash`, `organizer_id` dari body) | AS-1, AS-2 | Eskalasi dan kebocoran | S-11 | - |
| T-17 | Penyelenggara menyalahgunakan data pendaftar setelah ekspor (spam, jual data) | AS-3 | Pelanggaran privasi mahasiswa | S-27, S-30, S-34 | R-09 |
| T-18 | Penyalahgunaan email transaksional: bom email ke korban lewat kirim ulang atau lupa kata sandi, email phishing berkedok platform | AS-1, AS-7 | Gangguan, reputasi domain pengirim | S-04, S-18, S-40 | - |
| T-19 | Host header poisoning (tautan reset menunjuk domain penyerang), open redirect lewat `next` | AS-1 | Pencurian token | S-17, S-18, S-19 | - |
| T-20 | Kebocoran rahasia: commit `.env`, log berisi cookie atau token, image Docker berisi secret | AS-6 | Pengambilalihan sistem | S-31, S-33, S-34 | - |
| T-21 | Serangan rantai pasok: paket npm berbahaya, skrip `postinstall`, image dasar rentan | AS-6 | Eksekusi kode di server atau CI | S-37, S-38 | - |
| T-22 | DoS: banjir login (hashing Argon2 mahal), ekspor besar, tarik halaman, war tiket sah yang menembus kapasitas | AS-7 | Layanan lambat atau mati | S-40, S-32 | R-12 |
| T-23 | Kehilangan atau kerusakan data: kesalahan migrasi, ransomware, disk penuh | AS-1 sampai AS-5 | Data hilang | S-28, S-32 | - |
| T-24 | Email penting hilang (hasil verifikasi, pembatalan acara) karena proses mati antara commit dan antre | AS-5 | Penyelenggara dan pendaftar tidak tahu status | S-34, S-36 | R-10 |
| T-25 | Penyelenggara meminta data sensitif (kesehatan, agama) lewat form dinamis tanpa dasar, lalu data tersimpan lama | AS-3 | Pelanggaran pelindungan data pribadi spesifik | S-27, S-29, S-30 | R-09 |
| T-26 | Kesalahan konfigurasi cookie atau host sehingga sesi publik terkirim ke host admin atau antar subdomain | AS-1 | Sesi bocor lintas host | S-02, S-06 | - |

---

## 3. Kontrol keamanan (S-xx)

Kolom "Terkena" menyebut endpoint dan halaman. "Implementasi" merujuk bagian dokumen sumber. "Verifikasi" adalah uji yang membuktikan aturan berlaku (rincian uji ada di `BACKEND` Bagian 14 dan `FRONTEND` Bagian 11).

### 3.1. Autentikasi dan sesi

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-01 | Kata sandi di-hash dengan **Argon2id** (`memoryCost` 19.456 KiB, `timeCost` 2, `parallelism` 1; naikkan setelah diukur di server produksi). Kebijakan: 8 sampai 128 karakter, minimal satu huruf besar, satu angka, satu karakter khusus, tidak boleh sama dengan kata sandi lama. Hashing dilakukan **sebelum** membuka transaksi | A-01, A-02, A-09, A-10, A-35 · P-03, P-07, P-10, P-20 | `BACKEND` 5.4, 6.1 | Unit `passwordPolicy`, kontrak A-10 (`PASSWORD_POLICY`) |
| S-02 | **Sesi JWT HS256**, dua rahasia dan dua `aud` (publik `web`, admin `admin`). Cookie `HttpOnly; Secure; SameSite=Lax; Path=/`, **tanpa `Domain`**, awalan `__Host-` di staging dan produksi. Masa berlaku publik 7 hari, admin 8 jam (D-13), tanpa refresh token. Akun dibaca dari DB pada tiap request terproteksi (`deleted_at`, `email_verified_at`, `verification_status`). Sesi dicabut lewat `password_changed_at` | Semua endpoint terproteksi · semua halaman terproteksi | `BACKEND` 5.1, 5.2 | Uji sesi dicabut setelah A-09 dan A-10; token publik ditolak di host admin dan sebaliknya; cookie flags |
| S-03 | **Pembatasan percobaan login**: hanya percobaan **gagal** dihitung, di Redis, kunci email ter-hash dan IP. Publik 5 per 10 menit per email dan 20 per 10 menit per IP. Admin 5 per 15 menit per email dan 10 per 15 menit per IP. Saat Redis mati, login **gagal tertutup** (`503`), endpoint lain gagal terbuka (R-12) | A-05, A-35 · P-04, P-18 | `BACKEND` 5.4, 10 | Uji kunci, reset saat sukses, `Retry-After`, perilaku Redis mati |
| S-04 | **Anti-enumerasi**: A-04 dan A-08 selalu `202` dengan pesan sama dan pekerjaan dilakukan setelah respons. A-05 `INVALID_CREDENTIALS` generik, hash tiruan agar waktu seragam, akun `deleted_at` dan kredensial admin di login publik diperlakukan sama. Pengecualian yang disengaja: A-01 dan A-02 menjawab `EMAIL_TAKEN` (R-01) | A-04, A-05, A-08 · P-04, P-05, P-06 | `BACKEND` 5.5, `DESIGN_PLAN` 3.5 nomor 6 | Uji pesan dan waktu respons seragam (selisih di bawah ambang yang ditetapkan di uji) |
| S-05 | **Token sekali pakai**: 32 byte acak (`base64url`, 43 karakter), hanya hash SHA-256 yang disimpan, masa berlaku 24 jam (verifikasi email) dan 1 jam (reset), `UPDATE ... RETURNING` agar dua permintaan serentak tidak keduanya lolos, token baru membatalkan token lama. Token **tidak** masuk log. Halaman yang membaca token (P-05, P-07) memakai `Referrer-Policy: no-referrer` dan membuang token dari URL (`history.replaceState`) | A-03, A-08, A-09 · P-05, P-07 | `BACKEND` 5.4, 6.1; `FRONTEND` 9.4 | Uji balapan reset (skenario 9), token kedaluwarsa dan terpakai tidak dibedakan |
| S-06 | **Pemisahan host admin**: cookie `__Host-rt_admin` host-only, rahasia dan `aud` berbeda, login hanya memeriksa tabel `admins`, tidak ada sign up, lupa, atau reset untuk admin. `/admin/*` di host publik dan endpoint publik di host admin dijawab `404`. Host admin: `X-Robots-Tag: noindex, nofollow`, tanpa service worker. Rate limit login admin lebih ketat (S-03). Allowlist IP atau VPN untuk host admin direkomendasikan (D-25) | A-35 sampai A-42 · P-15 sampai P-18 | `DESIGN_PLAN` 3.5 nomor 7, `BACKEND` 5.3, `FRONTEND` 3.2, 3.3 | Uji host: token publik di host admin dan sebaliknya, `/admin/*` di host publik, `/adm` di semua host |
| S-07 | **Akun admin**: dibuat hanya lewat skrip seed (kata sandi dari secret manager, dicek terhadap S-01, tidak ada nilai bawaan, idempoten). Disediakan skrip **`rotate-admin-password`** yang mengisi `password_changed_at` (admin tidak punya endpoint ganti kata sandi). Rotasi saat pergantian staf atau dugaan kompromi. Jumlah admin dijaga minimum, satu akun per orang | A-35 · P-18 | `BACKEND` 13.3 (perlu ditambah skrip rotasi, temuan 18 Bagian 9) | Uji skrip rotasi mencabut sesi lama |

### 3.2. Otorisasi dan integritas aturan bisnis

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-08 | **RBAC default tolak**. Role berasal dari tabel asal akun, bukan dari body atau klaim yang bisa usang. Urutan guard: `HostGuard`, Throttler, `OriginGuard`, `JwtAuthGuard`, `RolesGuard`, `EmailVerifiedGuard`, `VerifiedOrganizerGuard`. Setiap rute wajib punya `@Roles()` atau `@Public()` eksplisit. Uji otomatis menghitung semua rute dan **gagal** bila ada rute tanpa salah satunya | Semua endpoint | `BACKEND` 5.3 | Uji inventaris rute, matriks otorisasi (Bagian 4) |
| S-09 | **Pencegahan IDOR**. Semua query dimulai dari pemilik (`organizer_id`, `student_id` akun). Tidak ada endpoint yang menerima `organizerId` atau `studentId` dari klien. Sumber daya orang lain dijawab `404` (D-14). ID jalur yang bukan UUID dijawab `404`. `registrationId` dicocokkan dengan `eventId`, `documentId` dengan `verificationId`. `objectKey` harus berawalan folder organisasi pemanggil | A-16 sampai A-18, A-20 sampai A-22, A-24 sampai A-34, A-39, A-40 · P-08, P-09, P-12 sampai P-14, P-16 | `BACKEND` 6.2 sampai 6.6, 11 | Matriks IDOR otomatis `BACKEND` 14 (semua dijawab `404`) |
| S-10 | **Organizer belum `APPROVED` tidak dapat membuat, menerbitkan, atau mengelola acara**. `VerifiedOrganizerGuard` membaca `verification_status` dari DB, bukan dari JWT. A-22 `POSTER` memeriksa `assertApproved`. Frontend mengalihkan ke P-11 (`403 ORGANIZER_NOT_APPROVED`), tetapi API yang memutuskan | A-22 (`POSTER`), A-23 sampai A-34 · P-12 sampai P-14, P-19 | `BACKEND` 5.3 | Uji: status `PENDING`, `NEED_MORE_DOCS`, `REJECTED` ditolak; perubahan status berlaku pada request berikutnya tanpa login ulang |
| S-11 | **Anti mass assignment dan kebocoran field**. Zod `strict` (field tak dikenal ditolak), pemetaan kolom eksplisit (`toColumns`), *presenter* eksplisit per objek kontrak. `password_hash`, `document_key`, `token_hash`, `deleted_at` tidak pernah masuk presenter. `organizer_id` selalu dari akun | Semua endpoint tulis dan baca | `BACKEND` 11 | Uji kontrak: bentuk respons sama dengan skema, tanpa field tambahan |
| S-12 | **Integritas di database sebagai pagar kedua**: CHECK (`chk_quota`, `chk_complete`, `chk_dates`, `chk_cancel`, `chk_draft_delete`, `chk_published_at`, `chk_form_array`, `chk_reg_*`), UNIQUE (`uq_registration`, `uq_orgver_one_pending`, `lower(email)`), trigger `events_lock_selection`, FK `ON DELETE RESTRICT`. Kuota: `SELECT ... FOR UPDATE` dengan urutan kunci tetap (baris `events` dulu, baru `event_registrations`), `current_registered` diubah lewat ekspresi SQL, job `reconcile-quota` melaporkan selisih. Keunikan email lintas tiga tabel: `pg_advisory_xact_lock(hashtext(lower(email)))` dalam satu transaksi | A-01, A-02, A-15, A-18, A-21, A-27 sampai A-30, A-32, A-33, A-41 | `BACKEND` 3.2, 6, 8.4 | 9 uji balapan `BACKEND` 14; uji tiap constraint dan trigger; pemeriksa pasca-uji `current_registered` = jumlah baris |

### 3.3. Input, output, dan aplikasi web

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-13 | **Validasi input di semua endpoint** dengan skema Zod dari `packages/shared`, dipakai sama oleh Frontend. Email di-`trim` dan huruf kecil. Batas: body JSON 256 KB (`bodyLimit`), `pageSize` sesuai kontrak, `description` 10.000 karakter, `maxQuota` 1 sampai 100.000, `dynamicFormSchema` maks 10 field. Domain email penyelenggara divalidasi **di API**: `ac.id` lolos otomatis, domain email gratis ditolak, lainnya masuk verifikasi manual (D-17) | Semua endpoint · semua form | `BACKEND` 4, 7.1 | Unit skema; kontrak `422` per endpoint |
| S-14 | **Pencegahan injeksi SQL**: Drizzle terparameter. `sql` mentah hanya dengan parameter terikat (`${}`), setiap pemakaian ditinjau di code review. Tidak ada string SQL yang dirangkai dari input | Semua endpoint | `BACKEND` 11 | Review PR, ESLint security, ZAP baseline |
| S-15 | **Pencegahan XSS**. (1) Markdown deskripsi acara disanitasi server (`sanitizeMarkdown`: tanpa HTML mentah, skema tautan hanya `http`, `https`, `mailto`, korpus payload OWASP). (2) Frontend merender dengan `react-markdown` + `rehype-sanitize` **tanpa** `rehype-raw`. (3) `dangerouslySetInnerHTML` dilarang (aturan ESLint). (4) Template email meng-escape teks (catatan admin, alasan pembatalan tampil sebagai teks polos). (5) Respons JSON saja, tanpa HTML dari API | A-12, A-25, A-27, A-39, A-41, A-29 · P-02, P-13, P-16 | `BACKEND` 7.2, `FRONTEND` 5.1, 11.2 | Uji korpus XSS; lint |
| S-16 | **Pencegahan formula injection** pada ekspor: sel yang diawali `=`, `+`, `-`, `@`, tab, atau CR diberi awalan `'`. Pada XLSX, nilai teks ditulis sebagai sel bertipe string (bukan formula). CSV berBOM UTF-8. Ekspor di-stream dan tidak disimpan di server | A-34 · P-14 | `DESIGN_PLAN` 3.8.5 A-34 | Uji sel berisi `=1+1`, `+cmd`, `@SUM(...)` pada CSV dan XLSX |
| S-17 | **Pengalihan aman**: parameter `next` hanya diterima bila relatif, diawali satu `/`, bukan `//`, tanpa `\`, bukan rute auth. Gagal: `homePath` | A-05, A-35 · P-04, P-18 | `FRONTEND` 3.5 | Unit `safeRedirect` (`//evil.com`, `/\evil`, `javascript:`) |
| S-18 | **Email transaksional**. Tautan dibangun dari `WEB_URL` (konfigurasi), **tidak** dari header `Host`. Tidak ada kata sandi di email. Alamat penerima dibaca dari DB saat job diproses. Domain pengirim memakai SPF, DKIM, DMARC (penyedia email belum dipilih, Bagian 9.3 nomor 2). Pengiriman dibatasi lewat rate limit endpoint pemicu (A-01, A-02, A-04, A-08) | A-01, A-02, A-04, A-08, A-09, A-10, A-15, A-18, A-29, A-32, A-33, A-41 | `BACKEND` 8 | Uji tautan memakai `WEB_URL` walau `Host` dipalsukan; pemeriksaan SPF/DKIM/DMARC di staging |
| S-19 | **Transport dan header**. HTTPS saja, HSTS (mulai `max-age` 6 bulan, naikkan ke 1 tahun setelah stabil), `@fastify/helmet` di API dan header setara di Next.js: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY` (dan `frame-ancestors 'none'` di CSP), `Referrer-Policy: strict-origin-when-cross-origin` (kecuali `no-referrer` pada P-05 dan P-07), `Permissions-Policy` membatasi kamera, mikrofon, geolokasi. Aplikasi memeriksa `Host` terhadap daftar host yang diizinkan | Semua | `BACKEND` 11, `FRONTEND` 2 (`next.config.ts` headers) | ZAP baseline, uji header per host |
| S-20 | **CSRF**: `SameSite=Lax`, `OriginGuard` pada semua method selain GET/HEAD/OPTIONS (origin harus ada di allowlist, tanpa `Origin` pada request ber-cookie ditolak), web dan API satu *site* lewat proxy `/api`. **Tidak ada GET yang mengubah state** (A-34 hanya membaca). Verifikasi token (A-03) dan semua aksi memakai `POST` | Semua endpoint tulis | `BACKEND` 5.3 | Uji `Origin` salah, tanpa `Origin`, GET tidak mengubah data |
| S-21 | **CORS**: allowlist `WEB_ORIGIN` dan `ADMIN_ORIGIN`, `credentials` hanya untuk origin itu, tanpa wildcard. CORS bucket hanya mengizinkan `PUT` dari origin web | API, bucket | `BACKEND` 9.2, 11 | Uji preflight origin lain |
| S-22 | **Content-Security-Policy**. Tahap 1: `Content-Security-Policy-Report-Only`, lalu ditegakkan. Arah: `default-src 'self'`, `img-src 'self' data:` ditambah host CDN poster, `connect-src 'self'` ditambah origin storage untuk `PUT`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`. `script-src` pada MVP mengizinkan `'unsafe-inline'` karena P-01 dan P-02 memakai ISR (nonce per request memaksa render dinamis dan merusak target FCP). Ini risiko yang diterima (R-07, keputusan D-24) | P-01 sampai P-20 | `FRONTEND` 2, 10 | Pantau laporan CSP selama staging; tidak ada pelanggaran pada alur utama sebelum ditegakkan |
| S-23 | **Cache aman**. Respons terproteksi `Cache-Control: no-store`. Hanya A-11 dan A-12 yang dapat di-cache publik dan tidak memuat data pribadi (status pendaftaran dimuat klien lewat A-16). PWA: hanya `GET /api/v1/events*` publik di-cache (*StaleWhileRevalidate* 60 detik), semua endpoint lain `NetworkOnly`, host admin tanpa service worker | A-11, A-12; semua lain `no-store` | `BACKEND` 4, `FRONTEND` 10.3 | Uji header per endpoint; uji service worker tidak menyimpan `/api/v1/student/*` |

### 3.4. Upload dan penyimpanan

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-24 | **Upload aman**. Daftar putih MIME: poster JPG, PNG, WebP maks 2 MB (D-16), dokumen verifikasi PDF, PNG, JPG maks 5 MB dan maks 5 berkas. SVG, HTML, dan tipe lain ditolak. Presigned `PUT` berlaku 5 menit dengan `Content-Type` dan `Content-Length` **ditandatangani persis**. Key memakai UUID acak dengan prefix `<organizationId>/`, ekstensi dari MIME bukan dari nama berkas. Saat dirujuk (A-21, A-25, A-27): `HEAD` (ada, ukuran dan tipe cocok) dan baca 16 byte pertama untuk **magic bytes**, tidak cocok maka objek dihapus. `X-Content-Type-Options: nosniff` di bucket atau proxy. Rate limit A-22 20 per 10 menit per akun | A-21, A-22, A-25, A-27 · P-11, P-13 | `BACKEND` 9 | Uji MIME dan magic bytes tidak cocok, ukuran berbeda, key organisasi lain, berkas dipakai dua pengajuan (`uq_orgverdoc_key`) |
| S-25 | **Dokumen legalitas privat**. Bucket `legal-documents/` dengan blokir akses publik, hanya diakses lewat presigned GET **120 detik** untuk `SUPER_ADMIN` (`inline`, nama berkas dibersihkan dari karakter kontrol). URL tidak disimpan. Setiap penerbitan dicatat (`document_preview`: `adminId`, `verificationId`, `documentId`). Kredensial storage milik API dibatasi hak minimum: `PutObject`, `GetObject`, `HeadObject`, `DeleteObject` pada dua prefix saja, tanpa hak mengubah kebijakan bucket | A-39, A-40 · P-16 | `BACKEND` 9.3, 12 | Uji objek privat tidak dapat diakses tanpa tanda tangan; URL kedaluwarsa setelah 120 detik; log tercatat |
| S-26 | **Pembersihan berkas**: `purge-orphan-uploads` (harian, objek lebih dari 24 jam yang tidak dirujuk), poster pengganti dan draf yang dihapus ikut terjaring. Pembersihan retensi dokumen verifikasi mengikuti Bagian 6 | Job terjadwal | `BACKEND` 8.4 | Uji job di Testcontainers |

### 3.5. Data pribadi, backup, dan retensi

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-27 | **Minimisasi dan pembatasan akses data pribadi**. Data pendaftar (`fullName`, `email`, `nim`, jawaban form) hanya dikirim ke penyelenggara pemilik acara (A-31, A-34). Mahasiswa hanya melihat miliknya. Penyelenggara tidak melihat kata sandi, `id` akun mahasiswa, atau data acara lain. Enkripsi saat disimpan: volume disk database dan bucket dengan SSE, backup terenkripsi. Enkripsi saat transit: TLS ke pengguna, TLS atau jaringan privat ke PostgreSQL dan Redis. **Builder form (P-13) menampilkan peringatan** agar tidak meminta data sensitif (kesehatan, agama, dan sejenisnya) kecuali benar-benar perlu (T-25, D-22) | A-13, A-16, A-17, A-31, A-34 · P-10, P-13, P-14 | `BACKEND` 11, 13; `UIUX` P-13 (teks peringatan perlu ditambah) | Uji presenter; tinjau teks peringatan di P-13 |
| S-28 | **Backup**. `pg_dump` terjadwal harian, terenkripsi, disimpan terpisah dari server utama, akses dibatasi. Retensi 30 hari (D-23). **Uji pemulihan** ke lingkungan kosong dilakukan sebelum rilis dan minimal sekali per kuartal. Lifecycle bucket: versioning dimatikan pada `legal-documents/` (agar penghapusan retensi benar-benar menghapus), atau versi lama kedaluwarsa dalam 30 hari | Infrastruktur | `Tech Stack` 3.7 | Catatan uji pemulihan (tanggal, durasi, hasil) |
| S-29 | **Retensi dan penghapusan** mengikuti Bagian 6. Job terjadwal: `purge-tokens`, `purge-orphan-uploads`, `reconcile-quota` (sudah ada), ditambah `purge-verification-documents` dan `scrub-form-responses` (baru, bergantung D-21 dan D-22) | Job terjadwal | `BACKEND` 8.4 | Uji job dan uji A-40 untuk berkas yang sudah dihapus |
| S-30 | **Kepatuhan privasi**. Halaman statis Kebijakan Privasi (usulan, D-26), ditautkan dari footer dan sign up, memuat data yang dikumpulkan, tujuan, pihak yang menerima (penyelenggara acara yang didaftari), retensi, dan kontak. Prosedur permintaan subjek data (akses, koreksi, penghapusan) dilakukan manual oleh admin lewat skrip internal (tidak ada endpoint hapus akun di MVP) dengan target waktu respons yang ditetapkan pemilik produk. Prosedur insiden: Bagian 8 | P-03 (tautan), footer | `DESIGN_PLAN` 4 temuan 9 | Tinjauan hukum (Bagian 9 nomor 5) |

### 3.6. Secret, infrastruktur, dan kontainer

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-31 | **Pengelolaan secret**. Hanya lewat variabel lingkungan atau secret manager. `.env` tidak di-commit (`.env.example` tanpa nilai). Validasi Zod saat boot: aplikasi **gagal start** bila `JWT_SECRET_*` kurang dari 32 byte, sama satu dengan lain, atau variabel wajib hilang. Secret berbeda per lingkungan (dev, staging, produksi). Pemindaian secret (gitleaks) di pre-commit dan CI. Secret CI dibatasi per lingkungan. Rotasi: kunci S3, kunci email, kata sandi database setiap 6 bulan atau saat orang dengan akses keluar. Rotasi `JWT_SECRET_*` memutus **semua** sesi (dipakai juga untuk respons insiden, Bagian 8) | Semua | `BACKEND` 11, 13.1 | Uji boot gagal; gitleaks bersih |
| S-32 | **Hak minimum infrastruktur**. Peran database aplikasi hanya DML (tanpa DDL dan superuser), peran migrasi terpisah, `db:migrate` dijalankan di langkah deploy bukan di `main.ts`. PostgreSQL dan Redis tidak terbuka ke internet (jaringan Docker internal atau firewall), Redis memakai kata sandi. Firewall VPS hanya 80 dan 443, SSH hanya kunci, tanpa login root. PgBouncer di depan database. Akses server dan database tercatat | Infrastruktur | `BACKEND` 13.2, 13.4; `Tech Stack` 3.7 | Pemindaian port eksternal; uji koneksi dengan peran aplikasi tidak bisa `CREATE TABLE` |
| S-33 | **Kontainer**. Build multi-stage, proses berjalan sebagai pengguna non-root, tanpa secret di image, image dasar dipin dan dipindai (Trivy atau setara) di CI, tanpa port debug. `worker.ts` memakai image yang sama dengan hak lebih sempit (tanpa listener HTTP) | Infrastruktur | `Tech Stack` 3.7 | Hasil pemindaian di CI |

### 3.7. Logging, pemantauan, dan penanganan galat

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-34 | **Log terstruktur dengan redaksi**. `pino` JSON, field standar `requestId`, `method`, `route`, `status`, `durationMs`, `accountId`, `accountType`. Redaksi: `cookie`, `authorization`, `*.password`, `*.newPassword`, `*.currentPassword`, `*.token`. Email disamarkan. Tanpa isi body. **Event keamanan** (`event=`): `login_failed`, `login_locked`, `rate_limited`, `password_changed`, `password_reset`, `document_preview`, `verification_decision`, `event_cancelled`, `origin_rejected`, `idor_blocked`, serta **tambahan dari dokumen ini**: `registrants_export` (A-34: `accountId`, `eventId`, `format`, jumlah baris), `admin_login_success` dan `admin_login_failed` (A-35), `email_enqueue_failed` | Semua endpoint | `BACKEND` 12 (perlu ditambah 3 event, temuan 20) | Uji redaksi: tidak ada cookie, token, atau kata sandi di log |
| S-35 | **Penanganan galat tanpa membocorkan detail**. `500` generik dengan `requestId`, tanpa jejak tumpukan atau pesan Postgres ke klien. Swagger/OpenAPI dimatikan di produksi. `404` seragam untuk sumber daya yang tidak ada dan bukan milik. `/health` tanpa versi atau detail. Sentry hanya `5xx` dan galat worker, tanpa isi body | Semua | `BACKEND` 4.1, 12 | Uji galat `500`, `/api/docs` di produksi `404` |
| S-36 | **Alarm**. Notifikasi ke operator bila: lonjakan `login_failed` atau `login_locked`, `rate_limited` tinggi bersamaan, `reconcile-quota` menemukan selisih bukan nol, job email `failed`, volume `document_preview` melebihi ambang per admin, `admin_login_failed` berulang, `/health` gagal, 5xx melewati ambang. Ambang awal ditetapkan saat staging dari data k6 | Operasional | `BACKEND` 12 | Alarm diuji dengan kejadian buatan sebelum rilis |

### 3.8. Rantai pasok, siklus pengembangan, dan ketersediaan

| ID | Aturan | Terkena | Implementasi | Verifikasi |
|---|---|---|---|---|
| S-37 | **Dependensi**: `pnpm-lock.yaml` dikunci, CI memakai `--frozen-lockfile`, `pnpm audit` gagalkan build pada tingkat *high* atau *critical*, pembaruan otomatis (Dependabot atau Renovate) lewat PR, paket baru ditinjau (jumlah pemelihara, unduhan, skrip *install*). Skrip *build* dependensi hanya untuk paket yang di-allowlist (`onlyBuiltDependencies`) | CI | `Tech Stack` 3.6 | CI hijau; daftar allowlist ditinjau |
| S-38 | **Kualitas kode keamanan**: `eslint-plugin-security`, `jsx-a11y`, `no-restricted-imports` (`apps/web` tidak boleh mengimpor `packages/db` atau `email-templates`), larangan `localStorage` dan `sessionStorage` untuk sesi, larangan `dangerouslySetInnerHTML`. PR yang menyentuh migrasi, guard, atau transaksi kuota **wajib ditinjau orang kedua** | Repo | `FRONTEND` 11.2 | Lint di CI; aturan peninjauan di cabang utama |
| S-39 | **Pengujian keamanan** sebelum rilis: matriks otorisasi dan IDOR, 9 uji balapan, uji constraint DB, mass assignment, enumerasi, cookie dan header, `Origin` salah, OWASP ZAP baseline terhadap staging, uji manual IDOR, korpus XSS, pemeriksaan formula injection | Rilis | `BACKEND` 14, `Tech Stack` 3.6 | Laporan ZAP, hasil uji, checklist Bagian 10 |
| S-40 | **Ketahanan terhadap penyalahgunaan dan beban** (target 500 koneksi, PRD 6). Rate limit sebelum autentikasi dan sebelum hashing (urutan guard S-08). Tabel batas final di Bagian 5. Paginasi berbatas, ekspor di-stream dan dibatasi 5 per menit per akun, PgBouncer. Hashing Argon2 memakai thread pool libuv: tetapkan `UV_THREADPOOL_SIZE` dan ukur lewat skenario campuran k6 agar banjir login tidak menahan operasi lain. `reconcile-quota` dan k6 memeriksa tidak ada overselling | Semua endpoint publik | `BACKEND` 10, 14 | k6: p95 A-11 di bawah 300 ms, p95 A-15 di bawah 800 ms, 5xx 0%, tidak ada overselling; skenario campuran login |

---

## 4. Matriks akses dan batas per endpoint

Legenda: **P** publik, **S** mahasiswa login, **S✓** mahasiswa dengan email terverifikasi, **O** penyelenggara login (status apa pun), **O✓** penyelenggara `APPROVED`, **EV** email terverifikasi, **A** Super Admin. "Umum" = batas bawaan 120 per menit per akun dan 300 per menit per IP. Semua endpoint di bawah juga dilindungi `HostGuard` dan `OriginGuard` (method tulis).

| ID | Akses | Batas laju (final, Bagian 5) | Aturan |
|---|---|---|---|
| A-01 | P | 5 per jam per IP | S-01, S-04 (R-01), S-05, S-12, S-13, S-18 |
| A-02 | P | 5 per jam per IP | S-01, S-05, S-12, S-13 (domain), S-18 |
| A-03 | P | 10 per 10 menit per IP | S-05, S-20 |
| A-04 | P | 1 per 60 detik dan 5 per jam per email | S-04, S-05, S-18 |
| A-05 | P | 5 gagal per 10 menit per email, 20 per 10 menit per IP | S-02, S-03, S-04, S-17 |
| A-06 | P (idempoten) | Umum | S-02 |
| A-07 | S, O | Umum | S-02, S-08 |
| A-08 | P | 3 per jam per email dan 10 per jam per IP | S-04, S-05, S-18 |
| A-09 | P | 10 per 10 menit per IP | S-01, S-05, S-34 |
| A-10 | S, O (status apa pun, D-20) | 5 per 10 menit per akun | S-01, S-02, S-34 |
| A-11 | P (cache) | Umum | S-13, S-23 |
| A-12 | P (cache) | Umum | S-15, S-23 |
| A-13 | S | Umum | S-08, S-27 |
| A-14 | S | Umum | S-11, S-13 |
| A-15 | S✓ | 10 per menit per akun | S-08, S-12, S-13, S-40 |
| A-16 | S | Umum | S-09 |
| A-17 | S | Umum | S-09, S-27 |
| A-18 | S | Umum | S-09, S-12 |
| A-19 | O | Umum | S-08 |
| A-20 | O | Umum | S-11, S-25 (tanpa `document_key`) |
| A-21 | O + EV | Umum | S-09, S-12, S-24 |
| A-22 | O + EV (`POSTER`: O✓) | 20 per 10 menit per akun | S-10, S-24 |
| A-23 | O✓ | Umum | S-09, S-10 |
| A-24 | O✓ | Umum | S-09, S-10 |
| A-25 | O✓ | Umum | S-10, S-11, S-15, S-24 |
| A-26 | O✓ | Umum | S-09, S-10 |
| A-27 | O✓ | Umum | S-09, S-11, S-12, S-15 |
| A-28 | O✓ | Umum | S-10, S-12 |
| A-29 | O✓ | Umum | S-09, S-12, S-18, S-34 |
| A-30 | O✓ | Umum | S-09, S-12 |
| A-31 | O✓ | Umum | S-09, S-27 |
| A-32 | O✓ | Umum | S-09, S-12 |
| A-33 | O✓ | Umum | S-09, S-12 |
| A-34 | O✓ | 5 per menit per akun | S-09, S-16, S-27, S-34 (`registrants_export`) |
| A-35 | P (hanya host admin) | 5 gagal per 15 menit per email, 10 per 15 menit per IP | S-03, S-06, S-34 |
| A-36 | P idempoten, hanya host admin (lihat temuan 24, Bagian 9) | Umum | S-06 |
| A-37 | A | Umum | S-06, S-08 |
| A-38 | A | Umum | S-06, S-08 |
| A-39 | A | Umum | S-06, S-09, S-25 |
| A-40 | A | 30 per 10 menit per admin | S-06, S-25, S-34 |
| A-41 | A | Umum | S-06, S-12, S-34 |
| A-42 | A | Umum | S-06 |
| A-43 | P (kedua host) | Umum | S-35 |

---

## 5. Pembatasan laju (angka final)

Angka awal dari `DESIGN_PLAN` 3.8.1 **dikunci di sini tanpa perubahan**. Kunci hitung: IP, ditambah email atau akun bila ada. Pelanggaran: `429 RATE_LIMITED` dengan header `Retry-After`. Penyesuaian setelah data k6 hanya lewat revisi dokumen ini.

| Endpoint | Batas | Mekanisme |
|---|---|---|
| A-05 login | 5 percobaan gagal per 10 menit per email, 20 per 10 menit per IP | `LoginThrottleService` (Redis, hanya gagal) |
| A-35 login admin | 5 gagal per 15 menit per email, 10 per 15 menit per IP | sama |
| A-01, A-02 sign up | 5 per jam per IP | `@Throttle` |
| A-04 kirim ulang | 1 per 60 detik dan 5 per jam per email | `SET NX EX 60` + `@Throttle` |
| A-08 lupa kata sandi | 3 per jam per email, 10 per jam per IP | `@Throttle` |
| A-03, A-09 token | 10 per 10 menit per IP | `@Throttle` |
| A-10 ubah kata sandi | 5 per 10 menit per akun (percobaan dengan kata sandi lama salah ikut dihitung) | `@Throttle` |
| A-15 daftar acara | 10 per menit per akun | `@Throttle` |
| A-22 presign | 20 per 10 menit per akun | `@Throttle` |
| A-40 pratinjau berkas | 30 per 10 menit per admin | `@Throttle` |
| A-34 ekspor | 5 per menit per akun | `@Throttle` |
| Lainnya | 120 per menit per akun, 300 per menit per IP | Throttler global |

Perilaku Redis mati: login gagal **tertutup** (`503`), selainnya gagal **terbuka** untuk menjaga ketersediaan (R-12). Alamat IP dibaca dari `req.ip` dengan `trustProxy` terbatas ke proxy sendiri, bukan `X-Forwarded-For` mentah.

---

## 6. Kebijakan retensi

Prinsip: PRD 6 menetapkan data historis (akun, acara, pendaftaran) tidak dihapus permanen (soft delete dan status pembatalan). Retensi di bawah **tidak menghapus baris riwayat**. Yang dihapus atau dikosongkan adalah **isi** yang bernilai privasi tinggi: objek berkas dan jawaban form. Ini juga sejalan dengan koreksi Stitch K-5 (riwayat verifikasi tidak ditimpa: baris, status, dan catatan admin tetap).

Kolom "Status": **Ada** = sudah dirancang di dokumen sumber, **Disetujui** = nilai final yang disetujui 5 November 2026 (D-21, D-22, D-23).

| Data | Lokasi | Retensi | Mekanisme | Status |
|---|---|---|---|---|
| Token verifikasi email dan reset kata sandi | `email_verification_tokens`, `password_reset_tokens` | 7 hari setelah kedaluwarsa atau terpakai | `purge-tokens` harian | Ada (`BACKEND` 8.4) |
| Objek unggahan yang tidak dirujuk | `posters/`, `legal-documents/` | 24 jam | `purge-orphan-uploads` harian | Ada |
| Job email gagal (BullMQ) | Redis | 7 hari | Retensi set `failed` | Ada (`BACKEND` 8.1) |
| Job email selesai | Redis | 24 jam atau 1.000 job terakhir | Opsi `removeOnComplete` | Usulan |
| Dokumen verifikasi, pengajuan `REJECTED` | Objek di `legal-documents/` | Objek dihapus **90 hari** setelah `reviewed_at`. Baris, `notes`, `original_filename` tetap | `purge-verification-documents`, tandai `purged_at` | Disetujui (D-21) |
| Dokumen verifikasi, pengajuan `APPROVED` | Objek di `legal-documents/` | Objek dihapus **12 bulan** setelah `reviewed_at` | sama | Disetujui (D-21) |
| Dokumen verifikasi, pengajuan `NEED_MORE_DOCS` (digantikan) | Objek di `legal-documents/` | Mengikuti keputusan akhir organisasi itu (90 hari atau 12 bulan sejak keputusan akhir) | sama | Disetujui (D-21) |
| Dokumen verifikasi, organisasi `deleted_at` terisi | Objek di `legal-documents/` | **30 hari** setelah `deleted_at` | sama | Disetujui (D-21) |
| Jawaban form dinamis | `event_registrations.dynamic_form_responses` | Dikosongkan menjadi `{}` **365 hari** setelah `events.event_date` (status dan tanggal pendaftaran tetap) | `scrub-form-responses` harian | Disetujui (D-22) |
| Akun mahasiswa atau organisasi yang dihapus lunak | `students`, `organizations` | Baris tetap (PRD 6). Anonimisasi (email, nama, NIM, hash) dilakukan **manual** atas permintaan lewat skrip admin. Kebijakan otomatis menjadi tugas pasca-MVP | Skrip internal, tercatat | Disetujui (D-21) |
| Log aplikasi | Tujuan log | 30 hari | Retensi penyimpanan log | Disetujui (D-23) |
| Log keamanan (`event=...`) termasuk `document_preview` dan `registrants_export` | Tujuan log | 12 bulan | Retensi penyimpanan log | Disetujui (D-23) |
| Backup database | Penyimpanan backup terenkripsi | 30 hari harian | Rotasi otomatis | Disetujui (D-23) |
| Penghitung login dan jeda kirim ulang | Redis | 10 sampai 15 menit, dan 60 detik | TTL kunci. Email ter-hash | Ada |
| Cache katalog dan analitik | Redis | 15 detik dan 60 detik | TTL | Ada |
| Berkas ekspor CSV/XLSX | tidak disimpan | Tidak ada | Di-stream ke klien | Ada |
| Presigned URL | tidak disimpan | 5 menit (PUT), 120 detik (GET) | Kedaluwarsa | Ada |
| Log email di penyedia (Resend) | Pihak ketiga | Mengikuti penyedia, pilih retensi minimal | Pengaturan penyedia | Disetujui: Resend (K-2); cek retensi di dashboard |

Akibat rancangan untuk dokumen lain (diteruskan di Bagian 9): kolom `organization_verification_documents.purged_at TIMESTAMPTZ NULL` (PDM V5.1), A-40 menjawab `404 NOT_FOUND` untuk berkas yang sudah dihapus (dan P-16 menampilkan "Berkas sudah dihapus sesuai kebijakan retensi"), A-20 dan A-39 tetap menampilkan metadata berkas dengan penanda `purged`.

---

## 7. Risiko yang diterima

Setiap risiko dicatat dengan alasan, kontrol penahan, dan pemicu tinjau ulang. Risiko diterima oleh pemilik produk untuk MVP, bukan oleh Claude. Nomor 1, 10, dan 11 sudah dicatat di dokumen sumber.

| ID | Risiko | Alasan diterima | Kontrol penahan | Tinjau ulang bila |
|---|---|---|---|---|
| R-01 | Sign up menjawab "email sudah terdaftar" secara eksplisit (enumerasi email) | Kebutuhan UX P-03. Alternatif (pesan generik) membuat pengguna sulit tahu mereka sudah punya akun | Rate limit 5 per jam per IP (S-40) | Ada bukti penyalahgunaan, atau ada akses ke sumber daya yang dapat dipakai untuk daftar email massal |
| R-02 | Penyerang dapat mengunci akun korban sementara dengan sengaja gagal login (5 per 10 menit per email) | Penguncian singkat lebih murah daripada pengambilalihan akun | Kunci hanya 10 menit, `Retry-After` jelas, kunci per email dan IP | Keluhan pengguna atau pola penguncian terarah |
| R-03 | JWT stateless: logout tidak mencabut token yang sudah dicuri, valid sampai kedaluwarsa (7 hari publik, 8 jam admin) | Menghindari penyimpanan sesi sisi server pada MVP (D-13). Pembacaan akun dari DB tetap mencabut akun terhapus dan sesi setelah ganti kata sandi | HttpOnly, SameSite, Secure, CSP, sesi admin 8 jam. Insiden: ganti kata sandi korban atau rotasi `JWT_SECRET_*` | Ada kasus pencurian sesi, atau fitur sensitif baru ditambahkan |
| R-04 | Verifikasi manual dapat ditipu: dokumen dipalsukan, atau domain non-`ac.id` tidak dapat divalidasi otomatis (PRD 5.5) | Memang desain PRD: keputusan akhir ada pada admin manusia | Catatan wajib, riwayat tidak ditimpa, pratinjau tercatat, `domainAutoValidated` ditampilkan di P-16, organisasi ditolak tetap dapat dilihat | Ditemukan organizer palsu yang lolos, atau jumlah pengajuan melampaui kapasitas admin |
| R-05 | Tidak ada CAPTCHA atau anti-bot pada sign up dan pendaftaran. Akun email gratis dapat dibuat massal untuk memborong kuota | Menambah gesekan pada mahasiswa asli, di luar PRD | Verifikasi email wajib sebelum mendaftar, rate limit sign up dan A-15, kuota dijaga transaksi. Penyelenggara dapat memakai seleksi (F-21) untuk acara rawan | Lonjakan sign up tidak wajar, laporan kuota dikuasai akun palsu |
| R-06 | Super Admin tanpa autentikasi dua faktor (2FA dibuang dari MVP di koreksi Stitch K-11) padahal punya akses dokumen identitas | Di luar PRD, dan jumlah admin sedikit | Host terpisah, cookie host-only, sesi 8 jam, rate limit ketat, log `document_preview` dan `admin_login_*`, alarm S-36, allowlist IP atau VPN (D-25) | Sebelum jumlah admin lebih dari 2, atau segera setelah MVP. **TOTP admin adalah prioritas pertama pasca-MVP** |
| R-07 | CSP memakai `script-src 'unsafe-inline'` pada MVP karena ISR | Nonce per request memaksa render dinamis, mengorbankan FCP (< 3 detik, PRD 6) | Sanitasi Markdown dua lapis, tanpa `dangerouslySetInnerHTML`, tanpa skrip pihak ketiga, `object-src 'none'`, `frame-ancestors 'none'` | Setelah MVP: evaluasi CSP berbasis hash atau nonce bersama strategi render |
| R-08 | Tidak ada pemindaian antivirus pada berkas unggahan (ClamAV dibuang di koreksi Stitch) | Di luar PRD, beban operasional | Daftar putih MIME, magic bytes, ukuran persis, bucket privat, pratinjau `inline` oleh admin di browser (sandbox browser), SVG ditolak | Ada laporan berkas berbahaya, atau tipe berkas ditambah |
| R-09 | Penyelenggara terverifikasi dapat menyalahgunakan data pendaftar setelah ekspor, termasuk data sensitif yang diminta lewat form | Tidak dapat dicegah secara teknis setelah data keluar dari platform | Hanya data pendaftar acaranya sendiri, ekspor dicatat (S-34), peringatan di builder form (S-27), kebijakan privasi (S-30), syarat penggunaan untuk penyelenggara (rekomendasi), jawaban form dikosongkan setelah retensi (D-22) | Ada laporan penyalahgunaan |
| R-10 | Email hasil verifikasi dan pembatalan acara dapat hilang bila proses mati antara commit dan antre (tanpa tabel outbox) | Kompleksitas tambahan di MVP | Log `email_enqueue_failed` dengan ID, kirim ulang manual lewat skrip, P-11 dan P-08 tetap menampilkan status terbaru | Ada email penting yang hilang, atau peningkatan ke `email_outbox` (`BACKEND` 16.1 nomor 4) |
| R-11 | Katalog dapat menampilkan `currentRegistered` basi sampai 15 detik (Redis) ditambah 60 detik (ISR) | Cache diperlukan untuk target beban, pendaftaran sengaja tidak membuang cache | Kuota hanya diputuskan di transaksi A-15, `QUOTA_FULL` ditangani di Frontend | Keluhan pengguna soal tampilan kuota |
| R-12 | Rate limit umum **gagal terbuka** saat Redis mati | Ketersediaan lebih penting daripada pembatasan sementara. Login tetap gagal tertutup | Alarm `health` dan Redis, `bodyLimit`, PgBouncer | Redis sering tidak tersedia |
| R-13 | Tidak ada tabel `audit_logs` di MVP (fitur lanjutan PRD 9 nomor 9). Jejak forensik hanya dari log terstruktur dengan retensi terbatas | Di luar PRD | Log keamanan 12 bulan (S-34), riwayat verifikasi tersimpan di tabel (`reviewed_by`, `reviewed_at`, `notes`) | Setelah MVP, atau ada kebutuhan audit formal |

---

## 8. Respons insiden (ringkas)

Rinci prosedur disusun operator sebelum rilis. Poin minimal:

| Kejadian | Langkah awal |
|---|---|
| Dugaan sesi atau akun dicuri | Paksa ganti kata sandi korban (mengisi `password_changed_at`, sesi lama mati). Bila banyak akun: rotasi `JWT_SECRET_PUBLIC` (memutus semua sesi publik). Periksa log `login_failed`, `password_*` |
| Akun admin kompromi | Jalankan `rotate-admin-password`, rotasi `JWT_SECRET_ADMIN`, periksa `document_preview`, `verification_decision`, `admin_login_*`, tinjau semua keputusan `APPROVED` dalam rentang waktu itu |
| Dokumen verifikasi bocor | Cabut kunci storage, periksa kebijakan bucket dan log akses, daftar organisasi terdampak, hubungi mereka. **Siapkan penilaian hukum untuk kewajiban pemberitahuan** (Bagian 9 nomor 5) |
| Overselling terdeteksi (`reconcile-quota` selisih) | Bekukan penerimaan acara terkait (batalkan atau koreksi manual lewat skrip), cari penyebab di log transaksi, tambah uji balapan |
| Kebocoran secret | Rotasi segera (S-31), cabut kunci lama, periksa riwayat commit dan log |
| Penyalahgunaan data oleh penyelenggara | Tangguhkan akun lewat soft delete manual, simpan bukti log `registrants_export`, hubungi pihak terdampak |

Peran dan kontak: pemilik produk (keputusan), operator infrastruktur (tindakan teknis), penasihat hukum (pemberitahuan). Nama dan kontak diisi pemilik produk.

---

## 9. Temuan baru dari Fase 5 (untuk Fase 6) dan `[PERLU KONFIRMASI]`

### 9.1. Temuan terhadap dokumen sumber

Dilanjutkan dari nomor 17 di `DESIGN_PLAN` Bagian 4.

| # | Temuan | Rekomendasi |
|---|---|---|
| 18 | Admin tidak punya cara mengganti kata sandi: A-10 hanya S/O, seed tidak menimpa admin yang ada (`BACKEND` 13.3) | Tambah skrip `rotate-admin-password` (mengisi `password_changed_at`) |
| 19 | Retensi dokumen verifikasi butuh `organization_verification_documents.purged_at`, A-40 untuk berkas terhapus, dan state di P-16 | Masuk PDM V5 jika D-21 disetujui. Tambah state di UIUX P-16 |
| 20 | Log keamanan di `BACKEND` 12 belum memuat ekspor pendaftar dan login admin | Tambah `registrants_export`, `admin_login_success`, `admin_login_failed` (S-34) |
| 21 | PRD 5.2 memberi contoh form "riwayat penyakit" (data kesehatan). PRD 6 "data historis tidak dihapus permanen" perlu dibaca sebagai: baris dipertahankan, isi jawaban boleh dikosongkan | Peringatan di builder P-13 (S-27), D-22. Tambahkan catatan di PRD V5 bila PRD direvisi |
| 22 | CSP bentrok dengan ISR bila memakai nonce | D-24 dan R-07 |
| 23 | Tidak ada halaman kebijakan privasi di peta halaman | Halaman statis `/privacy` tanpa ID P-xx (seperti halaman sistem), tanpa endpoint (D-26) |
| 24 | **Beda A-36**: `DESIGN_PLAN` 3.8.4 dan `BACKEND` 5.3 menulis akses `A`, tetapi `BACKEND` 15 menulis `P (host admin)`. A-06 (logout publik) idempoten tanpa login | Putuskan satu. Rekomendasi: A-36 `@Public()` idempoten seperti A-06, agar sesi kedaluwarsa tetap dapat menghapus cookie. Dokumen ini memakai rekomendasi itu |
| 25 | Cookie berawalan `__Host-` memerlukan HTTPS. Lingkungan dev memakai nama tanpa awalan (`BACKEND` 5.1) | Staging **wajib HTTPS** dengan awalan aktif, agar uji cookie dan host admin bermakna (checklist Bagian 10) |
| 26 | Pencabutan sesi lewat `password_changed_at` membuat tiap request terproteksi membaca baris akun. Beban 500 koneksi bertumpu pada pembacaan PK ini (`BACKEND` 5.2 sudah menyebut cache Redis 15 detik sebagai opsi) | Ukur di k6. Bila cache dipakai, pembatalan eksplisit wajib saat `password_changed_at`, `verification_status`, atau `email_verified_at` berubah |

### 9.2. Keputusan baru (disetujui 5 November 2026)

D-10 sampai D-20 sudah final dan tidak dibuka lagi. D-21 sampai D-26 disetujui pemilik produk pada 5 November 2026 dan berlaku sebagai nilai final MVP. Perubahan setelah tanggal ini dicatat di riwayat dokumen.

| # | Keputusan | Default | Dampak bila diubah |
|---|---|---|---|
| D-21 | Retensi dokumen verifikasi dan akun terhapus lunak (Bagian 6) | `REJECTED` 90 hari, `APPROVED` 12 bulan, organisasi terhapus 30 hari. Objek dihapus, baris tetap. Anonimisasi akun manual | PDM V5 (`purged_at`), job `purge-verification-documents`, P-16, A-40 |
| D-22 | Retensi jawaban form dinamis dan peringatan builder | Dikosongkan 365 hari setelah `event_date`. Peringatan di P-13 | Job `scrub-form-responses`, teks P-13 |
| D-23 | Retensi log dan backup | Log aplikasi 30 hari, log keamanan 12 bulan, backup 30 hari | Konfigurasi infrastruktur |
| D-24 | CSP MVP | `'unsafe-inline'` pada `script-src` (R-07), mulai dari Report-Only | `next.config.ts`, strategi render P-01 dan P-02 bila diganti nonce |
| D-25 | Allowlist IP atau VPN untuk host admin | Direkomendasikan, tidak wajib di MVP (bergantung apakah admin punya IP tetap) | Konfigurasi proxy |
| D-26 | Halaman Kebijakan Privasi statis dan tautan di footer dan sign up | Ya | Satu halaman statis, tanpa endpoint |

### 9.3. Status `[PERLU KONFIRMASI]` yang menyangkut keamanan

1. **Storage dan CDN — selesai (K-1, 5 November 2026):** Cloudflare R2 + CDN; bucket legal privat, SSE, lifecycle mengikuti D-21. MinIO hanya untuk pengembangan.
2. **Email — selesai (K-2, 5 November 2026):** Resend; SPF/DKIM/DMARC menunggu domain pengirim (K-3).
3. **Retensi — selesai (D-21 sampai D-23, 5 November 2026):** lihat Bagian 6.
4. **Pemulihan akun terhapus lunak — diterima:** tidak ada endpoint di MVP, hanya skrip admin.
5. **Tinjauan hukum UU PDP — terbuka:** wajib sebelum rilis, di luar cakupan dokumen.
6. **Domain produksi — terbuka (K-3):** placeholder dipakai; staging `*.sslip.io`; produksi `admin.<domain>` ditetapkan sebelum W6-04.

---

## 10. Daftar periksa sebelum rilis

Semua butir harus tercentang atau memiliki pengecualian tertulis dan disetujui pemilik produk (disalin ke tugas W6 di `task.md`).

**Autentikasi dan sesi**
- [ ] Cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, tanpa `Domain`, awalan `__Host-` di staging dan produksi (S-02)
- [ ] Token publik ditolak di host admin dan sebaliknya; `/admin/*` di host publik `404`; `/adm` `404` di semua host (S-06)
- [ ] Sesi dicabut setelah reset dan ubah kata sandi; skrip `rotate-admin-password` diuji (S-02, S-07)
- [ ] Penguncian login, `Retry-After`, perilaku Redis mati diuji (S-03)
- [ ] Respons dan waktu A-04, A-05, A-08 seragam (S-04)

**Otorisasi dan integritas**
- [ ] Uji inventaris rute: tidak ada rute tanpa `@Roles()` atau `@Public()` (S-08)
- [ ] Matriks otorisasi dan IDOR lolos, semua `404` (S-09)
- [ ] Organizer belum `APPROVED` ditolak di semua endpoint O✓ (S-10)
- [ ] 9 uji balapan lolos, pemeriksa `current_registered` konsisten setelah k6 (S-12)
- [ ] Uji tiap CHECK, UNIQUE, dan trigger lolos (S-12)

**Input, web, dan upload**
- [ ] Korpus XSS bersih, `dangerouslySetInnerHTML` tidak ada (S-15)
- [ ] Ekspor CSV dan XLSX aman dari formula injection (S-16)
- [ ] `safeRedirect` diuji (S-17); tautan email memakai `WEB_URL` (S-18)
- [ ] Header keamanan, HSTS, CSP Report-Only tanpa pelanggaran pada alur utama (S-19, S-22)
- [ ] `Origin` salah ditolak, tidak ada GET yang mengubah state (S-20)
- [ ] CORS dan CORS bucket hanya origin web (S-21)
- [ ] `no-store` pada semua endpoint terproteksi, service worker tidak menyimpan data pribadi (S-23)
- [ ] Unggah dengan MIME, ukuran, atau magic bytes tidak cocok ditolak; SVG ditolak (S-24)
- [ ] Bucket `legal-documents/` privat (uji akses tanpa tanda tangan gagal), presigned GET 120 detik, log `document_preview` tercatat (S-25)

**Data dan retensi**
- [ ] Halaman Kebijakan Privasi tayang (S-30, jika D-26 disetujui)
- [ ] Peringatan data sensitif di builder P-13 tayang (S-27)
- [ ] Job retensi berjalan di staging dan diuji (S-26, S-29)
- [ ] Backup berjalan, **pemulihan diuji** dan dicatat (S-28)
- [ ] Tinjauan hukum UU PDP selesai atau pengecualian tertulis (Bagian 9 nomor 5)

**Secret, infrastruktur, dan pemantauan**
- [ ] Aplikasi gagal start bila secret lemah atau sama (S-31); gitleaks bersih
- [ ] Secret produksi berbeda dari staging dan dev; kunci seed admin tidak tersisa di riwayat
- [ ] Peran database aplikasi tanpa DDL; PostgreSQL dan Redis tidak terbuka ke internet; firewall dan SSH kunci saja (S-32)
- [ ] Image non-root, tanpa secret, hasil pindai Trivy tanpa *critical* (S-33)
- [ ] Redaksi log terverifikasi (tanpa cookie, token, kata sandi) (S-34)
- [ ] `500` generik, OpenAPI mati di produksi (S-35)
- [ ] Alarm S-36 diuji dengan kejadian buatan; Sentry menerima galat uji
- [ ] `pnpm audit` tanpa *high* atau *critical*, lockfile dikunci, `--frozen-lockfile` (S-37)
- [ ] OWASP ZAP baseline terhadap staging tanpa temuan *high* (S-39)
- [ ] k6: p95 A-11 di bawah 300 ms, p95 A-15 di bawah 800 ms, 5xx 0%, tanpa overselling, skenario campuran login (S-40)
- [ ] Prosedur insiden (Bagian 8) terisi nama dan kontak

---

## 11. Pemetaan fitur ke aturan keamanan

Bahan untuk kolom "Aturan keamanan" di matriks keterlacakan (Fase 6).

| Fitur | Aturan | Fitur | Aturan |
|---|---|---|---|
| F-01 | S-01, S-04, S-05, S-12, S-13, S-18 | F-12 | S-13, S-15, S-23 |
| F-02 | S-01, S-05, S-12, S-13, S-18 | F-13 | S-08, S-12, S-13, S-40 |
| F-03 | S-04, S-05, S-18 | F-14 | S-09, S-12 |
| F-04 | S-02, S-03, S-04, S-17 | F-15 | S-09, S-27 |
| F-05 | S-01, S-04, S-05, S-18 | F-16 | S-11, S-13, S-27 |
| F-06 | S-09, S-12, S-24, S-25, S-29 | F-17 | S-18, S-34, S-36 |
| F-07 | S-06, S-12, S-25, S-34 | F-18 | S-06 |
| F-08 | S-09, S-10, S-11, S-15, S-24 | F-19 | S-23 |
| F-09 | S-09, S-12, S-18, S-34 | F-20 | S-03, S-06, S-07, S-34 |
| F-10 | S-13, S-15, S-27 | F-21 | S-09, S-12, S-27 |
| F-11 | S-09, S-16, S-27, S-34 | F-22 | S-08, S-09, S-10 |
