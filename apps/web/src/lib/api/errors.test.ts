import { describe, expect, it } from "vitest";
import { ApiError, isApiError, toApiError } from "@/lib/api/errors";

function jsonResponse(
  status: number,
  body: unknown,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("ApiError", () => {
  it("membawa status, kode, detail, requestId, dan Retry-After", async () => {
    const error = await toApiError(
      jsonResponse(
        422,
        {
          error: {
            code: "VALIDATION_FAILED",
            message: "Permintaan tidak valid.",
            details: [
              {
                field: "email",
                code: "INVALID_FORMAT",
                message: "Format email tidak valid",
              },
            ],
            requestId: "req-1",
          },
        },
        { "Retry-After": "30" },
      ),
    );

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(422);
    expect(error.code).toBe("VALIDATION_FAILED");
    expect(error.message).toBe("Permintaan tidak valid.");
    expect(error.details).toEqual([
      {
        field: "email",
        code: "INVALID_FORMAT",
        message: "Format email tidak valid",
      },
    ]);
    expect(error.requestId).toBe("req-1");
    expect(error.retryAfter).toBe(30);
  });

  it("membaca Retry-After berbentuk tanggal HTTP", async () => {
    const retryAt = new Date(Date.now() + 10_000).toUTCString();
    const error = await toApiError(
      jsonResponse(
        429,
        {
          error: { code: "RATE_LIMITED", message: "Terlalu banyak percobaan." },
        },
        { "Retry-After": retryAt },
      ),
    );

    expect(error.retryAfter).toBeGreaterThanOrEqual(9);
    expect(error.retryAfter).toBeLessThanOrEqual(10);
  });

  it("memakai galat aman saat amplop tidak terbaca", async () => {
    const error = await toApiError(
      new Response("<html>Bad Gateway</html>", { status: 502 }),
    );

    expect(error.status).toBe(502);
    expect(error.code).toBe("INTERNAL_ERROR");
    expect(error.message).toBe("Terjadi kesalahan. Coba lagi.");
    expect(error.details).toEqual([]);
    expect(error.retryAfter).toBeUndefined();
  });

  it("mengenali hanya instance ApiError", () => {
    expect(isApiError(new ApiError(404, "NOT_FOUND", "Tidak ditemukan"))).toBe(
      true,
    );
    expect(isApiError(new Error("lain"))).toBe(false);
    expect(isApiError({ code: "NOT_FOUND" })).toBe(false);
  });
});
