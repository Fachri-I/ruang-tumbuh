import { HttpResponse, http } from "msw";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { ApiError } from "@/lib/api/errors";
import {
  ADMIN_ACCOUNT,
  MOCK_PASSWORD,
  RATE_LIMITED_EMAIL,
} from "@/mocks/fixtures";
import { server } from "@/mocks/server";
import { adminLogin, adminLogout, getAdminMe } from "./api";

const API = "*/api/v1";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("adminLogin (A-35)", () => {
  it("mengembalikan akun Super Admin untuk kredensial yang benar", async () => {
    const account = await adminLogin({
      email: ADMIN_ACCOUNT.email,
      password: MOCK_PASSWORD,
    });

    expect(account).toEqual(ADMIN_ACCOUNT);
  });

  it("menolak kredensial salah dengan pesan generik", async () => {
    await expect(
      adminLogin({ email: ADMIN_ACCOUNT.email, password: "Salah#2026" }),
    ).rejects.toMatchObject({
      status: 401,
      code: "INVALID_CREDENTIALS",
      message: "Email atau kata sandi salah",
    });
  });

  it("menyertakan Retry-After saat percobaan dibatasi", async () => {
    const error = await adminLogin({
      email: RATE_LIMITED_EMAIL,
      password: MOCK_PASSWORD,
    }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 429,
      code: "RATE_LIMITED",
      retryAfter: 900,
    });
  });
});

describe("adminLogout (A-36)", () => {
  it("menyelesaikan permintaan tanpa isi", async () => {
    await expect(adminLogout()).resolves.toBeUndefined();
  });
});

describe("getAdminMe (A-37)", () => {
  it("mengembalikan akun admin pada sesi yang sah", async () => {
    await expect(getAdminMe()).resolves.toEqual(ADMIN_ACCOUNT);
  });

  it("mengembalikan null saat cookie tidak ada atau jenis akun salah", async () => {
    for (const status of [401, 403]) {
      server.use(
        http.get(`${API}/admin/auth/me`, () =>
          HttpResponse.json(
            {
              error: {
                code: status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN",
                message: "Tidak berwenang.",
                requestId: "req-admin",
              },
            },
            { status },
          ),
        ),
      );

      await expect(getAdminMe()).resolves.toBeNull();
    }
  });

  it("melempar galat server lain", async () => {
    server.use(
      http.get(`${API}/admin/auth/me`, () =>
        HttpResponse.json(
          {
            error: {
              code: "INTERNAL_ERROR",
              message: "Server bermasalah.",
              requestId: "req-500",
            },
          },
          { status: 500 },
        ),
      ),
    );

    await expect(getAdminMe()).rejects.toMatchObject({
      status: 500,
      code: "INTERNAL_ERROR",
    });
  });
});
