import { Inject, Injectable } from "@nestjs/common";
import {
  admins,
  emailVerificationTokens,
  organizationVerifications,
  organizations,
  passwordResetTokens,
  students,
} from "@ruang-tumbuh/db";
import type { TokenAccountType } from "@ruang-tumbuh/shared";
import { and, eq, exists, gt, isNull, sql } from "drizzle-orm";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { DB, type DbConnection } from "../../common/db/db.module.js";
import { withTx, type Tx } from "../../common/db/with-tx.js";

export interface CreateStudentRecord {
  email: string;
  passwordHash: string;
  fullName: string;
  nim: string | null;
}

export interface CreateOrganizerRecord {
  email: string;
  passwordHash: string;
  name: string;
}

export interface CreatedAccount {
  id: string;
}

/** Akun yang masih menunggu verifikasi email (A-04). */
export interface UnverifiedAccount {
  id: string;
  accountType: TokenAccountType;
}

/** Akun pemilik token reset yang masih berlaku (A-09). */
export interface PasswordResetAccount {
  id: string;
  accountType: TokenAccountType;
  passwordHash: string;
}

/** Akun yang dapat menerima tautan reset (A-08). */
export interface PasswordAccount {
  id: string;
  accountType: TokenAccountType;
}

/**
 * Kandidat login beserta hash kata sandi. Hash tidak pernah keluar dari
 * service autentikasi dan tidak masuk presenter `Account`.
 */
export interface LoginCandidate extends AuthenticatedAccount {
  passwordHash: string;
}

/**
 * Mengunci email memakai advisory lock transaksi. Kunci ini wajib karena
 * unique index hanya menjaga keunikan per tabel, sedangkan email harus unik
 * lintas `students`, `organizations`, dan `admins` (S-12).
 */
export async function lockEmail(tx: Tx, email: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtext(${email.toLowerCase()}))`,
  );
}

export async function emailExistsAnywhere(
  tx: Tx,
  email: string,
): Promise<boolean> {
  const normalized = email.toLowerCase();

  const [student] = await tx
    .select({ id: students.id })
    .from(students)
    .where(sql`lower(${students.email}) = ${normalized}`)
    .limit(1);
  if (student) {
    return true;
  }

  const [organizer] = await tx
    .select({ id: organizations.id })
    .from(organizations)
    .where(sql`lower(${organizations.email}) = ${normalized}`)
    .limit(1);
  if (organizer) {
    return true;
  }

  const [admin] = await tx
    .select({ id: admins.id })
    .from(admins)
    .where(sql`lower(${admins.email}) = ${normalized}`)
    .limit(1);

  return Boolean(admin);
}

@Injectable()
export class AuthRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async createStudent(
    record: CreateStudentRecord,
  ): Promise<CreatedAccount | null> {
    return withTx(this.connection.db, async (tx) => {
      await lockEmail(tx, record.email);

      if (await emailExistsAnywhere(tx, record.email)) {
        return null;
      }

      const [row] = await tx
        .insert(students)
        .values({
          email: record.email,
          passwordHash: record.passwordHash,
          fullName: record.fullName,
          nim: record.nim,
        })
        .returning({ id: students.id });

      return row ?? null;
    });
  }

  async createOrganizer(
    record: CreateOrganizerRecord,
  ): Promise<CreatedAccount | null> {
    return withTx(this.connection.db, async (tx) => {
      await lockEmail(tx, record.email);

      if (await emailExistsAnywhere(tx, record.email)) {
        return null;
      }

      const [row] = await tx
        .insert(organizations)
        .values({
          email: record.email,
          passwordHash: record.passwordHash,
          name: record.name,
        })
        .returning({ id: organizations.id });

      return row ?? null;
    });
  }

  /**
   * A-03: menandai token terpakai dan mengisi `email_verified_at` dalam satu
   * transaksi. Baris token dikunci `FOR UPDATE` agar dua permintaan paralel
   * dengan token sama hanya menghasilkan satu keberhasilan. Akun yang sudah
   * terverifikasi tetap `200` dengan stempel lama dipertahankan (`coalesce`).
   *
   * `null` berarti token tidak ada, kedaluwarsa, terpakai, atau akunnya
   * terhapus. Pemanggil tidak membedakan keempatnya (A-03).
   */
  async consumeEmailVerification(
    tokenHash: string,
  ): Promise<TokenAccountType | null> {
    return withTx(this.connection.db, async (tx) => {
      const [token] = await tx
        .select({
          id: emailVerificationTokens.id,
          accountType: emailVerificationTokens.accountType,
          accountId: emailVerificationTokens.accountId,
        })
        .from(emailVerificationTokens)
        .where(
          and(
            eq(emailVerificationTokens.tokenHash, tokenHash),
            isNull(emailVerificationTokens.usedAt),
            gt(emailVerificationTokens.expiresAt, new Date()),
          ),
        )
        .limit(1)
        .for("update");

      if (!token) {
        return null;
      }

      const now = new Date();

      if (token.accountType === "STUDENT") {
        const updated = await tx
          .update(students)
          .set({
            emailVerifiedAt: sql`coalesce(${students.emailVerifiedAt}, ${now})`,
          })
          .where(
            and(eq(students.id, token.accountId), isNull(students.deletedAt)),
          )
          .returning({ id: students.id });

        if (updated.length === 0) {
          return null;
        }
      } else {
        const updated = await tx
          .update(organizations)
          .set({
            emailVerifiedAt: sql`coalesce(${organizations.emailVerifiedAt}, ${now})`,
          })
          .where(
            and(
              eq(organizations.id, token.accountId),
              isNull(organizations.deletedAt),
            ),
          )
          .returning({ id: organizations.id });

        if (updated.length === 0) {
          return null;
        }
      }

      await tx
        .update(emailVerificationTokens)
        .set({ usedAt: now })
        .where(eq(emailVerificationTokens.id, token.id));

      return token.accountType;
    });
  }

  /**
   * A-04: hanya akun yang ada, belum terverifikasi, dan belum dihapus yang
   * boleh menerima tautan baru. Pencarian memakai `lower(email)` agar sama
   * dengan aturan sign up dan login.
   */
  async findUnverifiedAccount(
    email: string,
  ): Promise<UnverifiedAccount | null> {
    const normalized = email.toLowerCase();

    const [studentRows, organizerRows] = await Promise.all([
      this.connection.db
        .select({ id: students.id })
        .from(students)
        .where(
          and(
            sql`lower(${students.email}) = ${normalized}`,
            isNull(students.emailVerifiedAt),
            isNull(students.deletedAt),
          ),
        )
        .limit(1),
      this.connection.db
        .select({ id: organizations.id })
        .from(organizations)
        .where(
          and(
            sql`lower(${organizations.email}) = ${normalized}`,
            isNull(organizations.emailVerifiedAt),
            isNull(organizations.deletedAt),
          ),
        )
        .limit(1),
    ]);

    const student = studentRows[0];
    if (student) {
      return { id: student.id, accountType: "STUDENT" };
    }

    const organizer = organizerRows[0];
    if (organizer) {
      return { id: organizer.id, accountType: "ORGANIZER" };
    }

    return null;
  }

  /**
   * A-08: hanya `students` dan `organizations` yang dapat menerima tautan
   * reset; email admin diperlakukan sebagai tidak terdaftar (S-06). Akun
   * terhapus dilewati.
   */
  async findAccountForPasswordReset(
    email: string,
  ): Promise<PasswordAccount | null> {
    const normalized = email.toLowerCase();

    const [studentRows, organizerRows] = await Promise.all([
      this.connection.db
        .select({ id: students.id })
        .from(students)
        .where(
          and(
            sql`lower(${students.email}) = ${normalized}`,
            isNull(students.deletedAt),
          ),
        )
        .limit(1),
      this.connection.db
        .select({ id: organizations.id })
        .from(organizations)
        .where(
          and(
            sql`lower(${organizations.email}) = ${normalized}`,
            isNull(organizations.deletedAt),
          ),
        )
        .limit(1),
    ]);

    const student = studentRows[0];
    if (student) {
      return { id: student.id, accountType: "STUDENT" };
    }

    const organizer = organizerRows[0];
    if (organizer) {
      return { id: organizer.id, accountType: "ORGANIZER" };
    }

    return null;
  }

  /** Hash kata sandi akun aktif untuk verifikasi A-10. */
  async findPasswordHash(
    accountType: TokenAccountType,
    accountId: string,
  ): Promise<string | null> {
    if (accountType === "STUDENT") {
      const [row] = await this.connection.db
        .select({ passwordHash: students.passwordHash })
        .from(students)
        .where(
          and(eq(students.id, accountId), isNull(students.deletedAt)),
        )
        .limit(1);
      return row?.passwordHash ?? null;
    }

    if (accountType === "ORGANIZER") {
      const [row] = await this.connection.db
        .select({ passwordHash: organizations.passwordHash })
        .from(organizations)
        .where(
          and(
            eq(organizations.id, accountId),
            isNull(organizations.deletedAt),
          ),
        )
        .limit(1);
      return row?.passwordHash ?? null;
    }

    return null;
  }

  /**
   * A-09: membaca akun pemilik token reset yang masih berlaku beserta hash
   * lama, dipakai untuk menolak kata sandi baru yang sama dengan yang lama
   * sebelum transaksi pengubahan (S-01).
   */
  async findAccountByResetToken(
    tokenHash: string,
  ): Promise<PasswordResetAccount | null> {
    const [token] = await this.connection.db
      .select({
        accountType: passwordResetTokens.accountType,
        accountId: passwordResetTokens.accountId,
      })
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, tokenHash),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, new Date()),
        ),
      )
      .limit(1);

    if (!token) {
      return null;
    }

    const passwordHash = await this.findPasswordHash(
      token.accountType,
      token.accountId,
    );
    if (!passwordHash) {
      return null;
    }

    return {
      id: token.accountId,
      accountType: token.accountType,
      passwordHash,
    };
  }

  /**
   * A-09: `UPDATE ... RETURNING` menandai token terpakai secara atomik agar
   * dua permintaan paralel dengan token sama hanya satu yang lolos. Perubahan
   * kata sandi dan `password_changed_at` berada dalam transaksi yang sama.
   */
  async resetPassword(
    tokenHash: string,
    passwordHash: string,
  ): Promise<PasswordAccount | null> {
    return withTx(this.connection.db, async (tx) => {
      const [token] = await tx
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(
          and(
            eq(passwordResetTokens.tokenHash, tokenHash),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, new Date()),
          ),
        )
        .returning({
          accountType: passwordResetTokens.accountType,
          accountId: passwordResetTokens.accountId,
        });

      if (!token) {
        return null;
      }

      const now = new Date();
      const updated =
        token.accountType === "STUDENT"
          ? await tx
              .update(students)
              .set({ passwordHash, passwordChangedAt: now })
              .where(
                and(
                  eq(students.id, token.accountId),
                  isNull(students.deletedAt),
                ),
              )
              .returning({ id: students.id })
          : await tx
              .update(organizations)
              .set({ passwordHash, passwordChangedAt: now })
              .where(
                and(
                  eq(organizations.id, token.accountId),
                  isNull(organizations.deletedAt),
                ),
              )
              .returning({ id: organizations.id });

      if (updated.length === 0) {
        return null;
      }

      return { id: token.accountId, accountType: token.accountType };
    });
  }

  /**
   * A-10: mengganti hash dan mengisi `password_changed_at` dalam satu
   * pernyataan atomik. `null` berarti akun sudah tidak ada atau terhapus.
   */
  async updatePassword(
    accountType: TokenAccountType,
    accountId: string,
    passwordHash: string,
  ): Promise<Date | null> {
    const now = new Date();

    const updated =
      accountType === "STUDENT"
        ? await this.connection.db
            .update(students)
            .set({ passwordHash, passwordChangedAt: now })
            .where(
              and(eq(students.id, accountId), isNull(students.deletedAt)),
            )
            .returning({ id: students.id })
        : accountType === "ORGANIZER"
          ? await this.connection.db
              .update(organizations)
              .set({ passwordHash, passwordChangedAt: now })
              .where(
                and(
                  eq(organizations.id, accountId),
                  isNull(organizations.deletedAt),
                ),
              )
              .returning({ id: organizations.id })
          : [];

    return updated.length > 0 ? now : null;
  }

  /**
   * A-05 hanya memeriksa `students` dan `organizations`, tidak pernah
   * `admins` (S-06). Akun dengan `deleted_at` tidak dapat login (S-04).
   */
  async findLoginCandidate(email: string): Promise<LoginCandidate | null> {
    const normalized = email.toLowerCase();

    const [studentRows, organizerRows] = await Promise.all([
      this.connection.db
        .select({
          id: students.id,
          email: students.email,
          passwordHash: students.passwordHash,
          fullName: students.fullName,
          emailVerifiedAt: students.emailVerifiedAt,
          passwordChangedAt: students.passwordChangedAt,
        })
        .from(students)
        .where(
          and(
            sql`lower(${students.email}) = ${normalized}`,
            isNull(students.deletedAt),
          ),
        )
        .limit(1),
      this.connection.db
        .select({
          id: organizations.id,
          email: organizations.email,
          passwordHash: organizations.passwordHash,
          name: organizations.name,
          emailVerifiedAt: organizations.emailVerifiedAt,
          verificationStatus: organizations.verificationStatus,
          passwordChangedAt: organizations.passwordChangedAt,
          hasSubmission: exists(
            this.connection.db
              .select({ value: sql`1` })
              .from(organizationVerifications)
              .where(
                eq(organizationVerifications.organizationId, organizations.id),
              ),
          ),
        })
        .from(organizations)
        .where(
          and(
            sql`lower(${organizations.email}) = ${normalized}`,
            isNull(organizations.deletedAt),
          ),
        )
        .limit(1),
    ]);

    const student = studentRows[0];
    if (student) {
      return {
        id: student.id,
        accountType: "STUDENT",
        role: "STUDENT",
        email: student.email,
        displayName: student.fullName,
        emailVerified: student.emailVerifiedAt !== null,
        verificationStatus: null,
        hasSubmission: false,
        passwordChangedAt: student.passwordChangedAt,
        passwordHash: student.passwordHash,
      };
    }

    const organizer = organizerRows[0];
    if (organizer) {
      return {
        id: organizer.id,
        accountType: "ORGANIZER",
        role: "ORGANIZER",
        email: organizer.email,
        displayName: organizer.name,
        emailVerified: organizer.emailVerifiedAt !== null,
        verificationStatus: organizer.verificationStatus,
        hasSubmission: Boolean(organizer.hasSubmission),
        passwordChangedAt: organizer.passwordChangedAt,
        passwordHash: organizer.passwordHash,
      };
    }

    return null;
  }

  /**
   * A-35 hanya membaca tabel `admins`, tidak pernah `students` atau
   * `organizations` (S-06). Tabel admin tidak memiliki `deleted_at`, sehingga
   * baris yang ada selalu dianggap aktif; penghapusan dilakukan manual.
   */
  async findAdminLoginCandidate(
    email: string,
  ): Promise<LoginCandidate | null> {
    const normalized = email.toLowerCase();

    const [row] = await this.connection.db
      .select({
        id: admins.id,
        email: admins.email,
        passwordHash: admins.passwordHash,
        fullName: admins.fullName,
        passwordChangedAt: admins.passwordChangedAt,
      })
      .from(admins)
      .where(sql`lower(${admins.email}) = ${normalized}`)
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      accountType: "ADMIN",
      role: "SUPER_ADMIN",
      email: row.email,
      displayName: row.fullName,
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: row.passwordChangedAt,
      passwordHash: row.passwordHash,
    };
  }
}
