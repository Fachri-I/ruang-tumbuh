import path from "node:path";
import { fileURLToPath } from "node:url";
import argon2 from "argon2";
import * as dotenv from "dotenv";
import pg, { type Client as PgClient } from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const { Client } = pg;

const ORGANIZERS = [
  {
    email: "hmj.ekonomi@uin-walisongo.ac.id",
    password: "Rahasia#2026",
    name: "HMJ Ekonomi Syariah UIN Walisongo",
    verificationStatus: "APPROVED" as const,
    id: "44444444-4444-4444-8444-444444444444",
  },
  {
    email: "bem.fst@uin-walisongo.ac.id",
    password: "Rahasia#2026",
    name: "BEM Fakultas Sains dan Teknologi",
    verificationStatus: "PENDING" as const,
    id: "55555555-5555-4555-8555-555555555555",
  },
] as const;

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

async function seedMswOrganizers(): Promise<void> {
  const client = new Client({ connectionString: connectionString() });

  try {
    await client.connect();

    for (const org of ORGANIZERS) {
      await client.query("BEGIN");

      // Check if organizer already exists
      const checkRes = await client.query(
        `SELECT id FROM organizations WHERE id = $1 OR lower(email) = $2`,
        [org.id, org.email]
      );

      if (checkRes.rows.length > 0) {
        console.log(`[msw] Organizer ${org.email} sudah terdaftar. Melewati seeding.`);
        await client.query("ROLLBACK");
        continue;
      }

      const passwordHash = await argon2.hash(org.password, ARGON2_OPTIONS);

      // Create organization with fixed UUID
      const organizerResult = await client.query<{ id: string }>(
        `
          INSERT INTO organizations (
            id, email, password_hash, name, verification_status, email_verified_at
          )
          VALUES ($1, $2, $3, $4, $5, now())
          RETURNING id
        `,
        [org.id, org.email, passwordHash, org.name, org.verificationStatus]
      );

      const organizerId = organizerResult.rows[0]?.id;
      if (!organizerId) {
        throw new Error(`Organisasi ${org.email} tidak terbentuk.`);
      }

      // Create organization verification record
      if (org.verificationStatus === "APPROVED" || org.verificationStatus === "PENDING") {
        // reviewed_by can be NULL (no admin required for fixture auto-approval)
        await client.query(
          `
            INSERT INTO organization_verifications (
              organization_id, status, created_at, reviewed_at, reviewed_by, notes
            )
            VALUES ($1, $2, now() - interval '1 day', now(), NULL, 'MSW fixture auto-approved')
          `,
          [organizerId, org.verificationStatus]
        );

        // Add documents for APPROVED
        if (org.verificationStatus === "APPROVED") {
          // First get the verification_id
          const verResult = await client.query<{ id: string }>(
            `SELECT id FROM organization_verifications WHERE organization_id = $1 AND status = 'APPROVED'`,
            [organizerId]
          );
          const verificationId = verResult.rows[0]?.id;
          if (verificationId) {
            await client.query(
              `
                INSERT INTO organization_verification_documents (
                  id, verification_id, original_filename, mime_type, size_bytes, created_at, purged
                )
                VALUES ($1, $2, 'sk-kepengurusan.pdf', 'application/pdf', 482113, now() - interval '1 day', false)
              `,
              ["99999999-9999-4999-8999-999999999992", verificationId]
            );
          }
        }
      }

      await client.query("COMMIT");

      console.log("==================================================");
      console.log(` MSW ORGANIZER BERHASIL DIBUAT: ${org.email}`);
      console.log("==================================================");
      console.log(`  Email    : ${org.email}`);
      console.log(`  Password : ${org.password}`);
      console.log(`  Nama     : ${org.name}`);
      console.log(`  Org ID   : ${organizerId}`);
      console.log(`  Status   : ${org.verificationStatus}`);
      console.log("");
    }
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[msw] Gagal membuat MSW organizers:", error);
    throw error;
  } finally {
    await client.end().catch(() => {});
  }
}

seedMswOrganizers();