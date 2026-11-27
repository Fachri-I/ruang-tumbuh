import type { UseFormSetError } from "react-hook-form";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { applyServerErrors } from "./apply-server-errors";

interface FormValues {
  email: string;
  password: string;
  passwordConfirm: string;
}

function makeSetError() {
  return vi.fn() as unknown as UseFormSetError<FormValues>;
}

describe("applyServerErrors", () => {
  it("memetakan setiap detail 422 ke field React Hook Form", () => {
    const setError = makeSetError();
    const fallback = vi.fn();

    applyServerErrors(
      new ApiError(422, "VALIDATION_FAILED", "Validasi gagal", [
        {
          field: "email",
          code: "invalid_format",
          message: "Format email tidak valid",
        },
        {
          field: "password",
          code: "PASSWORD_POLICY",
          message: "Kata sandi harus memuat angka.",
        },
      ]),
      setError,
      fallback,
    );

    expect(setError).toHaveBeenNthCalledWith(1, "email", {
      type: "invalid_format",
      message: "Format email tidak valid",
    });
    expect(setError).toHaveBeenNthCalledWith(2, "password", {
      type: "PASSWORD_POLICY",
      message: "Kata sandi harus memuat angka.",
    });
    expect(fallback).not.toHaveBeenCalled();
  });

  it("menangani EMAIL_TAKEN 409 yang detailnya tanpa kode", () => {
    const setError = makeSetError();
    const fallback = vi.fn();

    applyServerErrors(
      new ApiError(409, "EMAIL_TAKEN", "Email sudah terdaftar.", [
        { field: "email", message: "Email sudah terdaftar." },
      ]),
      setError,
      fallback,
    );

    expect(setError).toHaveBeenCalledWith("email", {
      type: "EMAIL_TAKEN",
      message: "Email sudah terdaftar",
    });
    expect(fallback).not.toHaveBeenCalled();
  });

  it("memakai pesan UIUX untuk EMAIL_DOMAIN_NOT_ALLOWED", () => {
    const setError = makeSetError();

    applyServerErrors(
      new ApiError(422, "VALIDATION_FAILED", "Validasi gagal", [
        {
          field: "email",
          code: "EMAIL_DOMAIN_NOT_ALLOWED",
          message: "Pesan server.",
        },
      ]),
      setError,
      vi.fn(),
    );

    expect(setError).toHaveBeenCalledWith("email", {
      type: "EMAIL_DOMAIN_NOT_ALLOWED",
      message:
        "Domain email tidak valid untuk penyelenggara. Gunakan email institusi.",
    });
  });

  it("meneruskan galat tanpa field ke fallback", () => {
    const setError = makeSetError();
    const fallback = vi.fn();

    applyServerErrors(
      new ApiError(
        429,
        "RATE_LIMITED",
        "Terlalu banyak permintaan.",
        [],
        "req-1",
        60,
      ),
      setError,
      fallback,
    );

    expect(setError).not.toHaveBeenCalled();
    expect(fallback).toHaveBeenCalledWith("Terlalu banyak permintaan.");
  });

  it("memakai pesan aman untuk galat yang bukan ApiError", () => {
    const setError = makeSetError();
    const fallback = vi.fn();

    applyServerErrors(new Error("jaringan putus"), setError, fallback);

    expect(setError).not.toHaveBeenCalled();
    expect(fallback).toHaveBeenCalledWith("Terjadi kesalahan. Coba lagi.");
  });
});
