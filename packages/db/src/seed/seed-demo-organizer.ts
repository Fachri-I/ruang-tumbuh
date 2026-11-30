import path from "node:path";
import { fileURLToPath } from "node:url";
import argon2 from "argon2";
import * as dotenv from "dotenv";
import pg, { type Client as PgClient } from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const { Client } = pg;

const ORGANIZER_EMAIL = "demo-organizer@ruangtumbuh.id";
const ORGANIZER_PASSWORD = "DemoOrganizer123!";
const ORGANIZER_NAME = "Demo Penyelenggara";

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

function connectionString(): string {
  return (
    process.env.DATABASE_URL ||
    "postgres://postgres:postgres@localhost:5432/ruang_tumbuh"
  );
}

async function seedDemoOrganizer(): Promise<void> {
  const client = new Client({ connectionString: connectionString() });

  try {
    await client.connect();
    await client.query("BEGIN");

    // Check if organizer already exists
    const checkRes = await client.query(
      `SELECT id, verification_status FROM organizations WHERE lower(email) = $1`,
      [ORGANIZER_EMAIL]
    );

    if (checkRes.rows.length > 0) {
      const organizerId = checkRes.rows[0].id;
      console.log(`[demo] Organizer dengan email ${ORGANIZER_EMAIL} sudah terdaftar. Memperbarui verifikasi...`);
      
      // Ensure verification record exists for APPROVED organizers
      const currentStatus = checkRes.rows[0].verification_status;
      if (currentStatus === 'APPROVED') {
        const verCheck = await client.query(
          `SELECT id FROM organization_verifications WHERE organization_id = $1 AND status = 'APPROVED'`,
          [organizerId]
        );
        if (verCheck.rows.length === 0) {
          await client.query(
            `
              INSERT INTO organization_verifications (
                organization_id, status, created_at, reviewed_at, reviewed_by, notes
              )
              VALUES ($1, 'APPROVED', now() - interval '1 day', now(), NULL, 'Auto-approved demo account')
            `,
            [organizerId]
          );
          console.log(`[demo] Verification record created for existing organizer.`);
        }
      }
      await client.query("COMMIT");
      console.log("==================================================");
      console.log(" DEMO ORGANIZER SUDAH ADA (DIPERBARUI)");
      console.log("==================================================");
      console.log(`  Email    : ${ORGANIZER_EMAIL}`);
      console.log(`  Password : ${ORGANIZER_PASSWORD}`);
      console.log(`  Nama     : ${ORGANIZER_NAME}`);
      console.log(`  Org ID   : ${organizerId}`);
      console.log(`  Status   : APPROVED (verified)`);
      console.log("");
      console.log("Login di: http://localhost:3000/login");
      console.log("Atau panel penyelenggara: http://localhost:3000/organizer");
      return;
    }

    const passwordHash = await argon2.hash(ORGANIZER_PASSWORD, ARGON2_OPTIONS);

    // Create organization with APPROVED status
    const organizerResult = await client.query<{ id: string }>(
      `
        INSERT INTO organizations (
          email, password_hash, name, verification_status, email_verified_at
        )
        VALUES ($1, $2, $3, 'APPROVED', now())
        RETURNING id
      `,
      [ORGANIZER_EMAIL, passwordHash, ORGANIZER_NAME]
    );

    const organizerId = organizerResult.rows[0]?.id;
    if (!organizerId) {
      throw new Error("Organisasi demo tidak terbentuk.");
    }

    // Create organization verification record (APPROVED)
    // reviewed_by can be NULL (no admin required for demo auto-approval)
    await client.query(
      `
        INSERT INTO organization_verifications (
          organization_id, status, created_at, reviewed_at, reviewed_by, notes
        )
        VALUES ($1, 'APPROVED', now() - interval '1 day', now(), NULL, 'Auto-approved demo account')
      `,
      [organizerId]
    );

    await client.query("COMMIT");

    console.log("==================================================");
    console.log(" DEMO ORGANIZER BERHASIL DIBUAT");
    console.log("==================================================");
    console.log(`  Email    : ${ORGANIZER_EMAIL}`);
    console.log(`  Password : ${ORGANIZER_PASSWORD}`);
    console.log(`  Nama     : ${ORGANIZER_NAME}`);
    console.log(`  Org ID   : ${organizerId}`);
    console.log(`  Status   : APPROVED (verified)`);
    console.log("");
    console.log("Login di: http://localhost:3000/login");
    console.log("Atau panel penyelenggara: http://localhost:3000/organizer");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[demo] Gagal membuat demo organizer:", error);
    throw error;
  } finally {
    await client.end().catch(() => {});
  }
}

seedDemoOrganizer();