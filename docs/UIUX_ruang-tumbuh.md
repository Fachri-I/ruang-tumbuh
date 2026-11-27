# UI/UX: Ruang Tumbuh

**Versi:** 1.1 (RP-08)
**Tanggal:** 28 Oktober 2026
**Mengacu pada:** `DESIGN_PLAN_ruang-tumbuh.md` (Shared Contract), PRD/PDM/Tech Stack V4.0
**Mockup:** folder `mockups/` (buka `index.html`). Statis, tanpa JavaScript, memakai `styles.css` yang sama dengan token di bagian 3.

**Revisi 1.1 (RP-08), tanpa perubahan token:** (1) P-14: state "acara tidak ditemukan (acara milik penyelenggara lain tampil sebagai halaman 404)" menjadi halaman 404 (kontrak API menjawab 404, D-14). (2) P-12, P-13, P-19: state "belum terverifikasi" menjadi pengalihan otomatis ke P-11 saat API menjawab `403 ORGANIZER_NOT_APPROVED`. (3) P-02: kartu pendaftaran memiliki 13 butir state (bukan 12), dikelompokkan menjadi 10 jenis. (4) P-13: builder form dikunci (hanya baca) bila acara terbit dan sudah punya pendaftaran (D-11). Mockup P-12, P-13, P-14, P-19 belum diperbarui dan masih menampilkan state lama.

---

## 1. Sumber dan adaptasi desain

**Sumber:** tiga paket desain Stitch buatan pemilik produk (38 layar, desktop saja), dibuat sebelum PRD ditulis. Pemeriksaannya ada di `KOREKSI_STITCH_ruang-tumbuh.md`.

| Diambil dari Stitch | Diturunkan atau diubah |
|---|---|
| Nuansa bersih, ramah, SaaS modern dengan aksen warna | Palet disatukan (Stitch bercampur dua palet) |
| Font Plus Jakarta Sans, skala tipografi 11 sampai 36 px | Ikon diganti `lucide-react` (stack), bukan Material Symbols |
| Radius besar (kartu 16 px, tombol dan input 12 px, pill penuh) | Warna status dan kategori disesuaikan agar lolos kontras |
| Sidebar 260 px, rail 80 px, kartu acara dengan blok poster | Navigasi mobile memakai bottom bar (Stitch memakai drawer) |
| Pill status, tab filter berbentuk pill, kartu statistik | Katalog dan detail publik memakai header tanpa sidebar |
| Alur lupa dan reset password lengkap | Seleksi opsional, form builder, dialog batal, dan halaman yang belum ada didesain baru |
| Tabel kelola acara, tabel pendaftar, antrean verifikasi | Pemilih kampus, bookmark, lonceng, 2FA, laporan masalah, pengaturan sistem dibuang |

**Halaman tanpa referensi Stitch** (P-02, P-05, P-09, P-18, serta state `NEED_MORE_DOCS`/`REJECTED` di P-11, form builder di P-13) dirancang dengan token dan komponen yang sama sehingga terlihat satu keluarga.

## 2. Prinsip dan nuansa

1. **Cepat sampai tujuan.** Mahasiswa mendaftar dengan satu klik. Penyelenggara hanya mengisi yang diperlukan.
2. **Status selalu jelas.** Setiap pendaftaran, acara, dan verifikasi punya pill status dengan teks, bukan hanya warna.
3. **Aman secara default.** Tindakan yang tidak dapat dibalik (batalkan acara, tolak pendaftar, tolak verifikasi) memakai dialog konfirmasi dan catatan yang jelas.
4. **Mobile dulu.** Dirancang mulai 375 px. Tabel berubah menjadi daftar kartu. Target sentuh minimal 44 px.
5. **Jujur.** Tidak ada angka atau klaim fiktif di antarmuka produksi (mockup memakai data contoh yang wajar).

Nuansa: **bersih, hangat, energik tetapi tenang.** Biru kobalt sebagai penggerak aksi, aksen kategori sebagai penanda, banyak ruang putih, sudut membulat.

## 3. Design tokens (terkunci)

### 3.1. Warna

| Token | Nilai | Pemakaian | Kontras |
|---|---|---|---|
| `--color-primary` | `#2563EB` | Tombol utama, tab aktif, tautan aksi | Putih di atasnya 5,17:1 |
| `--color-primary-hover` | `#1D4ED8` | Hover tombol utama | |
| `--color-primary-soft` | `#EFF6FF` | Latar navigasi aktif, ikon lembut | |
| `--color-primary-ink` | `#1D4ED8` | Teks tautan dan nav aktif | 6,7:1 di putih, 6,2:1 di `primary-soft` |
| `--color-on-primary` | `#FFFFFF` | Teks di atas primary | |
| `--color-canvas` | `#F8FAFC` | Latar halaman | |
| `--color-surface` | `#FFFFFF` | Kartu, input, header | |
| `--color-border` | `#E2E8F0` | Garis kartu dan pemisah | |
| `--color-border-strong` | `#CBD5E1` | Garis input | |
| `--color-text` | `#0F172A` | Teks utama | 17,8:1 |
| `--color-text-muted` | `#475569` | Teks sekunder | 7,6:1 |
| `--color-text-subtle` | `#64748B` | Placeholder, metadata | 4,8:1 di putih, 4,6:1 di canvas. Jangan dipakai di atas abu `#E2E8F0` |
| `--color-success-ink` / `-bg` / `-border` | `#047857` / `#ECFDF5` / `#A7F3D0` | Terverifikasi, Dibuka, Diterima | 5,5:1 di putih |
| `--color-warning-ink` / `-bg` / `-border` | `#B45309` / `#FFFBEB` / `#FDE68A` | Menunggu, kuota penuh, ditutup | 5,0:1 |
| `--color-danger` / `-ink` / `-bg` / `-border` | `#B91C1C` / `#B91C1C` / `#FEF2F2` / `#FECACA` | Error, tolak, batalkan | 6,5:1 |
| `--color-info-ink` / `-bg` / `-border` | `#0369A1` / `#F0F9FF` / `#BAE6FD` | Informasi, perlu dokumen tambahan | 5,9:1 |
| Kategori `--color-cat-{seminar,workshop,kepanitiaan,lainnya}-{ink,bg,from,to}` | biru, ungu, oranye tua, slate | Label kategori dan gradien poster | Putih di atas gradien ≥ 5,1:1 |

Perubahan dari Stitch: amber `#F97316` dengan teks putih (2,8:1) diganti oranye tua `#C2410C`; teks emerald `#10B981` (2,5:1) diganti `#047857`; teks `#94A3B8` (2,6:1) diganti `#64748B`; teks merah `#EF4444` (3,8:1) diganti `#B91C1C`.

### 3.2. Tipografi

Font: **Plus Jakarta Sans** (dimuat lewat `next/font`), cadangan `system-ui`. Tracking `-0.02em` untuk judul besar, `+0.01em` untuk label.

| Token | Ukuran / tinggi baris | Berat | Pemakaian |
|---|---|---|---|
| `--text-display` | 36 / 44 | 800 | Judul panel merek di halaman auth (desktop) |
| `--text-h1` | 28 / 36 (mobile 24 / 32) | 700 | Judul halaman |
| `--text-h2` | 24 / 32 (mobile 20 / 28) | 700 | Judul bagian |
| `--text-h3` | 20 / 28 | 600 | |
| `--text-h4` | 16 / 24 | 600 | Judul kartu |
| `--text-body-lg` | 16 / 24 | 400 | Deskripsi acara |
| `--text-body` | 14 / 20 | 400 | Teks umum |
| `--text-small` | 13 / 18 | 400 | Bantuan, metadata |
| `--text-label` | 12 / 16 | 600 | Label, badge, kepala tabel |
| `--text-micro` | 11 / 14 | 600 | Label bottom nav |

### 3.3. Spacing, radius, shadow, layout, breakpoint

| Token | Nilai |
|---|---|
| `--space-1`, `-2`, `-3`, `-4`, `-6`, `-8`, `-12` | 4, 8, 12, 16, 24, 32, 48 px |
| `--gutter` / `--page-margin` | 16 px (mobile), 24 px / 32 px (≥ 768 px) |
| `--radius-sm`, `-md`, `-lg`, `-xl`, `-full` | 4, 8, 12, 16 px, pill |
| `--shadow-sm` | `0 1px 3px rgba(15,23,42,.04), 0 1px 2px -1px rgba(15,23,42,.03)` (kartu) |
| `--shadow-md` | `0 10px 15px -3px rgba(15,23,42,.06), 0 4px 6px -4px rgba(15,23,42,.04)` (hover) |
| `--shadow-lg` | `0 20px 25px -5px rgba(15,23,42,.10), 0 8px 10px -6px rgba(15,23,42,.06)` (dialog) |
| `--focus-ring` | `0 0 0 2px #FFF, 0 0 0 4px #2563EB` |
| `--sidebar-width` / `--rail-width` / `--header-height` / `--touch-target` | 260 / 80 / 64 / 44 px |
| `--content-max` | 1200 px |

Breakpoint: `sm 640`, `md 768`, `lg 1024`, `xl 1280`. **Mode gelap tidak ada di MVP** (Stitch tidak memakainya; dapat ditambahkan lewat token yang sama).

### 3.4. Blok CSS variables

Identik dengan `:root` di `mockups/styles.css`. Salin apa adanya ke tema Tailwind dan CSS global Frontend.

```css
:root {
  /* Warna: brand */
  --color-primary: #2563EB;
  --color-primary-hover: #1D4ED8;
  --color-primary-soft: #EFF6FF;
  --color-primary-ink: #1D4ED8;
  --color-on-primary: #FFFFFF;
  /* Warna: permukaan dan teks */
  --color-canvas: #F8FAFC;
  --color-surface: #FFFFFF;
  --color-border: #E2E8F0;
  --color-border-strong: #CBD5E1;
  --color-text: #0F172A;
  --color-text-muted: #475569;
  --color-text-subtle: #64748B;
  /* Warna: status */
  --color-success-ink: #047857;
  --color-success-bg: #ECFDF5;
  --color-success-border: #A7F3D0;
  --color-warning-ink: #B45309;
  --color-warning-bg: #FFFBEB;
  --color-warning-border: #FDE68A;
  --color-danger: #B91C1C;
  --color-danger-hover: #991B1B;
  --color-danger-ink: #B91C1C;
  --color-danger-bg: #FEF2F2;
  --color-danger-border: #FECACA;
  --color-info-ink: #0369A1;
  --color-info-bg: #F0F9FF;
  --color-info-border: #BAE6FD;
  /* Warna: kategori acara */
  --color-cat-seminar-ink: #1D4ED8;
  --color-cat-seminar-bg: #DBEAFE;
  --color-cat-seminar-from: #2563EB;
  --color-cat-seminar-to: #1E40AF;
  --color-cat-workshop-ink: #7E22CE;
  --color-cat-workshop-bg: #F3E8FF;
  --color-cat-workshop-from: #9333EA;
  --color-cat-workshop-to: #6B21A8;
  --color-cat-kepanitiaan-ink: #C2410C;
  --color-cat-kepanitiaan-bg: #FFEDD5;
  --color-cat-kepanitiaan-from: #C2410C;
  --color-cat-kepanitiaan-to: #9A3412;
  --color-cat-lainnya-ink: #334155;
  --color-cat-lainnya-bg: #E2E8F0;
  --color-cat-lainnya-from: #475569;
  --color-cat-lainnya-to: #1E293B;
  /* Tipografi */
  --font-sans: "Plus Jakarta Sans", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  --text-display: 36px;  --leading-display: 44px;
  --text-h1: 28px;       --leading-h1: 36px;
  --text-h2: 24px;       --leading-h2: 32px;
  --text-h3: 20px;       --leading-h3: 28px;
  --text-h4: 16px;       --leading-h4: 24px;
  --text-body-lg: 16px;  --leading-body-lg: 24px;
  --text-body: 14px;     --leading-body: 20px;
  --text-small: 13px;    --leading-small: 18px;
  --text-label: 12px;    --leading-label: 16px;
  --text-micro: 11px;    --leading-micro: 14px;
  /* Spacing */
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-6: 24px; --space-8: 32px; --space-12: 48px;
  --gutter: 16px; --page-margin: 16px;
  /* Radius */
  --radius-sm: 4px; --radius-md: 8px; --radius-lg: 12px; --radius-xl: 16px; --radius-full: 9999px;
  /* Shadow */
  --shadow-sm: 0 1px 3px 0 rgba(15,23,42,.04), 0 1px 2px -1px rgba(15,23,42,.03);
  --shadow-md: 0 10px 15px -3px rgba(15,23,42,.06), 0 4px 6px -4px rgba(15,23,42,.04);
  --shadow-lg: 0 20px 25px -5px rgba(15,23,42,.10), 0 8px 10px -6px rgba(15,23,42,.06);
  --focus-ring: 0 0 0 2px #FFFFFF, 0 0 0 4px #2563EB;
  /* Layout */
  --sidebar-width: 260px; --rail-width: 80px; --header-height: 64px; --touch-target: 44px;
  --content-max: 1200px;
}
@media (min-width: 768px) { :root { --gutter: 24px; --page-margin: 32px; } }
```

## 4. Pola komponen

Semua komponen punya state: default, hover, focus (`--focus-ring`), disabled, loading, error bila relevan. Contoh visualnya ada di mockup (kelas CSS dalam kurung).

| Komponen | Varian dan aturan |
|---|---|
| **Tombol** (`.btn`) | Primary, secondary, ghost, danger, danger-outline; ukuran normal 44 px dan `sm` 36 px (di mobile `sm` menjadi 44 px). Disabled: abu `#E2E8F0`, teks `#64748B`, `aria-disabled`. Loading: spinner dan teks "Memeriksa..." dengan `aria-busy`. Tombol utama hanya satu per area. |
| **Input, select, textarea** (`.input`) | Label di atas, selalu terlihat. Hint di bawah. Error: garis merah, ikon, teks di bawah, `aria-invalid` dan `aria-describedby`. Placeholder bukan pengganti label. Input kata sandi punya ikon mata. Tinggi 44 px. |
| **Checkbox, toggle** (`.check`, `.toggle`) | Target 20 px dengan area klik seluruh baris. Toggle seleksi menjelaskan akibatnya. |
| **Unggah berkas** (`.dropzone`, `.filerow`) | Zona tarik dan pilih, daftar berkas dengan nama, ukuran, status, dan tombol hapus. Menolak tipe dan ukuran di luar batas dengan pesan jelas. |
| **Kartu acara** (`.event-card`) | Poster 16:9 (blok gradien berwarna kategori bila tidak ada gambar), badge kategori, judul, penyelenggara, tanggal, lokasi, meter kuota, sisa hari. Seluruh kartu adalah tautan. |
| **Badge status** (`.badge`) | Netral, primary, sukses, peringatan, bahaya, info, dan empat kategori. Selalu berisi teks, titik warna hanya hiasan. |
| **Alert** (`.alert`) | Info, sukses, peringatan, bahaya. Peringatan dan bahaya memakai `role="alert"`. Dapat memuat tombol aksi. |
| **Tab filter** (`.tab`) | Pill, dapat digulir horizontal di mobile, tab aktif `aria-current` atau `aria-selected`, menampilkan jumlah. |
| **Tabel responsif** (`.table`) | Di ≥ 768 px: tabel dengan kepala tabel. Di bawah itu: setiap baris menjadi kartu dengan label per sel (`data-label`). Kolom aksi tampil sebagai tombol. |
| **Dialog** (`.dialog`) | Judul, penjelasan akibat, tombol "Kembali" dan aksi utama. Dialog destruktif memakai tombol danger. Fokus dikunci dalam dialog, Esc menutup, fokus kembali ke pemicu. |
| **Stepper** (`.stepper`) | Langkah bernomor, langkah aktif `aria-current="step"`, langkah selesai bertanda centang. |
| **Meter kuota** (`.meter`) | `role="progressbar"` dengan `aria-valuenow`/`max`. Penuh berwarna peringatan. |
| **Kosong dan skeleton** (`.empty`, `.skeleton`) | Ikon, judul, satu kalimat, satu tombol bila ada tindakan. Skeleton menyerupai bentuk konten. |
| **Navigasi aplikasi** (`.sidebar`, `.bottomnav`, `.topbar`) | ≥ 1024 px sidebar 260 px; 768 sampai 1023 px rail 80 px (ikon saja, tetap berlabel `aria`); < 768 px bottom nav dengan 2 sampai 5 item. Header publik: logo kiri, Masuk dan Daftar kanan. |
| **Builder form** | Daftar pertanyaan: pegangan, nama pertanyaan, jenis (teks pendek, teks panjang, angka, dropdown, kotak centang), wajib atau tidak, pilihan (untuk dropdown), hapus. Maksimal 10. |
| **Tiket** (`.ticket`) | Poster, data peserta, garis sobek, QR dan kode. QR hanya tampilan, belum untuk check-in. |

## 5. Rancangan per halaman

Semua halaman memiliki `data-page` dan `data-feature` di `<body>` pada mockup. Tabel di bawah menyebut layout, komponen, dan state. "Mobile" menjelaskan perbedaan di < 768 px.

### Auth dan publik

**P-01 Katalog** (`/`, F-12). Tujuan: mahasiswa melihat kegiatan yang sedang buka pendaftaran.
```
[Header publik: logo | Masuk | Daftar]
Eyebrow "Katalog kegiatan" / H1 / satu kalimat
H2 "Kegiatan terbaru"                    "Menampilkan N kegiatan"
[Kartu][Kartu][Kartu]  (3 kolom lg, 2 kolom md, 1 kolom mobile)
[Sebelumnya]  Halaman 1 dari N  [Berikutnya]
```
Komponen: kartu acara, pagination. Tidak ada pencarian dan filter. State: memuat (skeleton 3 kartu), kosong, gagal memuat, sudah login (header menampilkan "Pendaftaran Saya" dan avatar). Kartu "Kuota penuh" tetap tampil dengan badge. Mobile: satu kolom.

**P-02 Detail acara** (`/events/[id]`, F-12, F-13, F-10). Tujuan: memahami acara dan mendaftar.
```
[Kembali ke katalog]
[Poster 16:9]                          | [Kartu Pendaftaran (sticky)]
[kategori][status] H1 judul            |  meter kuota, batas daftar
[Info: waktu, lokasi, penyelenggara]   |  tombol utama sesuai state
[Tentang kegiatan: deskripsi]          |
(mobile: bar CTA lengket di bawah)
```
Kartu Pendaftaran punya 13 state (10 jenis): default (1-klik), dengan form tambahan, dengan seleksi ("Ajukan pendaftaran"), belum login, email belum terverifikasi, sudah terdaftar, menunggu seleksi, ditolak (tanpa tombol), setelah membatalkan ("Daftar lagi"), kuota penuh, pendaftaran ditutup, acara dibatalkan (menampilkan alasan), dan dilihat penyelenggara. Form dinamis dirender dari `dynamic_form_schema` di dalam kartu. Deskripsi disanitasi. Mobile: kartu pindah ke bawah konten, tombol utama juga muncul di bar lengket.

**P-03 Daftar akun** (`/signup`, F-01, F-02). Tujuan: membuat akun sesuai jenis. Layout split (panel merek kiri di ≥ 1024 px, formulir kanan). Dua tab: "Saya mahasiswa" dan "Saya penyelenggara". Mahasiswa: nama, email (email biasa), NIM (opsional), kata sandi dengan daftar kriteria, konfirmasi. Penyelenggara: nama organisasi, email resmi instansi (dengan penjelasan domain), kata sandi, konfirmasi, dan info langkah berikutnya (unggah dokumen). State: email sudah terdaftar, domain tidak valid, konfirmasi tidak cocok, mengirim. Setelah sukses: menuju P-05.

**P-04 Login** (`/login`, F-04). Email dan kata sandi, tautan lupa kata sandi, tautan daftar. Tidak ada login NIM, "Ingat saya", atau akun demo. Tidak ada pilihan peran: server menentukan jenis akun dari email. State: kredensial salah (pesan generik), terlalu banyak percobaan, sesi berakhir, penyelenggara belum terverifikasi (dialihkan), mengirim.

**P-05 Verifikasi email** (`/verify-email`, F-03). State: periksa email (kirim ulang dengan hitung mundur), tautan baru terkirim, berhasil (mahasiswa menuju login, penyelenggara menuju unggah dokumen), tautan tidak valid atau kedaluwarsa, terlalu banyak permintaan.

**P-06 Lupa kata sandi** (`/forgot-password`, F-05). Satu input email. Setelah kirim, pesan sama untuk email terdaftar atau tidak, dengan hitung mundur kirim ulang. State: terkirim, terlalu banyak permintaan, format email salah.

**P-07 Reset kata sandi** (`/reset-password`, F-05). Kata sandi baru dengan kriteria dan konfirmasi. State: konfirmasi tidak cocok, berhasil (menyebut sesi lain diakhiri), tautan tidak valid.

### Mahasiswa

**P-08 Pendaftaran saya** (`/student/registrations`, F-14, F-15). Tab: Semua, Menunggu, Terdaftar atau diterima, Ditolak, Dibatalkan. Setiap pendaftaran berupa kartu: kategori, status, judul, penyelenggara, tanggal acara, tanggal daftar, aksi (Lihat tiket, Batalkan, Daftar lagi). Ditolak menampilkan catatan penyelenggara dan tanpa aksi daftar. State: banner email belum terverifikasi, kosong, kosong untuk filter, dialog batalkan (terdaftar dan menunggu), acara dibatalkan penyelenggara.

**P-09 E-ticket** (`/student/registrations/[id]`, F-15). Tiket: poster, peserta, NIM, waktu, lokasi, QR (tampilan saja), kode tiket. State: menunggu seleksi (tiket belum tersedia), dibatalkan atau ditolak, acara dibatalkan, tiket tidak ditemukan.

**P-10 Profil mahasiswa** (`/student/profile`, F-16, F-05). Kartu data diri (nama, NIM opsional, email hanya baca dengan lencana terverifikasi), kartu ubah kata sandi (lama, baru, konfirmasi), kartu keluar. State: email belum terverifikasi, tersimpan, nama kosong, kata sandi lama salah.

### Penyelenggara

**P-11 Status verifikasi** (`/organizer/verification`, F-06). Satu kartu status utama sesuai kondisi, ditambah riwayat pengajuan. State: email belum terverifikasi (unggah ditahan), belum mengunggah (form unggah banyak berkas), `PENDING` (daftar berkas dikirim, menunggu), `NEED_MORE_DOCS` (catatan admin dan form unggah ulang), `REJECTED` (alasan, tanpa unggah), `APPROVED` (tombol Buat acara), berkas terlalu besar, mengunggah. Berkas lama tetap tampil di riwayat.

**P-12 Acara saya** (`/organizer/events`, F-08, F-09). Tab status; tabel: acara (poster kecil, kategori, judul, lencana "Dengan seleksi"), jadwal, pendaftar (x / kuota dan "n menunggu seleksi"), status, aksi. Aksi menurut status: draf (Edit, Hapus); terbit (Pendaftar, Edit, Batalkan); selesai atau dibatalkan (Pendaftar). State: dialog batalkan (alasan wajib), dialog batalkan dengan alasan kosong, dialog hapus draf, kosong, acara sudah dibatalkan (penyelenggara belum terverifikasi dialihkan ke P-11). Mobile: baris menjadi kartu.

**P-13 Buat dan edit acara** (`/organizer/events/new`, `.../[id]/edit`, F-08, F-10). Stepper 4 langkah: Informasi (judul, kategori, lokasi atau tautan, deskripsi, poster), Jadwal dan kuota (waktu pelaksanaan, batas pendaftaran, kuota, toggle "Butuh seleksi?"), Form pendaftaran (builder, maksimal 10 pertanyaan), Tinjau dan terbitkan. Setiap langkah punya "Simpan draf". Tidak ada pilihan biaya: instruksi transfer manual ditulis di deskripsi. State: validasi batas pendaftaran melewati waktu acara, kuota di bawah pendaftar, edit acara terbit (seleksi terkunci), draf tersimpan, bila `hasRegistrations`, builder form hanya baca dengan penjelasan (D-11); penyelenggara belum terverifikasi dialihkan ke P-11. Mobile: stepper dapat digulir.

**P-14 Pendaftar acara** (`/organizer/events/[id]/registrations`, F-11, F-21). Judul acara, empat kartu ringkasan (diterima / kuota, menunggu, ditolak, dibatalkan), tab status, tabel (pendaftar, tanggal daftar, status, jawaban form lewat "Lihat jawaban", aksi Terima dan Tolak untuk yang menunggu), tombol Ekspor CSV dan Excel. Acara tanpa seleksi tidak punya tombol Terima atau Tolak. State: dialog tolak (catatan opsional), dialog terima (menyebut kuota), gagal terima karena kuota penuh, kosong, ekspor disiapkan, acara bukan milik penyelenggara.

**P-19 Dasbor penyelenggara** (`/organizer`, F-22). Sapaan dan tombol Buat acara, empat kartu (total acara, acara dibuka, total terdaftar, menunggu seleksi sebagai tautan), daftar acara terbaru dengan meter kuota. State: belum ada acara, gagal memuat (penyelenggara belum terverifikasi dialihkan ke P-11).

**P-20 Profil penyelenggara** (`/organizer/profile`, F-22, F-05). Identitas organisasi hanya baca (nama, email, tanggal bergabung dan diverifikasi, status), ubah kata sandi, keluar. Perubahan nama atau email lewat admin.

### Super Admin (host admin)

**P-15 Antrean verifikasi** (`/verifications`, F-07). Peringatan jika ada pengajuan melewati 2 hari kerja, tab (Menunggu, Perlu dokumen tambahan, Terverifikasi, Ditolak), tabel (organisasi, diajukan, jumlah berkas, status, Tinjau). Diurutkan dari yang paling lama menunggu. Tanpa aksi batch dan tanpa penghapusan. State: tab keputusan, kosong, gagal memuat.

**P-16 Review verifikasi** (`/verifications/[id]`, F-07). Dua kolom: kiri identitas organisasi, daftar berkas (Pratinjau lewat tautan sementara, "Tandai valid"), riwayat pengajuan; kanan kartu Keputusan (catatan, Setujui, Minta dokumen tambahan, Tolak). Setujui aktif jika semua berkas ditandai valid. Catatan wajib untuk dua aksi lainnya. State: catatan kosong, setujui tidak aktif, dialog tolak, dialog setujui, sudah diputuskan (hanya lihat), diproses admin lain, tautan berkas kedaluwarsa. Mobile: kartu Keputusan di bawah.

**P-17 Dasbor analitik** (`/`, F-18). Rentang (7, 30, 90 hari), empat kartu (mahasiswa baru, penyelenggara baru, total mahasiswa, antrean verifikasi), grafik garis akun baru per hari dengan dua seri (garis penuh biru untuk mahasiswa, putus-putus oranye untuk penyelenggara) dan tabel data 7 hari terakhir sebagai alternatif teks. State: memuat, belum ada data, gagal memuat.

**P-18 Login admin** (`/login`, F-20). Layout auth dengan penanda host admin. Hanya email dan kata sandi, tanpa tautan daftar atau lupa kata sandi. State: kredensial salah (pesan generik), dikunci sementara, mengirim.

### Halaman sistem

404 (tidak ditemukan), 403 (akses ditolak), 500 (kesalahan), dan pemeliharaan (pendaftaran dijeda, data aman). Satu ikon, judul, satu kalimat, satu atau dua tombol. Tanpa angka versi atau klaim fiktif.

## 6. Alur pengguna

1. **Mahasiswa mendaftar acara tanpa seleksi:** Katalog (P-01) → Detail (P-02) → [belum login: Masuk P-04 atau Daftar P-03 → Verifikasi email P-05] → "Daftar sekarang" (isi form tambahan bila ada) → status Terdaftar → Pendaftaran Saya (P-08) → E-ticket (P-09).
2. **Dengan seleksi:** P-02 "Ajukan pendaftaran" → status Menunggu (P-08) → email hasil → Diterima: tiket tersedia di P-09. Ditolak: status Ditolak, tidak dapat mendaftar lagi.
3. **Penyelenggara baru:** P-03 tab penyelenggara → P-05 verifikasi email → P-11 unggah berkas → menunggu → email hasil: Disetujui (P-19 dan P-13 aktif), Perlu dokumen tambahan (unggah ulang di P-11), Ditolak (hanya melihat alasan).
4. **Kelola acara:** P-12 → P-13 (draf → terbitkan) → P-14 (terima atau tolak, ekspor) → P-12 (batalkan dengan alasan bila perlu).
5. **Admin:** P-18 → P-17 → P-15 → P-16 (setujui, minta dokumen tambahan, tolak).
6. **Pemulihan akun:** P-04 → P-06 → email → P-07 → P-04.

Pengalihan berdasarkan jenis akun: mahasiswa ke P-08, penyelenggara `APPROVED` ke P-19, penyelenggara lainnya ke P-11, admin ke P-17.

## 7. Aksesibilitas

- Kontras teks ≥ 4,5:1 (diukur, lihat bagian 3.1). Warna status selalu disertai teks.
- Semua kontrol dapat dioperasikan dengan keyboard. Fokus terlihat (`--focus-ring`) dan urutan fokus mengikuti urutan visual. Ada tautan "Lewati ke konten".
- Setiap input punya label terhubung (`for`/`id`) dan pesan error terhubung lewat `aria-describedby`, `aria-invalid`.
- Dialog: `role="dialog"`, `aria-modal`, `aria-labelledby`, fokus terkunci, Esc menutup, fokus dikembalikan.
- Alert error dan peringatan memakai `role="alert"`; pesan sukses `role="status"`.
- Target sentuh ≥ 44 px di mobile. Ikon dekoratif `aria-hidden`; tombol ikon punya `aria-label`.
- Grafik punya judul, deskripsi, dan tabel data sebagai alternatif.
- Tabel memakai `<th scope>`; pada mobile, label tiap sel ditampilkan.
- Hormati `prefers-reduced-motion` (hover mengangkat kartu dimatikan).
- Waktu ditampilkan dengan zona (WIB/WITA/WIT) sesuai pengguna.

## 8. Microcopy utama

| Konteks | Teks |
|---|---|
| CTA daftar (tanpa seleksi) | "Daftar sekarang" |
| CTA daftar (seleksi) | "Ajukan pendaftaran" |
| CTA belum login | "Masuk untuk mendaftar" |
| Kuota penuh | "Kuota penuh" dan "Semua kursi sudah terisi." |
| Email belum verifikasi | "Verifikasi email Anda dulu" |
| Login gagal | "Email atau kata sandi salah" |
| Terlalu banyak percobaan | "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit." |
| Tautan reset terkirim | "Jika alamat itu terdaftar, kami telah mengirim tautan pengaturan ulang." |
| Dialog batalkan pendaftaran | "Batalkan pendaftaran?" / "Ya, batalkan" |
| Dialog batalkan acara | "Batalkan acara ini?" / "Alasan pembatalan wajib diisi." |
| Dialog hapus draf | "Hanya draf yang dapat dihapus. Acara yang sudah terbit hanya dapat dibatalkan." |
| Tolak pendaftar | "Pendaftar akan menerima email dan tidak dapat mendaftar lagi pada acara ini." |
| Terima gagal kuota | "Kuota sudah penuh" |
| Seleksi (toggle) | "Butuh seleksi?" / "Kuota terpakai saat diterima. Pilihan terkunci setelah acara terbit." |
| Pembayaran | "Untuk acara berbayar, tulis instruksi transfer manual di deskripsi." |
| Verifikasi PENDING | "Dokumen sedang ditinjau" |
| Verifikasi NEED_MORE_DOCS | "Admin meminta dokumen tambahan" |
| Verifikasi REJECTED | "Pengajuan ditolak" |
| Verifikasi APPROVED | "Organisasi Anda terverifikasi" |
| Catatan admin wajib | "Catatan wajib diisi untuk meminta dokumen tambahan atau menolak." |
| Berkas terlalu besar | "[nama berkas] melebihi 5 MB. Kompres berkas atau pilih berkas lain." |
| Kosong katalog | "Belum ada kegiatan yang membuka pendaftaran" |
| Kosong pendaftaran | "Belum ada pendaftaran" |
| 404 | "Halaman tidak ditemukan" |
| 403 | "Anda tidak memiliki akses" |

## 9. `[PERLU KONFIRMASI]`

1. Daftar final kategori (saat ini Seminar, Workshop, Kepanitiaan, Lainnya).
2. Akses P-20 bagi penyelenggara yang belum terverifikasi.
3. Urutan "terbaru" di katalog (`created_at` atau `published_at`).
4. Mode gelap (default: tidak ada di MVP).
5. Bila nanti diperlukan: bahasa Inggris pada antarmuka (default: hanya Bahasa Indonesia).
