import { Inject, Injectable } from "@nestjs/common";
import {
  admins,
  organizationVerifications,
  organizations,
  students,
} from "@ruang-tumbuh/db";
import { and, eq, exists, sql } from "drizzle-orm";
import { DB, type DbConnection } from "../db/db.module.js";
import { notDeleted } from "../db/not-deleted.js";
import type {
  AuthenticatedAccount,
  SessionAccountType,
} from "./account.types.js";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Satu pintu pembacaan akun dari tabel asal. Guard memakai hasil ini untuk
 * memeriksa `deleted_at`, `email_verified_at`, dan `verification_status`
 * terkini (S-02, S-08).
 */
@Injectable()
export class AccountLoader {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async load(
    accountType: SessionAccountType,
    id: string,
  ): Promise<AuthenticatedAccount | null> {
    if (!UUID_PATTERN.test(id)) {
      return null;
    }

    if (accountType === "STUDENT") {
      return this.loadStudent(id);
    }

    if (accountType === "ORGANIZER") {
      return this.loadOrganizer(id);
    }

    if (accountType === "ADMIN") {
      return this.loadAdmin(id);
    }

    return null;
  }

  private async loadStudent(id: string): Promise<AuthenticatedAccount | null> {
    const [row] = await this.connection.db
      .select({
        id: students.id,
        email: students.email,
        fullName: students.fullName,
        emailVerifiedAt: students.emailVerifiedAt,
        passwordChangedAt: students.passwordChangedAt,
      })
      .from(students)
      .where(and(eq(students.id, id), notDeleted(students)))
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      accountType: "STUDENT",
      role: "STUDENT",
      email: row.email,
      displayName: row.fullName,
      emailVerified: row.emailVerifiedAt !== null,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: row.passwordChangedAt,
    };
  }

  private async loadOrganizer(
    id: string,
  ): Promise<AuthenticatedAccount | null> {
    const [row] = await this.connection.db
      .select({
        id: organizations.id,
        email: organizations.email,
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
      .where(and(eq(organizations.id, id), notDeleted(organizations)))
      .limit(1);

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      accountType: "ORGANIZER",
      role: "ORGANIZER",
      email: row.email,
      displayName: row.name,
      emailVerified: row.emailVerifiedAt !== null,
      verificationStatus: row.verificationStatus,
      hasSubmission: Boolean(row.hasSubmission),
      passwordChangedAt: row.passwordChangedAt,
    };
  }

  private async loadAdmin(id: string): Promise<AuthenticatedAccount | null> {
    const [row] = await this.connection.db
      .select({
        id: admins.id,
        email: admins.email,
        fullName: admins.fullName,
        passwordChangedAt: admins.passwordChangedAt,
      })
      .from(admins)
      .where(eq(admins.id, id))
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
    };
  }
}
