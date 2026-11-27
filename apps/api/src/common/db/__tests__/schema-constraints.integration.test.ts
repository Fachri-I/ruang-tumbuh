import { randomUUID } from "node:crypto";
import {
  admins,
  createDb,
  emailVerificationTokens,
  eventRegistrations,
  events,
  organizationVerificationDocuments,
  organizationVerifications,
  organizations,
  passwordResetTokens,
  students,
} from "@ruang-tumbuh/db";
import { inArray, like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const integration = TEST_DATABASE_URL ? describe : describe.skip;
const PREFIX = "it-w2-15-";

interface PgErrorLike {
  code?: string;
  constraint?: string;
  message?: string;
}

async function expectPgError(
  action: Promise<unknown>,
  code: string,
  constraint?: string,
): Promise<void> {
  try {
    await action;
    throw new Error("Seharusnya operasi ditolak database");
  } catch (error) {
    const pgError = error as PgErrorLike;
    expect(pgError.code).toBe(code);
    if (constraint) {
      expect(pgError.constraint).toBe(constraint);
    }
  }
}

/**
 * W2-15 (BACKEND 14): setiap CHECK, UNIQUE, trigger, dan `updated_at` diuji
 * terhadap PostgreSQL sungguhan yang sudah dimigrasi. Uji ini tidak memakai
 * Testcontainers karena lingkungan pengembangan memakai PostgreSQL lokal;
 * deviasi dicatat di `docs/task.md`.
 */
integration("constraint dan trigger skema (PostgreSQL)", () => {
  let connection: ReturnType<typeof createDb>;

  const organizationIds: string[] = [];
  const studentIds: string[] = [];
  const adminIds: string[] = [];
  const eventIds: string[] = [];
  const verificationIds: string[] = [];
  const documentIds: string[] = [];
  const registrationIds: string[] = [];
  const emailTokenIds: string[] = [];
  const resetTokenIds: string[] = [];

  const eventDate = new Date("2026-12-01T03:00:00.000Z");
  const deadline = new Date("2026-11-20T03:00:00.000Z");

  beforeAll(() => {
    connection = createDb(TEST_DATABASE_URL as string, 5);
  });

  afterAll(async () => {
    if (documentIds.length > 0) {
      await connection.db
        .delete(organizationVerificationDocuments)
        .where(inArray(organizationVerificationDocuments.id, documentIds));
    }
    if (verificationIds.length > 0) {
      await connection.db
        .delete(organizationVerifications)
        .where(inArray(organizationVerifications.id, verificationIds));
    }
    if (registrationIds.length > 0) {
      await connection.db
        .delete(eventRegistrations)
        .where(inArray(eventRegistrations.id, registrationIds));
    }
    if (emailTokenIds.length > 0) {
      await connection.db
        .delete(emailVerificationTokens)
        .where(inArray(emailVerificationTokens.id, emailTokenIds));
    }
    if (resetTokenIds.length > 0) {
      await connection.db
        .delete(passwordResetTokens)
        .where(inArray(passwordResetTokens.id, resetTokenIds));
    }
    if (eventIds.length > 0) {
      await connection.db.delete(events).where(inArray(events.id, eventIds));
    }
    if (studentIds.length > 0) {
      await connection.db
        .delete(students)
        .where(inArray(students.id, studentIds));
    }
    if (organizationIds.length > 0) {
      await connection.db
        .delete(organizations)
        .where(inArray(organizations.id, organizationIds));
    }
    if (adminIds.length > 0) {
      await connection.db.delete(admins).where(inArray(admins.id, adminIds));
    }

    // Sisa baris dari percobaan yang gagal di tengah uji.
    await connection.db
      .delete(students)
      .where(like(students.email, `${PREFIX}%`));
    await connection.db
      .delete(organizations)
      .where(like(organizations.email, `${PREFIX}%`));
    await connection.db.delete(admins).where(like(admins.email, `${PREFIX}%`));

    await connection.pool.end();
  });

  function tokenHashValue(): string {
    return `${randomUUID()}${randomUUID()}`.replace(/-/g, "");
  }

  async function createOrganization(
    suffix = randomUUID(),
  ): Promise<string> {
    const [row] = await connection.db
      .insert(organizations)
      .values({
        email: `${PREFIX}${suffix}@walisongo.ac.id`,
        passwordHash: "argon2-hash",
        name: "Organisasi Uji W2-15",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: organizations.id });

    organizationIds.push(row!.id);
    return row!.id;
  }

  async function createStudent(suffix = randomUUID()): Promise<string> {
    const [row] = await connection.db
      .insert(students)
      .values({
        email: `${PREFIX}${suffix}@gmail.com`,
        passwordHash: "argon2-hash",
        fullName: "Mahasiswa Uji W2-15",
        emailVerifiedAt: new Date(),
      })
      .returning({ id: students.id });

    studentIds.push(row!.id);
    return row!.id;
  }

  async function createAdmin(suffix = randomUUID()): Promise<string> {
    const [row] = await connection.db
      .insert(admins)
      .values({
        email: `${PREFIX}admin-${suffix}@ruangtumbuh.local`,
        passwordHash: "argon2-hash",
        fullName: "Admin Uji W2-15",
      })
      .returning({ id: admins.id });

    adminIds.push(row!.id);
    return row!.id;
  }

  function completeEvent(organizerId: string) {
    return {
      organizerId,
      title: "Acara Lengkap Uji W2-15",
      category: "SEMINAR" as const,
      location: "Auditorium",
      description: "Deskripsi acara uji.",
      eventDate,
      registrationDeadline: deadline,
      maxQuota: 100,
      status: "PUBLISHED" as const,
      publishedAt: new Date("2026-11-01T03:00:00.000Z"),
    };
  }

  async function createEvent(
    values: Record<string, unknown>,
  ): Promise<string> {
    const [row] = await connection.db
      .insert(events)
      .values(values as never)
      .returning({ id: events.id });

    eventIds.push(row!.id);
    return row!.id;
  }

  async function createVerification(
    organizationId: string,
    values: Record<string, unknown> = {},
  ): Promise<string> {
    const [row] = await connection.db
      .insert(organizationVerifications)
      .values({
        organizationId,
        status: "PENDING",
        ...values,
      } as never)
      .returning({ id: organizationVerifications.id });

    verificationIds.push(row!.id);
    return row!.id;
  }

  async function createRegistration(
    eventId: string,
    studentId: string,
    values: Record<string, unknown> = {},
  ): Promise<string> {
    const [row] = await connection.db
      .insert(eventRegistrations)
      .values({
        eventId,
        studentId,
        ...values,
      } as never)
      .returning({ id: eventRegistrations.id });

    registrationIds.push(row!.id);
    return row!.id;
  }

  describe("events", () => {
    it("chk_complete menolak acara terbit yang belum lengkap", async () => {
      const organizerId = await createOrganization();
      const { category: _category, ...incomplete } = completeEvent(organizerId);

      await expectPgError(
        connection.db.insert(events).values(incomplete as never),
        "23514",
        "chk_complete",
      );
    });

    it("chk_max_quota menolak kuota 0 dan di atas 100000", async () => {
      const organizerId = await createOrganization();

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Kuota Nol",
          maxQuota: 0,
        }),
        "23514",
        "chk_max_quota",
      );

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Kuota Terlalu Besar",
          maxQuota: 100_001,
        }),
        "23514",
        "chk_max_quota",
      );
    });

    it("chk_quota menolak current_registered negatif atau melebihi kuota", async () => {
      const organizerId = await createOrganization();

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Pendaftar Negatif",
          maxQuota: 10,
          currentRegistered: -1,
        }),
        "23514",
        "chk_quota",
      );

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Pendaftar Melebihi Kuota",
          maxQuota: 5,
          currentRegistered: 6,
        }),
        "23514",
        "chk_quota",
      );
    });

    it("chk_dates menolak tenggat setelah tanggal acara", async () => {
      const organizerId = await createOrganization();

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Tenggat Terbalik",
          eventDate: deadline,
          registrationDeadline: eventDate,
        }),
        "23514",
        "chk_dates",
      );
    });

    it("chk_published_at mengikat status DRAFT dengan published_at", async () => {
      const organizerId = await createOrganization();

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Draf Punya published_at",
          publishedAt: new Date(),
        }),
        "23514",
        "chk_published_at",
      );

      const { publishedAt: _publishedAt, ...withoutPublishedAt } =
        completeEvent(organizerId);
      await expectPgError(
        connection.db.insert(events).values(withoutPublishedAt as never),
        "23514",
        "chk_published_at",
      );
    });

    it("chk_cancel mewajibkan alasan dan waktu pembatalan", async () => {
      const organizerId = await createOrganization();
      const values = {
        ...completeEvent(organizerId),
        status: "CANCELLED" as const,
      };

      await expectPgError(
        connection.db.insert(events).values(values),
        "23514",
        "chk_cancel",
      );
    });

    it("chk_draft_delete hanya mengizinkan hapus lunak pada DRAFT", async () => {
      const organizerId = await createOrganization();

      await expectPgError(
        connection.db.insert(events).values({
          ...completeEvent(organizerId),
          deletedAt: new Date(),
        }),
        "23514",
        "chk_draft_delete",
      );
    });

    it("chk_form_array menolak skema bukan array dan lebih dari 10 field", async () => {
      const organizerId = await createOrganization();

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Skema Objek",
          dynamicFormSchema: {} as never,
        }),
        "23514",
        "chk_form_array",
      );

      await expectPgError(
        connection.db.insert(events).values({
          organizerId,
          title: "Skema Sebelas Field",
          dynamicFormSchema: Array.from({ length: 11 }, () => ({})) as never,
        }),
        "23514",
        "chk_form_array",
      );
    });

    it("trg_events_lock_selection mengunci requires_selection setelah terbit", async () => {
      const organizerId = await createOrganization();
      const eventId = await createEvent(completeEvent(organizerId));

      await expectPgError(
        connection.db
          .update(events)
          .set({ requiresSelection: true })
          .where(inArray(events.id, [eventId])),
        "23514",
        "trg_events_lock_selection",
      );
    });
  });

  describe("event_registrations", () => {
    it("uq_registration menolak pendaftaran ganda acara dan mahasiswa", async () => {
      const organizerId = await createOrganization();
      const eventId = await createEvent({ organizerId, title: "Acara Ganda" });
      const studentId = await createStudent();

      await createRegistration(eventId, studentId);

      await expectPgError(
        connection.db.insert(eventRegistrations).values({
          eventId,
          studentId,
        }),
        "23505",
        "uq_registration",
      );
    });

    it("chk_reg_cancelled mengikat status CANCELLED dengan cancelled_at", async () => {
      const organizerId = await createOrganization();
      const eventId = await createEvent({ organizerId, title: "Acara Batal" });
      const studentId = await createStudent();

      await expectPgError(
        connection.db.insert(eventRegistrations).values({
          eventId,
          studentId,
          status: "CANCELLED",
        }),
        "23514",
        "chk_reg_cancelled",
      );

      const otherStudentId = await createStudent();
      await expectPgError(
        connection.db.insert(eventRegistrations).values({
          eventId,
          studentId: otherStudentId,
          status: "REGISTERED",
          cancelledAt: new Date(),
        }),
        "23514",
        "chk_reg_cancelled",
      );
    });

    it("chk_reg_rejected mewajibkan decided_at saat ditolak", async () => {
      const organizerId = await createOrganization();
      const eventId = await createEvent({ organizerId, title: "Acara Seleksi" });
      const studentId = await createStudent();

      await expectPgError(
        connection.db.insert(eventRegistrations).values({
          eventId,
          studentId,
          status: "REJECTED",
        }),
        "23514",
        "chk_reg_rejected",
      );
    });

    it("chk_reg_responses menolak jawaban form berbentuk array", async () => {
      const organizerId = await createOrganization();
      const eventId = await createEvent({ organizerId, title: "Acara Form" });
      const studentId = await createStudent();

      await expectPgError(
        connection.db.insert(eventRegistrations).values({
          eventId,
          studentId,
          dynamicFormResponses: [] as never,
        }),
        "23514",
        "chk_reg_responses",
      );
    });
  });

  describe("verifikasi organisasi", () => {
    it("chk_orgver_reviewed mewajibkan reviewed_at untuk status final", async () => {
      const organizationId = await createOrganization();

      await expectPgError(
        connection.db.insert(organizationVerifications).values({
          organizationId,
          status: "APPROVED",
        }),
        "23514",
        "chk_orgver_reviewed",
      );
    });

    it("chk_orgver_notes mewajibkan catatan pada REJECTED dan NEED_MORE_DOCS", async () => {
      const organizationId = await createOrganization();

      await expectPgError(
        connection.db.insert(organizationVerifications).values({
          organizationId,
          status: "REJECTED",
          reviewedAt: new Date(),
        }),
        "23514",
        "chk_orgver_notes",
      );

      await expectPgError(
        connection.db.insert(organizationVerifications).values({
          organizationId,
          status: "NEED_MORE_DOCS",
          reviewedAt: new Date(),
          notes: "   ",
        }),
        "23514",
        "chk_orgver_notes",
      );
    });

    it("uq_orgver_one_pending hanya mengizinkan satu pengajuan PENDING", async () => {
      const organizationId = await createOrganization();
      await createVerification(organizationId);

      await expectPgError(
        connection.db.insert(organizationVerifications).values({
          organizationId,
          status: "PENDING",
        }),
        "23505",
        "uq_orgver_one_pending",
      );
    });

    it("chk_orgverdoc_size membatasi berkas 1 byte sampai 5 MB", async () => {
      const organizationId = await createOrganization();
      const verificationId = await createVerification(organizationId);

      await expectPgError(
        connection.db.insert(organizationVerificationDocuments).values({
          verificationId,
          documentKey: `legal-documents/${randomUUID()}/nol.pdf`,
          originalFilename: "nol.pdf",
          mimeType: "application/pdf",
          sizeBytes: 0,
        }),
        "23514",
        "chk_orgverdoc_size",
      );

      await expectPgError(
        connection.db.insert(organizationVerificationDocuments).values({
          verificationId,
          documentKey: `legal-documents/${randomUUID()}/besar.pdf`,
          originalFilename: "besar.pdf",
          mimeType: "application/pdf",
          sizeBytes: 5_242_881,
        }),
        "23514",
        "chk_orgverdoc_size",
      );
    });

    it("uq_orgverdoc_key menolak object key yang sama", async () => {
      const organizationId = await createOrganization();
      const verificationId = await createVerification(organizationId);
      const documentKey = `legal-documents/${randomUUID()}/legal.pdf`;

      const [row] = await connection.db
        .insert(organizationVerificationDocuments)
        .values({
          verificationId,
          documentKey,
          originalFilename: "legal.pdf",
          mimeType: "application/pdf",
          sizeBytes: 1024,
        })
        .returning({ id: organizationVerificationDocuments.id });

      documentIds.push(row!.id);

      await expectPgError(
        connection.db.insert(organizationVerificationDocuments).values({
          verificationId,
          documentKey,
          originalFilename: "legal-lagi.pdf",
          mimeType: "application/pdf",
          sizeBytes: 2048,
        }),
        "23505",
        "uq_orgverdoc_key",
      );
    });
  });

  describe("keunikan email lintas tabel", () => {
    it("uq_students_email tidak membedakan huruf besar-kecil", async () => {
      const email = `${PREFIX}${randomUUID()}@gmail.com`;
      const [row] = await connection.db
        .insert(students)
        .values({
          email,
          passwordHash: "argon2-hash",
          fullName: "Mahasiswa Uji",
        })
        .returning({ id: students.id });
      studentIds.push(row!.id);

      await expectPgError(
        connection.db.insert(students).values({
          email: email.toUpperCase(),
          passwordHash: "argon2-hash",
          fullName: "Mahasiswa Kembar",
        }),
        "23505",
        "uq_students_email",
      );
    });

    it("uq_organizations_email tidak membedakan huruf besar-kecil", async () => {
      const email = `${PREFIX}${randomUUID()}@walisongo.ac.id`;
      const [row] = await connection.db
        .insert(organizations)
        .values({
          email,
          passwordHash: "argon2-hash",
          name: "Organisasi Uji",
        })
        .returning({ id: organizations.id });
      organizationIds.push(row!.id);

      await expectPgError(
        connection.db.insert(organizations).values({
          email: email.toUpperCase(),
          passwordHash: "argon2-hash",
          name: "Organisasi Kembar",
        }),
        "23505",
        "uq_organizations_email",
      );
    });

    it("uq_admins_email tidak membedakan huruf besar-kecil", async () => {
      const email = `${PREFIX}admin-${randomUUID()}@ruangtumbuh.local`;
      const [row] = await connection.db
        .insert(admins)
        .values({
          email,
          passwordHash: "argon2-hash",
          fullName: "Admin Uji",
        })
        .returning({ id: admins.id });
      adminIds.push(row!.id);

      await expectPgError(
        connection.db.insert(admins).values({
          email: email.toUpperCase(),
          passwordHash: "argon2-hash",
          fullName: "Admin Kembar",
        }),
        "23505",
        "uq_admins_email",
      );
    });

    it("uq_evt_hash menolak hash token verifikasi yang sama", async () => {
      const tokenHash = tokenHashValue();
      const [row] = await connection.db
        .insert(emailVerificationTokens)
        .values({
          accountType: "STUDENT",
          accountId: randomUUID(),
          tokenHash,
          expiresAt: new Date(Date.now() + 86_400_000),
        })
        .returning({ id: emailVerificationTokens.id });
      emailTokenIds.push(row!.id);

      await expectPgError(
        connection.db.insert(emailVerificationTokens).values({
          accountType: "ORGANIZER",
          accountId: randomUUID(),
          tokenHash,
          expiresAt: new Date(Date.now() + 86_400_000),
        }),
        "23505",
        "uq_evt_hash",
      );
    });

    it("uq_prt_hash menolak hash token reset yang sama", async () => {
      const tokenHash = tokenHashValue();
      const [row] = await connection.db
        .insert(passwordResetTokens)
        .values({
          accountType: "STUDENT",
          accountId: randomUUID(),
          tokenHash,
          expiresAt: new Date(Date.now() + 86_400_000),
        })
        .returning({ id: passwordResetTokens.id });
      resetTokenIds.push(row!.id);

      await expectPgError(
        connection.db.insert(passwordResetTokens).values({
          accountType: "ORGANIZER",
          accountId: randomUUID(),
          tokenHash,
          expiresAt: new Date(Date.now() + 86_400_000),
        }),
        "23505",
        "uq_prt_hash",
      );
    });
  });

  describe("foreign key", () => {
    it("menolak hapus organisasi yang masih memiliki acara (ON DELETE RESTRICT)", async () => {
      const organizerId = await createOrganization();
      await createEvent({ organizerId, title: "Acara Terikat" });

      await expectPgError(
        connection.db
          .delete(organizations)
          .where(inArray(organizations.id, [organizerId])),
        "23503",
      );
    });
  });

  describe("set_updated_at", () => {
    it("memperbarui updated_at students", async () => {
      const studentId = await createStudent();
      const [before] = await connection.db
        .select({ updatedAt: students.updatedAt })
        .from(students)
        .where(inArray(students.id, [studentId]));

      const [after] = await connection.db
        .update(students)
        .set({ fullName: "Nama Baru", updatedAt: new Date(0) })
        .where(inArray(students.id, [studentId]))
        .returning({ updatedAt: students.updatedAt });

      expect(after!.updatedAt.getTime()).toBeGreaterThan(
        before!.updatedAt.getTime(),
      );
      expect(after!.updatedAt.getTime()).toBeGreaterThan(0);
    });

    it("memperbarui updated_at admins", async () => {
      const adminId = await createAdmin();
      const [before] = await connection.db
        .select({ updatedAt: admins.updatedAt })
        .from(admins)
        .where(inArray(admins.id, [adminId]));

      const [after] = await connection.db
        .update(admins)
        .set({ fullName: "Admin Baru", updatedAt: new Date(0) })
        .where(inArray(admins.id, [adminId]))
        .returning({ updatedAt: admins.updatedAt });

      expect(after!.updatedAt.getTime()).toBeGreaterThan(
        before!.updatedAt.getTime(),
      );
    });

    it("memperbarui updated_at organizations", async () => {
      const organizationId = await createOrganization();
      const [before] = await connection.db
        .select({ updatedAt: organizations.updatedAt })
        .from(organizations)
        .where(inArray(organizations.id, [organizationId]));

      const [after] = await connection.db
        .update(organizations)
        .set({ name: "Nama Organisasi Baru", updatedAt: new Date(0) })
        .where(inArray(organizations.id, [organizationId]))
        .returning({ updatedAt: organizations.updatedAt });

      expect(after!.updatedAt.getTime()).toBeGreaterThan(
        before!.updatedAt.getTime(),
      );
    });

    it("memperbarui updated_at events", async () => {
      const organizerId = await createOrganization();
      const eventId = await createEvent({ organizerId, title: "Acara Awal" });
      const [before] = await connection.db
        .select({ updatedAt: events.updatedAt })
        .from(events)
        .where(inArray(events.id, [eventId]));

      const [after] = await connection.db
        .update(events)
        .set({ title: "Acara Baru", updatedAt: new Date(0) })
        .where(inArray(events.id, [eventId]))
        .returning({ updatedAt: events.updatedAt });

      expect(after!.updatedAt.getTime()).toBeGreaterThan(
        before!.updatedAt.getTime(),
      );
    });

    it("memperbarui updated_at event_registrations", async () => {
      const organizerId = await createOrganization();
      const eventId = await createEvent({ organizerId, title: "Acara Daftar" });
      const studentId = await createStudent();
      const registrationId = await createRegistration(eventId, studentId);
      const [before] = await connection.db
        .select({ updatedAt: eventRegistrations.updatedAt })
        .from(eventRegistrations)
        .where(inArray(eventRegistrations.id, [registrationId]));

      const [after] = await connection.db
        .update(eventRegistrations)
        .set({ decisionNote: "Catatan", updatedAt: new Date(0) })
        .where(inArray(eventRegistrations.id, [registrationId]))
        .returning({ updatedAt: eventRegistrations.updatedAt });

      expect(after!.updatedAt.getTime()).toBeGreaterThan(
        before!.updatedAt.getTime(),
      );
    });
  });
});
