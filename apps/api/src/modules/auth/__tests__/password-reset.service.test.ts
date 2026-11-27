import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type {
  IssuedSession,
  SessionService,
} from "../../../common/auth/session.service.js";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { AuthRepository } from "../auth.repository.js";
import {
  CHANGE_PASSWORD_LIMIT,
  CHANGE_PASSWORD_WINDOW_SECONDS,
  FORGOT_PASSWORD_EMAIL_LIMIT,
  FORGOT_PASSWORD_MESSAGE,
  FORGOT_PASSWORD_WINDOW_SECONDS,
  PasswordResetService,
  RESET_PASSWORD_IP_LIMIT,
  RESET_PASSWORD_IP_WINDOW_SECONDS,
} from "../password-reset.service.js";
import type { PasswordService } from "../password.service.js";
import type { TaskScheduler } from "../task-scheduler.js";
import {
  hashPasswordResetToken,
  type TokenService,
} from "../token.service.js";

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";

const ISSUED_SESSION: IssuedSession = {
  token: "jwt-baru",
  cookieName: "rt_session",
  maxAgeSeconds: 604800,
  cookieOptions: {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 604800,
  },
};

const ACCOUNT: AuthenticatedAccount = {
  id: ACCOUNT_ID,
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila@example.com",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationStatus: null,
  hasSubmission: false,
  passwordChangedAt: null,
};

class FakeScheduler implements TaskScheduler {
  readonly tasks: Array<() => Promise<void>> = [];

  schedule(task: () => Promise<void>): void {
    this.tasks.push(task);
  }

  async flush(): Promise<void> {
    const tasks = this.tasks.splice(0, this.tasks.length);
    await Promise.all(tasks.map((task) => task()));
  }
}

function createService(options: {
  resetAccount?: { id: string; accountType: "STUDENT"; passwordHash: string } | null;
  forgotAccount?: { id: string; accountType: "STUDENT" } | null;
  currentHash?: string | null;
  updateReturns?: Date | null;
} = {}) {
  const repository = {
    findAccountForPasswordReset: vi.fn(
      async () =>
        "forgotAccount" in options
          ? options.forgotAccount
          : { id: ACCOUNT_ID, accountType: "STUDENT" as const },
    ),
    findAccountByResetToken: vi.fn(
      async () =>
        "resetAccount" in options
          ? options.resetAccount
          : {
              id: ACCOUNT_ID,
              accountType: "STUDENT" as const,
              passwordHash: "hash-lama",
            },
    ),
    resetPassword: vi.fn(async () => ({
      id: ACCOUNT_ID,
      accountType: "STUDENT" as const,
    })),
    findPasswordHash: vi.fn(
      async () =>
        "currentHash" in options ? options.currentHash : "hash-lama",
    ),
    updatePassword: vi.fn(
      async () =>
        "updateReturns" in options
          ? options.updateReturns
          : new Date("2026-11-07T10:00:00.500Z"),
    ),
  } as unknown as AuthRepository;

  const tokens = {
    issuePasswordReset: vi.fn(async () => ({
      token: "token-reset",
      expiresAt: new Date(),
    })),
    notifyPasswordChanged: vi.fn(async () => undefined),
  } as unknown as TokenService;

  const passwords = {
    verify: vi.fn(async () => false),
    hash: vi.fn(async () => "hash-baru"),
  } as unknown as PasswordService;

  const rateLimit = {
    assertWithin: vi.fn(async () => undefined),
  } as unknown as RateLimitService;

  const sessions = {
    issue: vi.fn(async () => ISSUED_SESSION),
  } as unknown as SessionService;

  const scheduler = new FakeScheduler();
  const service = new PasswordResetService(
    repository,
    tokens,
    passwords,
    rateLimit,
    sessions,
    scheduler,
  );

  return {
    service,
    repository,
    tokens,
    passwords,
    rateLimit,
    sessions,
    scheduler,
  };
}

describe("PasswordResetService", () => {
  it("A-08 membalas pesan seragam dan baru bekerja setelah respons", async () => {
    const { service, repository, tokens, scheduler } = createService();

    const result = await service.forgotPassword(
      "  NABILA@EXAMPLE.COM ",
      "10.0.0.1",
    );

    expect(result).toEqual({ message: FORGOT_PASSWORD_MESSAGE });
    expect(repository.findAccountForPasswordReset).not.toHaveBeenCalled();
    expect(tokens.issuePasswordReset).not.toHaveBeenCalled();
    expect(scheduler.tasks).toHaveLength(1);

    await scheduler.flush();

    expect(repository.findAccountForPasswordReset).toHaveBeenCalledWith(
      "nabila@example.com",
    );
    expect(tokens.issuePasswordReset).toHaveBeenCalledWith(
      "STUDENT",
      ACCOUNT_ID,
    );
  });

  it("A-08 memakai batas 3 per jam per email (ter-hash) dan 10 per jam per IP", async () => {
    const { service, rateLimit } = createService();

    await service.forgotPassword("nabila@example.com", "10.0.0.1");

    const expectedHash = createHash("sha256")
      .update("nabila@example.com")
      .digest("hex");

    expect(rateLimit.assertWithin).toHaveBeenNthCalledWith(
      1,
      `forgot:email:${expectedHash}`,
      FORGOT_PASSWORD_EMAIL_LIMIT,
      FORGOT_PASSWORD_WINDOW_SECONDS,
    );
    expect(rateLimit.assertWithin).toHaveBeenNthCalledWith(
      2,
      "forgot:ip:10.0.0.1",
      10,
      FORGOT_PASSWORD_WINDOW_SECONDS,
    );
  });

  it("A-08 tidak mengantrekan email untuk akun yang tidak ada", async () => {
    const { service, tokens, scheduler } = createService({
      forgotAccount: null,
    });

    await service.forgotPassword("tidak-ada@example.com", "10.0.0.1");
    await scheduler.flush();

    expect(tokens.issuePasswordReset).not.toHaveBeenCalled();
  });

  it("A-08 meneruskan penolakan batas laju sebelum menjadwalkan pekerjaan", async () => {
    const { service, rateLimit, scheduler } = createService();
    vi.mocked(rateLimit.assertWithin).mockRejectedValueOnce(
      Object.assign(new Error("batas"), {
        code: "RATE_LIMITED",
        httpStatus: 429,
        retryAfter: 3600,
      }),
    );

    await expect(
      service.forgotPassword("nabila@example.com", "10.0.0.1"),
    ).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfter: 3600 });
    expect(scheduler.tasks).toHaveLength(0);
  });

  it("A-09 memakai batas 10 per 10 menit per IP dan hash token", async () => {
    const { service, repository, rateLimit } = createService();

    await service.resetPassword("a".repeat(43), "Baru#2026", "10.0.0.2");

    expect(rateLimit.assertWithin).toHaveBeenCalledWith(
      "reset:ip:10.0.0.2",
      RESET_PASSWORD_IP_LIMIT,
      RESET_PASSWORD_IP_WINDOW_SECONDS,
    );
    expect(repository.findAccountByResetToken).toHaveBeenCalledWith(
      hashPasswordResetToken("a".repeat(43)),
    );
  });

  it("A-09 menolak token tidak sah dengan 400 TOKEN_INVALID_OR_EXPIRED", async () => {
    const { service } = createService({ resetAccount: null });

    await expect(
      service.resetPassword("b".repeat(43), "Baru#2026", "10.0.0.2"),
    ).rejects.toMatchObject({
      code: "TOKEN_INVALID_OR_EXPIRED",
      httpStatus: 400,
    });
  });

  it("A-09 menolak kata sandi baru yang sama dengan yang lama (S-01)", async () => {
    const { service, passwords, repository } = createService();
    vi.mocked(passwords.verify).mockResolvedValueOnce(true);

    await expect(
      service.resetPassword("c".repeat(43), "Lama#2026", "10.0.0.2"),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: [{ field: "newPassword", code: "PASSWORD_POLICY" }],
    });
    expect(repository.resetPassword).not.toHaveBeenCalled();
  });

  it("A-09 mengganti kata sandi, menandai token, dan mengantrekan pemberitahuan", async () => {
    const { service, repository, passwords, tokens } = createService();

    const result = await service.resetPassword(
      "d".repeat(43),
      "Baru#2026",
      "10.0.0.2",
    );

    expect(passwords.hash).toHaveBeenCalledWith("Baru#2026");
    expect(repository.resetPassword).toHaveBeenCalledWith(
      hashPasswordResetToken("d".repeat(43)),
      "hash-baru",
    );
    expect(tokens.notifyPasswordChanged).toHaveBeenCalledWith(
      "STUDENT",
      ACCOUNT_ID,
    );
    expect(result).toEqual({ reset: true });
  });

  it("A-10 menolak kata sandi saat ini yang salah dengan detail field", async () => {
    const { service, repository } = createService();

    await expect(
      service.changePassword(ACCOUNT, "Salah#2026", "Baru#2026"),
    ).rejects.toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: 422,
      details: [{ field: "currentPassword", code: "CURRENT_PASSWORD_INCORRECT" }],
    });
    expect(repository.updatePassword).not.toHaveBeenCalled();
  });

  it("A-10 menolak akun yang sudah tidak ada", async () => {
    const { service } = createService({ currentHash: null });

    await expect(
      service.changePassword(ACCOUNT, "Lama#2026", "Baru#2026"),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED", httpStatus: 401 });
  });

  it("A-10 mengganti kata sandi, menerbitkan sesi baru, dan mengantrekan email", async () => {
    const { service, passwords, repository, sessions, tokens, rateLimit } =
      createService();
    vi.mocked(passwords.verify).mockResolvedValueOnce(true);

    const changedAt = new Date("2026-11-07T10:00:00.500Z");
    vi.mocked(repository.updatePassword).mockResolvedValueOnce(changedAt);

    const result = await service.changePassword(
      ACCOUNT,
      "Lama#2026",
      "Baru#2026",
    );

    expect(rateLimit.assertWithin).toHaveBeenCalledWith(
      `change-password:acct:${ACCOUNT_ID}`,
      CHANGE_PASSWORD_LIMIT,
      CHANGE_PASSWORD_WINDOW_SECONDS,
    );
    expect(repository.updatePassword).toHaveBeenCalledWith(
      "STUDENT",
      ACCOUNT_ID,
      "hash-baru",
    );
    expect(tokens.notifyPasswordChanged).toHaveBeenCalledWith(
      "STUDENT",
      ACCOUNT_ID,
    );
    expect(sessions.issue).toHaveBeenCalledWith(
      {
        id: ACCOUNT_ID,
        accountType: "STUDENT",
        role: "STUDENT",
        passwordChangedAt: changedAt,
      },
      "public",
    );
    expect(result).toEqual({ changed: true, session: ISSUED_SESSION });
  });

  it("A-10 menolak akun admin karena hanya untuk S/O", async () => {
    const { service, rateLimit } = createService();

    await expect(
      service.changePassword(
        { ...ACCOUNT, accountType: "ADMIN", role: "SUPER_ADMIN" },
        "Lama#2026",
        "Baru#2026",
      ),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED", httpStatus: 401 });
    expect(rateLimit.assertWithin).not.toHaveBeenCalled();
  });
});
