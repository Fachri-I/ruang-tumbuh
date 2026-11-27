import assert from "node:assert/strict";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import pg from "pg";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(here, "../../../.env") });

const connectionString =
  process.env.DATABASE_URL ||
  "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

const runId = crypto.randomUUID().slice(0, 8);
const client = new pg.Client({ connectionString });

let passed = 0;
let failed = 0;
const failures = [];

async function check(name, fn) {
  try {
    await fn();
    console.log(`[LULUS] ${name}`);
    passed += 1;
  } catch (error) {
    console.error(`[GAGAL] ${name}`);
    console.error(`        ${error.message}`);
    failed += 1;
    failures.push({ name, message: error.message });
  }
}

async function inTransaction(fn) {
  await client.query("BEGIN");
  try {
    await fn();
  } finally {
    await client.query("ROLLBACK");
  }
}

async function expectSqlError(name, sqlState, fn) {
  await check(name, async () => {
    await client.query("BEGIN");
    try {
      await fn();
      throw new Error("Seharusnya gagal, tetapi perintah berhasil.");
    } catch (error) {
      if (!error.code) throw error;
      assert.equal(
        error.code,
        sqlState,
        `SQLSTATE ${error.code}, seharusnya ${sqlState}: ${error.message}`,
      );
    } finally {
      await client.query("ROLLBACK");
    }
  });
}

async function createStudent(email) {
  const result = await client.query(
    `INSERT INTO students (email, password_hash, full_name)
     VALUES ($1, 'x', 'Mahasiswa Uji')
     RETURNING id`,
    [email],
  );
  return result.rows[0].id;
}

async function createOrganization(email) {
  const result = await client.query(
    `INSERT INTO organizations (email, password_hash, name)
     VALUES ($1, 'x', 'Organisasi Uji')
     RETURNING id`,
    [email],
  );
  return result.rows[0].id;
}

async function createEvent(organizerId, overrides = {}) {
  const values = {
    title: "Acara Uji",
    category: "SEMINAR",
    location: "Lokasi Uji",
    description: "Deskripsi uji",
    eventDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
    registrationDeadline: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
    maxQuota: 10,
    currentRegistered: 0,
    requiresSelection: false,
    dynamicFormSchema: [],
    status: "PUBLISHED",
    publishedAt: new Date(),
    cancellationReason: null,
    cancelledAt: null,
    deletedAt: null,
    ...overrides,
  };

  const result = await client.query(
    `INSERT INTO events (
       organizer_id, title, category, location, description,
       event_date, registration_deadline, max_quota, current_registered,
       requires_selection, dynamic_form_schema, status, published_at,
       cancellation_reason, cancelled_at, deleted_at
     )
     VALUES (
       $1, $2, $3, $4, $5,
       $6, $7, $8, $9,
       $10, $11::jsonb, $12, $13,
       $14, $15, $16
     )
     RETURNING id`,
    [
      organizerId,
      values.title,
      values.category,
      values.location,
      values.description,
      values.eventDate,
      values.registrationDeadline,
      values.maxQuota,
      values.currentRegistered,
      values.requiresSelection,
      JSON.stringify(values.dynamicFormSchema),
      values.status,
      values.publishedAt,
      values.cancellationReason,
      values.cancelledAt,
      values.deletedAt,
    ],
  );

  return result.rows[0].id;
}

async function createVerification(organizationId, overrides = {}) {
  const values = {
    status: "PENDING",
    notes: null,
    reviewedAt: null,
    ...overrides,
  };

  const result = await client.query(
    `INSERT INTO organization_verifications
       (organization_id, status, notes, reviewed_at)
     VALUES ($1, $2, $3, $4)
     RETURNING id`,
    [organizationId, values.status, values.notes, values.reviewedAt],
  );

  return result.rows[0].id;
}

async function createDocument(verificationId, documentKey, sizeBytes = 1024) {
  const result = await client.query(
    `INSERT INTO organization_verification_documents
       (verification_id, document_key, original_filename, mime_type, size_bytes)
     VALUES ($1, $2, 'berkas.pdf', 'application/pdf', $3)
     RETURNING id`,
    [verificationId, documentKey, sizeBytes],
  );

  return result.rows[0].id;
}

async function createRegistration(eventId, studentId, overrides = {}) {
  const values = {
    dynamicFormResponses: {},
    status: "REGISTERED",
    cancelledAt: null,
    decidedAt: null,
    ...overrides,
  };

  const result = await client.query(
    `INSERT INTO event_registrations
       (event_id, student_id, dynamic_form_responses, status, cancelled_at, decided_at)
     VALUES ($1, $2, $3::jsonb, $4, $5, $6)
     RETURNING id`,
    [
      eventId,
      studentId,
      JSON.stringify(values.dynamicFormResponses),
      values.status,
      values.cancelledAt,
      values.decidedAt,
    ],
  );

  return result.rows[0].id;
}

async function main() {
  await client.connect();

  console.log("==================================================");
  console.log(" PEMERIKSAAN DATABASE RUANG TUMBUH");
  console.log("==================================================\n");

  // ---------- Struktur database ----------

  await check("9 tabel utama tersedia", async () => {
    const expected = [
      "admins",
      "email_verification_tokens",
      "event_registrations",
      "events",
      "organization_verification_documents",
      "organization_verifications",
      "organizations",
      "password_reset_tokens",
      "students",
    ];
    const result = await client.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public'
       ORDER BY table_name`,
    );
    assert.deepEqual(
      result.rows.map((row) => row.table_name),
      expected,
    );
  });

  await check("5 tipe enum tersedia dengan nilai benar", async () => {
    const expected = {
      event_status: ["DRAFT", "PUBLISHED", "CANCELLED"],
      event_category: ["SEMINAR", "WORKSHOP", "KEPANITIAAN", "LAINNYA"],
      registration_status: [
        "PENDING",
        "REGISTERED",
        "REJECTED",
        "ATTENDED",
        "CANCELLED",
      ],
      verification_status: [
        "PENDING",
        "APPROVED",
        "REJECTED",
        "NEED_MORE_DOCS",
      ],
      token_account_type: ["STUDENT", "ORGANIZER"],
    };
    const result = await client.query(
      `SELECT t.typname, e.enumlabel
       FROM pg_type t
       JOIN pg_enum e ON e.enumtypid = t.oid
       JOIN pg_namespace n ON n.oid = t.typnamespace
       WHERE n.nspname = 'public'
       ORDER BY t.typname, e.enumsortorder`,
    );
    const actual = {};
    for (const row of result.rows) {
      actual[row.typname] ??= [];
      actual[row.typname].push(row.enumlabel);
    }
    assert.deepEqual(actual, expected);
  });

  await check("6 trigger database tersedia", async () => {
    const expected = [
      "trg_admins_updated",
      "trg_events_lock_selection",
      "trg_events_updated",
      "trg_orgs_updated",
      "trg_reg_updated",
      "trg_students_updated",
    ];
    const result = await client.query(
      `SELECT trigger_name FROM information_schema.triggers
       WHERE trigger_schema = 'public'
       ORDER BY trigger_name`,
    );
    assert.deepEqual(
      result.rows.map((row) => row.trigger_name),
      expected,
    );
  });

  await check("indeks penting tersedia", async () => {
    const expected = [
      "uq_students_email",
      "uq_admins_email",
      "uq_organizations_email",
      "uq_orgver_one_pending",
      "uq_orgverdoc_key",
      "idx_events_catalog",
      "idx_reg_event_status",
    ];
    const result = await client.query(
      `SELECT indexname FROM pg_indexes
       WHERE schemaname = 'public'`,
    );
    const actual = new Set(result.rows.map((row) => row.indexname));
    for (const index of expected) {
      assert.ok(actual.has(index), `Indeks ${index} tidak ditemukan.`);
    }
  });

  await check(
    "kolom purged_at bertipe TIMESTAMPTZ dan boleh NULL",
    async () => {
      const result = await client.query(
        `SELECT data_type, is_nullable
       FROM information_schema.columns
       WHERE table_name = 'organization_verification_documents'
         AND column_name = 'purged_at'`,
      );
      assert.equal(result.rows.length, 1);
      assert.equal(result.rows[0].data_type, "timestamp with time zone");
      assert.equal(result.rows[0].is_nullable, "YES");
    },
  );

  await check("komentar kolom purged_at terpasang", async () => {
    const result = await client.query(
      `SELECT col_description(
         'organization_verification_documents'::regclass,
         ordinal_position
       ) AS comment
       FROM information_schema.columns
       WHERE table_name = 'organization_verification_documents'
         AND column_name = 'purged_at'`,
    );
    assert.ok(result.rows[0].comment);
  });

  // ---------- Constraint acara ----------

  await expectSqlError("acara PUBLISHED wajib lengkap", "23514", async () => {
    const orgId = await createOrganization(`pub-${runId}@example.com`);
    await createEvent(orgId, { category: null });
  });

  await expectSqlError(
    "acara DRAFT tidak boleh punya published_at",
    "23514",
    async () => {
      const orgId = await createOrganization(`draft-${runId}@example.com`);
      await createEvent(orgId, {
        status: "DRAFT",
        publishedAt: new Date(),
      });
    },
  );

  await expectSqlError("kuota tidak boleh terlampaui", "23514", async () => {
    const orgId = await createOrganization(`quota-${runId}@example.com`);
    await createEvent(orgId, { maxQuota: 5, currentRegistered: 6 });
  });

  await expectSqlError(
    "max_quota harus antara 1 dan 100000",
    "23514",
    async () => {
      const orgId = await createOrganization(`maxquota-${runId}@example.com`);
      await createEvent(orgId, { maxQuota: 0 });
    },
  );

  await expectSqlError(
    "registration_deadline tidak boleh setelah event_date",
    "23514",
    async () => {
      const orgId = await createOrganization(`dates-${runId}@example.com`);
      await createEvent(orgId, {
        eventDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        registrationDeadline: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      });
    },
  );

  await expectSqlError(
    "acara CANCELLED wajib alasan dan tanggal",
    "23514",
    async () => {
      const orgId = await createOrganization(`cancel-${runId}@example.com`);
      await createEvent(orgId, {
        status: "CANCELLED",
        cancellationReason: null,
        cancelledAt: null,
      });
    },
  );

  await expectSqlError(
    "acara non-DRAFT tidak boleh dihapus",
    "23514",
    async () => {
      const orgId = await createOrganization(`delete-${runId}@example.com`);
      await createEvent(orgId, { deletedAt: new Date() });
    },
  );

  await expectSqlError(
    "dynamic_form_schema harus array maksimal 10",
    "23514",
    async () => {
      const orgId = await createOrganization(`form-${runId}@example.com`);
      await createEvent(orgId, {
        dynamicFormSchema: Array.from({ length: 11 }, (_, index) => ({
          id: `q-${index}`,
        })),
      });
    },
  );

  // ---------- Constraint pendaftaran ----------

  await expectSqlError(
    "pendaftaran CANCELLED wajib cancelled_at",
    "23514",
    async () => {
      const orgId = await createOrganization(`regcancel-${runId}@example.com`);
      const eventId = await createEvent(orgId);
      const studentId = await createStudent(`regcancel-${runId}@example.com`);
      await createRegistration(eventId, studentId, {
        status: "CANCELLED",
        cancelledAt: null,
      });
    },
  );

  await expectSqlError(
    "pendaftaran REJECTED wajib decided_at",
    "23514",
    async () => {
      const orgId = await createOrganization(`regreject-${runId}@example.com`);
      const eventId = await createEvent(orgId);
      const studentId = await createStudent(`regreject-${runId}@example.com`);
      await createRegistration(eventId, studentId, {
        status: "REJECTED",
        decidedAt: null,
      });
    },
  );

  await expectSqlError(
    "dynamic_form_responses harus objek",
    "23514",
    async () => {
      const orgId = await createOrganization(`answers-${runId}@example.com`);
      const eventId = await createEvent(orgId);
      const studentId = await createStudent(`answers-${runId}@example.com`);
      await createRegistration(eventId, studentId, {
        dynamicFormResponses: [],
      });
    },
  );

  // ---------- Constraint verifikasi ----------

  await expectSqlError(
    "pengajuan final wajib reviewed_at",
    "23514",
    async () => {
      const orgId = await createOrganization(`reviewed-${runId}@example.com`);
      await createVerification(orgId, {
        status: "APPROVED",
        reviewedAt: null,
      });
    },
  );

  await expectSqlError(
    "pengajuan REJECTED wajib catatan",
    "23514",
    async () => {
      const orgId = await createOrganization(`notes-${runId}@example.com`);
      await createVerification(orgId, {
        status: "REJECTED",
        notes: null,
        reviewedAt: new Date(),
      });
    },
  );

  await expectSqlError(
    "ukuran dokumen harus antara 1 byte dan 5 MB",
    "23514",
    async () => {
      const orgId = await createOrganization(`size-${runId}@example.com`);
      const verificationId = await createVerification(orgId);
      await createDocument(verificationId, `legal/size-${runId}.pdf`, 0);
    },
  );

  // ---------- Keunikan ----------

  await expectSqlError(
    "email mahasiswa unik tanpa peduli kapitalisasi",
    "23505",
    async () => {
      await createStudent(`Case-${runId}@Example.com`);
      await createStudent(`case-${runId}@example.com`);
    },
  );

  await expectSqlError(
    "hanya satu pengajuan PENDING per organisasi",
    "23505",
    async () => {
      const orgId = await createOrganization(`pending-${runId}@example.com`);
      await createVerification(orgId);
      await createVerification(orgId);
    },
  );

  await expectSqlError("document_key unik", "23505", async () => {
    const orgId = await createOrganization(`dockey-${runId}@example.com`);
    const verificationId = await createVerification(orgId);
    await createDocument(verificationId, `legal/same-${runId}.pdf`);
    await createDocument(verificationId, `legal/same-${runId}.pdf`);
  });

  await expectSqlError(
    "satu mahasiswa hanya sekali per acara",
    "23505",
    async () => {
      const orgId = await createOrganization(`regdup-${runId}@example.com`);
      const eventId = await createEvent(orgId);
      const studentId = await createStudent(`regdup-${runId}@example.com`);
      await createRegistration(eventId, studentId);
      await createRegistration(eventId, studentId);
    },
  );

  // ---------- Trigger ----------

  await check("updated_at otomatis berubah saat UPDATE", async () => {
    const email = `updated-${runId}@example.com`;
    await client.query("BEGIN");
    try {
      const inserted = await client.query(
        `INSERT INTO students (email, password_hash, full_name, updated_at)
         VALUES ($1, 'x', 'Mahasiswa Uji', now() - interval '1 day')
         RETURNING id, updated_at`,
        [email],
      );
      const before = inserted.rows[0].updated_at;
      await client.query(
        `UPDATE students SET full_name = 'Mahasiswa Diubah' WHERE id = $1`,
        [inserted.rows[0].id],
      );
      const after = await client.query(
        `SELECT updated_at FROM students WHERE id = $1`,
        [inserted.rows[0].id],
      );
      assert.ok(
        new Date(after.rows[0].updated_at) > new Date(before),
        "updated_at tidak berubah.",
      );
    } finally {
      await client.query("ROLLBACK");
    }
  });

  await check("requires_selection boleh diubah saat DRAFT", async () => {
    await client.query("BEGIN");
    try {
      const orgId = await createOrganization(`lockdraft-${runId}@example.com`);
      const eventId = await createEvent(orgId, {
        status: "DRAFT",
        publishedAt: null,
        category: null,
        location: null,
        description: null,
        eventDate: null,
        registrationDeadline: null,
        maxQuota: null,
      });
      await client.query(
        `UPDATE events SET requires_selection = true WHERE id = $1`,
        [eventId],
      );
    } finally {
      await client.query("ROLLBACK");
    }
  });

  await expectSqlError(
    "requires_selection terkunci setelah PUBLISHED",
    "23514",
    async () => {
      const orgId = await createOrganization(`lockpub-${runId}@example.com`);
      const eventId = await createEvent(orgId);
      await client.query(
        `UPDATE events SET requires_selection = true WHERE id = $1`,
        [eventId],
      );
    },
  );

  await check("purged_at boleh NULL dan bisa diisi", async () => {
    await client.query("BEGIN");
    try {
      const orgId = await createOrganization(`purge-${runId}@example.com`);
      const verificationId = await createVerification(orgId);
      const documentId = await createDocument(
        verificationId,
        `legal/purge-${runId}.pdf`,
      );
      const before = await client.query(
        `SELECT purged_at FROM organization_verification_documents WHERE id = $1`,
        [documentId],
      );
      assert.equal(before.rows[0].purged_at, null);
      await client.query(
        `UPDATE organization_verification_documents
         SET purged_at = now()
         WHERE id = $1`,
        [documentId],
      );
      const after = await client.query(
        `SELECT purged_at FROM organization_verification_documents WHERE id = $1`,
        [documentId],
      );
      assert.ok(after.rows[0].purged_at);
    } finally {
      await client.query("ROLLBACK");
    }
  });

  // ---------- Konkurensi dasar ----------

  const orgId = await createOrganization(`lock-${runId}@example.com`);
  const eventId = await createEvent(orgId);

  const lockClientA = new pg.Client({ connectionString });
  const lockClientB = new pg.Client({ connectionString });
  await lockClientA.connect();
  await lockClientB.connect();

  try {
    await check("FOR UPDATE mengunci baris acara", async () => {
      await lockClientA.query("BEGIN");
      await lockClientA.query(
        `SELECT id FROM events WHERE id = $1 FOR UPDATE`,
        [eventId],
      );
      await lockClientB.query("BEGIN");
      await lockClientB.query("SET LOCAL lock_timeout = '300ms'");
      let code;
      try {
        await lockClientB.query(
          `SELECT id FROM events WHERE id = $1 FOR UPDATE`,
          [eventId],
        );
      } catch (error) {
        code = error.code;
      }
      await lockClientB.query("ROLLBACK");
      await lockClientA.query("ROLLBACK");
      assert.equal(code, "55P03", "Kunci baris tidak menahan transaksi lain.");
    });

    await check("advisory lock menyerialkan transaksi", async () => {
      const lockKey = Math.floor(Math.random() * 1_000_000) + 1;
      await lockClientA.query("BEGIN");
      await lockClientA.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);
      await lockClientB.query("BEGIN");
      await lockClientB.query("SET LOCAL lock_timeout = '300ms'");
      let code;
      try {
        await lockClientB.query(`SELECT pg_advisory_xact_lock($1)`, [lockKey]);
      } catch (error) {
        code = error.code;
      }
      await lockClientB.query("ROLLBACK");
      await lockClientA.query("ROLLBACK");
      assert.equal(
        code,
        "55P03",
        "Advisory lock tidak menahan transaksi lain.",
      );
    });
  } finally {
    await lockClientA.end().catch(() => {});
    await lockClientB.end().catch(() => {});
    await client.query(`DELETE FROM events WHERE organizer_id = $1`, [orgId]);
    await client.query(`DELETE FROM organizations WHERE id = $1`, [orgId]);
  }

  console.log("\n==================================================");
  console.log(` HASIL: ${passed} lulus, ${failed} gagal`);
  if (failures.length > 0) {
    console.log(" Daftar yang gagal:");
    for (const failure of failures) {
      console.log(` - ${failure.name}: ${failure.message}`);
    }
  }
  console.log("==================================================");

  if (failed > 0) {
    process.exitCode = 1;
  }
}

try {
  await main();
} catch (error) {
  console.error("\n[FATAL] Pemeriksaan tidak dapat dijalankan:", error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
