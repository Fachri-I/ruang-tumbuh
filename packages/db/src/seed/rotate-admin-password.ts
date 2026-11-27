import path from "node:path";
import { fileURLToPath } from "node:url";
import { PasswordSchema } from "@ruang-tumbuh/shared";
import argon2 from "argon2";
import * as dotenv from "dotenv";
import pg from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const { Client } = pg;

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
} as const;

/** S-07: kata sandi baru hanya dari secret manager, tidak pernah dicetak. */
function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`[db:rotate] Gagal: variabel ${name} wajib diisi.`);
    process.exit(1);
  }
  return value;
}

/**
 * Rotasi kata sandi admin (S-07, temuan 18). Mengisi `password_changed_at`
 * dengan `now()` sehingga seluruh sesi admin lama dicabut oleh
 * `JwtAuthGuard` (D-13). Tidak ada endpoint ganti kata sandi admin.
 */
async function rotateAdminPassword() {
  const email = requiredEnv("ADMIN_EMAIL").toLowerCase();
  const newPassword = requiredEnv("ADMIN_NEW_PASSWORD");
  const connectionString =
    process.env.DATABASE_URL ||
    "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

  const policy = PasswordSchema.safeParse(newPassword);
  if (!policy.success) {
    console.error(
      `[db:rotate] Gagal: kata sandi baru tidak memenuhi kebijakan: ${
        policy.error.issues[0]?.message ?? "tidak valid"
      }`,
    );
    process.exit(1);
  }

  const client = new Client({ connectionString });
  try {
    await client.connect();

    const existing = await client.query(
      `SELECT id FROM admins WHERE lower(email) = $1`,
      [email],
    );
    if (existing.rows.length === 0) {
      console.error(
        `[db:rotate] Gagal: admin dengan email ${email} tidak ditemukan.`,
      );
      process.exit(1);
    }

    const passwordHash = await argon2.hash(newPassword, ARGON2_OPTIONS);

    const updated = await client.query(
      `
        UPDATE admins
           SET password_hash = $2,
               password_changed_at = now()
         WHERE lower(email) = $1
        RETURNING id
      `,
      [email, passwordHash],
    );

    if (updated.rows.length === 0) {
      console.error(`[db:rotate] Gagal: tidak ada baris admin yang diperbarui.`);
      process.exit(1);
    }

    console.log(
      `[db:rotate] Kata sandi admin ${email} berhasil dirotasi. Seluruh sesi lama dicabut.`,
    );
  } catch (err) {
    console.error("[db:rotate] Gagal merotasi kata sandi admin:", err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

rotateAdminPassword();
