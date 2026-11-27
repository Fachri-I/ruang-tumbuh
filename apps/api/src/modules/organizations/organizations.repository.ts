import { Inject, Injectable } from "@nestjs/common";
import { organizationVerifications, organizations } from "@ruang-tumbuh/db";
import { and, desc, eq, isNull } from "drizzle-orm";
import { DB, type DbConnection } from "../../common/db/db.module.js";

export interface OrganizerProfileRecord {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  emailVerifiedAt: Date | null;
  verificationStatus: "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";
  hasSubmission: boolean;
  approvedAt: Date | null;
}

/**
 * A-19: profil penyelenggara beserta status verifikasi terkini. Semua query
 * dimulai dari `account.id` sehingga organisasi lain tidak dapat dibaca
 * (S-09). `approvedAt` diambil dari `reviewed_at` pengajuan `APPROVED`
 * terakhir.
 */
@Injectable()
export class OrganizationsRepository {
  constructor(@Inject(DB) private readonly connection: DbConnection) {}

  async findProfile(organizationId: string): Promise<OrganizerProfileRecord | null> {
    const [organization] = await this.connection.db
      .select({
        id: organizations.id,
        name: organizations.name,
        email: organizations.email,
        createdAt: organizations.createdAt,
        emailVerifiedAt: organizations.emailVerifiedAt,
        verificationStatus: organizations.verificationStatus,
      })
      .from(organizations)
      .where(
        and(
          eq(organizations.id, organizationId),
          isNull(organizations.deletedAt),
        ),
      )
      .limit(1);

    if (!organization) {
      return null;
    }

    const [submissions, approved] = await Promise.all([
      this.connection.db
        .select({ id: organizationVerifications.id })
        .from(organizationVerifications)
        .where(eq(organizationVerifications.organizationId, organizationId))
        .limit(1),
      this.connection.db
        .select({ reviewedAt: organizationVerifications.reviewedAt })
        .from(organizationVerifications)
        .where(
          and(
            eq(organizationVerifications.organizationId, organizationId),
            eq(organizationVerifications.status, "APPROVED"),
          ),
        )
        .orderBy(desc(organizationVerifications.reviewedAt))
        .limit(1),
    ]);

    return {
      ...organization,
      hasSubmission: submissions.length > 0,
      approvedAt: approved[0]?.reviewedAt ?? null,
    };
  }
}
