import { HttpStatus } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type {
  IssuedSession,
  SessionService,
} from "../../../common/auth/session.service.js";
import { AdminAuthService } from "../admin-auth.service.js";
import type { AdminLoginThrottleService } from "../admin-login-throttle.service.js";
import type { AuthRepository, LoginCandidate } from "../auth.repository.js";
import { DUMMY_PASSWORD_HASH } from "../auth.service.js";
import type { PasswordService } from "../password.service.js";

const ADMIN_ID = "44444444-4444-4444-8444-444444444444";
const PASSWORD_HASH = "$argon2id$hash-admin";

const CANDIDATE: LoginCandidate = {
  id: ADMIN_ID,
  accountType: "ADMIN",
  role: "SUPER_ADMIN",
  email: "admin@ruangtumbuh.id",
  displayName: "Super Administrator",
  emailVerified: true,
  verificationStatus: null,
  hasSubmission: false,
  passwordChangedAt: null,
  passwordHash: PASSWORD_HASH,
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

function createService() {
  const passwords = {
    verify: vi.fn(async () => true),
  } as unknown as PasswordService;

  const repository = {
    findAdminLoginCandidate: vi.fn(async () => CANDIDATE),
  } as unknown as AuthRepository;

  const throttle = {
    assertNotLocked: vi.fn(async () => undefined),
    recordFailure: vi.fn(async () => undefined),
    reset: vi.fn(async () => undefined),
  } as unknown as AdminLoginThrottleService;

  const sessions = {
    issue: vi.fn(async () => ISSUED_SESSION),
  } as unknown as SessionService;

  return {
    service: new AdminAuthService(passwords, repository, throttle, sessions),
    passwords,
    repository,
    throttle,
    sessions,
  };
}

describe("AdminAuthService", () => {
  it("A-35 login admin sukses: membaca admins, menerbitkan sesi admin, dan mengembalikan Account", async () => {
    const { service, passwords, repository, throttle, sessions } =
      createService();

    const result = await service.login(
      { email: "  ADMIN@RuangTumbuh.id ", password: "Admin#2026" },
      "10.0.0.1",
    );

    expect(throttle.assertNotLocked).toHaveBeenCalledWith(
      "admin@ruangtumbuh.id",
      "10.0.0.1",
    );
    expect(repository.findAdminLoginCandidate).toHaveBeenCalledWith(
      "admin@ruangtumbuh.id",
    );
    expect(passwords.verify).toHaveBeenCalledWith(PASSWORD_HASH, "Admin#2026");
    expect(throttle.reset).toHaveBeenCalledWith("admin@ruangtumbuh.id");
    expect(throttle.recordFailure).not.toHaveBeenCalled();
    expect(sessions.issue).toHaveBeenCalledWith(
      {
        id: ADMIN_ID,
        accountType: "ADMIN",
        role: "SUPER_ADMIN",
        passwordChangedAt: null,
      },
      "admin",
    );
    expect(result.session).toBe(ISSUED_SESSION);
    expect(result.account).toEqual({
      id: ADMIN_ID,
      accountType: "ADMIN",
      role: "SUPER_ADMIN",
      email: "admin@ruangtumbuh.id",
      displayName: "Super Administrator",
      emailVerified: true,
      verificationState: null,
      homePath: "/",
    });
  });

  it("A-35 kata sandi salah: 401 INVALID_CREDENTIALS generik dan kegagalan dicatat", async () => {
    const { service, passwords, throttle, sessions } = createService();
    vi.mocked(passwords.verify).mockResolvedValue(false);

    await expect(
      service.login(
        { email: "admin@ruangtumbuh.id", password: "Salah#2026" },
        "10.0.0.1",
      ),
    ).rejects.toMatchObject({
      code: "INVALID_CREDENTIALS",
      httpStatus: HttpStatus.UNAUTHORIZED,
      message: "Email atau kata sandi salah.",
    });

    expect(throttle.recordFailure).toHaveBeenCalledWith(
      "admin@ruangtumbuh.id",
      "10.0.0.1",
    );
    expect(throttle.reset).not.toHaveBeenCalled();
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("A-35 email tidak ada: tetap memverifikasi hash tiruan agar waktu seragam (S-06)", async () => {
    const { service, passwords, repository } = createService();
    vi.mocked(repository.findAdminLoginCandidate).mockResolvedValue(null);

    await expect(
      service.login(
        { email: "tidak.ada@ruangtumbuh.id", password: "Admin#2026" },
        "10.0.0.1",
      ),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

    expect(passwords.verify).toHaveBeenCalledWith(
      DUMMY_PASSWORD_HASH,
      "Admin#2026",
    );
  });

  it("A-35 saat terkunci tidak menyentuh repository maupun verifikasi", async () => {
    const { service, repository, throttle, passwords } = createService();
    vi.mocked(throttle.assertNotLocked).mockRejectedValue(
      Object.assign(new Error("locked"), { code: "RATE_LIMITED" }),
    );

    await expect(
      service.login(
        { email: "admin@ruangtumbuh.id", password: "Admin#2026" },
        "10.0.0.1",
      ),
    ).rejects.toMatchObject({ code: "RATE_LIMITED" });

    expect(repository.findAdminLoginCandidate).not.toHaveBeenCalled();
    expect(passwords.verify).not.toHaveBeenCalled();
  });

  it("A-37 mengembalikan Account admin dari akun yang dibaca guard", () => {
    const { service } = createService();
    const account: AuthenticatedAccount = {
      id: ADMIN_ID,
      accountType: "ADMIN",
      role: "SUPER_ADMIN",
      email: "admin@ruangtumbuh.id",
      displayName: "Super Administrator",
      emailVerified: true,
      verificationStatus: null,
      hasSubmission: false,
      passwordChangedAt: null,
    };

    expect(service.me(account)).toMatchObject({
      id: ADMIN_ID,
      accountType: "ADMIN",
      role: "SUPER_ADMIN",
      homePath: "/",
    });
  });
});
