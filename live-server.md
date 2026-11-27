# Live Server Mock API — Panduan Menjalankan Server Lengkap Tanpa Backend

Dokumen ini menjelaskan cara menjalankan **live server Next.js (Turbopack) dengan Mock API MSW** yang mencakup **seluruh website**: halaman publik, mahasiswa, penyelenggara, dan super admin — dalam satu proses `pnpm dev:mock`. Server **tidak mati** saat logout atau berganti peran.

---

## 1. Prasyarat

- Node.js ≥ 20 (termasuk `pnpm`)
- Sudah pernah `pnpm install` di root repositori
- **Tidak perlu** Docker/PostgreSQL/Redis/MinIO/Mailpit — MSW meniru seluruh kontrak API

---

## 2. Perintah Cepat (Quick Command)

```bash
# Dari root repositori
pnpm dev:mock
```

Atau eksplisit per paket:

```bash
pnpm --filter @ruang-tumbuh/web dev:mock
```

**Apa yang terjadi:**
1. `turbo run dev --filter=@ruang-tumbuh/web` dengan env `NEXT_PUBLIC_API_MOCKING=enabled`
2. `@ruang-tumbuh/shared` otomatis dibangun dulu (`dependsOn: ["^build"]` di `turbo.json`)
3. Next.js 16 (Turbopack) start di `http://localhost:3000`
4. MSW **browser** (service worker) + **Node** (instrumentation) aktif sekaligus:
   - Browser: menangani navigasi klien, login, logout, fetch data halaman terproteksi
   - Node: menangani `serverFetch` di Server Component (ISR katalog, detail acara, layout guard)

---

## 3. Akun Demo (Fixtures MSW)

| Peran | Email | Kata Sandi | Status | Home Path |
|-------|-------|------------|--------|-----------|
| **Mahasiswa** | `nabila.r@gmail.com` | `Rahasia#2026` | Terverifikasi | `/student/registrations` |
| **Penyelenggara (Approved)** | `hmj.ekonomi@uin-walisongo.ac.id` | `Rahasia#2026` | `APPROVED` | `/organizer` |
| **Penyelenggara (Pending)** | `bem.fst@uin-walisongo.ac.id` | `Rahasia#2026` | `PENDING` | `/organizer/verification` |
| **Super Admin** | `admin@ruangtumbuh.id` | `Rahasia#2026` | — | `/` (di host admin) |

> **Catatan:** Form login P-04 menampilkan *demo chips* "Mahasiswa" & "Penyelenggara" dengan email alias (`mahasiswa@students.ac.id`, `penyelenggara@organisasi.ac.id`). MSW handler login **menerima kedua email alias** tersebut dan memetakan ke fixture di atas — sehingga Anda bisa klik chip demo lalu klik **Masuk** tanpa mengetik.

---

## 4. Host & Routing

| Host | URL | Area |
|------|-----|------|
| **Publik** | `http://localhost:3000` | Katalog (P-01), Detail Acara (P-02), Login (P-04), Daftar (P-03), Verifikasi Email (P-05), Lupa Kata Sandi (P-06), Reset Kata Sandi (P-07) |
| **Mahasiswa** | `http://localhost:3000/student/...` | Pendaftaran (P-08), Profil (P-10), Katalog (P-01) |
| **Penyelenggara** | `http://localhost:3000/organizer/...` | Dasbor (P-19), Acara (P-12–P-16), Verifikasi (P-11), Profil (P-20) |
| **Super Admin** | `http://admin.localhost:3000` | Analitik (P-17), Antrean Verifikasi (P-18) |

> **Penting:** Host admin (`admin.localhost`) **harus** diakses via `http://admin.localhost:3000` (bukan `localhost`). Tambahkan entri `/etc/hosts` (Linux/macOS) atau `C:\Windows\System32\drivers\etc\hosts` (Windows):
> ```
> 127.0.0.1   admin.localhost
> ```
> Atau gunakan proxy lokal (mis. `lvh.me` yang resolve ke `127.0.0.1`).

---

## 5. Alur Uji Coba Manual (Smoke Test)

### 5.1 Tamu → Mahasiswa
1. Buka `http://localhost:3000` → katalog tampil (ISR, 0 console error)
2. Klik **Masuk** → P-04, klik chip **"Mahasiswa"** → klik **Masuk**
3. Redirect ke `/student/registrations` (P-08) → sidebar mahasiswa, avatar Nabila
4. Buka `/student/profile` (P-10) → lihat profil, klik **Keluar** → konfirmasi
5. Kembali ke `/` (katalog) → header kembali menampilkan **Masuk/Daftar**

### 5.2 Tamu → Penyelenggara Approved
1. Dari katalog, **Masuk** → chip **"Penyelenggara"** → **Masuk**
2. Redirect ke `/organizer` (P-19) → sidebar penyelenggara, badge "Ruang Tumbuh Portal"
3. Buka `/organizer/events` → daftar acara, coba **Buat Acara Baru**
4. Buka `/organizer/verification` → status `APPROVED`, tidak bisa submit ulang
5. **Keluar** → kembali ke katalog

### 5.3 Tamu → Penyelenggara Pending
1. Login dengan email `bem.fst@uin-walisongo.ac.id`
2. Redirect ke `/organizer/verification` (P-11) → status `PENDING`
3. Coba akses `/organizer/events` → di-redirect ke `/organizer/verification` (D-20)
4. **Keluar**

### 5.4 Super Admin
1. Buka `http://admin.localhost:3000` → halaman login admin (P-18)
2. Login `admin@ruangtumbuh.id` / `Rahasia#2026`
3. Redirect ke `/` (P-17) → analitik harian, total akun
4. Buka `/verifications` (P-18) → daftar pengajuan, filter status
5. **Keluar** → kembali ke login admin

### 5.5 Verifikasi Email & Reset Kata Sandi
| Halaman | URL | Catatan |
|---------|-----|---------|
| P-05 Verifikasi | `/verify-email?token=vvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvvv` | Token `v`×43 → sukses, tampil "Email terverifikasi" |
| P-06 Lupa Sandi | `/forgot-password` | Email apa pun → pesan seragam anti-enumerasi |
| P-07 Reset Sandi | `/reset-password?token=rrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrrr` | Token `r`×43 → form reset, sukses → redirect login |

---

## 6. Arsitektur Mock (Teknis)

### 6.1 Dua Lapisan MSW
| Lapisan | File | Aktivasi | Fungsi |
|---------|------|----------|--------|
| **Browser (SW)** | `src/mocks/browser.ts` → `src/mocks/mock-boot.tsx` | `MockProvider` di `app/layout.tsx` (client) | Intercept `fetch` klien: login, logout, data halaman terproteksi, catalog ISR via `apiFetch` |
| **Node (Server)** | `src/mocks/server.ts` → `src/instrumentation.ts` | `register()` di `instrumentation.ts` (Next.js server runtime) | Intercept `serverFetch` di Server Component: `getSession()`, `getAdminSession()`, `serverFetch("/events")`, sitemap, metadata |

Keduanya menggunakan **handler yang sama** (`src/mocks/handlers.ts`) → konsisten.

### 6.2 Cookie & Sesi
- Login mengembalikan `Set-Cookie: rt_session=mock; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` (atau `rt_admin` untuk admin)
- Logout mengembalikan `Set-Cookie: rt_session=; Max-Age=0` (hapus)
- `GET /auth/me` & `GET /admin/auth/me` memeriksa header `Cookie` → `401 UNAUTHENTICATED` jika tidak ada
- **Browser:** Service Worker **tidak** bisa menulis `document.cookie` (HttpOnly). MSW browser **mengembalikan cookie di body respons** & header `Set-Cookie`; `apiFetch` (browser) mengirim `credentials: "same-origin"` → browser otomatis menyimpan & mengirim cookie pada request berikutnya.
- **Node (test):** Cookie tidak persist antar request → test harus kirim header `Cookie: rt_session=mock` manual (lihat `handlers.test.ts`).

### 6.3 Variabel Lingkungan (`.env` web)
```dotenv
NEXT_PUBLIC_API_MOCKING=enabled
API_INTERNAL_URL=http://localhost:4000   # tidak dipakai saat mock aktif
ADMIN_HOST=admin.localhost
COOKIE_NAME_PUBLIC=rt_session
COOKIE_NAME_ADMIN=rt_admin
```

> `NEXT_PUBLIC_API_MOCKING=enabled` di-inline Next.js saat build → server & client punya nilai sama.

---

## 7. Menghentikan Server

Tekan **Ctrl+C** di terminal tempat `pnpm dev:mock` dijalankan.

Proses Turbo/Next.js akan shutdown bersih (port 3000 dibebaskan).

---

## 8. Troubleshooting

| Gejala | Penyebab | Solusi |
|--------|----------|--------|
| `EADDRINUSE :::3000` | Proses `next dev` sebelumnya masih jalan | `taskkill /PID <pid> /F` (Windows) atau `kill -9 <pid>` (Linux/macOS), lalu jalankan ulang |
| `ECONNREFUSED ::1:4000` di log server | `NEXT_PUBLIC_API_MOCKING` **tidak** `enabled` atau instrumentation tidak jalan | Pastikan perintah `pnpm dev:mock` (bukan `pnpm dev`), cek `.env` web berisi `NEXT_PUBLIC_API_MOCKING=enabled` |
| Halaman admin 404 / "Tidak ditemukan" | Akses via `localhost:3000` bukan `admin.localhost:3000` | Tambahkan `127.0.0.1 admin.localhost` ke hosts file, buka `http://admin.localhost:3000` |
| Login gagal "Email atau kata sandi salah" | Email tidak cocok fixture | Gunakan email di tabel §3 atau klik demo chip di form login |
| Console error MSW "already enabled" | Hot reload memanggil `worker.start()` dua kali | Sudah diperbaiki via singleton `globalThis.__rt_msw_start_promise__` di `browser.ts` |
| Test `handlers.test.ts` gagal `A-07 /auth/me` | Cookie tidak dikirim di test Node | Test sudah diperbarui kirim header `Cookie: rt_session=mock` manual |

---

## 9. Perintah Terkait

```bash
# Type-check seluruh workspace
pnpm turbo run typecheck

# Hanya web
pnpm --filter @ruang-tumbuh/web typecheck

# Jalankan test auth & mock
pnpm --filter @ruang-tumbuh/web test src/mocks/handlers.test.ts src/lib/auth/session.test.ts src/features/auth/hooks.test.ts

# Build produksi (webpack, butuh Serwist SW)
pnpm --filter @ruang-tumbuh/web build

# Bersihkan cache Turbo
pnpm turbo run clean   # atau hapus folder .turbo/
```

---

## 10. Catatan Penting

- **Jangan** commit file `.env` dengan `NEXT_PUBLIC_API_MOCKING=enabled` ke branch shared — gunakan `.env.local` atau CI variable.
- Mock API **bukan** substitusi pengujian integrasi backend nyata (Testcontainers, Docker). Gunakan untuk desarrollo UI, demo, dan smoke test cepat.
- Data fixture bersifat **in-memory** — restart server mengembalikan ke state awal.
- Admin host `admin.localhost` memerlukan DNS lokal; jika tidak mau edit hosts file, gunakan `lvh.me` (resolve ke 127.0.0.1) → `http://admin.lvh.me:3000`.

---

*Terakhir diperbarui: 2026-11-27 — sesuai AGENTS.md §5 (DoD) & §7 (Urutan kerja DB → Backend → UI).*