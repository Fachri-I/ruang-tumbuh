# Test Cases - Pendaftaran Acara Mahasiswa

## TC-REG-01: Pendaftaran 1-Klik (Tanpa Seleksi)

**Deskripsi:** Mahasiswa mendaftar acara yang tidak memerlukan seleksi.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka detail acara yang `requires_selection = false`
3. Klik tombol "Daftar"
4. Periksa konfirmasi pendaftaran

**Hasil yang diharapkan:**
- Status HTTP 201 Created
- Pendaftaran dibuat dengan status `REGISTERED`
- `current_registered` pada acara bertambah 1
- E-ticket tersedia untuk diunduh

---

## TC-REG-02: Pendaftaran dengan Seleksi

**Deskripsi:** Mahasiswa mendaftar acara yang memerlukan seleksi dan mengisi form dinamis.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka detail acara yang `requires_selection = true`
3. Isi form pendaftaran dinamis
4. Klik "Kirim"
5. Periksa status pendaftaran

**Hasil yang diharapkan:**
- Status HTTP 201 Created
- Pendaftaran dibuat dengan status `PENDING_SELECTION`
- Data form tersimpan

---

## TC-REG-03: Pendaftaran Melebihi Kuota

**Deskripsi:** Mahasiswa mencoba mendaftar acara yang kuota sudah penuh.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka acara dengan kuota 0 atau sudah penuh
3. Klik "Daftar"
4. Periksa pesan error

**Hasil yang diharapkan:**
- Status HTTP 400/403 (QUOTA_EXCEEDED)
- Pesan error kuota ditampilkan
- Tidak ada pendaftaran yang dibuat

---

## TC-REG-04: Pendaftaran Duplikat

**Deskripsi:** Mahasiswa mencoba mendaftar acara yang sudah didaftarkan sebelumnya.

**Langkah:**
1. Login sebagai mahasiswa yang sudah terdaftar pada acara X
2. Coba daftar lagi pada acara X
3. Periksa pesan error

**Hasil yang diharapkan:**
- Status HTTP 400/409
- Pesan "sudah terdaftar" ditampilkan

---

## TC-REG-05: Lihat Daftar Pendaftaran Saya

**Deskripsi:** Mahasiswa melihat semua pendaftarannya.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka halaman `/student/registrations`
3. Periksa daftar pendaftaran

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Daftar pendaftaran ditampilkan dengan status masing-masing

---

## TC-REG-06: Batalkan Pendaftaran

**Deskripsi:** Mahasiswa membatalkan pendaftaran acara.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka detail pendaftaran di `/student/registrations/[id]`
3. Klik "Batalkan"
4. Konfirmasi pembatalan

**Hasil yang diharapkan:**
- Status HTTP 200/204
- Status pendaftaran berubah menjadi `CANCELLED`
- `current_registered` pada acara berkurang 1
