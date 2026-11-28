# Pengujian E2E - Fitur Mahasiswa

Folder ini berisi semua pengujian end-to-end untuk fitur mahasiswa (Student).

## Daftar Fitur yang Diuji

| Fitur | Folder | Status |
|-------|--------|--------|
| Autentikasi (login, verify email, lupa kata sandi, reset kata sandi) | `auth/` | Belum diuji |
| Katalog acara & detail acara | `event-catalog/` | Belum diuji |
| Pendaftaran acara (1-klik / seleksi) | `registration/` | Belum diuji |
| E-ticket dengan QR | `e-ticket/` | Belum diuji |
| Profil mahasiswa & ubah kata sandi | `profile/` | Belum diuji |

## Akun Demo untuk Pengujian

| Tipe | Email | Password |
|------|-------|----------|
| Mahasiswa | (harus didaftar via signup) | - |
| Penyelenggara (demo) | `demo-organizer@ruangtumbuh.id` | `DemoOrganizer123!` |

## Endpoint API yang Terlibat

- `POST /api/v1/auth/signup/student` — Pendaftaran mahasiswa
- `POST /api/v1/auth/login` — Login
- `POST /api/v1/auth/verify-email` — Verifikasi email
- `POST /api/v1/auth/resend-verification` — Kirim ulang verifikasi
- `GET /api/v1/events` — Katalog acara
- `GET /api/v1/events/:id` — Detail acara
- `POST /api/v1/registrations` — Pendaftaran acara
- `GET /api/v1/student/registrations` — Daftar pendaftaran saya
- `GET /api/v1/student/registrations/:id` — Detail pendaftaran
- `DELETE /api/v1/student/registrations/:id` — Batalkan pendaftaran
- `GET /api/v1/student/profile` — Profil mahasiswa
- `PATCH /api/v1/auth/change-password` — Ubah kata sandi
- `POST /api/v1/auth/forgot-password` — Lupa kata sandi
- `POST /api/v1/auth/reset-password` — Reset kata sandi
