import { HttpStatus } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { DomainError } from "../../errors/domain-error.js";
import { HostGuard } from "../host.guard.js";
import { OriginGuard } from "../origin.guard.js";
import { createContext, createTestConfig } from "./guard-test-utils.js";

function expectDomainError(
  action: () => unknown,
  code: string,
  status: number,
): void {
  try {
    action();
    throw new Error("Seharusnya melempar DomainError");
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({ code, httpStatus: status });
  }
}

describe("HostGuard", () => {
  const guard = new HostGuard(createTestConfig());

  it("mengizinkan rute publik di host publik", () => {
    expect(
      guard.canActivate(
        createContext({
          hostname: "localhost",
          url: "/api/v1/events?page=1",
          method: "GET",
          headers: {},
        }),
      ),
    ).toBe(true);
  });

  it("menolak /admin/* di host publik dengan 404", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext({
            hostname: "localhost",
            url: "/api/v1/admin/verifications",
            method: "GET",
            headers: {},
          }),
        ),
      "NOT_FOUND",
      HttpStatus.NOT_FOUND,
    );
  });

  it("mengizinkan /admin/* di host admin (via hostname)", () => {
    expect(
      guard.canActivate(
        createContext({
          hostname: "admin.localhost",
          url: "/api/v1/admin/verifications",
          method: "GET",
          headers: {},
        }),
      ),
    ).toBe(true);
  });

  it("mengizinkan /admin/* di host admin (via x-rt-host header)", () => {
    expect(
      guard.canActivate(
        createContext({
          hostname: "ruang-tumbuh-production.up.railway.app",
          url: "/api/v1/admin/verifications",
          method: "GET",
          headers: { "x-rt-host": "admin.localhost" },
        }),
      ),
    ).toBe(true);
  });

  it("mengizinkan /admin/* di host admin (via x-rt-host dengan port)", () => {
    expect(
      guard.canActivate(
        createContext({
          hostname: "ruang-tumbuh-production.up.railway.app",
          url: "/api/v1/admin/verifications",
          method: "GET",
          headers: { "x-rt-host": "admin.localhost:3000" },
        }),
      ),
    ).toBe(true);
  });

  it("mengizinkan /admin/* di host admin (via x-forwarded-host fallback)", () => {
    expect(
      guard.canActivate(
        createContext({
          hostname: "ruang-tumbuh-production.up.railway.app",
          url: "/api/v1/admin/verifications",
          method: "GET",
          headers: { "x-forwarded-host": "admin.localhost" },
        }),
      ),
    ).toBe(true);
  });

  it("x-rt-host lebih diprioritaskan dari x-forwarded-host", () => {
    expect(
      guard.canActivate(
        createContext({
          hostname: "ruang-tumbuh-production.up.railway.app",
          url: "/api/v1/admin/verifications",
          method: "GET",
          headers: {
            "x-rt-host": "admin.localhost",
            "x-forwarded-host": "wrong.host",
          },
        }),
      ),
    ).toBe(true);
  });

  it("mengizinkan /health di kedua host", () => {
    expect(
      guard.canActivate(
        createContext({
          hostname: "admin.localhost",
          url: "/api/v1/health",
          method: "GET",
          headers: {},
        }),
      ),
    ).toBe(true);
  });

  it("menolak rute publik di host admin dengan 404", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext({
            hostname: "admin.localhost",
            url: "/api/v1/events",
            method: "GET",
            headers: {},
          }),
        ),
      "NOT_FOUND",
      HttpStatus.NOT_FOUND,
    );
  });

  it("menolak root host admin karena bukan /admin atau /health", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext({
            hostname: "admin.localhost",
            url: "/",
            method: "GET",
            headers: {},
          }),
        ),
      "NOT_FOUND",
      HttpStatus.NOT_FOUND,
    );
  });
});

describe("OriginGuard", () => {
  const guard = new OriginGuard(createTestConfig());

  it.each(["GET", "HEAD", "OPTIONS"])(
    "melewati method aman %s tanpa Origin",
    (method) => {
      expect(
        guard.canActivate(
          createContext({ method, headers: {}, url: "/api/v1/events" }),
        ),
      ).toBe(true);
    },
  );

  it("menerima Origin web untuk POST", () => {
    expect(
      guard.canActivate(
        createContext({
          method: "POST",
          url: "/api/v1/events",
          headers: { origin: "http://localhost:3000" },
        }),
      ),
    ).toBe(true);
  });

  it("menerima Origin admin untuk POST", () => {
    expect(
      guard.canActivate(
        createContext({
          method: "POST",
          url: "/api/v1/admin/verifications/1/decision",
          headers: { origin: "http://admin.localhost:3000" },
        }),
      ),
    ).toBe(true);
  });

  it("menolak Origin di luar allowlist", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext({
            method: "POST",
            url: "/api/v1/events",
            headers: { origin: "https://jahat.example" },
          }),
        ),
      "FORBIDDEN",
      HttpStatus.FORBIDDEN,
    );
  });

  it("menolak POST tanpa Origin", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext({
            method: "POST",
            url: "/api/v1/events",
            headers: {},
          }),
        ),
      "FORBIDDEN",
      HttpStatus.FORBIDDEN,
    );
  });

  it("menolak Origin tidak valid seperti 'null'", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext({
            method: "DELETE",
            url: "/api/v1/events/1",
            headers: { origin: "null" },
          }),
        ),
      "FORBIDDEN",
      HttpStatus.FORBIDDEN,
    );
  });
});
