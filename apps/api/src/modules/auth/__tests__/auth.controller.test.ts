import "reflect-metadata";
import { HttpStatus } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type { IssuedSession } from "../../../common/auth/session.service.js";
import { SessionService } from "../../../common/auth/session.service.js";
import {
  IS_PUBLIC_KEY,
  ROLES_KEY,
} from "../../../common/decorators/auth.decorators.js";
import { AuthController } from "../auth.controller.js";
import type { AccountDto } from "../account.presenter.js";
import type { AuthService } from "../auth.service.js";
import type { EmailVerificationService } from "../email-verification.service.js";
import type { PasswordResetService } from "../password-reset.service.js";

const ACCOUNT: AccountDto = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila@example.com",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationState: null,
  homePath: "/student/registrations",
};

const ISSUED_SESSION: IssuedSession = {
  token: "jwt-uji",
  cookieName: "rt_session",
  maxAgeSeconds: 7 * 24 * 60 * 60,
  cookieOptions: {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  },
};

function createController() {
  const auth = {
    login: vi.fn(async () => ({
      account: ACCOUNT,
      session: ISSUED_SESSION,
    })),
    me: vi.fn((account: AuthenticatedAccount) => ({
      ...ACCOUNT,
      id: account.id,
    })),
  } as unknown as AuthService;

  const sessions = {
    setSessionCookie: vi.fn(),
    clearSessionCookie: vi.fn(),
  } as unknown as SessionService;

  const verification = {
    verifyEmail: vi.fn(async () => ({
      accountType: "STUDENT",
      verified: true,
    })),
    resendVerification: vi.fn(async () => ({
      message: "Jika alamat itu terdaftar dan belum terverifikasi.",
    })),
  } as unknown as EmailVerificationService;

  const passwordReset = {
    forgotPassword: vi.fn(async () => ({
      message: "Jika alamat itu terdaftar.",
    })),
    resetPassword: vi.fn(async () => ({ reset: true })),
    changePassword: vi.fn(async () => ({
      changed: true,
      session: ISSUED_SESSION,
    })),
  } as unknown as PasswordResetService;

  return {
    controller: new AuthController(
      auth,
      verification,
      passwordReset,
      sessions,
    ),
    auth,
    verification,
    passwordReset,
    sessions,
  };
}

describe("AuthController", () => {
  it("A-05 memvalidasi body, meneruskan IP, menyetel cookie, dan membalas Account", async () => {
    const { controller, auth, sessions } = createController();
    const reply = {} as FastifyReply;
    const request = { ip: "10.0.0.1" } as FastifyRequest;

    const result = await controller.login(
      { email: "  NABILA@EXAMPLE.COM ", password: "Tumbuh#2026" },
      request,
      reply,
    );

    expect(auth.login).toHaveBeenCalledWith(
      { email: "nabila@example.com", password: "Tumbuh#2026" },
      "10.0.0.1",
    );
    expect(sessions.setSessionCookie).toHaveBeenCalledWith(
      reply,
      ISSUED_SESSION,
    );
    expect(result).toEqual({ account: ACCOUNT });
  });

  it("A-05 menolak body dengan kunci asing sebelum menyentuh service", async () => {
    const { controller, auth, sessions } = createController();

    await expect(
      controller.login(
        {
          email: "nabila@example.com",
          password: "Tumbuh#2026",
          role: "SUPER_ADMIN",
        },
        { ip: "10.0.0.1" } as FastifyRequest,
        {} as FastifyReply,
      ),
    ).rejects.toMatchObject({ name: "ZodError" });

    expect(auth.login).not.toHaveBeenCalled();
    expect(sessions.setSessionCookie).not.toHaveBeenCalled();
  });

  it("A-06 menghapus cookie publik dan membalas 204 tanpa isi", () => {
    const { controller, sessions } = createController();
    const reply = {
      status: vi.fn(function (this: unknown) {
        return this;
      }),
      send: vi.fn(),
    } as unknown as FastifyReply;

    expect(controller.logout(reply)).toBeUndefined();
    expect(sessions.clearSessionCookie).toHaveBeenCalledWith(reply, "public");
    expect(reply.status).toHaveBeenCalledWith(HttpStatus.NO_CONTENT);
    expect(reply.send).toHaveBeenCalledWith();
  });

  it("A-03 meneruskan token dan IP ke layanan verifikasi", async () => {
    const { controller, verification } = createController();

    const result = await controller.verifyEmail(
      { token: "a".repeat(43) },
      { ip: "10.0.0.1" } as FastifyRequest,
    );

    expect(verification.verifyEmail).toHaveBeenCalledWith(
      "a".repeat(43),
      "10.0.0.1",
    );
    expect(result).toEqual({ accountType: "STUDENT", verified: true });
  });

  it("A-03 menolak body dengan kunci asing sebelum menyentuh layanan", async () => {
    const { controller, verification } = createController();

    await expect(
      async () =>
        controller.verifyEmail(
          { token: "a".repeat(43), email: "x@y.id" },
          { ip: "10.0.0.1" } as FastifyRequest,
        ),
    ).rejects.toMatchObject({ name: "ZodError" });
    expect(verification.verifyEmail).not.toHaveBeenCalled();
  });

  it("A-04 menormalisasi email dan mengembalikan pesan seragam", async () => {
    const { controller, verification } = createController();

    const result = await controller.resendVerification({
      email: "  NABILA@EXAMPLE.COM ",
    });

    expect(verification.resendVerification).toHaveBeenCalledWith(
      "nabila@example.com",
    );
    expect(result).toEqual({
      message: "Jika alamat itu terdaftar dan belum terverifikasi.",
    });
  });

  it("A-07 mengembalikan Account dari akun yang dibaca guard", () => {
    const { controller, auth } = createController();
    const account: AuthenticatedAccount = {
      id: "33333333-3333-4333-8333-333333333333",
      accountType: "STUDENT",
      role: "STUDENT",
      email: "nabila@example.com",
      displayName: "Nabila Rahma",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };

    expect(controller.me(account)).toEqual({
      ...ACCOUNT,
      id: account.id,
    });
    expect(auth.me).toHaveBeenCalledWith(account);
  });

  it("A-08 menormalisasi email, meneruskan IP, dan membalas pesan seragam", async () => {
    const { controller, passwordReset } = createController();

    const result = await controller.forgotPassword(
      { email: "  NABILA@EXAMPLE.COM " },
      { ip: "10.0.0.1" } as FastifyRequest,
    );

    expect(passwordReset.forgotPassword).toHaveBeenCalledWith(
      "nabila@example.com",
      "10.0.0.1",
    );
    expect(result).toEqual({ message: "Jika alamat itu terdaftar." });
  });

  it("A-09 meneruskan token, kata sandi baru, dan IP", async () => {
    const { controller, passwordReset } = createController();

    const result = await controller.resetPassword(
      { token: "a".repeat(43), newPassword: "Baru#2026" },
      { ip: "10.0.0.2" } as FastifyRequest,
    );

    expect(passwordReset.resetPassword).toHaveBeenCalledWith(
      "a".repeat(43),
      "Baru#2026",
      "10.0.0.2",
    );
    expect(result).toEqual({ reset: true });
  });

  it("A-10 menyetel cookie sesi baru dan membalas changed", async () => {
    const { controller, passwordReset, sessions } = createController();
    const reply = {} as FastifyReply;
    const account: AuthenticatedAccount = {
      id: "33333333-3333-4333-8333-333333333333",
      accountType: "STUDENT",
      role: "STUDENT",
      email: "nabila@example.com",
      displayName: "Nabila Rahma",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };

    const result = await controller.changePassword(
      { currentPassword: "Lama#2026", newPassword: "Baru#2026" },
      account,
      reply,
    );

    expect(passwordReset.changePassword).toHaveBeenCalledWith(
      account,
      "Lama#2026",
      "Baru#2026",
    );
    expect(sessions.setSessionCookie).toHaveBeenCalledWith(
      reply,
      ISSUED_SESSION,
    );
    expect(result).toEqual({ changed: true });
  });

  it("A-10 menolak kata sandi baru yang sama dengan lama sebelum layanan", async () => {
    const { controller, passwordReset } = createController();
    const account: AuthenticatedAccount = {
      id: "33333333-3333-4333-8333-333333333333",
      accountType: "STUDENT",
      role: "STUDENT",
      email: "nabila@example.com",
      displayName: "Nabila Rahma",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };

    await expect(
      async () =>
        controller.changePassword(
          { currentPassword: "Sama#2026", newPassword: "Sama#2026" },
          account,
          {} as FastifyReply,
        ),
    ).rejects.toMatchObject({ name: "ZodError" });
    expect(passwordReset.changePassword).not.toHaveBeenCalled();
  });

  it("menandai A-01, A-02, A-05, A-06, A-08, A-09 publik dan A-07, A-10 hanya S/O", () => {
    const proto = AuthController.prototype;

    for (const method of [
      "signupStudent",
      "signupOrganizer",
      "login",
      "logout",
      "forgotPassword",
      "resetPassword",
    ] as const) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto[method])).toBe(true);
    }

    for (const method of ["me", "changePassword"] as const) {
      expect(Reflect.getMetadata(IS_PUBLIC_KEY, proto[method])).toBeUndefined();
      expect(Reflect.getMetadata(ROLES_KEY, proto[method])).toEqual([
        "STUDENT",
        "ORGANIZER",
      ]);
    }
  });
});
