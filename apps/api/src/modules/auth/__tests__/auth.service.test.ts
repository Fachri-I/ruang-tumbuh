import { HttpStatus } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import type {
  IssuedSession,
  SessionService,
} from "../../../common/auth/session.service.js";
import { DomainError } from "../../../common/errors/domain-error.js";
import type {
  AuthRepository,
  CreateOrganizerRecord,
  CreateStudentRecord,
  CreatedAccount,
  LoginCandidate,
} from "../auth.repository.js";
import { AuthService, DUMMY_PASSWORD_HASH } from "../auth.service.js";
import type { LoginThrottleService } from "../login-throttle.service.js";
import type { PasswordService } from "../password.service.js";
import type { TokenService } from "../token.service.js";

const STUDENT_ID = "11111111-1111-4111-8111-111111111111";
const ORGANIZER_ID = "22222222-2222-4222-8222-222222222222";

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

function studentCandidate(
  overrides: Partial<LoginCandidate> = {},
): LoginCandidate {
  return {
    id: STUDENT_ID,
    accountType: "STUDENT",
    role: "STUDENT",
    email: "nabila@example.com",
    displayName: "Nabila Rahma",
    emailVerified: true,
    verificationStatus: null,
    hasSubmission: false,
    passwordChangedAt: null,
    passwordHash: "hash-tersimpan",
    ...overrides,
  };
}

function organizerCandidate(
  overrides: Partial<LoginCandidate> = {},
): LoginCandidate {
  return {
    id: ORGANIZER_ID,
    accountType: "ORGANIZER",
    role: "ORGANIZER",
    email: "himti@walisongo.ac.id",
    displayName: "HIMTI UIN Walisongo",
    emailVerified: true,
    verificationStatus: "APPROVED",
    hasSubmission: true,
    passwordChangedAt: null,
    passwordHash: "hash-tersimpan",
    ...overrides,
  };
}

class StubRepository {
  readonly studentRecords: CreateStudentRecord[] = [];
  readonly organizerRecords: CreateOrganizerRecord[] = [];
  studentResult: CreatedAccount | null = { id: STUDENT_ID };
  organizerResult: CreatedAccount | null = { id: ORGANIZER_ID };
  loginCandidate: LoginCandidate | null = studentCandidate();

  constructor(private readonly calls: string[] = []) {}

  async createStudent(
    record: CreateStudentRecord,
  ): Promise<CreatedAccount | null> {
    this.calls.push("createStudent");
    this.studentRecords.push(record);
    return this.studentResult;
  }

  async createOrganizer(
    record: CreateOrganizerRecord,
  ): Promise<CreatedAccount | null> {
    this.calls.push("createOrganizer");
    this.organizerRecords.push(record);
    return this.organizerResult;
  }

  async findLoginCandidate(): Promise<LoginCandidate | null> {
    this.calls.push("findLoginCandidate");
    return this.loginCandidate;
  }
}

interface ServiceOptions {
  calls?: string[];
  passwordMatches?: boolean;
  throttleError?: Error;
}

function createService(options: ServiceOptions = {}) {
  const calls = options.calls ?? [];
  const repository = new StubRepository(calls);
  const passwordMatches = options.passwordMatches ?? true;

  const passwords = {
    hash: vi.fn(async (password: string) => {
      calls.push("hash");
      return `hash:${password}`;
    }),
    verify: vi.fn(async (_hash: string, _password: string) => {
      calls.push("verify");
      return passwordMatches;
    }),
  } as unknown as PasswordService;

  const tokens = {
    issueEmailVerification: vi.fn(async () => {
      calls.push("issueToken");
      return { token: "token-uji", expiresAt: new Date() };
    }),
  } as unknown as TokenService;

  const throttle = {
    assertNotLocked: vi.fn(async () => {
      calls.push("assertNotLocked");
      if (options.throttleError) {
        throw options.throttleError;
      }
    }),
    recordFailure: vi.fn(async () => {
      calls.push("recordFailure");
    }),
    reset: vi.fn(async () => {
      calls.push("reset");
    }),
  } as unknown as LoginThrottleService;

  const sessions = {
    issue: vi.fn(async () => {
      calls.push("issueSession");
      return ISSUED_SESSION;
    }),
  } as unknown as SessionService;

  const service = new AuthService(
    passwords,
    tokens,
    repository as unknown as AuthRepository,
    throttle,
    sessions,
  );

  return { service, repository, passwords, tokens, throttle, sessions, calls };
}

describe("AuthService.signupStudent", () => {
  it("menormalkan email, memangkas nama, dan menyimpan nim null", async () => {
    const { service, repository, tokens } = createService();

    const result = await service.signupStudent({
      fullName: "  Nabila Rahma  ",
      email: "  NABILA.R@GMAIL.COM ",
      password: "Tumbuh#2026",
    });

    expect(result).toEqual({
      email: "nabila.r@gmail.com",
      accountType: "STUDENT",
      emailVerificationSent: true,
    });
    expect(repository.studentRecords).toEqual([
      {
        email: "nabila.r@gmail.com",
        passwordHash: "hash:Tumbuh#2026",
        fullName: "Nabila Rahma",
        nim: null,
      },
    ]);
    expect(tokens.issueEmailVerification).toHaveBeenCalledWith(
      "STUDENT",
      STUDENT_ID,
    );
  });

  it("menyimpan nim bila diisi", async () => {
    const { service, repository } = createService();

    await service.signupStudent({
      fullName: "Nabila Rahma",
      email: "nabila@example.com",
      nim: "2206012345",
      password: "Tumbuh#2026",
    });

    expect(repository.studentRecords[0]?.nim).toBe("2206012345");
  });

  it("melakukan hashing sebelum membuka transaksi pembuatan akun", async () => {
    const calls: string[] = [];
    const { service } = createService({ calls });

    await service.signupStudent({
      fullName: "Nabila Rahma",
      email: "nabila@example.com",
      password: "Tumbuh#2026",
    });

    expect(calls).toEqual(["hash", "createStudent", "issueToken"]);
  });

  it("menolak email yang sudah dipakai di tabel mana pun", async () => {
    const { service, repository, tokens, calls } = createService();
    repository.studentResult = null;

    await expect(
      service.signupStudent({
        fullName: "Nabila Rahma",
        email: "nabila@example.com",
        password: "Tumbuh#2026",
      }),
    ).rejects.toMatchObject({
      code: "EMAIL_TAKEN",
      httpStatus: HttpStatus.CONFLICT,
    });

    expect(calls).not.toContain("issueToken");
    expect(tokens.issueEmailVerification).not.toHaveBeenCalled();
  });
});

describe("AuthService.signupOrganizer", () => {
  it("menerima domain kampus ac.id dan subdomainnya", async () => {
    for (const email of [
      "himti@walisongo.ac.id",
      "himti@students.undip.ac.id",
      "himti@example.org",
    ]) {
      const { service, repository, tokens } = createService();

      const result = await service.signupOrganizer({
        name: "  HIMTI UIN Walisongo  ",
        email,
        password: "Tumbuh#2026",
      });

      expect(result).toEqual({
        email,
        accountType: "ORGANIZER",
        emailVerificationSent: true,
      });
      expect(repository.organizerRecords[0]?.name).toBe("HIMTI UIN Walisongo");
      expect(tokens.issueEmailVerification).toHaveBeenCalledWith(
        "ORGANIZER",
        ORGANIZER_ID,
      );
    }
  });

  it.each([
    "himti@gmail.com",
    "himti@yahoo.co.id",
    "himti@outlook.com",
    "himti@proton.me",
  ])("menolak domain email publik %s dengan 422", async (email) => {
    const { service, repository, passwords } = createService();

    const error = await service
      .signupOrganizer({
        name: "HIMTI",
        email,
        password: "Tumbuh#2026",
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({
      code: "VALIDATION_FAILED",
      httpStatus: HttpStatus.UNPROCESSABLE_ENTITY,
    });
    expect((error as DomainError).details).toContainEqual({
      field: "email",
      code: "EMAIL_DOMAIN_NOT_ALLOWED",
      message: expect.stringContaining("domain email publik"),
    });
    expect(passwords.hash).not.toHaveBeenCalled();
    expect(repository.organizerRecords).toHaveLength(0);
  });

  it("menolak email yang sudah terdaftar", async () => {
    const { service, repository } = createService();
    repository.organizerResult = null;

    await expect(
      service.signupOrganizer({
        name: "HIMTI",
        email: "himti@walisongo.ac.id",
        password: "Tumbuh#2026",
      }),
    ).rejects.toMatchObject({
      code: "EMAIL_TAKEN",
      httpStatus: HttpStatus.CONFLICT,
    });
  });
});

describe("AuthService.login", () => {
  it("login mahasiswa: verifikasi hash, reset throttle, dan terbitkan sesi publik", async () => {
    const calls: string[] = [];
    const { service, repository, passwords, throttle, sessions } =
      createService({ calls });

    const result = await service.login(
      { email: "  NABILA@EXAMPLE.COM ", password: "Tumbuh#2026" },
      "10.0.0.1",
    );

    expect(repository.loginCandidate).not.toBeNull();
    expect(calls).toEqual([
      "assertNotLocked",
      "findLoginCandidate",
      "verify",
      "reset",
      "issueSession",
    ]);
    expect(passwords.verify).toHaveBeenCalledWith(
      "hash-tersimpan",
      "Tumbuh#2026",
    );
    expect(throttle.assertNotLocked).toHaveBeenCalledWith(
      "nabila@example.com",
      "10.0.0.1",
    );
    expect(throttle.recordFailure).not.toHaveBeenCalled();
    expect(sessions.issue).toHaveBeenCalledWith(
      {
        id: STUDENT_ID,
        accountType: "STUDENT",
        role: "STUDENT",
        passwordChangedAt: null,
      },
      "public",
    );
    expect(result.session).toBe(ISSUED_SESSION);
    expect(result.account).toEqual({
      id: STUDENT_ID,
      accountType: "STUDENT",
      role: "STUDENT",
      email: "nabila@example.com",
      displayName: "Nabila Rahma",
      emailVerified: true,
      verificationState: null,
      homePath: "/student/registrations",
    });
  });

  it("login penyelenggara yang belum disetujui tetap diizinkan dan diarahkan ke verifikasi", async () => {
    const { service, repository } = createService();
    repository.loginCandidate = organizerCandidate({
      emailVerified: false,
      verificationStatus: "NEED_MORE_DOCS",
    });

    const result = await service.login(
      { email: "himti@walisongo.ac.id", password: "Tumbuh#2026" },
      "10.0.0.1",
    );

    expect(result.account).toMatchObject({
      accountType: "ORGANIZER",
      role: "ORGANIZER",
      emailVerified: false,
      verificationState: "NEED_MORE_DOCS",
      homePath: "/organizer/verification",
    });
  });

  it("email tidak ditemukan: memakai hash tiruan, mencatat kegagalan, dan 401 generik", async () => {
    const { service, repository, passwords, throttle, sessions } =
      createService();
    repository.loginCandidate = null;

    const error = await service
      .login(
        { email: "tidak.ada@example.com", password: "Tumbuh#2026" },
        "10.0.0.2",
      )
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({
      code: "INVALID_CREDENTIALS",
      httpStatus: HttpStatus.UNAUTHORIZED,
      message: "Email atau kata sandi salah.",
    });
    expect(passwords.verify).toHaveBeenCalledWith(
      DUMMY_PASSWORD_HASH,
      "Tumbuh#2026",
    );
    expect(throttle.recordFailure).toHaveBeenCalledWith(
      "tidak.ada@example.com",
      "10.0.0.2",
    );
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("kata sandi salah: mencatat kegagalan dan tidak menerbitkan sesi", async () => {
    const { service, throttle, sessions } = createService({
      passwordMatches: false,
    });

    await expect(
      service.login(
        { email: "nabila@example.com", password: "Salah#2026" },
        "10.0.0.3",
      ),
    ).rejects.toMatchObject({ code: "INVALID_CREDENTIALS" });

    expect(throttle.recordFailure).toHaveBeenCalledTimes(1);
    expect(throttle.reset).not.toHaveBeenCalled();
    expect(sessions.issue).not.toHaveBeenCalled();
  });

  it("terkunci throttle: 429 dan tidak menyentuh database", async () => {
    const throttleError = new DomainError(
      "RATE_LIMITED",
      HttpStatus.TOO_MANY_REQUESTS,
      "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit.",
      undefined,
      600,
    );
    const calls: string[] = [];
    const { service, passwords } = createService({ calls, throttleError });

    const error = await service
      .login(
        { email: "nabila@example.com", password: "Tumbuh#2026" },
        "10.0.0.4",
      )
      .catch((caught: unknown) => caught);

    expect(error).toMatchObject({
      code: "RATE_LIMITED",
      httpStatus: HttpStatus.TOO_MANY_REQUESTS,
      retryAfter: 600,
    });
    expect(calls).toEqual(["assertNotLocked"]);
    expect(passwords.verify).not.toHaveBeenCalled();
  });

  it("Redis mati: 503 SERVICE_UNAVAILABLE dan tidak menyentuh database", async () => {
    const throttleError = new DomainError(
      "SERVICE_UNAVAILABLE",
      HttpStatus.SERVICE_UNAVAILABLE,
      "Layanan login sedang tidak tersedia. Coba lagi sebentar lagi.",
    );
    const { service, passwords } = createService({ throttleError });

    await expect(
      service.login(
        { email: "nabila@example.com", password: "Tumbuh#2026" },
        "10.0.0.5",
      ),
    ).rejects.toMatchObject({
      code: "SERVICE_UNAVAILABLE",
      httpStatus: HttpStatus.SERVICE_UNAVAILABLE,
    });
    expect(passwords.verify).not.toHaveBeenCalled();
  });
});

describe("AuthService.me", () => {
  it("mengembalikan Account dari akun hasil guard", () => {
    const { service } = createService();
    const account: AuthenticatedAccount = {
      id: ORGANIZER_ID,
      accountType: "ORGANIZER",
      role: "ORGANIZER",
      email: "himti@walisongo.ac.id",
      displayName: "HIMTI UIN Walisongo",
      emailVerified: true,
      verificationStatus: "APPROVED",
      hasSubmission: true,
      passwordChangedAt: null,
    };

    expect(service.me(account)).toEqual({
      id: ORGANIZER_ID,
      accountType: "ORGANIZER",
      role: "ORGANIZER",
      email: "himti@walisongo.ac.id",
      displayName: "HIMTI UIN Walisongo",
      emailVerified: true,
      verificationState: "APPROVED",
      homePath: "/organizer",
    });
  });
});
