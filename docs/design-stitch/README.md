# Design Stitch — Ruang Tumbuh

Ekspor desain Stitch sebagai acuan tampilan. **Bukan kode produksi.**

## Aturan
- `screen.png` = acuan visual.
- `index.html` = ekspor Stitch (Tailwind CDN + Material Symbols). Hanya untuk mengukur spacing, warna, dan teks. Jangan disalin ke `apps/web`.
- `_system/DESIGN-stitch-v3.md` = token dan tipografi dari Stitch.
- `_system/DESIGN-penyelenggara-v3.md` dan `_system/DESIGN-admin-v3.md` = varian token yang berbeda dari basis; lihat bagian Design system.
- `_source/*.zip` = arsip asli, tidak diubah.
- Nama folder mengikuti P-ID di `docs/DESIGN_PLAN_ruang-tumbuh.md`.

## Indeks layar mahasiswa

| P-ID | Layar | Folder | Desktop | Mobile 375 | State |
|---|---|---|---|---|---|
| P-01 | Katalog | `mahasiswa/P-01_katalog` | ya | ya | — |
| P-02 | Detail acara | `mahasiswa/P-02_detail-acara` | ya | ya | — |
| P-03 | Daftar akun | `mahasiswa/P-03_daftar-akun` | ya | ya | — |
| P-04 | Login | `mahasiswa/P-04_login` | ya | ya | — |
| P-05 | Verifikasi email | `mahasiswa/P-05_verifikasi-email` | ya | ya | — |
| P-06 | Lupa kata sandi | `mahasiswa/P-06_lupa-kata-sandi` | ya | ya | — |
| P-07 | Reset kata sandi | `mahasiswa/P-07_reset-kata-sandi` | ya | ya | — |
| P-08 | Pendaftaran saya | `mahasiswa/P-08_pendaftaran-saya` | ya | ya | varian, dialog batal |
| P-09 | E-ticket | `mahasiswa/P-09_e-ticket` | ya | ya | belum tersedia |
| P-10 | Profil mahasiswa | `mahasiswa/P-10_profil-mahasiswa` | ya | ya | email belum terverifikasi, dialog keluar |
| — | Halaman sistem | `mahasiswa/sistem` | 404/403, 500/maintenance | 403, 404, 500, maintenance | — |

## Indeks layar penyelenggara

| P-ID | Layar | Folder | Desktop | Mobile 375 | State |
|---|---|---|---|---|---|
| P-03 | Daftar akun (tab penyelenggara) | `penyelenggara/P-03_daftar-akun` | ya | ya | error, varian |
| P-11 | Verifikasi penyelenggara | `penyelenggara/P-11_verifikasi-penyelenggara` | ya | ya | varian |
| P-12 | Acara saya | `penyelenggara/P-12_acara-saya` | ya | ya | varian, dialog batalkan/hapus draf |
| P-13 | Buat/edit acara | `penyelenggara/P-13_buat-acara` | ya, 4 langkah | ya, 4 langkah + gabungan | varian |
| P-14 | Pendaftar acara | `penyelenggara/P-14_pendaftar-acara` | ya | ya | varian, dialog terima/tolak/jawaban |
| P-19 | Dasbor penyelenggara | `penyelenggara/P-19_dasbor-penyelenggara` | ya | ya | varian |
| P-20 | Profil penyelenggara | `penyelenggara/P-20_profil-penyelenggara` | ya | ya | — |

Catatan P-13: subfolder memakai `desktop-langkah-1..4`, `mobile-375-langkah-1..4`, `mobile-375-langkah-1-4` (gabungan), dan `state-varian`.

## Indeks layar admin

| P-ID | Layar | Folder | Desktop | Mobile 375 | State |
|---|---|---|---|---|---|
| P-15 | Antrean verifikasi | `admin/P-15_antrean-verifikasi` | ya | ya | ditolak, kosong, perlu dokumen tambahan, terverifikasi |
| P-16 | Review verifikasi | `admin/P-16_review-verifikasi` | ya | ya | berkas dihapus, catatan kosong, semua berkas valid |
| P-17 | Dasbor analitik | `admin/P-17_dasbor-analitik` | ya | ya | gagal memuat data, tanpa data |
| P-18 | Login admin | `admin/P-18_login-admin` | ya | ya | — |

## Sumber ZIP

| ZIP | Isi |
|---|---|
| `_source/mahasiswa-katalog.zip` | P-01, P-02 |
| `_source/mahasiswa-login.zip` | P-03 sampai P-07 |
| `_source/mahasiswa-pendaftaran-saya.zip` | P-08 |
| `_source/mahasiswa-e-ticket.zip` | P-09 |
| `_source/mahasiswa-profil.zip` | P-10 |
| `_source/mahasiswa-error-sistem.zip` | Halaman sistem |
| `_source/penyelenggara-login.zip` | P-03 tab penyelenggara |
| `_source/penyelenggara-verifikasi.zip` | P-11 |
| `_source/penyelenggara-acara-saya.zip` | P-12 |
| `_source/penyelenggara-buat-acara.zip` | P-13 |
| `_source/penyelenggara-pendaftar-acara.zip` | P-14 |
| `_source/penyelenggara-dashboard.zip` | P-19 |
| `_source/penyelenggara-profil.zip` | P-20 |
| `_source/admin-antrean-verifikasi.zip` | P-15 |
| `_source/admin-review-verifikasi.zip` | P-16 |
| `_source/admin-dasbor-analitik.zip` | P-17 |
| `_source/admin-login.zip` | P-18 |

## Design system

| Berkas | Cakupan | Beda dari basis |
|---|---|---|
| `_system/DESIGN-stitch-v3.md` | Mahasiswa (basis) | — |
| `_system/DESIGN-penyelenggara-v3.md` | Penyelenggara | Warna dan tipografi sama; hanya nama token spacing berbeda (`gutter-desktop`, `margin-tablet`, `margin-desktop`) |
| `_system/DESIGN-admin-v3.md` | Admin | Palet surface netral, `secondary` abu-biru, tanpa token `cat-*`, skala tipografi berbeda (`display`/`headline-*`/`title-*`/`body-*`, bukan `h1`..`h4`) |

## Status
- Mahasiswa: 10 layar + 4 halaman sistem (31 pasang).
- Penyelenggara: P-03 tab penyelenggara + 6 layar P-11..P-14, P-19, P-20 (30 pasang).
- Admin: 4 layar P-15..P-18 (17 pasang).
- Total: 78 pasang `index.html` + `screen.png`.
