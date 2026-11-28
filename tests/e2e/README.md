# Pengujian End-to-End (E2E) - Ruang Tumbuh

Folder ini berisi semua pengujian end-to-end untuk fitur-fitur platform Ruang Tumbuh.
Setiap fitur memiliki folder sendiri yang akan terus diperbarui untuk tracking setiap pengujian.

## Struktur Folder

```
tests/e2e/
├── README.md                      # Panduan umum pengujian E2E
├── student/                       # Fitur mahasiswa
│   ├── auth/                      # Login, verify email, lupa kata sandi, reset kata sandi
│   ├── event-catalog/             # Katalog acara & detail acara
│   ├── registration/              # Pendaftaran acara (1-klik / seleksi)
│   ├── e-ticket/                  # E-ticket dengan QR
│   ├── profile/                   # Profil mahasiswa & ubah kata sandi
│   └── reports/                   # Laporan hasil pengujian mahasiswa
├── organizer/                     # Fitur penyelenggara (jika diperlukan)
├── admin/                         # Fitur super admin (jika diperlukan)
├── shared/                        # Utilitas & helper pengujian
└── reports/                       # Laporan keseluruhan pengujian
```

## Konvensi Penamaan

- Setiap folder fitur berisi:
  - `test-cases.md` — Daftar skenario pengujian
  - `test-results.md` — Hasil eksekusi (diupdate setiap kali pengujian dijalankan)
  - `test-scripts/` — Skrip pengujian (API call, Playwright, dll.)
  - `evidence/` — Bukti pengujian (screenshot, log, response API)
- Status pengujian: `LULUS`, `GAGAL`, `DILEWATI`, `TERBLOKIR`

## Cara Menjalankan

1. Pastikan stack Docker berjalan:
   ```bash
   docker compose up -d
   ```
2. Jalankan migrasi dan seed:
   ```bash
   docker compose exec api pnpm --filter @ruang-tumbuh/db db:migrate
   ```
3. Jalankan skrip pengujian sesuai folder fitur.
