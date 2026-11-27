# Uji beban k6 (W3-16)

Skrip beban untuk alur kritis Ruang Tumbuh sesuai `docs/BACKEND_ruang-tumbuh.md`
Bagian 14: skenario **war tiket** (500 VU memperebutkan kuota 100 lewat A-15
sambil membaca A-11/A-12) dan skenario **campuran** (login, katalog, detail,
riwayat).

Eksekusi penuh terhadap staging dijadwalkan pada W6-01. Berkas di folder ini
sudah dapat dijalankan terhadap API lokal atau staging mana pun yang memakai
kontrak `/api/v1`.

## Berkas

| Berkas           | Isi                                                                   |
| ---------------- | --------------------------------------------------------------------- |
| `war-ticket.js`  | Skenario war tiket: 500 VU A-15 (kuota 100) + 50 VU katalog/detail.   |
| `mixed.js`       | Skenario campuran: A-11, A-12, A-16, dan A-05 dengan beban bertahap.  |
| `lib/config.js`  | Pembacaan `LOAD_*` (base URL, origin, cookie, rahasia JWT).           |
| `lib/session.js` | Penerbit JWT HS256 untuk 500 sesi mahasiswa tanpa login argon2.       |
| `lib/http.js`    | Header baca/tulis, pembacaan amplop `{ data, meta }` dan `{ error }`. |
| `fixtures/`      | **Dihasilkan** `db:seed-k6`, tidak di-commit.                         |

## Prasyarat

1. k6 v0.50 atau lebih baru (diuji dengan k6 v2.4.0).
2. API berjalan dan dapat dijangkau dari mesin uji.
3. Akses database untuk menyiapkan fixture (hanya saat seeding/verifikasi).
4. PostgreSQL dan Redis aktif (Redis menyimpan cache katalog A-11 dan
   penghitung laju).

## Fixture

Fixture membuat ulang penyelenggara `APPROVED`, satu acara `PUBLISHED`
berkuota, dan N mahasiswa terverifikasi dengan kata sandi yang sama. Data lama
dengan awalan `k6-` selalu dihapus lebih dulu agar hasil uji dapat diulang.

```bash
# 500 mahasiswa, kuota 100 (bawaan)
pnpm --filter @ruang-tumbuh/db db:seed-k6

# Ukuran lain, mis. smoke test lokal
K6_STUDENT_COUNT=50 K6_QUOTA=10 pnpm --filter @ruang-tumbuh/db db:seed-k6

# Periksa integritas acara fixture (current_registered = REGISTERED/ATTENDED)
pnpm --filter @ruang-tumbuh/db db:check-k6

# Hapus seluruh data fixture
pnpm --filter @ruang-tumbuh/db db:seed-k6 -- --cleanup
```

Variabel seeder dibaca Node (bukan k6):

| Variabel              | Bawaan                                                     | Arti                                                         |
| --------------------- | ---------------------------------------------------------- | ------------------------------------------------------------ |
| `DATABASE_URL`        | `postgres://postgres:postgres@localhost:5432/ruang_tumbuh` | Database tujuan fixture.                                     |
| `K6_STUDENT_COUNT`    | `500`                                                      | Jumlah mahasiswa fixture.                                    |
| `K6_QUOTA`            | `100`                                                      | Kuota acara fixture (tidak boleh melebihi jumlah mahasiswa). |
| `K6_STUDENT_PASSWORD` | `K6Tumbuh#2026`                                            | Kata sandi bersama untuk skenario login.                     |

Fixture ditulis ke `infra/k6/fixtures/war-ticket.json` (di-ignore Git) dan
memuat `eventId`, `quota`, daftar `students`, serta `studentPassword`.

> Jangan menjalankan seeder terhadap produksi. Akun fixture memakai domain
> `example.test` dan kata sandinya bukan rahasia.

## Menjalankan

```bash
# Lokal (API di http://localhost:4000, web di http://localhost:3000)
LOAD_JWT_SECRET="$(grep '^JWT_SECRET_PUBLIC=' .env | cut -d= -f2-)" \
  k6 run infra/k6/war-ticket.js

# Staging
LOAD_BASE_URL=https://staging-api.ruangtumbuh.id/api/v1 \
LOAD_ORIGIN=https://staging.ruangtumbuh.id \
LOAD_COOKIE_NAME=__Host-rt_session \
LOAD_JWT_SECRET="$STAGING_JWT_SECRET_PUBLIC" \
  k6 run infra/k6/war-ticket.js
```

PowerShell:

```powershell
$env:LOAD_JWT_SECRET = (Select-String -Path .env -Pattern '^JWT_SECRET_PUBLIC=(.*)$').Matches.Groups[1].Value
k6 run infra/k6/war-ticket.js
```

Variabel runtime dibaca k6 lewat `__ENV`:

| Variabel                                                          | Bawaan                         | Arti                                                                               |
| ----------------------------------------------------------------- | ------------------------------ | ---------------------------------------------------------------------------------- |
| `LOAD_BASE_URL`                                                   | `http://localhost:4000/api/v1` | Base URL kontrak.                                                                  |
| `LOAD_ORIGIN`                                                     | `http://localhost:3000`        | Origin web yang diizinkan `OriginGuard`.                                           |
| `LOAD_COOKIE_NAME`                                                | `rt_session`                   | Nama cookie sesi; staging `__Host-rt_session`.                                     |
| `LOAD_JWT_SECRET`                                                 | `JWT_SECRET_PUBLIC`            | Rahasia JWT publik lingkungan uji.                                                 |
| `LOAD_VUS`                                                        | `500`                          | VU skenario war tiket (tidak boleh melebihi jumlah mahasiswa).                     |
| `LOAD_QUOTA`                                                      | `fixture.quota`                | Kuota yang diharapkan; harus sama dengan fixture.                                  |
| `LOAD_BROWSE_VUS`                                                 | `50`                           | VU pembaca katalog/detail pada skenario war tiket; `0` mematikan skenario pembaca. |
| `LOAD_BROWSE_DURATION`                                            | `30s`                          | Durasi skenario pembaca.                                                           |
| `LOAD_MAX_DURATION`                                               | `5m`                           | Batas waktu skenario war tiket.                                                    |
| `LOAD_MIXED_VUS`                                                  | `60`                           | Puncak VU skenario campuran.                                                       |
| `LOAD_MIXED_RAMP_UP` / `LOAD_MIXED_HOLD` / `LOAD_MIXED_RAMP_DOWN` | `30s` / `1m` / `30s`           | Tahap beban campuran.                                                              |

k6 memakai awalan `K6_` untuk konfigurasinya sendiri dan tidak meneruskannya
ke `__ENV`, karena itu variabel runtime memakai awalan `LOAD_`.

Smoke test lokal (bukan hasil dasar staging):

```bash
LOAD_VUS=50 LOAD_QUOTA=10 LOAD_BROWSE_VUS=5 LOAD_BROWSE_DURATION=5s \
  k6 run infra/k6/war-ticket.js
```

## Ambang dan metrik

Ambang mengikuti BACKEND 14.

| Metrik                    | Ambang            | Arti                                            |
| ------------------------- | ----------------- | ----------------------------------------------- |
| `catalog_duration`        | `p(95) < 300 ms`  | Latensi A-11.                                   |
| `detail_duration`         | `p(95) < 600 ms`  | Latensi A-12.                                   |
| `register_duration`       | `p(95) < 800 ms`  | Latensi A-15.                                   |
| `history_duration`        | `p(95) < 400 ms`  | Latensi A-16 (skenario campuran).               |
| `login_duration`          | `p(95) < 1200 ms` | Latensi A-05 (argon2).                          |
| `server_errors`           | `rate == 0`       | Tidak ada respons 5xx.                          |
| `unexpected_registration` | `rate == 0`       | A-15 hanya `201` atau `409 QUOTA_FULL`.         |
| `registration_success`    | `count <= kuota`  | Bukti tidak ada overselling.                    |
| `failed_checks`           | `rate < 1%`       | Pemeriksaan bentuk respons (skenario campuran). |

`teardown` war tiket membaca ulang A-12 dan menggagalkan uji bila
`currentRegistered > maxQuota`, atau bila kuota tidak terisi penuh padahal
jumlah VU mencukupi. Pemeriksaan menyeluruh tetap dilakukan lewat
`db:check-quota` (semua acara) dan `db:check-k6` (acara fixture).

## Hasil dasar

Hasil dasar di bawah dicatat dari smoke test lokal (bukan staging) karena
lingkungan staging belum tersedia (W3-13). Eksekusi 500 VU terhadap staging
dilakukan pada W6-01 dan hasilnya dicatat di sini serta di `docs/task.md`.

| Tanggal     | Lingkungan                                  | Skenario                   | VU             | Hasil                                                                                                                                                                                                                                                         |
| ----------- | ------------------------------------------- | -------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 14 Nov 2026 | lokal (k6 v2.4.0, kuota 10, 50 mahasiswa)   | war tiket (smoke, 3×)      | 50 + 5 pembaca | Lulus: `201` 10, `409 QUOTA_FULL` 40, `unexpected_registration` 0%, `server_errors` 0%, `register` p95 452–465 ms, `catalog` p95 12–18 ms, `detail` p95 11–14 ms, `currentRegistered` 10/10                                                                   |
| 14 Nov 2026 | lokal (k6 v2.4.0)                           | campuran (smoke)           | 20             | Lulus: `checks` 100% (10.807/10.807), `catalog` p95 64,8 ms, `detail` p95 61,5 ms, `history` p95 86,3 ms, `login` p95 227 ms, `server_errors` 0%                                                                                                              |
| 14 Nov 2026 | lokal (k6 v2.4.0, kuota 100, 500 mahasiswa) | war tiket penuh            | 500            | **Tidak sah sebagai hasil dasar**: 100/100 terdaftar tanpa overselling dan `db:check-k6`/`db:check-quota` LULUS, tetapi mesin uji menolak sebagian koneksi (`connectex: ... actively refused`) sehingga `server_errors` 26,8% dan latensi tidak representatif |
| _menunggu_  | staging (W6-01)                             | war tiket penuh + campuran | 500 / 60       | _belum dieksekusi; W3-13 terblokir_                                                                                                                                                                                                                           |

Catatan eksekusi lokal: 500 VU dari satu mesin Windows menghabiskan backlog
listen/port sementara, bukan kapasitas API. Jalankan dari host generator beban
terpisah atau staging, dan setel `LOAD_BROWSE_VUS=0` bila hanya A-15 yang
diukur.

## Catatan keamanan

- `LOAD_JWT_SECRET` hanya untuk lingkungan uji; jangan pernah memakai rahasia
  produksi dan jangan menyimpannya di repositori.
- Sesi ditandatangani langsung agar biaya argon2 tidak mengaburkan latensi
  A-15. Guard tetap membaca akun dan status verifikasi dari database.
- Fixture memakai domain `example.test`; jalankan `db:seed-k6 -- --cleanup`
  setelah uji selesai di lingkungan bersama.
