import { HttpStatus } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  findPgError,
  isRetryablePgError,
  mapPgError,
} from "../pg-error-map.js";

function pgError(code: string, constraint?: string): Error {
  return Object.assign(new Error("postgres error"), { code, constraint });
}

describe("mapPgError", () => {
  it.each(["uq_students_email", "uq_organizations_email", "uq_admins_email"])(
    "memetakan %s menjadi EMAIL_TAKEN",
    (constraint) => {
      const mapped = mapPgError(pgError("23505", constraint));

      expect(mapped?.code).toBe("EMAIL_TAKEN");
      expect(mapped?.httpStatus).toBe(HttpStatus.CONFLICT);
      expect(mapped?.details?.[0]?.field).toBe("email");
    },
  );

  it("memetakan uq_registration menjadi ALREADY_REGISTERED", () => {
    const mapped = mapPgError(pgError("23505", "uq_registration"));

    expect(mapped?.code).toBe("ALREADY_REGISTERED");
    expect(mapped?.httpStatus).toBe(HttpStatus.CONFLICT);
  });

  it("memetakan uq_orgver_one_pending menjadi VERIFICATION_ALREADY_PENDING", () => {
    const mapped = mapPgError(pgError("23505", "uq_orgver_one_pending"));

    expect(mapped?.code).toBe("VERIFICATION_ALREADY_PENDING");
    expect(mapped?.httpStatus).toBe(HttpStatus.CONFLICT);
  });

  it("memetakan chk_quota menjadi QUOTA_FULL", () => {
    const mapped = mapPgError(pgError("23514", "chk_quota"));

    expect(mapped?.code).toBe("QUOTA_FULL");
    expect(mapped?.httpStatus).toBe(HttpStatus.CONFLICT);
  });

  it("memetakan chk_complete menjadi VALIDATION_FAILED dengan detail EVENT_INCOMPLETE", () => {
    const mapped = mapPgError(pgError("23514", "chk_complete"));

    expect(mapped?.code).toBe("VALIDATION_FAILED");
    expect(mapped?.httpStatus).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(mapped?.details?.[0]?.code).toBe("EVENT_INCOMPLETE");
  });

  it("memetakan chk_dates menjadi VALIDATION_FAILED dengan detail DEADLINE_AFTER_EVENT", () => {
    const mapped = mapPgError(pgError("23514", "chk_dates"));

    expect(mapped?.code).toBe("VALIDATION_FAILED");
    expect(mapped?.details?.[0]?.code).toBe("DEADLINE_AFTER_EVENT");
    expect(mapped?.details?.[0]?.field).toBe("registrationDeadline");
  });

  it("memetakan trg_events_lock_selection menjadi FIELD_LOCKED", () => {
    const mapped = mapPgError(pgError("23514", "trg_events_lock_selection"));

    expect(mapped?.code).toBe("FIELD_LOCKED");
    expect(mapped?.httpStatus).toBe(HttpStatus.CONFLICT);
  });

  it("memetakan chk_draft_delete menjadi EVENT_NOT_DELETABLE", () => {
    const mapped = mapPgError(pgError("23514", "chk_draft_delete"));

    expect(mapped?.code).toBe("EVENT_NOT_DELETABLE");
    expect(mapped?.httpStatus).toBe(HttpStatus.CONFLICT);
  });

  it("mengembalikan null untuk constraint yang tidak dikenal", () => {
    expect(mapPgError(pgError("23514", "chk_max_quota"))).toBeNull();
  });

  it("mengembalikan null untuk kode Postgres di luar 23505/23514", () => {
    expect(mapPgError(pgError("23503", "chk_dates"))).toBeNull();
  });

  it("mengembalikan null untuk galat non-Postgres", () => {
    expect(mapPgError(new Error("biasa"))).toBeNull();
    expect(mapPgError(null)).toBeNull();
    expect(mapPgError("bukan error")).toBeNull();
  });

  it("menelusuri galat Postgres yang dibungkus cause Drizzle", () => {
    const wrapped = new Error("query gagal", {
      cause: pgError("23505", "uq_registration"),
    });

    expect(mapPgError(wrapped)?.code).toBe("ALREADY_REGISTERED");
  });
});

describe("isRetryablePgError", () => {
  it.each(["40P01", "40001"])("menganggap %s dapat diulang", (code) => {
    expect(isRetryablePgError(pgError(code))).toBe(true);
  });

  it("tidak mengulang pelanggaran constraint", () => {
    expect(isRetryablePgError(pgError("23505", "uq_registration"))).toBe(false);
    expect(isRetryablePgError(new Error("biasa"))).toBe(false);
  });

  it("mengenali kode yang dibungkus cause", () => {
    const wrapped = new Error("query gagal", {
      cause: pgError("40P01"),
    });

    expect(isRetryablePgError(wrapped)).toBe(true);
  });
});

describe("findPgError", () => {
  it("berhenti pada kedalaman maksimum", () => {
    let error: unknown = pgError("40P01");
    for (let index = 0; index < 10; index++) {
      error = new Error("bungkus", { cause: error });
    }

    expect(findPgError(error, 2)).toBeNull();
    expect(findPgError(error, 20)?.code).toBe("40P01");
  });
});
