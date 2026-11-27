import { HttpStatus } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { DomainError } from "../../errors/domain-error.js";
import { buildPageMeta, paginate } from "../paginate.js";

function expectValidationError(
  action: () => unknown,
  field: string,
  code: string,
): void {
  try {
    action();
    throw new Error("Seharusnya melempar DomainError");
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    const domainError = error as DomainError;
    expect(domainError.code).toBe("VALIDATION_FAILED");
    expect(domainError.httpStatus).toBe(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(domainError.details?.[0]).toMatchObject({ field, code });
  }
}

describe("paginate", () => {
  it("memakai halaman pertama dan ukuran default 20", () => {
    expect(paginate()).toEqual({
      page: 1,
      pageSize: 20,
      limit: 20,
      offset: 0,
    });
  });

  it("menghormati default dan batas per endpoint", () => {
    expect(
      paginate({ page: 2, pageSize: 12, defaultSize: 12, maxSize: 24 }),
    ).toEqual({ page: 2, pageSize: 12, limit: 12, offset: 12 });
  });

  it("menerima nilai tepat di batas maksimum", () => {
    expect(paginate({ page: 1, pageSize: 50, maxSize: 50 }).limit).toBe(50);
  });

  it("menolak halaman di bawah 1", () => {
    expectValidationError(() => paginate({ page: 0 }), "page", "too_small");
  });

  it("menolak halaman bukan bilangan bulat", () => {
    expectValidationError(() => paginate({ page: 1.5 }), "page", "too_small");
  });

  it("menolak pageSize di bawah 1", () => {
    expectValidationError(
      () => paginate({ pageSize: 0 }),
      "pageSize",
      "too_small",
    );
  });

  it("menolak pageSize di atas batas", () => {
    expectValidationError(
      () => paginate({ pageSize: 51, maxSize: 50 }),
      "pageSize",
      "too_big",
    );
  });
});

describe("buildPageMeta", () => {
  it("menghitung totalPages dari totalItems", () => {
    expect(buildPageMeta({ page: 1, pageSize: 20, totalItems: 48 })).toEqual({
      page: 1,
      pageSize: 20,
      totalItems: 48,
      totalPages: 3,
    });
  });

  it("mengembalikan totalPages 0 saat data kosong", () => {
    expect(
      buildPageMeta({ page: 1, pageSize: 20, totalItems: 0 }).totalPages,
    ).toBe(0);
  });

  it("meneruskan counts dan field tambahan", () => {
    const meta = buildPageMeta({
      page: 2,
      pageSize: 20,
      totalItems: 41,
      counts: { all: 41, open: 10 },
      overdueCount: 3,
    });

    expect(meta.totalPages).toBe(3);
    expect(meta.counts).toEqual({ all: 41, open: 10 });
    expect(meta.overdueCount).toBe(3);
  });
});
