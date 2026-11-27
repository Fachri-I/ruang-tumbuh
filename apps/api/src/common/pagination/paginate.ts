import { HttpStatus } from "@nestjs/common";
import { DomainError } from "../errors/domain-error.js";

export interface PaginateInput {
  page?: number;
  pageSize?: number;
  defaultSize?: number;
  maxSize?: number;
}

export interface Pagination {
  page: number;
  pageSize: number;
  limit: number;
  offset: number;
}

export interface PageMetaInput {
  page: number;
  pageSize: number;
  totalItems: number;
}

function validationError(field: string, code: string, message: string): never {
  throw new DomainError(
    "VALIDATION_FAILED",
    HttpStatus.UNPROCESSABLE_ENTITY,
    "Validasi data permintaan gagal",
    [{ field, code, message }],
  );
}

function assertIntegerInRange(
  value: number,
  field: string,
  minimum: number,
  maximum?: number,
): void {
  if (!Number.isInteger(value) || value < minimum) {
    validationError(field, "too_small", `Nilai ${field} minimal ${minimum}.`);
  }

  if (maximum !== undefined && value > maximum) {
    validationError(field, "too_big", `Nilai ${field} maksimal ${maximum}.`);
  }
}

/**
 * Menghitung `limit` dan `offset` dari query paginasi yang sudah divalidasi.
 * Nilai di luar batas tetap dijaga di sini agar service tidak pernah memakai
 * batas yang tidak wajar (BACKEND 4).
 */
export function paginate(input: PaginateInput = {}): Pagination {
  const defaultSize = input.defaultSize ?? 20;
  const maxSize = input.maxSize ?? 50;
  const page = input.page ?? 1;
  const pageSize = input.pageSize ?? defaultSize;

  assertIntegerInRange(page, "page", 1);
  assertIntegerInRange(pageSize, "pageSize", 1, maxSize);

  return {
    page,
    pageSize,
    limit: pageSize,
    offset: (page - 1) * pageSize,
  };
}

/**
 * Menyusun `meta` paginasi: `{ page, pageSize, totalItems, totalPages }`.
 * Field tambahan (misalnya `counts`) diteruskan apa adanya.
 */
export function buildPageMeta<T extends Record<string, unknown>>(
  input: PageMetaInput & T,
): PageMetaInput & T & { totalPages: number } {
  const totalPages =
    input.totalItems === 0 ? 0 : Math.ceil(input.totalItems / input.pageSize);

  return { ...input, totalPages };
}
