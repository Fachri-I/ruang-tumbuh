# BACKEND: Ruang Tumbuh

**Versi:** 1.0 (RP-09)
**Tanggal:** 28 Oktober 2026
**Mengacu pada:** `DESIGN_PLAN_ruang-tumbuh.md` v0.9 (Shared Contract dan Kontrak API 3.8), `FRONTEND_ruang-tumbuh.md` v1.0, PRD V4.0, PDM V4.0, Tech Stack V4.0
**Ruang lingkup:** `apps/api` (NestJS + Fastify), `packages/db` (Drizzle), peran backend di `packages/shared` dan `packages/email-templates`.

Dokumen ini tidak menamai ulang fitur, endpoint, status, atau istilah. ID `F-xx`, `P-xx`, `A-xx`, kode error, dan keputusan `D-xx` dirujuk apa adanya. Bila ada beda dengan Tech Stack atau PDM V4, **dokumen ini dan kontrak API 3.8 yang berlaku**, dan perbedaannya dicatat di Bagian 3.1 dan Bagian 16.

---

## 1. Ringkasan dan prinsip

| Prinsip | Wujud |
|---|---|
| Satu sumber kebenaran | Kontrak di `DESIGN_PLAN` 3.8. Skema Zod, enum, dan fungsi turunan (`deriveDisplayStatus`) ada di `packages/shared` dan dipakai Frontend dan Backend |
| Keamanan dulu | Role dari tabel asal akun. Status verifikasi organizer dan status email dibaca dari DB pada setiap request terproteksi, tidak dari JWT. Kepemilikan dicek di service layer. Aturan bisnis kunci juga dijaga CHECK dan trigger di database |
| Konkurensi | Kunci selalu **baris `events` dulu**, baru `event_registrations`. `READ COMMITTED` cukup karena semua perubahan kuota lewat `SELECT ... FOR UPDATE` |
| Efek samping setelah commit | Email diantrekan sesudah transaksi commit, tidak pernah di dalam transaksi |
| Dua proses, satu image | `main.ts` (HTTP) dan `worker.ts` (BullMQ) dari image yang sama, agar lonjakan *war tiket* tidak mengganggu antrean email |
| Pengujian sebagai bagian desain | Tiap constraint, tiap kunci, dan tiap kondisi balapan punya uji (Bagian 14) |

---

## 2. Struktur `apps/api` dan `packages/db`

```
apps/api/src/
├── main.ts                      # bootstrap HTTP: Fastify, helmet, cookie, trustProxy, graceful shutdown
├── worker.ts                    # bootstrap worker BullMQ (email, job terjadwal), tanpa HTTP
├── app.module.ts
├── config/                      # env.schema.ts (Zod), config.module.ts
├── common/
│   ├── guards/                  # host.guard, origin.guard, jwt-auth.guard, roles.guard, email-verified.guard, verified-organizer.guard
│   ├── decorators/              # @Public(), @Roles(), @CurrentAccount(), @AdminOnly(), @Throttle presets
│   ├── interceptors/            # response-envelope, cache-control
│   ├── filters/                 # all-exceptions.filter (DomainError, Zod, Postgres, Throttler)
│   ├── errors/                  # domain-error.ts (kode 3.8.2), pg-error-map.ts
│   ├── pipes/                   # zod-validation.pipe
│   ├── sanitize/                # markdown.ts (pembersih Markdown, D-12)
│   ├── time/                    # business-days.ts (overdueCutoff), wib.ts
│   ├── pagination/              # paginate.ts (meta page, counts)
│   └── db/                      # db.module.ts, with-tx.ts (retry deadlock), after-commit.ts
├── modules/
│   ├── auth/                    # A-01..A-10 (publik/umum) + A-35..A-37 (admin)
│   │   ├── auth.controller.ts, admin-auth.controller.ts
│   │   ├── auth.service.ts, token.service.ts, password.service.ts, session.service.ts, login-throttle.service.ts
│   │   └── account-loader.service.ts   # satu pintu membaca akun (3 tabel) untuk guard dan /auth/me
│   ├── students/                # A-13, A-14
│   ├── organizations/           # A-19 (profil), A-23 (dasbor)
│   ├── organizer-verification/  # A-20, A-21 (organizer) dan A-38..A-41 (admin)
│   ├── events/                  # A-11, A-12 (publik) dan A-24..A-30 (organizer)
│   ├── registrations/           # A-15..A-18 (mahasiswa) dan A-31..A-33 (organizer)
│   ├── exports/                 # A-34
│   ├── uploads/                 # A-22, storage.service.ts (presign, HEAD, magic bytes, preview)
│   ├── notifications/           # email.producer.ts (nama job, payload), tanpa logika bisnis
│   ├── analytics/               # A-42
│   └── health/                  # A-43
├── jobs/                        # email.processor.ts, purge-tokens.job.ts, purge-orphan-uploads.job.ts, reconcile-quota.job.ts
└── test/                        # integrasi (Testcontainers), race, e2e (Supertest)

packages/db/src/
├── schema/                      # enums.ts, students.ts, admins.ts, organizations.ts, organization-verifications.ts,
│                                # organization-verification-documents.ts, events.ts, event-registrations.ts, tokens.ts, index.ts
├── migrations/                  # SQL hasil drizzle-kit + berkas SQL tulis tangan (trigger, indeks parsial)
├── seed/seed-admin.ts
└── drizzle.config.ts

packages/shared/src/             # (tambahan dari sisi backend)
├── domain/display-status.ts     # deriveDisplayStatus, deriveVerificationState, tabCondition
├── constants/uploads.ts         # batas dan MIME poster dan berkas verifikasi
├── constants/email-domains.ts   # daftar blokir domain email gratis (D-17)
└── schemas/...                  # skema permintaan A-01..A-42
```

Aturan dependensi mengikuti Tech Stack 2.2: `apps/api` boleh mengimpor `packages/shared`, `packages/db`, `packages/email-templates`. `packages/db` hanya bergantung pada `packages/shared`.

Satu modul = satu controller (atau dua bila ada sisi publik/organizer/admin) + service + akses data lewat Drizzle di service atau repository kecil. Controller hanya memetakan permintaan ke service. Tidak ada logika bisnis di controller.

---

## 3. Skema database final

PDM V4.0 belum memuat perubahan Fase 1 sampai 3. Bagian ini adalah **DDL gabungan** PDM V4.0 + `DESIGN_PLAN` 3.6 + keputusan D-10 sampai D-20, dan menjadi dasar skema Drizzle. Dokumen `pdm_ruang_tumbuh_v4.md` perlu dinaikkan ke V5 dengan isi ini (Bagian 16.1 nomor 1).

### 3.1. Beda terhadap PDM V4.0

| # | Perubahan | Sumber |
|---|---|---|
| 1 | Enum baru `event_category`, `token_account_type`. `registration_status` menjadi `PENDING`, `REGISTERED`, `REJECTED`, `ATTENDED`, `CANCELLED` | 3.6 nomor 1, 2 |
| 2 | `events`: tambah `category`, `location`, `requires_selection`, `published_at`. `poster_url` menjadi `poster_key VARCHAR(512)` | 3.6 nomor 1, 5 |
| 3 | `events`: `description`, `event_date`, `registration_deadline`, `max_quota`, `category`, `location` boleh `NULL` selama `DRAFT`, wajib terisi saat terbit (CHECK `chk_complete`) | D-10 |
| 4 | `events.dynamic_form_schema` menjadi `NOT NULL DEFAULT '[]'`, bentuk elemen diperluas (`label`, `options`). `event_registrations.dynamic_form_responses` menjadi `NOT NULL DEFAULT '{}'` | 3.6 nomor 9 |
| 5 | `event_registrations`: tambah `decision_note`, `decided_at` | 3.6 nomor 2 |
| 6 | Tabel baru `organization_verification_documents`. `organization_verifications.document_key` dihapus | 3.6 nomor 3 |
| 7 | Tabel baru `email_verification_tokens`, `password_reset_tokens` | 3.6 nomor 4, 10 |
| 8 | `password_changed_at` pada `students`, `organizations`, `admins` | D-13 |
| 9 | Pengaman tambahan: CHECK `chk_draft_delete`, `chk_published_at`, `chk_form_array`, trigger `events_lock_selection`, indeks katalog dan dasbor baru | Bagian ini |

### 3.2. DDL

```sql
-- ===== Enum =====
CREATE TYPE event_status        AS ENUM ('DRAFT','PUBLISHED','CANCELLED');
CREATE TYPE event_category      AS ENUM ('SEMINAR','WORKSHOP','KEPANITIAAN','LAINNYA');
CREATE TYPE registration_status AS ENUM ('PENDING','REGISTERED','REJECTED','ATTENDED','CANCELLED');
CREATE TYPE verification_status AS ENUM ('PENDING','APPROVED','REJECTED','NEED_MORE_DOCS');
CREATE TYPE token_account_type  AS ENUM ('STUDENT','ORGANIZER');

CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;

-- ===== Akun =====
CREATE TABLE students (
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
CREATE UNIQUE INDEX uq_students_email ON students (lower(email));
CREATE INDEX idx_students_created_at ON students (created_at);

CREATE TABLE admins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(255) NOT NULL,
  password_changed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX uq_admins_email ON admins (lower(email));

CREATE TABLE organizations (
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
CREATE UNIQUE INDEX uq_organizations_email ON organizations (lower(email));
CREATE INDEX idx_organizations_status ON organizations (verification_status);
CREATE INDEX idx_organizations_created_at ON organizations (created_at);

-- ===== Verifikasi organizer =====
CREATE TABLE organization_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  status verification_status NOT NULL DEFAULT 'PENDING',
  notes TEXT,
  reviewed_by UUID REFERENCES admins(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_orgver_reviewed CHECK (status = 'PENDING' OR reviewed_at IS NOT NULL),
  CONSTRAINT chk_orgver_notes    CHECK (status NOT IN ('REJECTED','NEED_MORE_DOCS') OR (notes IS NOT NULL AND length(btrim(notes)) > 0))
);
CREATE INDEX idx_orgver_org ON organization_verifications (organization_id, created_at DESC);
CREATE INDEX idx_orgver_queue ON organization_verifications (status, created_at);
CREATE UNIQUE INDEX uq_orgver_one_pending ON organization_verifications (organization_id) WHERE status = 'PENDING';

CREATE TABLE organization_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id UUID NOT NULL REFERENCES organization_verifications(id) ON DELETE RESTRICT,
  document_key VARCHAR(512) NOT NULL,
  original_filename VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 5242880),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_orgverdoc_key UNIQUE (document_key)
);
CREATE INDEX idx_orgverdoc_verification ON organization_verification_documents (verification_id);

-- ===== Acara =====
CREATE TABLE events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organizer_id UUID NOT NULL REFERENCES organizations(id) ON DELETE RESTRICT,
  title VARCHAR(255) NOT NULL,
  category event_category,
  location VARCHAR(255),
  description TEXT,                                   -- Markdown tanpa HTML mentah (D-12)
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
  CONSTRAINT chk_max_quota    CHECK (max_quota IS NULL OR (max_quota > 0 AND max_quota <= 100000)),
  CONSTRAINT chk_quota        CHECK (current_registered >= 0 AND (max_quota IS NULL OR current_registered <= max_quota)),
  CONSTRAINT chk_dates        CHECK (event_date IS NULL OR registration_deadline IS NULL OR registration_deadline <= event_date),
  CONSTRAINT chk_complete     CHECK (status = 'DRAFT' OR (category IS NOT NULL AND location IS NOT NULL AND description IS NOT NULL
                                     AND event_date IS NOT NULL AND registration_deadline IS NOT NULL AND max_quota IS NOT NULL)),
  CONSTRAINT chk_published_at CHECK ((status = 'DRAFT') = (published_at IS NULL)),
  CONSTRAINT chk_cancel       CHECK (status <> 'CANCELLED' OR (cancellation_reason IS NOT NULL AND cancelled_at IS NOT NULL)),
  CONSTRAINT chk_draft_delete CHECK (deleted_at IS NULL OR status = 'DRAFT'),
  CONSTRAINT chk_form_array   CHECK (jsonb_typeof(dynamic_form_schema) = 'array' AND jsonb_array_length(dynamic_form_schema) <= 10)
);
CREATE INDEX idx_events_catalog   ON events (published_at DESC, id DESC) WHERE status = 'PUBLISHED' AND deleted_at IS NULL;
CREATE INDEX idx_events_deadline  ON events (status, registration_deadline);
CREATE INDEX idx_events_organizer ON events (organizer_id, updated_at DESC) WHERE deleted_at IS NULL;

-- Pilihan seleksi terkunci setelah terbit (3.5 nomor 4), pagar kedua di luar API
CREATE FUNCTION events_lock_selection() RETURNS trigger AS $$
BEGIN
  IF OLD.status <> 'DRAFT' AND NEW.requires_selection IS DISTINCT FROM OLD.requires_selection THEN
    RAISE EXCEPTION 'requires_selection is locked after publish' USING ERRCODE = 'check_violation', CONSTRAINT = 'trg_events_lock_selection';
  END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER trg_events_lock_selection BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION events_lock_selection();

-- ===== Pendaftaran =====
CREATE TABLE event_registrations (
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
  CONSTRAINT uq_registration     UNIQUE (event_id, student_id),
  CONSTRAINT chk_reg_cancelled   CHECK ((status = 'CANCELLED') = (cancelled_at IS NOT NULL)),
  CONSTRAINT chk_reg_rejected    CHECK (status <> 'REJECTED' OR decided_at IS NOT NULL),
  CONSTRAINT chk_reg_responses   CHECK (jsonb_typeof(dynamic_form_responses) = 'object')
);
CREATE INDEX idx_reg_student      ON event_registrations (student_id, registration_date DESC);
CREATE INDEX idx_reg_event_status ON event_registrations (event_id, status);
CREATE INDEX idx_reg_date         ON event_registrations (registration_date);

-- ===== Token sekali pakai (hanya hash yang disimpan) =====
CREATE TABLE email_verification_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_type token_account_type NOT NULL,
  account_id UUID NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_evt_hash UNIQUE (token_hash)
);
CREATE INDEX idx_evt_account ON email_verification_tokens (account_type, account_id) WHERE used_at IS NULL;

CREATE TABLE password_reset_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_type token_account_type NOT NULL,
  account_id UUID NOT NULL,
  token_hash CHAR(64) NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_prt_hash UNIQUE (token_hash)
);
CREATE INDEX idx_prt_account ON password_reset_tokens (account_type, account_id) WHERE used_at IS NULL;

-- ===== Trigger updated_at =====
CREATE TRIGGER trg_students_updated BEFORE UPDATE ON students            FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_admins_updated   BEFORE UPDATE ON admins              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_orgs_updated     BEFORE UPDATE ON organizations       FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_events_updated   BEFORE UPDATE ON events              FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER trg_reg_updated      BEFORE UPDATE ON event_registrations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
```

Catatan desain:
- `chk_published_at` memaksa `published_at` terisi untuk `PUBLISHED` dan `CANCELLED`, kosong untuk `DRAFT`. Karena `A-29` hanya menerima acara `PUBLISHED`, acara `CANCELLED` selalu punya `published_at`.
- `chk_reg_cancelled` menjaga aturan daftar ulang (PDM Bagian 3 nomor 5): baris pulih ke `REGISTERED` atau `PENDING` harus mengosongkan `cancelled_at` dalam update yang sama.
- Jumlah berkas verifikasi (maks 5) dijaga API di dalam transaksi A-21, bukan constraint, karena semua baris dimasukkan sekaligus.
- Tidak ada tabel `audit_logs` di MVP (fitur lanjutan PRD 9 nomor 9). Aksi sensitif dicatat sebagai log terstruktur (Bagian 12).

### 3.3. Skema Drizzle (cuplikan pola)

Enum didefinisikan sekali di `packages/shared`, lalu dipakai Drizzle dan Zod.

```ts
// packages/shared/src/constants/enums.ts
export const EVENT_STATUS = ['DRAFT', 'PUBLISHED', 'CANCELLED'] as const;
export const EVENT_CATEGORY = ['SEMINAR', 'WORKSHOP', 'KEPANITIAAN', 'LAINNYA'] as const;
export const REGISTRATION_STATUS = ['PENDING', 'REGISTERED', 'REJECTED', 'ATTENDED', 'CANCELLED'] as const;
export const VERIFICATION_STATUS = ['PENDING', 'APPROVED', 'REJECTED', 'NEED_MORE_DOCS'] as const;

// packages/db/src/schema/events.ts
export const eventStatus = pgEnum('event_status', EVENT_STATUS);
export const eventCategory = pgEnum('event_category', EVENT_CATEGORY);

export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  organizerId: uuid('organizer_id').notNull().references(() => organizations.id, { onDelete: 'restrict' }),
  title: varchar('title', { length: 255 }).notNull(),
  category: eventCategory('category'),
  location: varchar('location', { length: 255 }),
  description: text('description'),
  posterKey: varchar('poster_key', { length: 512 }),
  eventDate: timestamp('event_date', { withTimezone: true }),
  registrationDeadline: timestamp('registration_deadline', { withTimezone: true }),
  maxQuota: integer('max_quota'),
  currentRegistered: integer('current_registered').notNull().default(0),
  requiresSelection: boolean('requires_selection').notNull().default(false),
  dynamicFormSchema: jsonb('dynamic_form_schema').$type<DynamicFormField[]>().notNull().default(sql`'[]'::jsonb`),
  status: eventStatus('status').notNull().default('DRAFT'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  cancellationReason: text('cancellation_reason'),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
}, (t) => [
  check('chk_max_quota', sql`${t.maxQuota} IS NULL OR (${t.maxQuota} > 0 AND ${t.maxQuota} <= 100000)`),
  // ... chk_quota, chk_dates, chk_complete, chk_published_at, chk_cancel, chk_draft_delete, chk_form_array
  index('idx_events_catalog').on(t.publishedAt.desc(), t.id.desc()).where(sql`${t.status} = 'PUBLISHED' AND ${t.deletedAt} IS NULL`),
  index('idx_events_organizer').on(t.organizerId, t.updatedAt.desc()).where(sql`${t.deletedAt} IS NULL`),
]);
```

Properti Drizzle bernama `camelCase` sehingga baris dari query sudah sesuai nama field JSON kontrak. Trigger `updated_at`, `events_lock_selection`, dan indeks yang tidak terwakili Drizzle ditulis sebagai SQL tulis tangan di `migrations/` (Bagian 13).

### 3.4. Query kunci

**Katalog (A-11)** memakai indeks `idx_events_catalog`:

```ts
const where = and(eq(events.status, 'PUBLISHED'), isNull(events.deletedAt), gt(events.registrationDeadline, sql`now()`));
const rows = await db.select(catalogColumns).from(events)
  .innerJoin(organizations, eq(events.organizerId, organizations.id))
  .where(where).orderBy(desc(events.publishedAt), desc(events.id)).limit(pageSize).offset((page - 1) * pageSize);
const [{ total }] = await db.select({ total: count() }).from(events).where(where);
```

**Hitungan tab acara penyelenggara (A-24)**, satu query, cocok dengan urutan evaluasi `displayStatus` (3.8.1):

```sql
SELECT count(*)                                                                                       AS "all",
       count(*) FILTER (WHERE status = 'DRAFT')                                                       AS draft,
       count(*) FILTER (WHERE status = 'PUBLISHED' AND now() <  registration_deadline)                AS open,       -- OPEN + QUOTA_FULL
       count(*) FILTER (WHERE status = 'PUBLISHED' AND now() >= registration_deadline AND now() < event_date) AS closed,
       count(*) FILTER (WHERE status = 'PUBLISHED' AND now() >= event_date)                           AS ended,
       count(*) FILTER (WHERE status = 'CANCELLED')                                                   AS cancelled
FROM events WHERE organizer_id = $1 AND deleted_at IS NULL;
```
Fungsi `tabCondition(tab)` di `packages/shared/domain` menghasilkan klausa yang sama untuk filter daftar, agar hitungan dan isi tab tidak berbeda.

**`pendingCount` dan `hasRegistrations`** per acara memakai `idx_reg_event_status`:

```sql
(SELECT count(*) FROM event_registrations r WHERE r.event_id = e.id AND r.status = 'PENDING') AS pending_count,
EXISTS (SELECT 1 FROM event_registrations r WHERE r.event_id = e.id)                           AS has_registrations
```

**Hitungan tab pendaftar (A-31) dan tab pendaftaran mahasiswa (A-16)**: `count(*) FILTER (WHERE status = ...)`. Kunci `REGISTERED` pada tab mencakup `ATTENDED`.

**Analitik harian (A-42)**, zona WIB, deret tanpa celah:

```sql
WITH bounds AS (
  SELECT (date_trunc('day', now() AT TIME ZONE 'Asia/Jakarta') - make_interval(days => $1 - 1)) AS start_local
), days AS (
  SELECT d::date AS day FROM bounds, generate_series(start_local, date_trunc('day', now() AT TIME ZONE 'Asia/Jakarta'), interval '1 day') d
), s AS (
  SELECT (created_at AT TIME ZONE 'Asia/Jakarta')::date AS day, count(*) c FROM students
  WHERE created_at >= (SELECT start_local FROM bounds) AT TIME ZONE 'Asia/Jakarta' GROUP BY 1
), o AS (
  SELECT (created_at AT TIME ZONE 'Asia/Jakarta')::date AS day, count(*) c FROM organizations
  WHERE created_at >= (SELECT start_local FROM bounds) AT TIME ZONE 'Asia/Jakarta' GROUP BY 1
)
SELECT days.day, coalesce(s.c, 0) AS students, coalesce(o.c, 0) AS organizers
FROM days LEFT JOIN s USING (day) LEFT JOIN o USING (day) ORDER BY days.day;
```
Deret memakai semua baris berdasarkan `created_at` (riwayat adopsi tetap utuh walau akun kemudian dihapus lunak). `totalStudents` mengecualikan `deleted_at` (kontrak A-42).

**Antrean verifikasi (A-38)** dan batas "terlambat" (D-18):

```ts
// common/time/business-days.ts
export function overdueCutoff(now: Date, businessDays = 2): Date {
  let local = toZonedTime(now, 'Asia/Jakarta');
  let left = businessDays;
  while (left > 0) {
    local = subDays(local, 1);
    const dow = local.getDay();            // 0 Minggu, 6 Sabtu
    if (dow !== 0 && dow !== 6) left--;
  }
  return fromZonedTime(local, 'Asia/Jakarta');   // jam dan menit tetap
}
// isOverdue  = status 'PENDING' AND created_at < cutoff
// overdueCount = count(*) WHERE status = 'PENDING' AND created_at < cutoff
```
Libur nasional tidak dihitung (D-18).

---

## 4. Konvensi implementasi API

| Hal | Implementasi |
|---|---|
| Prefix | `app.setGlobalPrefix('api/v1')`, `/health` ikut prefix. Proxy meneruskan `/api/*` apa adanya |
| Adapter | Fastify. `bodyLimit` 256 KB (JSON saja, berkas lewat presign). `trustProxy` diisi alamat proxy, bukan `true` |
| Request ID | `genReqId: () => randomUUID()`. Header `X-Request-Id` dikirim di setiap respons dan masuk ke `error.requestId`. Header masuk dari klien diabaikan |
| Amplop sukses | `ResponseEnvelopeInterceptor`: `{ data, meta? }`. Service mengembalikan `{ data, meta }` bila ada paginasi. `204` tanpa isi |
| Validasi | `ZodValidationPipe` per parameter (body, query, params). Skema `strict`. Hasil galat dipetakan ke `422 VALIDATION_FAILED` dengan `details[]` berisi `field` (notasi titik) dan `code` |
| Kode error | `DomainError(code, httpStatus, message, details?)` dengan daftar kode dari 3.8.2 sebagai tipe uni. Hanya kode terdaftar yang boleh dilempar |
| Waktu | Semua `Date` diserialisasi ISO UTC (`toISOString`). Zona waktu hanya dipakai di A-42 dan `overdueCutoff` |
| Paginasi | `paginate({ page, pageSize, defaultSize, maxSize })` mengembalikan `limit` dan `offset`. Meta `{ page, pageSize, totalItems, totalPages }`. Di luar batas: `422` |
| Cache-Control | Respons terproteksi: `no-store`. A-11: `public, max-age=15, s-maxage=60` plus `ETag`. A-12: `public, max-age=10, s-maxage=30` plus `ETag`. A-34: `no-store` |
| Soft delete | Helper `notDeleted(table)` (`isNull(table.deletedAt)`) dipakai di semua query akun dan acara, tidak ditulis ulang manual |
| Email | Disimpan huruf kecil dan di-`trim` saat tulis, dicari dengan `lower(email)` agar memakai indeks unik |
| Turunan | `deriveDisplayStatus(event, now)` dan `deriveVerificationState(org, hasSubmission)` dari `packages/shared`. Satu fungsi, dipakai API dan diuji bersama Frontend |

### 4.1. Penanganan galat terpusat

```ts
// common/filters/all-exceptions.filter.ts (ringkas)
catch(e: unknown, host: ArgumentsHost) {
  const req = host.switchToHttp().getRequest(); const reply = host.switchToHttp().getResponse();
  const requestId = req.id;
  const err = this.normalize(e);                       // -> { status, code, message, details?, retryAfter? }
  if (err.status >= 500) this.sentry.capture(e, { requestId });   // 5xx dicatat, 4xx tidak
  if (err.retryAfter) reply.header('Retry-After', String(err.retryAfter));
  reply.status(err.status).send({ error: { code: err.code, message: err.message, details: err.details, requestId } });
}
```

Pemetaan `normalize`:

| Sumber | Hasil |
|---|---|
| `DomainError` | Apa adanya |
| `ZodError` | `422 VALIDATION_FAILED`, `details` dari `issues` (`path.join('.')`, kode Zod dipetakan ke `required`, `too_small`, `too_big`, `invalid_format`, `invalid_enum`, `unrecognized_key`) |
| `ThrottlerException` | `429 RATE_LIMITED`, `retryAfter` dari TTL tersisa |
| `NotFoundException` rute tidak ada | `404 NOT_FOUND` |
| Galat Postgres `23505` | Lewat `pg-error-map` menurut nama constraint (tabel di bawah) |
| Galat Postgres `23514` | Menurut nama constraint (tabel di bawah). Tidak dikenal: `500` |
| Galat Postgres `40P01` / `40001` | Sudah di-*retry* oleh `withTx`. Bila tetap gagal: `500 INTERNAL_ERROR` |
| Lainnya | `500 INTERNAL_ERROR`, pesan generik, tanpa detail internal |

| Constraint | Kode |
|---|---|
| `uq_students_email`, `uq_organizations_email`, `uq_admins_email` | `409 EMAIL_TAKEN` (detail `email`) |
| `uq_registration` | `409 ALREADY_REGISTERED` |
| `uq_orgver_one_pending` | `409 VERIFICATION_ALREADY_PENDING` |
| `chk_quota` | `409 QUOTA_FULL` (pengaman terakhir, jalur normal sudah dicegah kunci) |
| `chk_complete` | `422 EVENT_INCOMPLETE` |
| `chk_dates` | `422 DEADLINE_AFTER_EVENT` |
| `trg_events_lock_selection` | `409 FIELD_LOCKED` |
| `chk_draft_delete` | `409 EVENT_NOT_DELETABLE` |

Constraint di database adalah **pagar kedua**. API tetap memeriksa lebih dulu agar pesan galat tepat, dan constraint mencegah data rusak bila ada celah.

### 4.2. Pembungkus transaksi

```ts
// common/db/with-tx.ts
export async function withTx<T>(db: Db, fn: (tx: Tx) => Promise<T>, afterCommit: AfterCommit[] = []): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try { const out = await db.transaction(fn); await runAfterCommit(afterCommit); return out; }
    catch (e) {
      if (attempt < 2 && isRetryable(e)) { await sleep(25 * 2 ** attempt + jitter()); continue; }   // 40P01, 40001
      throw e;
    }
  }
}
```
`afterCommit` adalah daftar fungsi (kirim ke antrean) yang hanya dijalankan setelah `db.transaction` berhasil. Hal ini menjaga aturan "email setelah commit". Kegagalan antrean dicatat dan tidak menggagalkan respons (Bagian 8.3).

---

## 5. Autentikasi dan otorisasi

### 5.1. Token dan cookie

| Hal | Publik (mahasiswa, penyelenggara) | Admin |
|---|---|---|
| Cookie | `__Host-rt_session` | `__Host-rt_admin` |
| Atribut | `HttpOnly; Secure; SameSite=Lax; Path=/`, tanpa `Domain` | sama |
| Masa berlaku | 7 hari | 8 jam |
| Algoritma | HS256 (`@nestjs/jwt`) | HS256 |
| Rahasia | `JWT_SECRET_PUBLIC` | `JWT_SECRET_ADMIN` (berbeda) |
| Klaim | `sub`, `account_type` (`STUDENT` atau `ORGANIZER`), `role`, `iat`, `exp`, `iss = ruang-tumbuh`, `aud = web` | `account_type = ADMIN`, `role = SUPER_ADMIN`, `aud = admin` |

Dua rahasia dan dua `aud` memastikan token publik tidak pernah sah sebagai token admin, walau cookie salah kirim. Tanpa refresh token (D-13). Di pengembangan lokal tanpa HTTPS, awalan `__Host-` tidak dapat dipasang. Nama cookie dibaca dari `COOKIE_NAME_PUBLIC` dan `COOKIE_NAME_ADMIN` (produksi: nilai berawalan `__Host-`), dan **Frontend memakai variabel yang sama** di `middleware.ts`.

### 5.2. `JwtAuthGuard`

```ts
async canActivate(ctx) {
  const req = ctx.switchToHttp().getRequest();
  const isAdminHost = req.hostname === this.cfg.adminHost;
  const token = req.cookies[isAdminHost ? cfg.cookieAdmin : cfg.cookiePublic];
  if (!token) throw new DomainError('UNAUTHENTICATED', 401);
  const claims = await this.jwt.verifyAsync(token, { secret: isAdminHost ? cfg.secretAdmin : cfg.secretPublic, audience: isAdminHost ? 'admin' : 'web', issuer: 'ruang-tumbuh' })
    .catch(() => { throw new DomainError('UNAUTHENTICATED', 401); });
  const account = await this.loader.load(claims.account_type, claims.sub);       // baca DB tiap request
  if (!account) throw new DomainError('UNAUTHENTICATED', 401);                    // tidak ada atau deleted_at
  if (account.passwordChangedAt && claims.iat * 1000 < account.passwordChangedAt.getTime())
    throw new DomainError('UNAUTHENTICATED', 401);                                // sesi dicabut (D-13)
  req.account = account;                                                          // { id, accountType, role, email, displayName, emailVerified, verificationStatus?, hasSubmission? }
  return true;
}
```

`AccountLoader.load` memilih tabel menurut `account_type` dan, khusus organisasi, ikut mengambil `verification_status` dan `EXISTS(organization_verifications)` dalam satu query. Hasilnya dipakai ulang oleh `GET /auth/me` dan guard, sehingga satu request terproteksi hanya satu pembacaan akun. Beban 500 koneksi bertumpu pada pembacaan PK ini lewat PgBouncer. Bila k6 menunjukkan ini menjadi hambatan, tambahkan cache Redis TTL 15 detik dengan pembatalan eksplisit saat `password_changed_at`, `verification_status`, atau `email_verified_at` berubah (opsi, tidak di MVP).

Catatan `iat`: JWT menyimpan detik, `password_changed_at` milidetik. Token dibuat dalam detik yang sama dengan penggantian kata sandi (A-10, cookie baru) tetap sah karena `iat` penerbitan ulang ≥ waktu ganti setelah dibulatkan. Implementasi menyetel `iat` sebagai `Math.ceil(passwordChangedAt / 1000)` pada penerbitan ulang agar uji batas ini lolos.

### 5.3. Guard dan urutan

Urutan global: `HostGuard` → `ThrottlerGuard` → `OriginGuard` → `JwtAuthGuard` → `RolesGuard` → `EmailVerifiedGuard` → `VerifiedOrganizerGuard`. Rute publik memakai `@Public()` (melewati guard JWT dan seterusnya).

| Guard | Tugas | Kode galat |
|---|---|---|
| `HostGuard` | Host admin hanya melayani `/admin/*` dan `/health`. Host publik tidak melayani `/admin/*`. Selebihnya `404` (3.5 nomor 7) | `NOT_FOUND` |
| `OriginGuard` | Method selain GET/HEAD/OPTIONS: header `Origin` harus ada di allowlist (`WEB_ORIGIN`, `ADMIN_ORIGIN`). Tanpa `Origin` ditolak untuk request ber-cookie | `FORBIDDEN` |
| `JwtAuthGuard` | Bagian 5.2 | `UNAUTHENTICATED` |
| `RolesGuard` | `@Roles('STUDENT' \| 'ORGANIZER' \| 'SUPER_ADMIN')` dicocokkan dengan `account.role` dari **tabel asal**, bukan klaim yang bisa usang | `FORBIDDEN` |
| `EmailVerifiedGuard` | `account.emailVerified` | `EMAIL_NOT_VERIFIED` |
| `VerifiedOrganizerGuard` | `account.verificationStatus === 'APPROVED'` dari DB (bukan JWT) | `ORGANIZER_NOT_APPROVED` |

Matriks guard per kelompok endpoint:

| Endpoint | Guard setelah `HostGuard`/`Origin`/Throttle |
|---|---|
| A-01 sampai A-05, A-08, A-09, A-11, A-12, A-35, A-36, A-43 | `@Public()` |
| A-06 | `@Public()` (idempotent, tanpa cookie pun `204`) |
| A-07, A-10 | `JwtAuthGuard` + `@Roles('STUDENT','ORGANIZER')` |
| A-13, A-14, A-16, A-17, A-18 | `JwtAuthGuard` + `@Roles('STUDENT')` |
| A-15 | + `EmailVerifiedGuard` |
| A-19, A-20 | `JwtAuthGuard` + `@Roles('ORGANIZER')` |
| A-21 | + `EmailVerifiedGuard` |
| A-22 | + `EmailVerifiedGuard`. `purpose = POSTER` memanggil `assertApproved(account)` di service (bergantung isi permintaan) |
| A-23 sampai A-34 | `JwtAuthGuard` + `@Roles('ORGANIZER')` + `VerifiedOrganizerGuard`, kepemilikan di service |
| A-37 sampai A-42 | `JwtAuthGuard` (cookie admin) + `@Roles('SUPER_ADMIN')` |

### 5.4. Kata sandi dan login

- **Argon2id** (`argon2`): `memoryCost 19456` KiB (19 MiB), `timeCost 2`, `parallelism 1` (minimum OWASP, dapat dinaikkan setelah diukur di server produksi). Kebijakan: 8 sampai 128 karakter, huruf besar, angka, karakter khusus (F-05, `passwordPolicy` dari shared). Kata sandi baru tidak boleh sama dengan yang lama.
- **Login (A-05)** tidak membedakan hasil secara waktu: email dicari di `students` dan `organizations` **paralel**, lalu `argon2.verify` selalu dijalankan, memakai hash tiruan bila akun tidak ada.

```ts
async login(email: string, password: string, ip: string) {
  await this.throttle.assertNotLocked(email, ip);                        // 5/10 menit per email, 20/10 menit per IP (gagal saja)
  const [s, o] = await Promise.all([this.findStudent(email), this.findOrganization(email)]);
  const acc = s ?? o;                                                    // keunikan lintas tabel menjamin paling banyak satu
  const ok = await argon2.verify(acc?.passwordHash ?? DUMMY_HASH, password);
  if (!acc || !ok) { await this.throttle.recordFailure(email, ip); throw new DomainError('INVALID_CREDENTIALS', 401); }
  await this.throttle.reset(email);
  return this.session.issue(acc);                                        // token + Set-Cookie, mengembalikan Account
}
```

- Penghitung gagal berada di Redis (`login:fail:email:<hash>`, `login:fail:ip:<ip>`, TTL 10 menit), bukan di decorator `@Throttle`, karena yang dihitung hanya percobaan **gagal**. Kunci email di-hash (tidak menyimpan alamat mentah di Redis). Terkunci: `429 RATE_LIMITED` dengan `Retry-After`. Admin: 5 gagal per 15 menit per email dan 10 per IP.
- Token reset dan verifikasi email: 32 byte acak (`randomBytes(32).toString('base64url')`, 43 karakter), yang disimpan hanya `sha256` heksadesimal. Berlaku 24 jam (verifikasi) dan 1 jam (reset), sekali pakai (`used_at`), token baru membatalkan token lama (`used_at = now()` pada token aktif akun itu). Pencarian token dengan `token_hash` (konstan waktu karena pencarian indeks atas hash).
- A-09 dan A-10 mengisi `password_changed_at = now()`. A-10 menerbitkan cookie baru dengan `iat` sesuai catatan Bagian 5.2.
- Seed admin (`seed-admin.ts`): email dan kata sandi dari variabel lingkungan, menolak kata sandi di bawah kebijakan, tidak ada nilai bawaan, idempoten (tidak menimpa admin yang ada).

### 5.5. Anti-enumerasi

| Endpoint | Perilaku |
|---|---|
| A-04, A-08 | Selalu `202` dengan pesan sama. Pekerjaan (cari akun, buat token, antrekan email) dilakukan **setelah** respons dikirim (`setImmediate`/antrean) agar waktu respons seragam |
| A-05 | `INVALID_CREDENTIALS` generik, waktu seragam (hash tiruan) |
| A-01, A-02 | `EMAIL_TAKEN` eksplisit (kebutuhan UI P-03), dibatasi 5 per jam per IP. Risiko diterima, dicatat di `security.md` |

---

## 6. Alur bisnis per modul

Pseudokode memakai Drizzle. `tx` adalah transaksi dari `withTx` (Bagian 4.2). Setiap alur mencantumkan **urutan evaluasi galat**, karena itu yang menentukan kode yang diterima klien saat beberapa syarat gagal bersamaan.

### 6.1. `auth`: sign up (A-01, A-02), verifikasi email (A-03, A-04), reset (A-08, A-09), ubah kata sandi (A-10)

**Sign up** (Tech Stack 3.2 diperbarui: tanpa baris `organization_verifications`):

```ts
async signupStudent(input: SignupStudentInput) {
  const email = input.email.trim().toLowerCase();
  const hash = await argon2.hash(input.password, ARGON_OPTS);                 // di luar transaksi (mahal)
  const { id } = await withTx(this.db, async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${email}))`);
    if (await this.emailExistsAnywhere(tx, email)) throw new DomainError('EMAIL_TAKEN', 409, 'Email sudah terdaftar.', [{ field: 'email', code: 'EMAIL_TAKEN' }]);
    const [row] = await tx.insert(students).values({ email, passwordHash: hash, fullName: input.fullName, nim: input.nim ?? null }).returning({ id: students.id });
    return row;
  });
  await this.tokens.issueEmailVerification('STUDENT', id, email);              // insert token + antrekan email, setelah commit
  return { email, accountType: 'STUDENT', emailVerificationSent: true };
}
```

- `emailExistsAnywhere` memeriksa `lower(email)` di `students`, `organizations`, `admins`. Advisory lock mencegah dua sign up bersamaan dengan email sama (uji: 20 sign up paralel, tepat satu berhasil). Unique index per tabel tetap pagar terakhir, tetapi tidak menutup lintas tabel, jadi lock tidak boleh dihilangkan.
- `signupOrganizer`: tambah `validateOrganizationEmailDomain(email)` **sebelum** transaksi (D-17): domain berakhiran `ac.id` lolos otomatis. Domain di daftar blokir (`email-domains.ts`: gmail, yahoo, outlook, hotmail, icloud, proton, dan sejenisnya) ditolak `422 EMAIL_DOMAIN_NOT_ALLOWED`. Domain lain lolos ke verifikasi manual. Insert hanya ke `organizations` (`verification_status` default `PENDING`).
- Hashing dilakukan **sebelum** membuka transaksi agar kunci advisory tidak ditahan selama hashing.

**Verifikasi email (A-03)**: cari `token_hash = sha256(token)`, `used_at IS NULL`, `expires_at > now()`. Dalam satu transaksi: `used_at = now()` dan `email_verified_at = coalesce(email_verified_at, now())` pada tabel sesuai `account_type`. Token tidak ditemukan, kedaluwarsa, atau terpakai: `400 TOKEN_INVALID_OR_EXPIRED` (tidak dibedakan). Hanya verifikasi dari akun yang `deleted_at IS NULL`.

**Kirim ulang (A-04) dan lupa kata sandi (A-08)**: respons `202` segera, pekerjaan sesudahnya (cari akun, batalkan token aktif, buat token baru, antrekan email). Untuk A-04 hanya bila `email_verified_at IS NULL`. Untuk A-08 hanya `students` dan `organizations`. Jeda 60 detik per email (A-04) lewat kunci Redis `resend:<hash(email)>` dengan `SET NX EX 60`. Bila sudah ada, `429` dengan `Retry-After` sisa TTL.

**Reset kata sandi (A-09)**:

```ts
await withTx(this.db, async (tx) => {
  const t = await this.tokens.consume(tx, 'password_reset_tokens', token);     // UPDATE ... SET used_at = now() WHERE hash = $1 AND used_at IS NULL AND expires_at > now() RETURNING account_type, account_id
  if (!t) throw new DomainError('TOKEN_INVALID_OR_EXPIRED', 400);
  await this.passwords.assertPolicy(newPassword);
  await this.setPassword(tx, t.accountType, t.accountId, await argon2.hash(newPassword, ARGON_OPTS)); // password_hash, password_changed_at = now()
});
// afterCommit: email 'password-changed'
```

`consume` memakai satu `UPDATE ... RETURNING` agar dua permintaan bersamaan dengan token sama tidak keduanya lolos.

**Ubah kata sandi (A-10)**: verifikasi `currentPassword` dengan `argon2.verify` (galat: `422` detail `CURRENT_PASSWORD_INCORRECT` pada field `currentPassword`, dihitung ke batas 5 per 10 menit per akun), tolak bila sama dengan yang lama, isi `password_changed_at`, terbitkan cookie baru.

### 6.2. `registrations` (mahasiswa): daftar (A-15), batal (A-18)

**A-15 `register`**. Urutan evaluasi galat (final, menggantikan urutan langkah di kontrak 3.8 A-15):

1. Guard: `EMAIL_NOT_VERIFIED`.
2. Acara tidak ada, terhapus, atau `DRAFT`: `404 NOT_FOUND`. `CANCELLED`: `409 EVENT_CANCELLED`.
3. `now >= registration_deadline`: `409 REGISTRATION_CLOSED`.
4. Pendaftaran yang ada: `PENDING`, `REGISTERED`, `ATTENDED` memberi `409 ALREADY_REGISTERED`. `REJECTED` memberi `409 REGISTRATION_REJECTED`.
5. `current_registered >= max_quota`: `409 QUOTA_FULL` (berlaku juga untuk acara seleksi, D-15).
6. Validasi `dynamicFormResponses` terhadap skema acara: `422` detail `ANSWER_INVALID` per field.
7. Tulis.

```ts
async register(studentId: string, eventId: string, input: RegisterInput) {
  const after: AfterCommit[] = [];
  const result = await withTx(this.db, async (tx) => {
    const [event] = await tx.select().from(events).where(and(eq(events.id, eventId), notDeleted(events))).for('update');   // KUNCI 1
    if (!event || event.status === 'DRAFT') throw new DomainError('NOT_FOUND', 404);
    if (event.status === 'CANCELLED') throw new DomainError('EVENT_CANCELLED', 409);
    const now = new Date();
    if (now >= event.registrationDeadline!) throw new DomainError('REGISTRATION_CLOSED', 409);

    const [existing] = await tx.select().from(eventRegistrations)
      .where(and(eq(eventRegistrations.eventId, eventId), eq(eventRegistrations.studentId, studentId))).for('update');       // KUNCI 2
    if (existing && ['PENDING', 'REGISTERED', 'ATTENDED'].includes(existing.status)) throw new DomainError('ALREADY_REGISTERED', 409);
    if (existing?.status === 'REJECTED') throw new DomainError('REGISTRATION_REJECTED', 409);

    if (event.currentRegistered >= event.maxQuota!) throw new DomainError('QUOTA_FULL', 409);

    const responses = parseResponses(event.dynamicFormSchema, input.dynamicFormResponses);   // buildResponsesSchema(...); ZodError -> 422 ANSWER_INVALID
    const status = event.requiresSelection ? 'PENDING' : 'REGISTERED';
    const fresh = { status, dynamicFormResponses: responses, registrationDate: now, cancelledAt: null, decisionNote: null, decidedAt: null } as const;

    const [reg] = existing   // existing.status === 'CANCELLED': pulihkan baris yang sama
      ? await tx.update(eventRegistrations).set(fresh).where(eq(eventRegistrations.id, existing.id)).returning()
      : await tx.insert(eventRegistrations).values({ eventId, studentId, ...fresh }).returning();   // unique violation -> ALREADY_REGISTERED

    if (status === 'REGISTERED')
      await tx.update(events).set({ currentRegistered: sql`${events.currentRegistered} + 1` }).where(eq(events.id, eventId));

    after.push(() => this.mail.registrationSubmittedOrConfirmed(reg.id, status));
    return reg;
  }, after);
  return this.presenter.studentRegistration(result);
}
```

Catatan:
- Kunci 2 (`FOR UPDATE` pada baris pendaftaran) di bawah kunci acara aman: pesaing yang mengambil kunci acara menunggu, jadi tidak ada urutan terbalik.
- Pendaftaran dengan seleksi (`PENDING`) tidak mengubah `current_registered` (3.4: `PENDING` tidak memakai kuota).
- `current_registered + 1` dilakukan dengan ekspresi SQL (bukan baca-tambah-tulis di aplikasi). CHECK `chk_quota` adalah pagar terakhir.

**A-18 `cancelRegistration`**: pendaftaran dibaca tanpa kunci hanya untuk mengetahui `event_id` (dan memeriksa `student_id`), lalu urutan kunci tetap: acara dulu, baru pendaftaran.

```ts
const [probe] = await tx.select({ eventId: eventRegistrations.eventId }).from(eventRegistrations)
  .where(and(eq(eventRegistrations.id, id), eq(eventRegistrations.studentId, studentId)));
if (!probe) throw new DomainError('NOT_FOUND', 404);                       // milik orang lain = tidak ditemukan (D-14)
const [event] = await tx.select().from(events).where(eq(events.id, probe.eventId)).for('update');   // KUNCI 1
const [reg] = await tx.select().from(eventRegistrations).where(eq(eventRegistrations.id, id)).for('update');   // KUNCI 2 + baca ulang
const cancellable = ['PENDING', 'REGISTERED'].includes(reg.status) && event.status === 'PUBLISHED' && now < event.eventDate!;
if (!cancellable) throw new DomainError('REGISTRATION_NOT_CANCELLABLE', 409);
await tx.update(eventRegistrations).set({ status: 'CANCELLED', cancelledAt: now }).where(eq(eventRegistrations.id, id));
if (reg.status === 'REGISTERED') await tx.update(events).set({ currentRegistered: sql`${events.currentRegistered} - 1` }).where(eq(events.id, event.id));
```
Email konfirmasi pembatalan (`registration-cancelled`) setelah commit.

**A-16, A-17**: hanya baca, selalu difilter `student_id = akun`. A-17 menyusun `ticket` (kontrak): `available` hanya bila `status IN ('REGISTERED','ATTENDED')` dan acara bukan `CANCELLED`, `code = 'RT-' + id.replaceAll('-', '').slice(0, 12).toUpperCase()`.

### 6.3. `registrations` (penyelenggara): daftar (A-31), seleksi (A-32, A-33)

**Kepemilikan**: semua query dimulai dari `events WHERE id = $1 AND organizer_id = $account AND deleted_at IS NULL`. Hasil kosong: `404`. Registrasi diambil dengan `event_id` yang sama, jadi `registrationId` dari acara lain juga `404`.

**A-32 Terima**. Urutan galat: `404` → `EVENT_CANCELLED` → `EVENT_ENDED` → `SELECTION_NOT_ENABLED` → `REGISTRATION_NOT_PENDING` → `QUOTA_FULL`.

```ts
await withTx(this.db, async (tx) => {
  const [event] = await tx.select().from(events)
    .where(and(eq(events.id, eventId), eq(events.organizerId, orgId), notDeleted(events))).for('update');        // KUNCI 1
  if (!event || event.status === 'DRAFT') throw new DomainError('NOT_FOUND', 404);
  if (event.status === 'CANCELLED') throw new DomainError('EVENT_CANCELLED', 409);
  if (now >= event.eventDate!) throw new DomainError('EVENT_ENDED', 409);
  if (!event.requiresSelection) throw new DomainError('SELECTION_NOT_ENABLED', 409);
  const [reg] = await tx.select().from(eventRegistrations)
    .where(and(eq(eventRegistrations.id, regId), eq(eventRegistrations.eventId, eventId))).for('update');        // KUNCI 2
  if (!reg) throw new DomainError('NOT_FOUND', 404);
  if (reg.status !== 'PENDING') throw new DomainError('REGISTRATION_NOT_PENDING', 409);
  if (event.currentRegistered >= event.maxQuota!) throw new DomainError('QUOTA_FULL', 409);
  await tx.update(eventRegistrations).set({ status: 'REGISTERED', decidedAt: now }).where(eq(eventRegistrations.id, regId));
  await tx.update(events).set({ currentRegistered: sql`${events.currentRegistered} + 1` }).where(eq(events.id, eventId));
}, after);                                                                                                       // after: email 'registration-accepted'
```
Terima boleh dilakukan setelah `registration_deadline` (RP-04). **A-33 Tolak** sama tanpa cek kuota dan tanpa perubahan `current_registered`: `PENDING` menjadi `REJECTED`, `decided_at = now()`, `decision_note = note ?? null`. Final (tidak ada jalur keluar dari `REJECTED`, dijaga A-15 langkah 4).

**A-31** membaca dengan `status` filter, mengurut `PENDING` dulu bila `status` kosong atau `PENDING` (`ORDER BY (status = 'PENDING') DESC, registration_date DESC`), `meta.counts` satu query `FILTER`, dan `meta.event` ringkas (termasuk `dynamicFormSchema`). Data mahasiswa yang diberikan: `fullName`, `email`, `nim` (kebutuhan presensi dan ekspor).

### 6.4. `events` (penyelenggara): buat, ubah, terbit, batal, hapus (A-25 sampai A-30)

**A-25 buat draf**: hanya `title` wajib. Validasi isi yang dikirim (`eventDraftSchema`): kategori enum, `location` ≤ 255, `description` melalui `sanitizeMarkdown` (Bagian 7.2) ≤ 10.000, `eventDate` di masa depan, `registrationDeadline ≤ eventDate` bila keduanya ada, `maxQuota` 1 sampai 100.000, `dynamicFormSchema` valid (maks 10, `field` unik, aturan jenis). `posterKey` diperiksa (Bagian 9.3). `VerifiedOrganizerGuard` mencegah organizer belum `APPROVED`. `organizer_id` selalu dari akun, tidak pernah dari body.

**A-27 ubah**: urutan evaluasi galat dan aturan menurut status (3.8 A-27):

```ts
await withTx(this.db, async (tx) => {
  const [event] = await tx.select().from(events).where(and(eq(events.id, id), eq(events.organizerId, orgId), notDeleted(events))).for('update');
  if (!event) throw new DomainError('NOT_FOUND', 404);
  if (event.status === 'CANCELLED' || (event.status === 'PUBLISHED' && now >= event.eventDate!)) throw new DomainError('EVENT_NOT_EDITABLE', 409);

  if (event.status === 'PUBLISHED') {
    if (has(patch, 'requiresSelection') && patch.requiresSelection !== event.requiresSelection) throw new DomainError('FIELD_LOCKED', 409);
    if (has(patch, 'maxQuota') && patch.maxQuota! < event.currentRegistered) throw new DomainError('QUOTA_BELOW_REGISTERED', 409);
    if (has(patch, 'dynamicFormSchema') && !isDeepEqual(patch.dynamicFormSchema, event.dynamicFormSchema)) {        // D-11 opsi A
      const [{ n }] = await tx.select({ n: count() }).from(eventRegistrations).where(eq(eventRegistrations.eventId, id));
      if (n > 0) throw new DomainError('FORM_LOCKED', 409);                                                           // baris berstatus apa pun
    }
  }
  const merged = { ...event, ...patch };                                           // validasi silang memakai nilai gabungan
  validateCrossFields(merged, patch, now);                                         // DEADLINE_AFTER_EVENT; DATE_IN_PAST hanya untuk field yang berubah
  if (event.status === 'PUBLISHED') assertComplete(merged);                        // EVENT_INCOMPLETE bila ada field wajib dikosongkan
  await this.uploads.assertPosterKey(orgId, patch.posterKey);                      // bila diubah
  await tx.update(events).set(toColumns(patch)).where(eq(events.id, id));
});
```
Kirim ulang skema form yang sama persis (`isDeepEqual`) bukan perubahan, sehingga tidak memicu `FORM_LOCKED`.

**A-28 terbit**: `DRAFT` saja (`409 EVENT_NOT_EDITABLE` selain itu). Kunci acara, validasi **semua** field wajib terisi (`EVENT_INCOMPLETE` per field), `eventDate` dan `registrationDeadline` di masa depan (`DATE_IN_PAST`), `DEADLINE_AFTER_EVENT`, skema form valid. Isi `status = 'PUBLISHED'`, `published_at = now()`. Setelah commit: naikkan versi cache katalog (Bagian 6.7).

**A-29 batal acara**: wajib `reason` (1 sampai 1.000 setelah `trim`, `422 NOTES_REQUIRED`). Hanya `PUBLISHED` dan belum `ENDED` (selain itu `409 EVENT_NOT_EDITABLE`).

```ts
const after: AfterCommit[] = []; let recipients: { registrationId: string }[] = [];
await withTx(this.db, async (tx) => {
  const [event] = await tx.select().from(events).where(ownedBy(id, orgId)).for('update');
  /* 404 / EVENT_NOT_EDITABLE ... */
  await tx.update(events).set({ status: 'CANCELLED', cancellationReason: reason, cancelledAt: now }).where(eq(events.id, id));
  // baris pendaftaran dan current_registered TIDAK diubah
  after.push(async () => {
    recipients = await this.db.select({ registrationId: eventRegistrations.id }).from(eventRegistrations)
      .where(and(eq(eventRegistrations.eventId, id), inArray(eventRegistrations.status, ['PENDING', 'REGISTERED'])));
    await this.mail.eventCancelledBulk(id, recipients.map(r => r.registrationId));      // addBulk, jobId idempoten
  });
}, after);
return { event: await this.getOwned(id, orgId), notifiedCount: recipients.length };
```
`notifiedCount` = jumlah job yang berhasil diantrekan.

**A-30 hapus**: `DRAFT` saja. `UPDATE events SET deleted_at = now() WHERE id = $1 AND organizer_id = $2 AND status = 'DRAFT' AND deleted_at IS NULL`. Nol baris: bedakan `404` (tidak ada/bukan milik) dan `409 EVENT_NOT_DELETABLE` (bukan `DRAFT`) dengan satu `SELECT` pendahulu. `chk_draft_delete` adalah pagar terakhir.

**A-26, A-24, A-23**: sisi baca. `OrganizerEvent` memuat `posterUrl` (dari `posterKey` + `STORAGE_PUBLIC_BASE_URL`), `pendingCount`, `hasRegistrations`. Dasbor A-23 memakai query agregat di Bagian 3.4.

### 6.5. `events` (publik): A-11, A-12

- Katalog: query Bagian 3.4, hasil dilengkapi `displayStatus` lewat `deriveDisplayStatus`. `posterUrl` dari `posterKey`.
- Detail: hanya `PUBLISHED` dan `CANCELLED`, sisanya `404`. `description` dikembalikan apa adanya (Markdown yang sudah dibersihkan saat tulis). `cancellationReason` hanya bila `CANCELLED`. Tidak ada data pribadi.

### 6.6. `organizer-verification`: A-20, A-21 (organizer) dan A-38 sampai A-41 (admin)

**A-21 ajukan**. Urutan galat: guard (`EMAIL_NOT_VERIFIED`) → `VERIFICATION_ALREADY_PENDING` → `VERIFICATION_NOT_RESUBMITTABLE` → validasi berkas (`FILE_NOT_UPLOADED`, `FILE_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE`, `too_big`).

```ts
async submit(orgId: string, docs: SubmitDoc[]) {
  assert(docs.length >= 1 && docs.length <= 5);
  for (const d of docs) {
    if (!d.objectKey.startsWith(`legal-documents/${orgId}/`)) throw fieldError(`documents.${i}.objectKey`, 'FILE_NOT_UPLOADED');   // cegah IDOR antar organisasi
  }
  const verified = await this.storage.verifyUploads('legal-documents', docs);       // HEAD: ada, ukuran dan MIME cocok; GET Range 0-15: magic bytes cocok MIME
  return withTx(this.db, async (tx) => {
    const [org] = await tx.select().from(organizations).where(eq(organizations.id, orgId)).for('update');       // serialisasi pengajuan per organisasi
    const last = await latestVerification(tx, orgId);
    if (last?.status === 'PENDING') throw new DomainError('VERIFICATION_ALREADY_PENDING', 409);
    if (last && last.status !== 'NEED_MORE_DOCS') throw new DomainError('VERIFICATION_NOT_RESUBMITTABLE', 409);   // REJECTED, APPROVED
    const [v] = await tx.insert(organizationVerifications).values({ organizationId: orgId }).returning();
    await tx.insert(organizationVerificationDocuments).values(verified.map(d => ({ verificationId: v.id, documentKey: d.objectKey, originalFilename: d.originalFilename, mimeType: d.mimeType, sizeBytes: d.sizeBytes })));
    await tx.update(organizations).set({ verificationStatus: 'PENDING' }).where(eq(organizations.id, orgId));
    return v;
  });
}
```
Cek `HEAD` dilakukan di luar transaksi (panggilan jaringan), pengecekan status di dalam. `uq_orgver_one_pending` menjadi pagar jika dua permintaan lolos. `document_key` unik sehingga satu berkas tidak dapat dipakai dua pengajuan.

**A-20 baca**: `verificationState` lewat `deriveVerificationState`, `current` = pengajuan terbaru + berkas, `history` = sisanya (terbaru dulu), `canSubmit`, `limits` dari `constants/uploads.ts`. Tidak mengembalikan `document_key` maupun URL.

**A-38 antrean**: filter `status` (default `PENDING`), urut sesuai kontrak, `isOverdue` dan `overdueCount` memakai `overdueCutoff` (Bagian 3.4), `meta.counts` per status satu query. **A-39 detail**: pengajuan + organisasi (`emailDomain`, `domainAutoValidated = domain.endsWith('ac.id')` pada batas label) + `reviewedBy` + `history` pengajuan lain organisasi yang sama.

**A-40 pratinjau**: memeriksa `document.verification_id = :verificationId` (cegah IDOR antar pengajuan), lalu `storage.presignGet(documentKey, { expires: 120, contentType: mime, disposition: inline })`. Mencatat log keamanan (Bagian 12): `event=document_preview`, `adminId`, `verificationId`, `documentId`. Tidak menyimpan URL.

**A-41 keputusan**:

```ts
await withTx(this.db, async (tx) => {
  const [v] = await tx.select().from(organizationVerifications).where(eq(organizationVerifications.id, id)).for('update');
  if (!v) throw new DomainError('NOT_FOUND', 404);
  if (v.status !== 'PENDING') throw new DomainError('VERIFICATION_ALREADY_DECIDED', 409);               // diproses admin lain
  if (decision !== 'APPROVED' && !notes?.trim()) throw fieldError('notes', 'NOTES_REQUIRED');
  await tx.update(organizationVerifications).set({ status: decision, notes: notes?.trim() ?? null, reviewedBy: adminId, reviewedAt: now }).where(eq(organizationVerifications.id, id));
  await tx.update(organizations).set({ verificationStatus: decision }).where(eq(organizations.id, v.organizationId));
}, after);   // after: email 'verification-approved' | '-rejected' | '-need-more-docs'
```
Satu transaksi mengubah pengajuan **dan** `organizations.verification_status` (PDM Bagian 3 nomor 2). Tidak ada jalur membuka kembali keputusan di MVP.

### 6.7. Cache katalog (A-11)

| Lapisan | Aturan |
|---|---|
| Redis | Kunci `catalog:v<versi>:p<page>:s<size>`, TTL **15 detik**. `versi` adalah penghitung Redis `catalog:version` yang di-`INCR` saat acara **terbit, berubah (A-27 pada acara terbit), batal, atau hapus**. Pendaftaran **tidak** menaikkan versi, supaya jalur *war tiket* tidak membuang cache. Akibatnya `currentRegistered` di katalog dapat basi sampai 15 detik. Kuota sebenarnya diputuskan di transaksi A-15 |
| HTTP | `ETag` dari hash isi, `Cache-Control` sesuai Bagian 4. Proxy dan ISR di web (60 detik) menjadi lapisan berikutnya |
| Gagal Redis | Lewati cache, baca dari DB (tidak menggagalkan permintaan) |

### 6.8. `students` dan `organizations`

- **A-13/A-14**: profil dari akun saat ini. `PATCH` hanya `fullName` (1 sampai 255, tidak kosong) dan `nim` (`null`/kosong = hapus, ≤ 50). `email` ditolak `unrecognized_key`.
- **A-19**: profil organisasi, `approvedAt` = `reviewed_at` pengajuan `APPROVED` terakhir atau `null`.
- **A-42 analitik**: Bagian 3.4. `totals.pendingVerifications` = `count(*) WHERE status = 'PENDING'`. Hasil di-cache Redis 60 detik per nilai `days`.

---

## 7. Validasi dan sanitasi

### 7.1. Skema bersama

`nestjs-zod` memakai skema dari `packages/shared/src/schemas` (daftar di `FRONTEND` 8.1). Satu skema per permintaan, `strict`. Parameter jalur (`:eventId`, dll.) divalidasi sebagai UUID (`z.string().uuid()`), nilai bukan UUID: `404 NOT_FOUND` (bukan `422`, agar tidak membocorkan pola ID).

| Permintaan | Aturan inti |
|---|---|
| Email | format valid, ≤ 255, `trim` dan huruf kecil |
| Kata sandi | 8 sampai 128, huruf besar, angka, karakter khusus |
| `title` | 1 sampai 255 setelah `trim` |
| `category` | enum 4 nilai |
| `maxQuota` | bilangan bulat 1 sampai 100.000 |
| `dynamicFormSchema` | maks 10, `field` unik `^[a-z][a-z0-9_]{0,39}$`, `label` 1 sampai 120, `dropdown` 2 sampai 20 opsi unik 1 sampai 80 |
| `dynamicFormResponses` | `buildResponsesSchema(event.dynamicFormSchema)`, kunci asing ditolak |
| Catatan keputusan, alasan batal | `trim`, panjang sesuai kontrak |
| `pageSize` | batas per endpoint (12/24, 20/50) |

### 7.2. Sanitasi Markdown (D-12)

`description` disimpan sebagai Markdown, **tanpa HTML mentah**. `sanitizeMarkdown(src)` di `common/sanitize/markdown.ts`:

1. Normalisasi newline, batasi 10.000 karakter.
2. Buang komentar HTML, tag HTML (`<[^>]+>` bila diawali huruf atau `/`), dan blok `<script|style|iframe|object|embed>` beserta isinya, **sebelum** dan **sesudah** dekode entitas (cegah `&lt;script&gt;` yang didekode kemudian).
3. Ganti tujuan tautan dan gambar Markdown, juga *reference definition* (`[x]: url`), yang skemanya bukan `http`, `https`, atau `mailto` (termasuk `javascript:`, `data:`, `vbscript:`, dengan spasi, huruf besar, atau karakter kontrol disisipkan) dengan `#`.
4. Gambar Markdown dari host luar tetap diizinkan sebagai tautan teks (Frontend tidak merender `<img>` dari Markdown pengguna, dan CSP mencegah pemuatan sumber luar).

Ini lapisan pertama. Frontend memakai `rehype-sanitize` tanpa `rehype-raw` sebagai lapisan kedua. Uji: korpus payload XSS (OWASP cheat sheet) harus keluar tanpa tag atau skema berbahaya, dan Markdown wajar (daftar, tebal, tautan https, tabel) tidak berubah.

---

## 8. Email dan antrean

### 8.1. Antrean

| Hal | Keputusan |
|---|---|
| Pustaka | BullMQ di Redis. Antrean `email` (prioritas tinggi: verifikasi dan reset, normal: lainnya) |
| Proses | `worker.ts`, `concurrency` 10, terpisah dari HTTP |
| Retry | 5 percobaan, *backoff* eksponensial mulai 10 detik. Gagal akhir: tetap di set `failed` (retensi 7 hari) dan dilaporkan ke Sentry |
| Idempotensi | `jobId` deterministik: `verify:<accountId>:<tokenHash8>`, `reset:<accountId>:<tokenHash8>`, `reg:<registrationId>:<jenis>:<updatedAtEpoch>`, `event-cancelled:<eventId>:<registrationId>`, `verification:<verificationId>:<hasil>`. Job dengan `jobId` sama tidak ditambah dua kali |
| Isi job | Hanya ID dan jenis. Data (penerima, nama acara) **dibaca saat diproses**, agar tidak menyimpan data pribadi di Redis lebih lama dari perlu dan agar email memakai data terbaru |
| Penerima | Alamat email diambil dari tabel akun saat diproses. Akun `deleted_at` dilewati |
| Pengirim | `EMAIL_FROM`, Resend (produksi) atau SMTP Nodemailer (dev, tangkap dengan Mailpit) |

### 8.2. Template (`packages/email-templates`, React Email, bahasa Indonesia)

12 template menurut 3.8.6: `verify-email`, `reset-password`, `password-changed`, `registration-confirmed`, `registration-submitted`, `registration-accepted`, `registration-rejected`, `registration-cancelled`, `event-cancelled`, `verification-approved`, `verification-rejected`, `verification-need-more-docs`. Tautan dibangun dari `WEB_URL` (dan `WEB_URL/organizer/verification` untuk perlu dokumen tambahan). Tautan token memakai path `/verify-email?token=` dan `/reset-password?token=` (sesuai P-05 dan P-07). Setiap email memuat nama acara atau organisasi, tidak memuat kata sandi atau token selain tautan yang dimaksud. Teks catatan admin dan alasan pembatalan ditampilkan sebagai teks polos (di-escape), bukan Markdown.

### 8.3. Produser dan kegagalan

`EmailProducer` hanya menyusun nama dan `jobId` lalu `queue.add`. Dipanggil dari `afterCommit`. Jika Redis tidak tersedia saat mengantrekan, kesalahan **dicatat dan tidak menggagalkan respons** (transaksi bisnis sudah commit). Email yang hilang untuk verifikasi dan reset dapat dipulihkan pengguna lewat kirim ulang. **Risiko diterima:** email pembatalan acara (`event-cancelled`) dan hasil verifikasi dapat hilang bila proses mati antara commit dan antre. Mitigasi MVP: log `email_enqueue_failed` dengan ID (dapat dikirim ulang manual lewat skrip). Peningkatan ke tabel *outbox* ada di Bagian 16.1 nomor 4.

### 8.4. Job terjadwal (repeatable, di `worker.ts`)

| Job | Jadwal | Tugas |
|---|---|---|
| `purge-tokens` | harian | Hapus token verifikasi dan reset yang `expires_at` lewat 7 hari atau `used_at` lewat 7 hari |
| `purge-orphan-uploads` | harian | Daftar objek di `posters/` dan `legal-documents/` lebih tua dari 24 jam yang tidak terhubung ke `events.poster_key` atau `organization_verification_documents.document_key`, lalu hapus |
| `reconcile-quota` | harian | Bandingkan `events.current_registered` dengan `count(*) WHERE status IN ('REGISTERED','ATTENDED')`. Selisih **hanya dilaporkan** (log dan Sentry), tidak diperbaiki otomatis |

Poster acara yang diganti atau acara draf yang dihapus ikut terjaring `purge-orphan-uploads`.

---

## 9. Storage dan unggah

### 9.1. Bucket dan key

| Prefix | Akses | Bentuk key |
|---|---|---|
| `posters/` | publik atau lewat CDN (`STORAGE_PUBLIC_BASE_URL`) | `posters/<organizationId>/<uuid>.<ext>` |
| `legal-documents/` | **privat**, hanya presigned GET untuk admin | `legal-documents/<organizationId>/<uuid>.<ext>` |

Nama berkas asli tidak masuk key (UUID acak), disimpan terpisah di `original_filename`. Ekstensi diturunkan dari MIME yang lolos daftar putih, bukan dari nama berkas.

### 9.2. Presign (A-22)

```ts
async presign(account: OrgAccount, input: { purpose; filename; mimeType; sizeBytes }) {
  const rule = UPLOAD_RULES[input.purpose];                    // POSTER: image/jpeg, image/png, image/webp, 2 MB (D-16)
                                                               // VERIFICATION_DOCUMENT: application/pdf, image/png, image/jpeg, 5 MB
  if (!rule.mime.includes(input.mimeType)) throw fieldError('mimeType', 'FILE_TYPE_NOT_ALLOWED');
  if (input.sizeBytes > rule.maxBytes || input.sizeBytes <= 0) throw fieldError('sizeBytes', 'FILE_TOO_LARGE');
  if (input.purpose === 'POSTER') assertApproved(account);
  const key = `${rule.prefix}/${account.id}/${randomUUID()}.${extFor(input.mimeType)}`;
  const uploadUrl = await getSignedUrl(this.s3, new PutObjectCommand({ Bucket: rule.bucket, Key: key, ContentType: input.mimeType, ContentLength: input.sizeBytes }), { expiresIn: 300 });
  return { objectKey: key, uploadUrl, method: 'PUT', headers: { 'Content-Type': input.mimeType }, expiresAt: addSeconds(new Date(), 300) };
}
```

`ContentType` dan `ContentLength` ikut ditandatangani, sehingga unggahan harus memakai tipe dan ukuran **persis** yang dinyatakan (presigned `PUT` tidak mendukung rentang ukuran seperti kebijakan `POST`, jadi kontrak 3.8 A-22 disesuaikan: ukuran ditandatangani persis). Bucket mengizinkan CORS `PUT` dari origin web. Browser mengirim `Content-Length` otomatis, Frontend hanya mengatur `Content-Type`.

### 9.3. Verifikasi setelah unggah

Klien tidak dipercaya. `StorageService.verifyUploads` dipakai saat objek dirujuk (A-21 untuk berkas verifikasi, A-25/A-27 untuk poster):

1. Key berawalan folder organisasi pemanggil dan prefix yang benar. Salah: `422 FILE_NOT_UPLOADED`.
2. `HEAD`: objek ada, `ContentLength` ≤ batas dan sama dengan yang dinyatakan, `ContentType` sama dengan MIME. Selain itu `FILE_NOT_UPLOADED` atau `FILE_TOO_LARGE`/`FILE_TYPE_NOT_ALLOWED`.
3. `GET` dengan `Range: bytes=0-15`: *magic bytes* cocok dengan MIME (`%PDF-`, `\x89PNG`, `\xFF\xD8\xFF`, `RIFF....WEBP`). Tidak cocok: hapus objek, `FILE_TYPE_NOT_ALLOWED`.

Pratinjau admin (A-40) menyetel `ResponseContentType` dari MIME di DB dan `ResponseContentDisposition: inline; filename="..."` dengan nama yang sudah dibersihkan dari karakter kontrol. `X-Content-Type-Options: nosniff` diatur di bucket atau proxy.

---

## 10. Pembatasan laju

`@nestjs/throttler` dengan penyimpanan Redis (paket penyimpan Redis untuk throttler) menangani batas umum per akun dan per IP. Endpoint yang butuh perilaku khusus memakai layanan sendiri:

| Endpoint | Mekanisme |
|---|---|
| A-05 login, A-35 login admin | `LoginThrottleService` (hanya hitung **gagal**, kunci email ter-hash dan IP, reset saat sukses) |
| A-04 kirim ulang | `SET NX EX 60` per email (jeda) + throttler 5 per jam |
| A-01, A-02, A-08, A-03, A-09, A-10, A-15, A-22, A-34, A-40 | `@Throttle` dengan batas pada tabel 3.8.1, kunci akun (bila login) atau IP |
| Lainnya | Bawaan: 120 per menit per akun, 300 per menit per IP |

Alamat IP diambil dari `req.ip` dengan `trustProxy` yang dibatasi ke proxy kita (bukan header `X-Forwarded-For` mentah). Respons `429`: `Retry-After` (detik) dan `error.code = RATE_LIMITED`. Saat Redis tidak tersedia, pembatas gagal **terbuka** untuk endpoint umum (ketersediaan) tetapi **tertutup** untuk login (tolak dengan `503`), karena brute force lebih berbahaya daripada gangguan singkat.

---

## 11. Keamanan aplikasi (ringkasan, rinci di `security.md`)

| Risiko | Pengendalian di Backend |
|---|---|
| IDOR | Semua query acara, pendaftaran, pengajuan dimulai dari `organizer_id`/`student_id` akun. Tidak ada endpoint yang menerima `organizerId` atau `studentId` dari klien. Sumber daya orang lain `404` (D-14). Uji matriks IDOR otomatis di Bagian 14 |
| Eskalasi role | Role dari tabel asal akun. Body tidak pernah memuat role |
| Organizer belum terverifikasi | `VerifiedOrganizerGuard` membaca DB. Pagar kedua: `chk_complete` dan `events` hanya dapat dibuat lewat endpoint yang dijaga |
| Overselling | `FOR UPDATE` + `uq_registration` + `chk_quota` + job `reconcile-quota` |
| Brute force | Bagian 5.4 dan 10 |
| Injeksi | Drizzle terparameter. `sql` mentah hanya dengan parameter terikat (`${}`), ditinjau di kode review |
| XSS tersimpan | Sanitasi Markdown (Bagian 7.2), template email di-escape, JSON saja |
| Mass assignment | Skema Zod `strict`, pemetaan kolom eksplisit (`toColumns`), bukan `set(body)` |
| Kebocoran data | Respons memakai *presenter* eksplisit per objek kontrak (bukan mengembalikan baris DB). `password_hash`, `document_key`, `token_hash`, `deleted_at` tidak pernah ada di presenter |
| Header | `@fastify/helmet` (`Cache-Control` ditangani sendiri), HSTS di proxy |
| CSRF | `OriginGuard` + `SameSite=Lax` + satu *site* via proxy |
| Dokumen privat | Bucket privat, presigned GET 120 detik, log akses, verifikasi *magic bytes* |
| Rahasia | Variabel lingkungan divalidasi saat boot (aplikasi gagal start bila hilang atau terlalu lemah, `JWT_SECRET_*` ≥ 32 byte dan berbeda) |
| Rantai pasok | `pnpm audit` di CI, versi dikunci, paket baru ditinjau |

---

## 12. Logging, pemantauan, dan health

| Hal | Keputusan |
|---|---|
| Log | `pino` JSON. Field standar: `requestId`, `method`, `route`, `status`, `durationMs`, `accountId`, `accountType`. *Redaction*: `req.headers.cookie`, `req.headers.authorization`, `*.password`, `*.newPassword`, `*.currentPassword`, `*.token`. Alamat email di log disamarkan (`n***@gmail.com`) |
| Log keamanan | Event terstruktur dengan `event`: `login_failed`, `login_locked`, `rate_limited`, `password_changed`, `password_reset`, `document_preview`, `verification_decision`, `event_cancelled`, `origin_rejected`, `idor_blocked` (404 pada sumber daya yang ada tetapi bukan milik), `registrants_export`, `admin_login_success`, `admin_login_failed`. Dikirim ke tujuan log yang sama, dicari lewat `event`. Retensi mengikuti kebijakan di `security.md` |
| Sentry | Hanya `5xx` dan galat worker, dengan `requestId`. Tanpa isi body |
| Metrik | Durasi per rute, panjang antrean BullMQ, jumlah `QUOTA_FULL`, kedalaman pool DB (dapat diekspor Prometheus pada tahap lanjut) |
| `GET /health` (A-43) | `SELECT 1` dan `PING` Redis, masing-masing timeout 1 detik. Salah satu gagal: `503 SERVICE_UNAVAILABLE`. Respons `{ data: { status: 'ok' } }` tanpa versi atau detail |
| Graceful shutdown | `app.enableShutdownHooks()`: berhenti menerima koneksi, selesaikan permintaan berjalan, tutup pool DB dan Redis. Worker: `worker.close()` menunggu job berjalan |

---

## 13. Konfigurasi, migrasi, dan seed

### 13.1. `.env.example` (divalidasi Zod saat boot)

```
NODE_ENV=development
PORT=4000
LOG_LEVEL=info
WEB_URL=http://localhost:3000
WEB_ORIGIN=http://localhost:3000
ADMIN_ORIGIN=http://admin.localhost:3000
ADMIN_HOST=admin.localhost
TRUSTED_PROXIES=127.0.0.1

DATABASE_URL=postgres://...            # lewat PgBouncer di produksi
# Supabase dev/staging: migrasi lewat Session Pooler port 5432 dengan
# sslmode=verify-full&sslrootcert=<path>/certs/supabase-ca-2021.crt
# Runtime API boleh memakai Transaction Pooler port 6543 dan DB_POOL_MAX kecil.
DB_POOL_MAX=20
REDIS_URL=redis://localhost:6379

JWT_SECRET_PUBLIC=                     # >= 32 byte acak
JWT_SECRET_ADMIN=                      # >= 32 byte acak, BERBEDA dari publik
COOKIE_NAME_PUBLIC=rt_session          # produksi: __Host-rt_session
COOKIE_NAME_ADMIN=rt_admin             # produksi: __Host-rt_admin
SESSION_TTL_PUBLIC_DAYS=7
SESSION_TTL_ADMIN_HOURS=8

# Storage: MinIO di pengembangan, Cloudflare R2 di produksi (K-1)
S3_ENDPOINT= S3_REGION= S3_ACCESS_KEY_ID= S3_SECRET_ACCESS_KEY=
S3_BUCKET_POSTERS= S3_BUCKET_LEGAL=
STORAGE_PUBLIC_BASE_URL=
UPLOAD_URL_TTL_SECONDS=300

# Email: Mailpit di pengembangan, Resend di produksi (K-2)
EMAIL_PROVIDER=smtp                    # resend | smtp
EMAIL_FROM="Ruang Tumbuh <no-reply@...>"
RESEND_API_KEY= SMTP_URL=
SENTRY_DSN=
SEED_ADMIN_EMAIL= SEED_ADMIN_PASSWORD= SEED_ADMIN_NAME=
ADMIN_EMAIL= ADMIN_NEW_PASSWORD=
```

Frontend memakai `COOKIE_NAME_*` dan `ADMIN_HOST` yang sama (lihat `FRONTEND` 3.3).

### 13.2. Migrasi

- `drizzle-kit generate` membuat SQL dari skema. Berkas SQL tulis tangan melengkapinya: fungsi dan trigger (`set_updated_at`, `events_lock_selection`), indeks parsial yang tidak terwakili, CHECK kompleks. Semuanya di `migrations/`, berurutan, ditinjau di PR.
- Di Docker/CI: `db:migrate` dijalankan **sebelum** proses API dan worker dimulai (satu langkah deploy, bukan di dalam `main.ts`).
- Kebijakan perubahan skema: *expand then contract* (tambah kolom nullable, isi, baru wajibkan) agar rilis tanpa henti layanan. Migrasi destruktif perlu persetujuan eksplisit.
- Skema awal = DDL Bagian 3.2. Urutan minggu 1 (Tech Stack Bagian 6): enum, tabel akun, verifikasi, acara, pendaftaran, token.

### 13.3. Seed

`seed-admin.ts`: membuat satu `SUPER_ADMIN` dari variabel lingkungan, menolak kata sandi yang melanggar kebijakan, tidak menimpa admin yang sudah ada (cek `lower(email)` di tiga tabel agar sesuai aturan keunikan lintas akun). Tidak ada data uji bawaan di produksi. Seed data contoh (acara, organisasi) hanya untuk `development` lewat skrip terpisah.

`rotate-admin-password.ts`: mengganti kata sandi satu admin berdasarkan email, mengisi `password_changed_at = now()` sehingga seluruh sesi lama dicabut (D-13, S-07). Wajib dijalankan lewat secret manager di produksi; kata sandi baru tidak pernah dicetak ke log. Skrip menolak email yang tidak ada di tabel `admins`.

### 13.4. Pool dan PgBouncer

Driver `pg` dengan `Pool` (`DB_POOL_MAX` per instance). Di belakang PgBouncer mode *transaction*: `FOR UPDATE`, `pg_advisory_xact_lock`, dan seluruh isi transaksi aman karena koneksi tetap terpasang selama transaksi. Matikan *prepared statement* bernama di sisi klien bila PgBouncer versi lama tidak mendukungnya. Satu transaksi pendaftaran dijaga singkat (tanpa panggilan jaringan di dalamnya), karena kunci acara membuat pendaftar lain antre.

---

## 14. Pengujian

| Jenis | Alat | Cakupan wajib |
|---|---|---|
| Unit | Vitest | `deriveDisplayStatus` (semua cabang dan urutan), `tabCondition`, `overdueCutoff` (Jumat, Sabtu, Minggu, Senin), `sanitizeMarkdown` (korpus XSS), `buildResponsesSchema`, pemetaan galat Postgres, `safe-filename`, pembuatan dan hash token |
| Integrasi DB | Testcontainers PostgreSQL, migrasi sungguhan | **Setiap constraint dan trigger**: `chk_complete`, `chk_quota`, `chk_dates`, `chk_published_at`, `chk_cancel`, `chk_draft_delete`, `chk_form_array`, `chk_reg_cancelled`, `chk_reg_rejected`, `uq_registration`, `uq_orgver_one_pending`, `uq_*_email`, `trg_events_lock_selection`, `set_updated_at` |
| Race condition | Testcontainers, `Promise.all` | (1) 50 `register` paralel pada kuota 5: tepat 5 sukses, 45 `QUOTA_FULL`, `current_registered = 5`. (2) 2 Terima paralel pada 1 kursi terakhir: satu sukses, satu `QUOTA_FULL`. (3) Batal dan daftar bersamaan oleh mahasiswa yang sama: tidak ada baris ganda, counter konsisten. (4) 20 sign up paralel dengan email sama: satu sukses. (5) Sign up student dan organizer paralel dengan email sama: satu sukses. (6) 2 admin memutuskan pengajuan yang sama: satu sukses, satu `VERIFICATION_ALREADY_DECIDED`. (7) 2 pengajuan verifikasi bersamaan: satu sukses. (8) Batal acara bersamaan dengan daftar: tidak ada pendaftaran baru pada acara `CANCELLED`. (9) Reset kata sandi dengan token sama dua kali paralel: satu sukses |
| Kontrak (Supertest) | Supertest + skema Zod | Setiap endpoint A-01 sampai A-43: jalur sukses (bentuk respons = skema kontrak, tanpa field bocor), tiap kode error yang tercantum, status HTTP, amplop, `requestId`, `Retry-After` pada `429` |
| Otorisasi | Supertest | Matriks: tiap endpoint × {tanpa login, STUDENT, ORGANIZER belum `APPROVED`, ORGANIZER `APPROVED`, ORGANIZER lain, SUPER_ADMIN, token admin di host publik, token publik di host admin}. **IDOR**: organizer B mengakses/ubah/batal/hapus/ekspor/terima acara dan pendaftar milik A, mahasiswa B membaca/batal pendaftaran A, admin dokumen lintas pengajuan: semuanya `404` |
| Keamanan | Supertest, ZAP baseline | Cookie flags, `Origin` salah ditolak, `/admin/*` di host publik `404`, sesi dicabut setelah reset kata sandi, mass assignment (field asing `422`), enumerasi (A-04, A-08, A-05 waktu dan pesan seragam), unggah dengan MIME dan magic bytes tidak cocok |
| Email | Vitest + penyadap antrean | Tiap pemicu 3.8.6 mengantrekan job dengan `jobId` benar **setelah** commit, dan **tidak** mengantre saat transaksi gagal |
| Worker | Testcontainers Redis | Retry, idempotensi `jobId`, akun terhapus dilewati |
| Beban | k6 (`infra/k6`) | Skenario *war tiket*: 500 VU memanggil A-15 (kuota 100) dan A-11/A-12. Ambang awal: p95 A-11 < 300 ms, p95 A-15 < 800 ms, error 5xx 0%, tidak ada *overselling*, `current_registered = count` setelah selesai. Skenario campuran: login, katalog, riwayat |
| Integritas pasca-uji | Query pemeriksa | Setelah setiap uji balapan dan k6: `current_registered` = jumlah baris `REGISTERED`/`ATTENDED` untuk setiap acara |

Cakupan kode minimal untuk `modules/registrations`, `modules/events`, `modules/organizer-verification`, `modules/auth`: 85% baris, dan **100% cabang galat** yang tercantum di kontrak.

---

## 15. Pemetaan endpoint ke modul, guard, dan tabel

Semua 43 endpoint. `Guard` mengikuti matriks Bagian 5.3 (`P` = `@Public()`, `S` = `STUDENT`, `O` = `ORGANIZER`, `O✓` = `ORGANIZER` + `VerifiedOrganizerGuard`, `A` = `SUPER_ADMIN`, `EV` = `EmailVerifiedGuard`).

| A-ID | Controller dan service | Guard | Tabel dibaca/ditulis | Efek samping |
|---|---|---|---|---|
| A-01 | `AuthController.signupStudent` / `AuthService` | P | `students`, tulis; baca `organizations`, `admins` | token verifikasi, email `verify-email` |
| A-02 | `AuthController.signupOrganizer` | P | `organizations`, tulis; baca `students`, `admins` | sama |
| A-03 | `AuthController.verifyEmail` | P | `email_verification_tokens`, `students`/`organizations` | tidak ada |
| A-04 | `AuthController.resendVerification` | P | token, akun | email `verify-email` (async) |
| A-05 | `AuthController.login` | P | `students`, `organizations` | cookie sesi, penghitung Redis |
| A-06 | `AuthController.logout` | P | tidak ada | hapus cookie |
| A-07 | `AuthController.me` | S/O | akun (+`organization_verifications` exists) | tidak ada |
| A-08 | `AuthController.forgotPassword` | P | akun, `password_reset_tokens` | email `reset-password` (async) |
| A-09 | `AuthController.resetPassword` | P | `password_reset_tokens`, akun | `password_changed_at`, email `password-changed` |
| A-10 | `AuthController.changePassword` | S/O | akun | cookie baru, email `password-changed` |
| A-11 | `EventsPublicController.list` | P | `events`, `organizations` | cache Redis |
| A-12 | `EventsPublicController.get` | P | `events`, `organizations` | tidak ada |
| A-13 | `StudentsController.getProfile` | S | `students` | tidak ada |
| A-14 | `StudentsController.updateProfile` | S | `students` | tidak ada |
| A-15 | `RegistrationsController.register` | S+EV | `events` (kunci), `event_registrations`, `events.current_registered` | email `registration-confirmed`/`-submitted` |
| A-16 | `RegistrationsController.listMine` | S | `event_registrations`, `events`, `organizations` | tidak ada |
| A-17 | `RegistrationsController.getMine` | S | `event_registrations`, `events`, `students` | tidak ada |
| A-18 | `RegistrationsController.cancel` | S | `events` (kunci), `event_registrations` | email `registration-cancelled` |
| A-19 | `OrganizationsController.profile` | O | `organizations`, `organization_verifications` | tidak ada |
| A-20 | `VerificationController.getMine` | O | `organization_verifications`, `..._documents` | tidak ada |
| A-21 | `VerificationController.submit` | O+EV | `organizations` (kunci), `organization_verifications`, `..._documents` | HEAD dan magic bytes di storage |
| A-22 | `UploadsController.presign` | O+EV (+approved untuk POSTER) | tidak ada | URL presigned |
| A-23 | `OrganizationsController.dashboard` | O✓ | `events`, `event_registrations` | tidak ada |
| A-24 | `EventsOrganizerController.list` | O✓ | `events`, `event_registrations` | tidak ada |
| A-25 | `EventsOrganizerController.create` | O✓ | `events` | verifikasi poster |
| A-26 | `EventsOrganizerController.get` | O✓ | `events`, `event_registrations` | tidak ada |
| A-27 | `EventsOrganizerController.update` | O✓ | `events` (kunci), `event_registrations` (exists) | versi cache katalog naik bila `PUBLISHED` |
| A-28 | `EventsOrganizerController.publish` | O✓ | `events` | versi cache katalog naik |
| A-29 | `EventsOrganizerController.cancel` | O✓ | `events` (kunci), `event_registrations` (baca) | email `event-cancelled` per pendaftar, cache naik |
| A-30 | `EventsOrganizerController.remove` | O✓ | `events` | tidak ada |
| A-31 | `RegistrantsController.list` | O✓ | `events`, `event_registrations`, `students` | tidak ada |
| A-32 | `RegistrantsController.accept` | O✓ | `events` (kunci), `event_registrations`, `events.current_registered` | email `registration-accepted` |
| A-33 | `RegistrantsController.reject` | O✓ | `events` (kunci), `event_registrations` | email `registration-rejected` |
| A-34 | `ExportsController.registrants` | O✓ | `events`, `event_registrations`, `students` | aliran CSV/XLSX |
| A-35 | `AdminAuthController.login` | P (host admin) | `admins` | cookie admin |
| A-36 | `AdminAuthController.logout` | P | tidak ada | hapus cookie |
| A-37 | `AdminAuthController.me` | A | `admins` | tidak ada |
| A-38 | `AdminVerificationController.queue` | A | `organization_verifications`, `..._documents` (count), `organizations` | tidak ada |
| A-39 | `AdminVerificationController.detail` | A | verifikasi, dokumen, organisasi, `admins` | tidak ada |
| A-40 | `AdminVerificationController.previewUrl` | A | `..._documents` | presigned GET, log `document_preview` |
| A-41 | `AdminVerificationController.decide` | A | `organization_verifications` (kunci), `organizations` | email hasil verifikasi |
| A-42 | `AnalyticsController.dailySignups` | A | `students`, `organizations`, `organization_verifications` | cache Redis 60 detik |
| A-43 | `HealthController.check` | P | `SELECT 1`, Redis `PING` | tidak ada |

A-36 memakai `@Public()` idempoten seperti A-06: sesi yang sudah kedaluwarsa tetap dapat menghapus cookie. `security.md` memakai perilaku ini (temuan 24).

### 15.1. Pemetaan ke fitur

| Fitur | Endpoint | Fitur | Endpoint |
|---|---|---|---|
| F-01 | A-01 | F-12 | A-11, A-12 |
| F-02 | A-02 | F-13 | A-15 |
| F-03 | A-03, A-04 | F-14 | A-15 (daftar ulang), A-18 |
| F-04 | A-05, A-06, A-07 | F-15 | A-16, A-17 |
| F-05 | A-08, A-09, A-10 | F-16 | A-13, A-14 |
| F-06 | A-20, A-21, A-22 | F-17 | semua pemicu di 3.8.6 |
| F-07 | A-38 sampai A-41 | F-18 | A-42 |
| F-08 | A-24 sampai A-28, A-30, A-22 | F-19 | tidak ada endpoint khusus |
| F-09 | A-29 | F-20 | A-35, A-36, A-37 |
| F-10 | A-12, A-15, A-25, A-27 | F-21 | A-31, A-32, A-33 |
| F-11 | A-31, A-34 | F-22 | A-19, A-23 |

---

## 16. Perubahan yang diteruskan dan pertanyaan terbuka

### 16.1. Perubahan yang diteruskan ke dokumen lain

1. **`pdm_ruang_tumbuh_v4.md` perlu menjadi V5** dengan DDL Bagian 3.2 (perubahan Bagian 3.1). Bisa dibuat otomatis dari dokumen ini.
2. **Tech Stack V4.0** perlu: contoh transaksi pendaftaran diganti alur Bagian 6.2 (status `PENDING`, `REJECTED`, urutan kunci), baris sign up tanpa `organization_verifications`, `worker.ts` sebagai proses terpisah, `react-markdown` dan `@dnd-kit` di frontend (sudah dicatat di `FRONTEND`), tabel dan kolom baru.
3. **Kontrak 3.8 (v0.9)** disesuaikan di dua tempat: A-22 (ukuran presigned `PUT` ditandatangani persis, bukan rentang) dan A-15 (urutan evaluasi galat final, Bagian 6.2 dokumen ini).
4. Peningkatan opsional: tabel `email_outbox` agar email hasil verifikasi dan pembatalan acara tidak dapat hilang antara commit dan antre (Bagian 8.3).
5. `security.md` dan `task.md` (Fase 5) memakai Bagian 11, 12, dan 14 dokumen ini sebagai bahan.

### 16.2. `[PERLU KONFIRMASI]`

1. Penyedia penyimpanan (R2, S3, atau MinIO) dan CDN poster. Mempengaruhi `S3_ENDPOINT`, CORS, dan `STORAGE_PUBLIC_BASE_URL`.
2. Resend atau SMTP untuk produksi, dan domain pengirim (SPF/DKIM) untuk `EMAIL_FROM`.
3. Retensi log keamanan dan dokumen verifikasi yang sudah `REJECTED` atau lama tidak aktif (kebijakan privasi, masuk `security.md`).
4. Apakah akun yang `deleted_at`-nya terisi punya jalur pemulihan (tidak ada endpoint hapus akun di MVP, hanya soft delete manual lewat skrip admin).
5. Batas ukuran Markdown 10.000 karakter dan 100.000 kuota (nilai awal dari kontrak, dapat diubah tanpa migrasi data).
