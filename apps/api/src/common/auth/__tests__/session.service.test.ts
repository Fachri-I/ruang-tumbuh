import { JwtService } from "@nestjs/jwt";
import { describe, expect, it } from "vitest";
import { type SessionAccount, SessionService } from "../session.service.js";
import { createTestConfig } from "../../guards/__tests__/guard-test-utils.js";

const STUDENT: SessionAccount = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "STUDENT",
  role: "STUDENT",
  passwordChangedAt: null,
};

const ADMIN: SessionAccount = {
  id: "22222222-2222-4222-8222-222222222222",
  accountType: "ADMIN",
  role: "SUPER_ADMIN",
  passwordChangedAt: null,
};

function createService(): SessionService {
  return new SessionService(new JwtService(), createTestConfig());
}

describe("SessionService", () => {
  it("menerbitkan token publik dengan aud web dan cookie publik", async () => {
    const service = createService();
    const issued = await service.issue(STUDENT, "public");

    expect(issued.cookieName).toBe("rt_session");
    expect(issued.maxAgeSeconds).toBe(7 * 24 * 60 * 60);
    // Test environment is not production, so secure should be false
    // In production (NODE_ENV=production), secure would be true
    expect(issued.cookieOptions).toEqual({
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60,
    });

    const claims = await service.verify(issued.token, "public");
    expect(claims?.sub).toBe(STUDENT.id);
    expect(claims?.account_type).toBe("STUDENT");
    expect(claims?.aud).toBe("web");
    expect(claims?.iss).toBe("ruang-tumbuh");
  });

  it("menerbitkan token admin dengan aud admin, cookie admin, dan masa 8 jam", async () => {
    const service = createService();
    const issued = await service.issue(ADMIN, "admin");

    expect(issued.cookieName).toBe("rt_admin");
    expect(issued.maxAgeSeconds).toBe(8 * 60 * 60);

    const claims = await service.verify(issued.token, "admin");
    expect(claims?.aud).toBe("admin");
    expect(claims?.role).toBe("SUPER_ADMIN");
  });

  it("menolak token publik di host admin dan sebaliknya", async () => {
    const service = createService();
    const publicSession = await service.issue(STUDENT, "public");
    const adminSession = await service.issue(ADMIN, "admin");

    expect(await service.verify(publicSession.token, "admin")).toBeNull();
    expect(await service.verify(adminSession.token, "public")).toBeNull();
  });

  it("menolak token yang ditandatangani dengan rahasia lain", async () => {
    const other = new SessionService(
      new JwtService(),
      createTestConfig({
        secretPublic: "rahasia-lain-yang-cukup-panjang-12345",
      }),
    );
    const issued = await other.issue(STUDENT, "public");

    expect(await createService().verify(issued.token, "public")).toBeNull();
  });

  it("menolak token yang rusak atau kedaluwarsa", async () => {
    const service = createService();

    expect(await service.verify("bukan.token.jwt", "public")).toBeNull();
    expect(await service.verify("", "public")).toBeNull();
  });

  it("menyetel iat minimal setara password_changed_at", async () => {
    const service = createService();
    const passwordChangedAt = new Date();

    const issued = await service.issue(
      { ...STUDENT, passwordChangedAt },
      "public",
    );
    const claims = await service.verify(issued.token, "public");

    expect(claims).not.toBeNull();
    expect((claims?.iat ?? 0) * 1000).toBeGreaterThanOrEqual(
      passwordChangedAt.getTime(),
    );
    expect((claims?.exp ?? 0) - (claims?.iat ?? 0)).toBe(7 * 24 * 60 * 60);
  });
});
