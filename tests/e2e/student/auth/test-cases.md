# Test Cases - Autentikasi Mahasiswa

## TC-AUTH-01: Pendaftaran Mahasiswa (Signup)

**Deskripsi:** Mahasiswa baru mendaftar akun melalui halaman signup.

**Langkah:**
1. Buka halaman `/signup`
2. Isi form: email, password, full_name, nim
3. Klik tombol "Daftar"
4. Periksa respons API

**Hasil yang diharapkan:**
- Status HTTP 201 Created
- Akun mahasiswa dibuat dengan `email_verified_at = NULL`
- Token verifikasi email dikirim ke Mailpit

**Catatan:** Email domain harus valid (bukan domain publik untuk organizer, tapi untuk student bisa email umum).

---

## TC-AUTH-02: Login Mahasiswa

**Deskripsi:** Mahasiswa yang sudah terdaftar login ke platform.

**Langkah:**
1. Buka halaman `/login`
2. Isi email dan password
3. Klik tombol "Masuk"
4. Periksa cookie sesi dan redirect

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Cookie sesi `rt_session` di-set
- Redirect ke halaman katalog atau profil

---

## TC-AUTH-03: Verifikasi Email

**Deskripsi:** Mahasiswa memverifikasi email melalui tautan yang dikirim.

**Langkah:**
1. Buka Mailpit di http://localhost:8025
2. Salin tautan verifikasi dari email
3. Buka tautan di browser atau panggil `POST /api/v1/auth/verify-email`
4. Periksa status `email_verified_at`

**Hasil yang diharapkan:**
- `email_verified_at` diisi (tidak NULL)
- Status HTTP 200 OK

---

## TC-AUTH-04: Kirim Ulang Verifikasi Email

**Deskripsi:** Mahasiswa meminta ulang tautan verifikasi email.

**Langkah:**
1. Panggil `POST /api/v1/auth/resend-verification` dengan email yang belum terverifikasi
2. Periksa Mailpit untuk email baru

**Hasil yang diharapkan:**
- Status HTTP 202 Accepted
- Email verifikasi baru diterima di Mailpit

---

## TC-AUTH-05: Lupa Kata Sandi (Forgot Password)

**Deskripsi:** Mahasiswa meminta reset kata sandi.

**Langkah:**
1. Buka halaman `/forgot-password`
2. Masukkan email terdaftar
3. Klik "Kirim Tautan Reset"
4. Periksa Mailpit untuk tautan reset

**Hasil yang diharapkan:**
- Status HTTP 202 Accepted
- Email reset kata sandi diterima di Mailpit

---

## TC-AUTH-06: Reset Kata Sandi (Reset Password)

**Deskripsi:** Mahasiswa mengatur kata sandi baru melalui tautan reset.

**Langkah:**
1. Buka tautan reset dari email
2. Masukkan kata sandi baru
3. Konfirmasi kata sandi baru
4. Klik "Ubah Kata Sandi"

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Kata sandi baru tersimpan
- `password_changed_at` diupdate

---

## TC-AUTH-07: Ubah Kata Sandi (Change Password)

**Deskripsi:** Mahasiswa yang sudah login mengubah kata sandi.

**Langkah:**
1. Login sebagai mahasiswa
2. Buka halaman ubah kata sandi
3. Masukkan kata sandi saat ini dan kata sandi baru
4. Klik "Simpan"

**Hasil yang diharapkan:**
- Status HTTP 200 OK
- Cookie sesi baru di-set (karena `password_changed_at` berubah)

---

## TC-AUTH-08: Logout

**Deskripsi:** Mahasiswa keluar dari sesi.

**Langkah:**
1. Login sebagai mahasiswa
2. Klik tombol "Keluar"
3. Periksa cookie dihapus

**Hasil yang diharapkan:**
- Status HTTP 204 No Content
- Cookie `rt_session` dihapus
- Redirect ke halaman login
