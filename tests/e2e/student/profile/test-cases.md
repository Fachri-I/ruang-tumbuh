# Test Cases - Profil Mahasiswa

## TC-PROF-01: Lihat Profil Mahasiswa

**Deskripsi:** Mahasiswa melihat profilnya sendiri.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka halaman `/student/profile`
3. Periksa informasi profil ditampilkan

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Nama, NIM, email, dan informasi lainnya ditampilkan

---

## TC-PROF-02: Ubah Kata Sandi

**Deskripsi:** Mahasiswa mengubah kata sandi dari halaman profil.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka halaman ubah kata sandi
3. Masukkan kata sandi saat ini dan baru
4. Klik "Simpan"
5. Periksa apakah login dengan kata sandi baru berhasil

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Cookie sesi baru di-set
- Login dengan kata sandi baru berhasil

---

## TC-PROF-03: Lihat Pendaftaran Saya dari Profil

**Deskrippi:** Mahasiswa melihat daftar pendaftarannya dari halaman profil.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka halaman `/student/profile`
3. Klik "Lihat Pendaftaran Saya"
4. Periksa redirect ke `/student/registrations`

**Hasil yang diharapkan:**
- Redirect ke halaman daftar pendaftaran
- Daftar pendaftaran ditampilkan
