# PHYSICAL DATA MODEL (PDM) V5: Ruang Tumbuh

**Versi:** 5.1 (RP-11)  
**Tanggal:** 5 November 2026  
**Mengacu pada:** PRD V4.0, PDM V4.0, `DESIGN_PLAN_ruang-tumbuh.md` (Shared Contract 3.6), `BACKEND_ruang-tumbuh.md` (Bagian 3), dan keputusan `D-10` sampai `D-26`.  
**Status:** Terkunci (*Locked for Implementation*). Menjadi acuan tunggal migrasi basis data di `packages/db`.

---

## 1. Ringkasan & Konvensi

### 1.1. Standar Penamaan & Tipe
- **Tabel:** Bahasa Inggris, huruf kecil jamak, `snake_case` (contoh: `students`, `organizations`, `event_registrations`).
- **Kolom:** Bahasa Inggris, huruf kecil, `snake_case` di basis data (dipetakan ke `camelCase` di layer Drizzle ORM).
- **Identifier:** `UUIDv4` dengan default `gen_random_uuid()` pada semua tabel.
- **Waktu:** Seluruh kolom waktu bertipe `TIMESTAMPTZ` (UTC).
- **Soft Delete:** Menggunakan kolom `deleted_at TIMESTAMPTZ NULL` pada tabel akun dan acara.
- **Trigger Waktu:** Menggunakan fungsi `set_updated_at()` pada setiap pembaruan baris.

---

## 2. Riwayat Perubahan (Beda PDM V4.0 ke V5.0)

| No | Komponen | Perubahan dari V4.0 ke V5.0 | Alasan & Rujukan |
|---|---|---|---|
| 1 | **Enum Types** | Menambahkan `event_category` (`SEMINAR`, `WORKSHOP`, `KEPANITIAAN`, `LAINNYA`), `token_account_type` (`STUDENT`, `ORGANIZER`). Memperbarui `registration_status` (`PENDING`, `REGISTERED`, `REJECTED`, `ATTENDED`, `CANCELLED`). | Mendukung seleksi pendaftar opsional (`F-21`) dan kategorisasi acara. |
| 2 | **Tabel `events`** | Menambahkan kolom `category`, `location`, `requires_selection`, `published_at`. Mengubah `poster_url` menjadi `poster_key VARCHAR(512)`. | Mendukung S3 presigned URL, penguncian seleksi, dan urutan katalog berbasis publikasi (`D-15`). |
| 3 | **Draf Parsial** | Kolom `category`, `location`, `description`, `event_date`, `registration_deadline`, `max_quota` boleh `NULL` selama status `DRAFT`. Wajib terisi lengkap saat `PUBLISHED` (CHECK `chk_complete`). | Keputusan `D-10`: Penyelenggara dapat menyimpan draf kapan saja tanpa validasi ketat di awal. |
| 4 | **Form Dinamis** | Kolom `dynamic_form_schema` bertipe `JSONB NOT NULL DEFAULT '[]'` (maks 10 pertanyaan). Kolom `dynamic_form_responses` pada registrasi bertipe `JSONB NOT NULL DEFAULT '{}'`. | `F-10`: Mendukung form kustom dengan jenis teks, angka, select, checkbox. |
| 5 | **Seleksi Peserta** | Tabel `event_registrations` menambah kolom `decision_note TEXT` dan `decided_at TIMESTAMPTZ`. | `F-21`: Catatan penolakan opsional dan pencatatan audit seleksi. |
| 6 | **Multi-Dokumen Verifikasi** | Tabel baru `organization_verification_documents` (1–5 berkas, maks 5 MB). Menghapus kolom `document_key` dari tabel `organization_verifications`. | `F-06`: Legalitas organisasi memerlukan beberapa berkas (SK, KTM, surat izin). |
| 7 | **Tabel Token Otentikasi** | Tabel baru `email_verification_tokens` dan `password_reset_tokens` (hanya menyimpan SHA-256 hash token). | Keamanan token sekali pakai (`S-04`, `S-05`). |
| 8 | **Pencabutan Sesi** | Menambahkan kolom `password_changed_at TIMESTAMPTZ NULL` pada tabel `students`, `organizations`, dan `admins`. | Keputusan `D-13`: Mematikan sesi lama secara instan saat kata sandi diubah/direset. |
| 9 | **Trigger Seleksi Acara** | Menambahkan trigger `events_lock_selection()` untuk mengunci perubahan `requires_selection` setelah acara terbit. | `F-21`, `S-12`: Mencegah perubahan alur pendaftaran di tengah jalan. |
| 10 | **Retensi Dokumen Verifikasi** | Menambahkan `organization_verification_documents.purged_at TIMESTAMPTZ NULL`. | Keputusan `D-21`: objek berkas dihapus sesuai retensi, baris dan metadata tetap; A-40 menjawab `404` untuk berkas terhapus. |

---

## 3. Diagram Relasi Entitas (ERD)

```mermaid
erDiagram
    students ||--o{ event_registrations : "mendaftar"
    students ||--o{ email_verification_tokens : "memiliki"
    students ||--o{ password_reset_tokens : "memiliki"
    
    organizations ||--o{ events : "menyelenggarakan"
    organizations ||--o{ organization_verifications : "mengajukan"
    organizations ||--o{ email_verification_tokens : "memiliki"
    organizations ||--o{ password_reset_tokens : "memiliki"

    organization_verifications ||--o{ organization_verification_documents : "memuat berkas"
    admins ||--o{ organization_verifications : "meninjau"

    events ||--o{ event_registrations : "menerima"

    students {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        varchar nim
        timestamptz email_verified_at
        timestamptz password_changed_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    admins {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar full_name
        timestamptz password_changed_at
        timestamptz created_at
        timestamptz updated_at
    }

    organizations {
        uuid id PK
        varchar email UK
        varchar password_hash
        varchar name
        verification_status verification_status
        timestamptz email_verified_at
        timestamptz password_changed_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    organization_verifications {
        uuid id PK
        uuid organization_id FK
        verification_status status
        text notes
        uuid reviewed_by FK
        timestamptz reviewed_at
        timestamptz created_at
    }

    organization_verification_documents {
        uuid id PK
        uuid verification_id FK
        varchar document_key UK
        varchar original_filename
        varchar mime_type
        integer size_bytes
        timestamptz purged_at
        timestamptz created_at
    }

    events {
        uuid id PK
        uuid organizer_id FK
        varchar title
        event_category category
        varchar location
        text description
        varchar poster_key
        timestamptz event_date
        timestamptz registration_deadline
        integer max_quota
        integer current_registered
        boolean requires_selection
        jsonb dynamic_form_schema
        event_status status
        timestamptz published_at
        text cancellation_reason
        timestamptz cancelled_at
        timestamptz created_at
        timestamptz updated_at
        timestamptz deleted_at
    }

    event_registrations {
        uuid id PK
        uuid event_id FK
        uuid student_id FK
        jsonb dynamic_form_responses
        registration_status status
        timestamptz registration_date
        timestamptz cancelled_at
        text decision_note
        timestamptz decided_at
        timestamptz updated_at
    }

    email_verification_tokens {
        uuid id PK
        token_account_type account_type
        uuid account_id
        char token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }

    password_reset_tokens {
        uuid id PK
        token_account_type account_type
        uuid account_id
        char token_hash UK
        timestamptz expires_at
        timestamptz used_at
        timestamptz created_at
    }
```

---

## 4. Spesifikasi Tabel & Kamus Data

### 4.1. Tabel `students`
Menyimpan akun mahasiswa pengguna platform.
- `id` (UUID, PK): Identifier unik akun.
- `email` (VARCHAR(255), NOT NULL, UNIQUE lower): Email mahasiswa (email umum).
- `password_hash` (VARCHAR(255), NOT NULL): Hash kata sandi Argon2id.
- `full_name` (VARCHAR(255), NOT NULL): Nama lengkap mahasiswa.
- `nim` (VARCHAR(50), NULL): Nomor Induk Mahasiswa (opsional).
- `email_verified_at` (TIMESTAMPTZ, NULL): Waktu sukses verifikasi email.
- `password_changed_at` (TIMESTAMPTZ, NULL): Waktu rotasi/reset kata sandi terakhir.
- `created_at` / `updated_at` (TIMESTAMPTZ, NOT NULL, DEFAULT now()): Waktu pembuatan dan perubahan baris.
- `deleted_at` (TIMESTAMPTZ, NULL): Penanda soft delete akun.

### 4.2. Tabel `admins`
Menyimpan akun Super Admin platform (hanya diakses via host admin).
- `id` (UUID, PK): Identifier unik admin.
- `email` (VARCHAR(255), NOT NULL, UNIQUE lower): Email admin.
- `password_hash` (VARCHAR(255), NOT NULL): Hash kata sandi Argon2id.
- `full_name` (VARCHAR(255), NOT NULL): Nama lengkap admin.
- `password_changed_at` (TIMESTAMPTZ, NULL): Waktu rotasi kata sandi terakhir.
- `created_at` / `updated_at` (TIMESTAMPTZ, NOT NULL, DEFAULT now()).

### 4.3. Tabel `organizations`
Menyimpan entitas organisasi/lembaga penyelenggara kegiatan.
- `id` (UUID, PK): Identifier unik organisasi.
- `email` (VARCHAR(255), NOT NULL, UNIQUE lower): Email institusi kampus (`@*.ac.id`).
- `password_hash` (VARCHAR(255), NOT NULL): Hash kata sandi Argon2id.
- `name` (VARCHAR(255), NOT NULL): Nama resmi organisasi.
- `verification_status` (verification_status, DEFAULT 'PENDING'): Status verifikasi legalitas (`PENDING`, `APPROVED`, `REJECTED`, `NEED_MORE_DOCS`).
- `email_verified_at` (TIMESTAMPTZ, NULL): Waktu verifikasi email.
- `password_changed_at` (TIMESTAMPTZ, NULL): Waktu rotasi kata sandi terakhir.
- `created_at` / `updated_at` (TIMESTAMPTZ, NOT NULL, DEFAULT now()).
- `deleted_at` (TIMESTAMPTZ, NULL): Penanda soft delete.

### 4.4. Tabel `organization_verifications`
Mencatat riwayat pengajuan peninjauan legalitas organisasi.
- `id` (UUID, PK): Identifier pengajuan.
- `organization_id` (UUID, FK organizations.id ON DELETE RESTRICT): Organisasi pemohon.
- `status` (verification_status, DEFAULT 'PENDING'): Status keputusan pengajuan ini.
- `notes` (TEXT, NULL): Catatan admin (wajib jika `REJECTED` atau `NEED_MORE_DOCS`).
- `reviewed_by` (UUID, FK admins.id ON DELETE SET NULL): Admin yang mengambil keputusan.
- `reviewed_at` (TIMESTAMPTZ, NULL): Waktu keputusan diambil.
- `created_at` (TIMESTAMPTZ, NOT NULL, DEFAULT now()): Waktu diajukan.

### 4.5. Tabel `organization_verification_documents`
Menyimpan daftar berkas legalitas yang diunggah (1–5 berkas per pengajuan).
- `id` (UUID, PK): Identifier berkas.
- `verification_id` (UUID, FK organization_verifications.id ON DELETE RESTRICT): Pengajuan terkait.
- `document_key` (VARCHAR(512), NOT NULL, UNIQUE): Object key berkas pada bucket S3 privat.
- `original_filename` (VARCHAR(255), NOT NULL): Nama asli berkas saat diunggah.
- `mime_type` (VARCHAR(100), NOT NULL): MIME type berkas (`application/pdf`, `image/jpeg`, `image/png`).
- `size_bytes` (INTEGER, NOT NULL): Ukuran berkas (maksimal 5 MB / 5.242.880 bytes).
- `purged_at` (TIMESTAMPTZ, NULL): Waktu objek berkas dihapus sesuai retensi D-21. Baris dan metadata tetap; A-40 menjawab `404` untuk berkas yang sudah dihapus.
- `created_at` (TIMESTAMPTZ, NOT NULL, DEFAULT now()).

### 4.6. Tabel `events`
Menyimpan kegiatan/acara yang dikelola oleh organisasi terverifikasi.
- `id` (UUID, PK): Identifier unik acara.
- `organizer_id` (UUID, FK organizations.id ON DELETE RESTRICT): Organisasi penyelenggara.
- `title` (VARCHAR(255), NOT NULL): Judul acara.
- `category` (event_category, NULL saat DRAFT): Kategori acara (`SEMINAR`, `WORKSHOP`, `KEPANITIAAN`, `LAINNYA`).
- `location` (VARCHAR(255), NULL saat DRAFT): Lokasi fisik atau tautan daring.
- `description` (TEXT, NULL saat DRAFT): Deskripsi lengkap acara berformat Markdown (tanpa HTML mentah).
- `poster_key` (VARCHAR(512), NULL): Object key poster di bucket S3 publik.
- `event_date` (TIMESTAMPTZ, NULL saat DRAFT): Waktu pelaksanaan acara.
- `registration_deadline` (TIMESTAMPTZ, NULL saat DRAFT): Batas akhir pendaftaran (wajib `<= event_date`).
- `max_quota` (INTEGER, NULL saat DRAFT): Kuota maksimal peserta (1 sampai 100.000).
- `current_registered` (INTEGER, NOT NULL, DEFAULT 0): Jumlah kursi terisi saat ini (status `REGISTERED` atau `ATTENDED`).
- `requires_selection` (BOOLEAN, NOT NULL, DEFAULT false): Apakah acara membutuhkan tahap seleksi.
- `dynamic_form_schema` (JSONB, NOT NULL, DEFAULT '[]'): Daftar pertanyaan formulir dinamis (maksimal 10 item).
- `status` (event_status, NOT NULL, DEFAULT 'DRAFT'): Status siklus acara (`DRAFT`, `PUBLISHED`, `CANCELLED`).
- `published_at` (TIMESTAMPTZ, NULL): Waktu pertama kali acara diterbitkan.
- `cancellation_reason` (TEXT, NULL): Alasan pembatalan (wajib jika status `CANCELLED`).
- `cancelled_at` (TIMESTAMPTZ, NULL): Waktu pembatalan.
- `created_at` / `updated_at` / `deleted_at` (TIMESTAMPTZ).

### 4.7. Tabel `event_registrations`
Menyimpan pendaftaran mahasiswa pada suatu acara.
- `id` (UUID, PK): Identifier pendaftaran.
- `event_id` (UUID, FK events.id ON DELETE RESTRICT): Acara yang didaftar.
- `student_id` (UUID, FK students.id ON DELETE RESTRICT): Mahasiswa pendaftar.
- `dynamic_form_responses` (JSONB, NOT NULL, DEFAULT '{}'): Jawaban terhadap form dinamis acara.
- `status` (registration_status, NOT NULL, DEFAULT 'REGISTERED'): Status pendaftaran (`PENDING`, `REGISTERED`, `REJECTED`, `ATTENDED`, `CANCELLED`).
- `registration_date` (TIMESTAMPTZ, NOT NULL, DEFAULT now()): Waktu pendaftaran pertama.
- `cancelled_at` (TIMESTAMPTZ, NULL): Waktu pendaftaran dibatalkan oleh mahasiswa.
- `decision_note` (TEXT, NULL): Catatan penyelenggara saat menolak pendaftar.
- `decided_at` (TIMESTAMPTZ, NULL): Waktu keputusan seleksi diambil.
- `updated_at` (TIMESTAMPTZ, NOT NULL, DEFAULT now()).

### 4.8. Tabel `email_verification_tokens` & `password_reset_tokens`
Menyimpan hash token transaksi keamanan sekali pakai (masa berlaku 24 jam untuk verifikasi email, 1 jam untuk reset kata sandi).
- `id` (UUID, PK): Identifier token.
- `account_type` (token_account_type, NOT NULL): Tipe akun (`STUDENT` atau `ORGANIZER`).
- `account_id` (UUID, NOT NULL): ID mahasiswa atau organisasi.
- `token_hash` (CHAR(64), NOT NULL, UNIQUE): Hash SHA-256 dari token acak.
- `expires_at` (TIMESTAMPTZ, NOT NULL): Waktu kedaluwarsa.
- `used_at` (TIMESTAMPTZ, NULL): Waktu token digunakan (menjamin *single-use*).
- `created_at` (TIMESTAMPTZ, NOT NULL, DEFAULT now()).

---

## 5. DDL SQL Final (PostgreSQL 16)

```sql
-- ===== Enum Types =====
DO $$ BEGIN
  CREATE TYPE event_status        AS ENUM ('DRAFT', 'PUBLISHED', 'CANCELLED');
  CREATE TYPE event_category      AS ENUM ('SEMINAR', 'WORKSHOP', 'KEPANITIAAN', 'LAINNYA');
  CREATE TYPE registration_status AS ENUM ('PENDING', 'REGISTERED', 'REJECTED', 'ATTENDED', 'CANCELLED');
  CREATE TYPE verification_status AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'NEED_MORE_DOCS');
  CREATE TYPE token_account_type  AS ENUM ('STUDENT', 'ORGANIZER');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ===== Helper Functions =====
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ===== 1. Students =====
CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  nim VARCHAR(50),
  email_verified_at TIMESTAMPTZ,
  password_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_students_email ON students (lower(email));
CREATE INDEX IF NOT EXISTS idx_students_created_at ON students (created_at);

-- ===== 2. Admins =====
CREATE TABLE IF NOT EXISTS admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  password_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_admins_email ON admins (lower(email));

-- ===== 3. Organizations =====
CREATE TABLE IF NOT EXISTS organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  verification_status verification_status NOT NULL DEFAULT 'PENDING',
  email_verified_at TIMESTAMPTZ,
  password_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_organizations_email ON organizations (lower(email));
CREATE INDEX IF NOT EXISTS idx_organizations_status ON organizations (verification_status);
CREATE INDEX IF NOT EXISTS idx_organizations_created_at ON organizations (created_at);

-- ===== 4. Organization Verifications =====
CREATE TABLE IF NOT EXISTS organization_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  status verification_status NOT NULL DEFAULT 'PENDING',
  notes TEXT,
  reviewed_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_orgver_reviewed CHECK (status = 'PENDING' OR reviewed_at IS NOT NULL),
  CONSTRAINT chk_orgver_notes CHECK (status NOT IN ('REJECTED', 'NEED_MORE_DOCS') OR (notes IS NOT NULL AND length(btrim(notes)) > 0))
);
CREATE INDEX IF NOT EXISTS idx_orgver_org ON organization_verifications (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orgver_queue ON organization_verifications (status, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS uq_orgver_one_pending ON organization_verifications (organization_id) WHERE status = 'PENDING';

-- ===== 5. Organization Verification Documents =====
CREATE TABLE IF NOT EXISTS organization_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id UUID NOT NULL REFERENCES organization_verifications(id) ON DELETE RESTRICT,
  document_key VARCHAR(512) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  purged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_orgverdoc_key UNIQUE (document_key)
);
CREATE INDEX IF NOT EXISTS idx_orgverdoc_verification ON organization_verification_documents (verification_id);

-- ===== 6. Events =====
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  title VARCHAR(255) NOT NULL,
  category event_category,
  location VARCHAR(255),
  description TEXT,
  poster_key VARCHAR(512),
  event_date TIMESTAMPTZ,
  registration_deadline TIMESTAMPTZ,
  max_quota INTEGER,
  current_registered INTEGER NOT NULL DEFAULT 0,
  requires_selection BOOLEAN NOT NULL DEFAULT false,
  dynamic_form_schema JSONB NOT NULL DEFAULT '[]'::jsonb,
  status event_status NOT NULL DEFAULT 'DRAFT',
  published_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  cancelled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ,
  CONSTRAINT chk_max_quota CHECK (max_quota IS NULL OR (max_quota > 0 AND max_quota <= 100000)),
  CONSTRAINT chk_quota CHECK (current_registered >= 0 AND (max_quota IS NULL OR current_registered <= max_quota)),
  CONSTRAINT chk_dates CHECK (event_date IS NULL OR registration_deadline IS NULL OR registration_deadline <= event_date),
  CONSTRAINT chk_complete CHECK (status = 'DRAFT' OR (category IS NOT NULL AND location IS NOT NULL AND description IS NOT NULL AND event_date IS NOT NULL AND registration_deadline IS NOT NULL AND max_quota IS NOT NULL)),
  CONSTRAINT chk_published_at CHECK ((status = 'DRAFT') = (published_at IS NULL)),
  CONSTRAINT chk_cancel CHECK (status <> 'CANCELLED' OR (cancellation_reason IS NOT NULL AND cancelled_at IS NOT NULL)),
  CONSTRAINT chk_draft_delete CHECK (deleted_at IS NULL OR status = 'DRAFT'),
  CONSTRAINT chk_form_array CHECK (jsonb_typeof(dynamic_form_schema) = 'array' AND jsonb_array_length(dynamic_form_schema) <= 10)
);
CREATE INDEX IF NOT EXISTS idx_events_catalog ON events (published_at DESC, id DESC) WHERE status = 'PUBLISHED' AND deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_events_deadline ON events (status, registration_deadline);
CREATE INDEX IF NOT EXISTS idx_events_organizer ON events (organizer_id, updated_at DESC) WHERE deleted_at IS NULL;

-- Trigger penguncian seleksi setelah publikasi
CREATE OR REPLACE FUNCTION events_lock_selection() RETURNS trigger AS $$
BEGIN
  IF OLD.status <> 'DRAFT' AND NEW.requires_selection IS DISTINCT FROM OLD.requires_selection THEN
    RAISE EXCEPTION 'requires_selection is locked after publish' USING ERRCODE = 'check_violation', CONSTRAINT = 'trg_events_lock_selection';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_events_lock_selection ON events;
CREATE TRIGGER trg_events_lock_selection BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION events_lock_selection();

-- ===== 7. Event Registrations =====
CREATE TABLE IF NOT EXISTS event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE RESTRICT,
  dynamic_form_responses JSONB NOT NULL DEFAULT '{}'::jsonb,
  status registration_status NOT NULL DEFAULT 'REGISTERED',
  registration_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at TIMESTAMPTZ,
  decision_note TEXT,
  decided_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_registration UNIQUE (event_id, student_id),
  CONSTRAINT chk_reg_cancelled CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL)),
  CONSTRAINT chk_reg_rejected CHECK (status <> 'REJECTED' OR decided_at IS NOT NULL),
  CONSTRAINT chk_reg_responses CHECK (jsonb_typeof(dynamic_form_responses) = 'object')
);
CREATE INDEX IF NOT EXISTS idx_reg_student ON event_registrations (student_id, registration_date DESC);
CREATE INDEX IF NOT EXISTS idx_reg_event_status ON event_registrations (event_id, status);
CREATE INDEX IF NOT EXISTS idx_reg_date ON event_registrations (registration_date);

-- ===== 8. Email Verification Tokens =====
CREATE TABLE IF NOT EXISTS email_verification_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_type token_account_type NOT NULL,
  account_id UUID NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_evt_hash UNIQUE (token_hash)
);
CREATE INDEX IF NOT EXISTS idx_evt_account ON email_verification_tokens (account_type, account_id) WHERE used_at IS NULL;

-- ===== 9. Password Reset Tokens =====
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_type token_account_type NOT NULL,
  account_id UUID NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_prt_hash UNIQUE (token_hash)
);
CREATE INDEX IF NOT EXISTS idx_prt_account ON password_reset_tokens (account_type, account_id) WHERE used_at IS NULL;

-- ===== Updated_at Triggers =====
DROP TRIGGER IF EXISTS trg_students_updated ON students;
CREATE TRIGGER trg_students_updated BEFORE UPDATE ON students FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_admins_updated ON admins;
CREATE TRIGGER trg_admins_updated BEFORE UPDATE ON admins FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_orgs_updated ON organizations;
CREATE TRIGGER trg_orgs_updated BEFORE UPDATE ON organizations FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_events_updated ON events;
CREATE TRIGGER trg_events_updated BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS trg_reg_updated ON event_registrations;
CREATE TRIGGER trg_reg_updated BEFORE UPDATE ON event_registrations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

---

## 6. Aturan Integritas Data & Konkurensi

1. **Anti-Overselling Kuota (`F-13`, `S-12`):**
   Pendaftaran dan penerimaan seleksi wajib melakukan penguncian baris deterministik pada tabel acara:
   ```sql
   SELECT id, current_registered, max_quota FROM events WHERE id = $1 FOR UPDATE;
   ```
   Dilarang membalik urutan penguncian atau mengunci `event_registrations` sebelum `events` guna mencegah *deadlock*.
2. **Keterikatan Seleksi:**
   Begitu acara berstatus `PUBLISHED`, kolom `requires_selection` dikunci permanen oleh trigger `trg_events_lock_selection`.
3. **Pembatalan Pendaftaran & Daftar Ulang (`F-14`):**
   Constraint `chk_reg_cancelled` menjamin konsistensi status pembatalan. Jika mahasiswa membatalkan pendaftaran lalu mendaftar ulang, baris yang sama diperbarui dan kolom `cancelled_at` wajib di-`NULL`-kan kembali.
4. **Isolasi Akun Super Admin:**
   Akun admin hanya tersimpan di tabel `admins` dan hanya dapat login di host admin (`admin.domain.tld`).

