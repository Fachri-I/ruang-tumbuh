# Test Cases - Katalog Acara Mahasiswa

## TC-EVENT-01: Melihat Katalog Acara

**Deskripsi:** Mahasiswa melihat daftar acara yang tersedia.

**Langkah:**
1. Buka halaman `/` (beranda/katalog)
2. Periksa daftar acara ditampilkan
3. Periksa filter dan pencarian (jika ada)

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Daftar acara ditampilkan dengan judul, tanggal, lokasi, kuota
- Acara dengan status `PUBLISHED` hanya yang ditampilkan

---

## TC-EVENT-02: Melihat Detail Acara

**Deskripsi:** Mahasiswa membuka detail satu acara.

**Langkah:**
1. Klik satu acara dari katalog
2. Periksa halaman detail `/events/[id]`
3. Periksa informasi: deskripsi, tanggal, lokasi, kuota, form pendaftaran

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Semua detail acara ditampilkan lengkap
- Tombol "Daftar" atau "Pilih" tersedia jika kuota tersedia

---

## TC-EVENT-03: Acara Tidak Ditemukan

**Deskripsi:** Mahasiswa membuka acara yang tidak ada.

**Langkah:**
1. Buka URL `/events/[id-tidak-valid]`
2. Periksa respons

**Hasil yang diharapkan:**
- Status HTTP 404 Not Found
- Halaman error ditampilkan
