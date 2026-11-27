import "reflect-metadata";
import { HttpStatus } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { IssuedSession } from "../../../common/auth/session.service.js";
import type { SessionService } from "../../../common/auth/session.service.js";
import {
  IS_PUBLIC_KEY,
  ROLES_KEY,
} from "../../../common/decorators/auth.decorators.js";
import { AdminAuthController } from "../admin-auth.controller.js";
import type { AccountDto } from "../account.presenter.js";
import type { AdminAuthService } from "../admin-auth.service.js";

const ADMIN_ACCOUNT: AccountDto = {
  id: "44444444-4444-4444-8444-444444444444",
  accountType: "ADMIN",
  role: "SUPER_ADMIN",
  email: "admin@ruangtumbuh.id",
  displayName: "Super Administrator",
  emailVerified: true,
  verificationState: null,
  homePath: "/",
};

const ISSUED_SESSION: IssuedSession = {
  token: "jwt-admin-uji",
  cookieName: "rt_admin",
  maxAgeSeconds: 8 * 60 * 60,
  cookieOptions: {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 8 * 60 * 60,
  },
};

function createController() {
  const auth = {
    login: vi.fn(async () => ({
      account: ADMIN_ACCOUNT,
      session: ISSUED_SESSION,
    })),
    me: vi.fn((account: AuthenticatedAccount) => ({
      ...ADMIN_ACCOUNT,
      id: account.id,
    })),
  } as unknown as AdminAuthService;

  const sessions = {
    setSessionCookie: vi.fn(),
    clearSessionCookie: vi.fn(),
  } as unknown as SessionService;

  return { controller: new AdminAuthController(auth, sessions), auth, sessions };
}

describe("AdminAuthController", () => {
  it("A-35 memvalidasi body, meneruskan IP, menyetel cookie admin, dan membalas Account", async () => {
    const { controller, auth, sessions } = createController();
    const reply = {} as FastifyReply;

    const result = await controller.login(
      { email: "  ADMIN@RuangTumbuh.id ", password: "Admin#2026" },
      { ip: "10.0.0.1" } as FastifyRequest,
      reply,
    );

    expect(auth.login).toHaveBeenCalledWith(
      { email: "admin@ruangtumbuh.id", password: "Admin#2026" },
      "10.0.0.1",
    );
    expect(sessions.setSessionCookie).toHaveBeenCalledWith(
      reply,
      ISSUED_SESSION,
    );
    expect(result).toEqual({ account: ADMIN_ACCOUNT });
  });

  it("A-35 menolak body dengan kunci asing sebelum menyentuh service", async () => {
    const { controller, auth, sessions } = createController();

    await expect(
      controller.login(
        {
          email: "admin@ruangtumbuh.id",
          password: "Admin#2026",
          role: "SUPER_ADMIN",
        },
        { ip: "10.0.0.1" } as FastifyRequest,
        {} as FastifyReply,
      ),
    ).rejects.toMatchObject({ name: "ZodError" });

    expect(auth.login).not.toHaveBeenCalled();
    expect(sessions.setSessionCookie).not.toHaveBeenCalled();
  });

  it("A-36 idempoten: menghapus cookie admin dan membalas 204 tanpa isi", () => {
    const { controller, sessions } = createController();
    const reply = {
      status: vi.fn(function (this: unknown) {
        return this;
      }),
      send: vi.fn(),
    } as unknown as FastifyReply;

    expect(controller.logout(reply)).toBeUndefined();
    expect(sessions.clearSessionCookie).toHaveBeenCalledWith(reply, "admin");
    expect(reply.status).toHaveBeenCalledWith(HttpStatus.NO_CONTENT);
    expect(reply.send).toHaveBeenCalledWith();
  });

  it("A-37 mengembalikan Account dari akun yang dibaca guard", () => {
    const { controller, auth } = createController();
    const account: AuthenticatedAccount = {
      id: "55555555-5555-4555-8555-555555555555",
      accountType: "ADMIN",
      role: "SUPER_ADMIN",
      email: "admin@ruangtumbuh.id",
      displayName: "Super Administrator",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };

    expect(controller.me(account)).toEqual({
      ...ADMIN_ACCOUNT,
      id: account.id,
    });
    expect(auth.me).toHaveBeenCalledWith(account);
  });

  it("menandai A-35 dan A-36 publik, A-37 hanya SUPER_ADMIN (temuan 24)", () => {
    const proto = AdminAuthController.prototype;

    for (const method of ["login", "logout"] as const) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto[method])).toBe(true);
    }

    expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto.me)).toBeUndefined();
    expect(Reflect.getMetadata(ROLES_KEY, proto.me)).toEqual(["SUPER_ADMIN"]);
  });
});
