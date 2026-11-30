File ini berisi daftar akun demo yang telah tersedia di database untuk pengujian end-to-end.
**Tidak membuat akun baru** — gunakan akun yang sudah ada di database.

## 1. Super Admin

| Field | Value |
|-------|-------|
| Email | `admin@ruangtumbuh.id` |
| Password | `Rahasia#2026` |
| Peran | Super Admin |
| Status | Aktif |
| Akses | http://admin.localhost:3001/login *(perlu hosts file)* |

**Catatan:** Akun ini di-seed saat inisialisasi database. Akses panel admin melalui subdomain `admin.localhost` (tambahkan `127.0.0.1 admin.localhost` ke `C:\Windows\System32\drivers\etc\hosts`).

---

## 2. Penyelenggara (Organizer) — Sudah Verified (APPROVED)

| Field | Value |
|-------|-------|
| Email | `demo-organizer@ruangtumbuh.id` |
| Password | `DemoOrganizer123!` |
| Nama Organisasi | Demo Penyelenggara |
| Status Verifikasi | APPROVED ✅ |
| Email Terverifikasi | Ya ✅ |
| Akses | http://localhost:3000/login |

**Catatan:** Akun ini dibuat melalui script `packages/db/src/seed/seed-demo-organizer.ts`. Siap untuk membuat acara, mengelola pendaftaran, dan seleksi peserta.

---

## 3. Mahasiswa (Student)

| Field | Value |
|-------|-------|
| Email | *(belum ada akun demo)* |
| Password | *(belum ada)* |
| Status | Belum terdaftar |

**Catatan:** Belum ada akun mahasiswa demo di database. Untuk melakukan pengujian fitur mahasiswa, silakan:
1. Buka http://localhost:3000/signup
2. Daftar akun mahasiswa baru (email bebas, misalnya `mahasiswa.demo@contoh.id`)
3. Verifikasi email melalui Mailpit di http://localhost:8025
4. Login dan uji fitur katalog, pendaftaran, e-ticket, profil

---

## 4. Layanan Pendukung

| Layanan | URL | Port |
|---------|-----|------|
| Frontend (Next.js) | http://localhost:3000 | 3000 |
| API (NestJS) | http://localhost:4000/api/v1 | 4000 |
| Mailpit (Email UI) | http://localhost:8025 | 8025 |
| SMTP (Mailpit) | localhost | 1025 |
| S3 (LocalStack) | http://localhost:4566 | 4566 |
| PostgreSQL | localhost | 5432 |
| Redis | localhost | 6379 |

---

## 5. Langkah Pengujian Manual

### Sebelum memulai:
1. Pastikan Docker stack berjalan: `docker compose up -d`
2. Pastikan database sudah di-migrate: `docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate`
3. Tambahkan `127.0.0.1 admin.localhost` ke `C:\Windows\System32\drivers\etc\hosts` (untuk panel admin)

### Skenario Pengujian Mahasiswa:
1. **Signup** → http://localhost:3000/signup
2. **Verifikasi Email** → Buka Mailpit http://localhost:8025, klik tautan verifikasi
3. **Login** → http://localhost:3000/login
4. **Lihat Katalog** → http://localhost:3000
5. **Detail Acara** → Klik salah satu acara
6. **Pendaftaran** → Klik tombol daftar pada acara
7. **E-Ticket** → Lihat pendaftaran di http://localhost:3000/student/registrations
8. **Profil** → http://localhost:3000/student/profile
9. **Ubah Kata Sandi** → Dari halaman profil
10. **Logout** → Dari menu profil

### Skenario Pengujian Penyelenggara:
1. **Login** → http://localhost:3000/login dengan `demo-organizer@ruangtumbuh.id`
2. **Kelola Acara** → http://localhost:3000/organizer/events
3. **Buat Acara Baru** → http://localhost:3000/organizer/events/new
4. **Lihat Pendaftaran** → http://localhost:3000/organizer/events/[id]/registrations
5. **Seleksi Peserta** → Pilih status peserta (terima/tolak)

### Skenario Pengujian Super Admin:
1. **Login Admin** → http://admin.localhost:3000/adm/login
2. **Verifikasi Organisasi** → http://admin.localhost:3000/adm/verifications
3. **Analitik Platform** → http://admin.localhost:3000/adm

---

## Catatan Penting

- Jika akun mahasiswa belum ada, daftar melalui halaman signup (tidak perlu membuat via database secara manual)
- Semua email verifikasi dapat dilihat di Mailpit (http://localhost:8025)
- Pastikan email penyelenggara menggunakan domain institusi (`@ac.id` atau domain yang diizinkan) jika ingin mencoba signup organizer baru
- Akun demo di atas sudah terverifikasi dan siap digunakan untuk pengujian manual
