import { HttpResponse, http } from "msw";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { apiFetch, apiUrl } from "@/lib/api/client";
import { ApiError } from "@/lib/api/errors";
import { server } from "@/mocks/server";

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

describe("apiUrl", () => {
  it("membuang query kosong dan mengubah nilai menjadi string", () => {
    expect(apiUrl("/events")).toBe("http://localhost:4000/api/v1/events");
    expect(
      apiUrl("/events", { page: 2, pageSize: 12, status: undefined }),
    ).toBe("http://localhost:4000/api/v1/events?page=2&pageSize=12");
  });
});

describe("apiFetch", () => {
  it("mengembalikan amplop data dan meta apa adanya", async () => {
    const response = await apiFetch<Array<{ id: string }>>("/events", {
      query: { page: 1, pageSize: 2 },
    });

    expect(response.data).toHaveLength(2);
    expect(response.meta).toMatchObject({
      page: 1,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
    });
  });

  it("mengirim body JSON dengan Content-Type", async () => {
    let received: {
      method: string;
      contentType: string | null;
      body: unknown;
    } | null = null;

    server.use(
      http.post("*/api/v1/auth/login", async ({ request }) => {
        received = {
          method: request.method,
          contentType: request.headers.get("content-type"),
          body: await request.json(),
        };

        return HttpResponse.json({ data: { account: { id: "akun-1" } } });
      }),
    );

    await apiFetch("/auth/login", {
      method: "POST",
      body: { email: "nabila.r@gmail.com", password: "Rahasia#2026" },
    });

    expect(received).toEqual({
      method: "POST",
      contentType: "application/json",
      body: { email: "nabila.r@gmail.com", password: "Rahasia#2026" },
    });
  });

  it("mengubah amplop galat menjadi ApiError", async () => {
    const error = await apiFetch("/events/tidak-dikenal").catch(
      (value: unknown) => value,
    );

    expect(error).toBeInstanceOf(ApiError);

    if (!(error instanceof ApiError)) {
      throw new Error("Galat bukan ApiError.");
    }

    expect(error.status).toBe(404);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.message).toBe("Acara tidak ditemukan.");
    expect(error.requestId).toBe("mock-request");
  });

  it("mengembalikan data undefined untuk 204", async () => {
    server.use(
      http.delete(
        "*/api/v1/student/registrations/:id",
        () => new HttpResponse(null, { status: 204 }),
      ),
    );

    const response = await apiFetch<undefined>("/student/registrations/abc", {
      method: "DELETE",
    });

    expect(response.data).toBeUndefined();
  });

  it("menolak respons sukses yang bukan JSON", async () => {
    server.use(
      http.get(
        "*/api/v1/rusak",
        () =>
          new HttpResponse("bukan json", {
            status: 200,
            headers: { "Content-Type": "text/plain" },
          }),
      ),
    );

    await expect(apiFetch("/rusak")).rejects.toMatchObject({
      status: 200,
      code: "INTERNAL_ERROR",
      message: "Respons server tidak dapat dibaca.",
    });
  });

  it("mengirim x-rt-host dan x-forwarded-host dari hostname browser pada domain admin non-prefix", async () => {
    vi.stubGlobal("window", {
      location: new URL("https://ruangtumbuh-admin.web.id/login"),
    });

    let receivedHeaders: Record<string, string | null> | null = null;

    server.use(
      http.post("*/api/v1/admin/auth/login", ({ request }) => {
        receivedHeaders = {
          rtHost: request.headers.get("x-rt-host"),
          forwardedHost: request.headers.get("x-forwarded-host"),
        };

        return HttpResponse.json({ data: { account: { id: "admin-1" } } });
      }),
    );

    try {
      await apiFetch("/admin/auth/login", {
        method: "POST",
        body: { email: "admin@ruangtumbuh.id", password: "secret" },
        admin: true,
      });

      expect(receivedHeaders).toEqual({
        rtHost: "ruangtumbuh-admin.web.id",
        forwardedHost: "ruangtumbuh-admin.web.id",
      });
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
