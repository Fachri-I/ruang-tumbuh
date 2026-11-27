import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import argon2 from "argon2";
import * as dotenv from "dotenv";
import pg, { type Client as PgClient } from "pg";

/**
 * Fixture beban k6 (W3-16, BACKEND 14).
 *
 * Membuat ulang data uji untuk skenario *war tiket*: satu penyelenggara
 * `APPROVED`, satu acara `PUBLISHED` berkuota, dan N mahasiswa terverifikasi
 * dengan kata sandi yang sama. Data ditulis ke `infra/k6/fixtures/` agar dapat
 * dibaca skrip k6 lewat `open()`.
 *
 *   pnpm --filter @ruang-tumbuh/db db:seed-k6
 *   pnpm --filter @ruang-tumbuh/db db:check-k6
 *   pnpm --filter @ruang-tumbuh/db db:seed-k6 -- --cleanup
 *
 * Fixture selalu dihapus dan dibuat ulang agar hasil uji dapat diulang. Jangan
 * jalankan terhadap produksi: akun fixture memakai domain `example.test`.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const { Client } = pg;

const ORGANIZER_EMAIL = "k6-organizer@example.test";
const STUDENT_EMAIL_PREFIX = "k6-student-";
const STUDENT_EMAIL_DOMAIN = "@example.test";
const DEFAULT_PASSWORD = "K6Tumbuh#2026";

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

const FIXTURE_PATH = path.resolve(
  __dirname,
  "../../../../infra/k6/fixtures/war-ticket.json",
);

interface FixtureStudent {
  id: string;
  email: string;
}

interface FixtureFile {
  generatedAt: string;
  eventId: string;
  eventTitle: string;
  quota: number;
  studentCount: number;
  studentPassword: string;
  organizerId: string;
  students: FixtureStudent[];
}

function positiveInteger(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    console.error(`[k6] Gagal: ${name} harus bilangan bulat positif.`);
    process.exit(1);
  }

  return value;
}

function connectionString(): string {
  return (
    process.env.DATABASE_URL ||
    "postgres://postgres:postgres@localhost:5432/ruang_tumbuh"
  );
}

function studentEmail(index: number): string {
  return `${STUDENT_EMAIL_PREFIX}${String(index).padStart(3, "0")}${STUDENT_EMAIL_DOMAIN}`;
}

async function resetFixtures(client: PgClient): Promise<void> {
  await client.query(
    `
      DELETE FROM event_registrations
      WHERE event_id IN (
        SELECT e.id
        FROM events e
        JOIN organizations o ON o.id = e.organizer_id
        WHERE o.email = $1
      )
    `,
    [ORGANIZER_EMAIL],
  );

  await client.query(
    `
      DELETE FROM events
      WHERE organizer_id IN (
        SELECT id FROM organizations WHERE email = $1
      )
    `,
    [ORGANIZER_EMAIL],
  );

  await client.query(
    `
      DELETE FROM students
      WHERE email LIKE $1
    `,
    [`${STUDENT_EMAIL_PREFIX}%${STUDENT_EMAIL_DOMAIN}`],
  );

  await client.query("DELETE FROM organizations WHERE email = $1", [
    ORGANIZER_EMAIL,
  ]);
}

async function seed(): Promise<void> {
  const studentCount = positiveInteger("K6_STUDENT_COUNT", 500);
  const quota = positiveInteger("K6_QUOTA", 100);
  const password = process.env.K6_STUDENT_PASSWORD?.trim() || DEFAULT_PASSWORD;

  if (quota > studentCount) {
    console.error(
      `[k6] Gagal: K6_QUOTA (${quota}) tidak boleh melebihi K6_STUDENT_COUNT (${studentCount}).`,
    );
    process.exit(1);
  }

  const client = new Client({ connectionString: connectionString() });

  try {
    await client.connect();
    await client.query("BEGIN");
    await resetFixtures(client);

    const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);

    const organizerResult = await client.query<{ id: string }>(
      `
        INSERT INTO organizations (
          email, password_hash, name, verification_status, email_verified_at
        )
        VALUES ($1, $2, $3, 'APPROVED', now())
        RETURNING id
      `,
      [ORGANIZER_EMAIL, passwordHash, "[k6] Penyelenggara Beban"],
    );
    const organizerId = organizerResult.rows[0]?.id;
    if (!organizerId) {
      throw new Error("Organisasi fixture tidak terbentuk.");
    }

    const emails = Array.from({ length: studentCount }, (_, index) =>
      studentEmail(index + 1),
    );
    const fullNames = emails.map(
      (_, index) => `Mahasiswa Beban ${String(index + 1).padStart(3, "0")}`,
    );

    const studentsResult = await client.query<FixtureStudent>(
      `
        INSERT INTO students (email, password_hash, full_name, email_verified_at)
        SELECT email, $2, full_name, now()
        FROM unnest($1::text[], $3::text[]) AS t(email, full_name)
        RETURNING id, email
      `,
      [emails, passwordHash, fullNames],
    );

    const byEmail = new Map(
      studentsResult.rows.map((row) => [row.email.toLowerCase(), row.id]),
    );
    const students: FixtureStudent[] = emails.map((email) => {
      const id = byEmail.get(email);
      if (!id) {
        throw new Error(`Mahasiswa fixture ${email} tidak terbentuk.`);
      }

      return { id, email };
    });

    const eventTitle = `[k6] War Tiket Beban (kuota ${quota})`;
    const eventResult = await client.query<{ id: string }>(
      `
        INSERT INTO events (
          organizer_id, title, category, location, description,
          event_date, registration_deadline, max_quota,
          requires_selection, dynamic_form_schema, status, published_at
        )
        VALUES (
          $1, $2, 'SEMINAR', 'Aula Uji Beban, Lantai 1',
          'Acara fixture uji beban k6. Tidak untuk produksi.',
          now() + interval '14 days', now() + interval '7 days', $3,
          false, '[]'::jsonb, 'PUBLISHED', now()
        )
        RETURNING id
      `,
      [organizerId, eventTitle, quota],
    );
    const eventId = eventResult.rows[0]?.id;
    if (!eventId) {
      throw new Error("Acara fixture tidak terbentuk.");
    }

    await client.query("COMMIT");

    const fixture: FixtureFile = {
      generatedAt: new Date().toISOString(),
      eventId,
      eventTitle,
      quota,
      studentCount,
      studentPassword: password,
      organizerId,
      students,
    };

    await mkdir(path.dirname(FIXTURE_PATH), { recursive: true });
    await writeFile(FIXTURE_PATH, `${JSON.stringify(fixture, null, 2)}\n`, "utf8");

    console.log("[k6] Fixture war tiket siap:");
    console.log(`  - acara      : ${eventId} (${eventTitle})`);
    console.log(`  - kuota      : ${quota}`);
    console.log(`  - mahasiswa  : ${studentCount}`);
    console.log(`  - berkas     : ${FIXTURE_PATH}`);
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end().catch(() => {});
  }
}

async function readFixture(): Promise<FixtureFile> {
  try {
    return JSON.parse(await readFile(FIXTURE_PATH, "utf8")) as FixtureFile;
  } catch {
    console.error(
      `[k6] Gagal: fixture ${FIXTURE_PATH} belum ada. Jalankan db:seed-k6 lebih dulu.`,
    );
    process.exit(1);
  }
}

async function verify(): Promise<void> {
  const fixture = await readFixture();
  const client = new Client({ connectionString: connectionString() });

  try {
    await client.connect();

    const { rows } = await client.query<{
      max_quota: number;
      current_registered: number;
      actual_registered: number;
      status: string;
    }>(
      `
        SELECT
          e.status,
          e.max_quota,
          e.current_registered,
          COUNT(r.id) FILTER (
            WHERE r.status IN ('REGISTERED', 'ATTENDED')
          )::int AS actual_registered
        FROM events e
        LEFT JOIN event_registrations r ON r.event_id = e.id
        WHERE e.id = $1
        GROUP BY e.id
      `,
      [fixture.eventId],
    );

    const row = rows[0];
    if (!row) {
      console.error(`[k6] Gagal: acara fixture ${fixture.eventId} tidak ada.`);
      process.exitCode = 1;
      return;
    }

    const problems: string[] = [];
    if (row.current_registered !== row.actual_registered) {
      problems.push(
        `current_registered=${row.current_registered} tetapi REGISTERED/ATTENDED=${row.actual_registered}`,
      );
    }
    if (row.current_registered > row.max_quota) {
      problems.push(
        `current_registered=${row.current_registered} melebihi max_quota=${row.max_quota} (overselling)`,
      );
    }

    console.log("==================================================");
    console.log(" PEMERIKSA INTEGRITAS FIXTURE k6");
    console.log("==================================================");
    console.log(`  acara              : ${fixture.eventTitle}`);
    console.log(`  status             : ${row.status}`);
    console.log(`  max_quota          : ${row.max_quota}`);
    console.log(`  current_registered : ${row.current_registered}`);
    console.log(`  REGISTERED/ATTENDED: ${row.actual_registered}`);

    if (problems.length > 0) {
      for (const problem of problems) {
        console.error(`[GAGAL] ${problem}`);
      }
      console.error(" HASIL: GAGAL");
      process.exitCode = 1;
      return;
    }

    console.log(" HASIL: LULUS");
  } finally {
    await client.end().catch(() => {});
  }
}

async function cleanup(): Promise<void> {
  const client = new Client({ connectionString: connectionString() });

  try {
    await client.connect();
    await client.query("BEGIN");
    await resetFixtures(client);
    await client.query("COMMIT");
    await rm(FIXTURE_PATH, { force: true });

    console.log("[k6] Fixture beban dihapus.");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    await client.end().catch(() => {});
  }
}

const mode = process.argv[2];

try {
  if (mode === "--verify") {
    await verify();
  } else if (mode === "--cleanup") {
    await cleanup();
  } else {
    await seed();
  }
} catch (error) {
  console.error(
    "[k6] Gagal menyiapkan fixture:",
    error instanceof Error ? error.message : error,
  );
  process.exitCode = 1;
}
