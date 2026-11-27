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

/** S-07: tidak ada nilai bawaan untuk kredensial admin. */
function requiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`[db:seed] Gagal: variabel ${name} wajib diisi.`);
    process.exit(1);
  }
  return value;
}

async function seedAdmin() {
  const email = requiredEnv("SEED_ADMIN_EMAIL").toLowerCase();
  const password = requiredEnv("SEED_ADMIN_PASSWORD");
  const fullName =
    process.env.SEED_ADMIN_NAME?.trim() || "Super Administrator";
  const connectionString =
    process.env.DATABASE_URL ||
    "postgres://postgres:postgres@localhost:5432/ruang_tumbuh";

  const policy = PasswordSchema.safeParse(password);
  if (!policy.success) {
    console.error(
      `[db:seed] Gagal: kata sandi admin tidak memenuhi kebijakan: ${
        policy.error.issues[0]?.message ?? "tidak valid"
      }`,
    );
    process.exit(1);
  }

  const client = new Client({ connectionString });
  try {
    await client.connect();

    // Keunikan email lintas tiga tabel (S-12). Seed tidak menimpa akun yang ada.
    const checkRes = await client.query(
      `
        SELECT 'admin' AS type FROM admins WHERE lower(email) = $1
        UNION ALL
        SELECT 'student' AS type FROM students WHERE lower(email) = $1
        UNION ALL
        SELECT 'organization' AS type FROM organizations WHERE lower(email) = $1
      `,
      [email],
    );
    if (checkRes.rows.length > 0) {
      console.log(
        `[db:seed] Akun dengan email ${email} sudah terdaftar. Melewati seeding.`,
      );
      return;
    }

    const passwordHash = await argon2.hash(password, ARGON2_OPTIONS);

    await client.query(
      `INSERT INTO admins (email, password_hash, full_name) VALUES ($1, $2, $3)`,
      [email, passwordHash, fullName],
    );

    console.log(`[db:seed] Super Admin berhasil dibuat: ${email}`);
  } catch (err) {
    console.error("[db:seed] Gagal melakukan seeding admin:", err);
    process.exit(1);
  } finally {
    await client.end();
  }
}

seedAdmin();
