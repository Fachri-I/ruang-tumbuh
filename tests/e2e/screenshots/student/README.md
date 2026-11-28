# Folder Screenshot Validasi UI Mahasiswa

Folder ini digunakan untuk menyimpan hasil screenshot perbandingan antara **design-stitch** (referensi) dan **implementasi React** (hasil build).

## Cara Penggunaan

### 1. Siapkan Docker Stack
```powershell
cd D:\Projek\ruang-tumbuh-davelop
docker compose up -d
```

### 2. Untuk Setiap Halaman (P-01 s.d P-10)

| Langkah | Aksi |
|---------|------|
| A | Buka file `index.html` design-stitch di browser (drag file ke Chrome/Edge) |
| B | Ambil screenshot full page, simpan di folder `design-stitch/` |
| C | Buka halaman yang sama di React: `http://localhost:3000/[route]` |
| D | Ambil screenshot full page dengan ukuran window yang sama, simpan di folder `implementation/` |
| E | Bandingkan kedua screenshot berdampingan |
| F | Catat perbedaan di `validation-template.md` |

### 3. Contoh Penamaan File

| File | Contoh Nama |
|------|-------------|
| Design-stitch | `P-02_detail-acara_desktop_stitch.png` |
| Implementasi | `P-02_detail-acara_desktop_react.png` |
| Mobile | `P-02_detail-acara_mobile_stitch.png` / `P-02_detail-acara_mobile_react.png` |

## Daftar Halaman yang Perlu Divisualisasikan

| ID | Halaman | Design-Stitch Path | React Route |
|----|---------|-------------------|-------------|
| P-01 | Katalog kegiatan | `docs/design-stitch/mahasiswa/P-01_katalog/desktop/index.html` | `/` |
| P-02 | Detail acara | `docs/design-stitch/mahasiswa/P-02_detail-acara/desktop/index.html` | `/events/[id]` |
| P-03 | Daftar akun | `docs/design-stitch/mahasiswa/P-03_daftar-akun/desktop/index.html` | `/signup` |
| P-04 | Masuk | `docs/design-stitch/mahasiswa/P-04_login/desktop/index.html` | `/login` |
| P-05 | Verifikasi email | `docs/design-stitch/mahasiswa/P-05_verifikasi-email/desktop/index.html` | `/verify-email` |
| P-06 | Lupa kata sandi | `docs/design-stitch/mahasiswa/P-06_lupa-kata-sandi/desktop/index.html` | `/forgot-password` |
| P-07 | Reset kata sandi | `docs/design-stitch/mahasiswa/P-07_reset-kata-sandi/desktop/index.html` | `/reset-password` |
| P-08 | Pendaftaran saya | `docs/design-stitch/mahasiswa/P-08_pendaftaran-saya/desktop/index.html` | `/student/registrations` |
| P-09 | E-ticket | `docs/design-stitch/mahasiswa/P-09_e-ticket/desktop/index.html` | `/student/registrations/[id]` |
| P-10 | Profil mahasiswa | `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/desktop/index.html` | `/student/profile` |

## Checklist Perbandingan Per Halaman

```
[ ] Layout overall sama posisi?
[ ] Warna background utama sama?
[ ] Typography (font, size, weight) sama?
[ ] Warna primary (#2563EB) sama?
[ ] Warna teks (#0F172A, #475569, #64748B) sama?
[ ] Radius elemen sama?
[ ] Spasi/padding antar elemen sama?
[ ] Badge kategori sama warna dan teks?
[ ] Quota meter sama?
[ ] Ikon SVG sama?
[ ] Tombol aksi sama?
[ ] Mobile responsive sama?
```

## Folder Screenshot Bermasalah (`problematic/`)

Jika menemukan perbedaan tampilan antara implementasi React dengan design-stitch, simpan screenshot hasil implementasi di folder:

```
tests/e2e/screenshots/student/problematic/
```

Berikan nama file yang deskriptif, contoh:
- `P-02_detail-acara_judul-overlap.png`
- `P-04_login_tombol-warna-salah.png`
- `P-08_pendaftaran-saya_kotak-input-sempit.png`

Catat perbedaan di `comparison-log.md` dan sertakan nama file screenshot sebagai bukti.

## Referensi Design-Stitch

Screenshot referensi desain sudah tersedia di setiap halaman:

```
docs/design-stitch/mahasiswa/P-XX/desktop/screen.png
```

Contoh: `docs/design-stitch/mahasiswa/P-02_detail-acara/desktop/screen.png`

## Lokasi File React yang Perlu Diperbaiki

Jika ditemukan perbedaan, periksa file berikut:

| Halaman | File React |
|---------|------------|
| P-01 Katalog | `apps/web/src/features/catalog/components/catalog-view.tsx` |
| P-02 Detail Acara | `apps/web/src/features/registrations/components/registration-card.tsx` |
| P-03 Daftar Akun | `apps/web/src/features/auth/components/signup-view.tsx` |
| P-04 Masuk | `apps/web/src/features/auth/components/login-view.tsx` |
| P-05 Verifikasi Email | `apps/web/src/features/auth/components/verify-email-view.tsx` |
| P-06 Lupa Kata Sandi | `apps/web/src/features/auth/components/forgot-password-view.tsx` |
| P-07 Reset Kata Sandi | `apps/web/src/features/auth/components/reset-password-view.tsx` |
| P-08 Pendaftaran Saya | `apps/web/src/features/registrations/components/registrations-view.tsx` |
| P-09 E-Ticket | `apps/web/src/features/registrations/components/ticket-view.tsx` |
| P-10 Profil | `apps/web/src/features/student-profile/components/profile-view.tsx` |
