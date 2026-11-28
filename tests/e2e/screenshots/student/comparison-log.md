# Log Perbandingan Screenshot: Implementasi React vs Design-Stitch

File ini digunakan untuk mencatat hasil perbandingan antara screenshot hasil implementasi React (yang bermasalah) dengan screenshot referensi design-stitch.

Referensi desain ada di:
```
docs/design-stitch/mahasiswa/P-XX/desktop/screen.png
```

Screenshot yang bermasalah disimpan di folder:
```
tests/e2e/screenshots/student/problematic/
```

## Format Penamaan File Screenshot Bermasalah

Berikan nama yang deskriptif pada setiap screenshot yang bermasalah, contoh:

| Contoh Nama File | Keterangan |
|------------------|------------|
| `P-02_detail-acara_judul-overlap.png` | Judul acara tertimpa elemen lain |
| `P-04_login_tombol-warna-salah.png` | Tombol masuk tidak sesuai warna referensi |
| `P-08_pendaftaran-saya_kotak-input-sempit.png` | Kotak input terlalu sempit |

## Daftar Hasil Perbandingan

| No | Halaman | File Screenshot Bermasalah | Referensi Design-Stitch | Perbedaan yang Ditemukan | Prioritas |
|----|---------|---------------------------|------------------------|-------------------------|-----------|
| 1 | | `problematic/` | `docs/design-stitch/mahasiswa/P-XX/desktop/screen.png` | | |
| 2 | | `problematic/` | `docs/design-stitch/mahasiswa/P-XX/desktop/screen.png` | | |
| 3 | | `problematic/` | `docs/design-stitch/mahasiswa/P-XX/desktop/screen.png` | | |

## Cara Penggunaan

1. Buka file `index.html` design-stitch di browser, ambil referensi visual dari `screen.png`.
2. Buka halaman React yang sama di `http://localhost:3000/[route]`.
3. Jika ada perbedaan tampilan, ambil screenshot dan simpan di `tests/e2e/screenshots/student/problematic/` dengan nama yang deskriptif.
4. Catat perbedaan di tabel di atas, sertakan nama file screenshot sebagai bukti.
5. Kirimkan hasil ini — kode React akan diperbaiki berdasarkan catatan perbandingan ini.

## Daftar Halaman (P-01 s.d P-10)

| ID | Halaman | Design-Stitch Path | React Route |
|----|---------|-------------------|-------------|
| P-01 | Katalog kegiatan | `docs/design-stitch/mahasiswa/P-01_katalog/desktop/screen.png` | `/` |
| P-02 | Detail acara | `docs/design-stitch/mahasiswa/P-02_detail-acara/desktop/screen.png` | `/events/[id]` |
| P-03 | Daftar akun | `docs/design-stitch/mahasiswa/P-03_daftar-akun/desktop/screen.png` | `/signup` |
| P-04 | Masuk | `docs/design-stitch/mahasiswa/P-04_login/desktop/screen.png` | `/login` |
| P-05 | Verifikasi email | `docs/design-stitch/mahasiswa/P-05_verifikasi-email/desktop/screen.png` | `/verify-email` |
| P-06 | Lupa kata sandi | `docs/design-stitch/mahasiswa/P-06_lupa-kata-sandi/desktop/screen.png` | `/forgot-password` |
| P-07 | Reset kata sandi | `docs/design-stitch/mahasiswa/P-07_reset-kata-sandi/desktop/screen.png` | `/reset-password` |
| P-08 | Pendaftaran saya | `docs/design-stitch/mahasiswa/P-08_pendaftaran-saya/desktop/screen.png` | `/student/registrations` |
| P-09 | E-ticket | `docs/design-stitch/mahasiswa/P-09_e-ticket/desktop/screen.png` | `/student/registrations/[id]` |
| P-10 | Profil mahasiswa | `docs/design-stitch/mahasiswa/P-10_profil-mahasiswa/desktop/screen.png` | `/student/profile` |
