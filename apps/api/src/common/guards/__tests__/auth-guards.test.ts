import "reflect-metadata";
import { HttpStatus } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { describe, expect, it, vi } from "vitest";
import { JWT_ISSUER, resolveHostKind } from "../../../config/app-config.js";
import { AccountLoader } from "../../auth/account-loader.service.js";
import { SessionService } from "../../auth/session.service.js";
import {
  Public,
  RequireEmailVerified,
  RequireVerifiedOrganizer,
  Roles,
} from "../../decorators/auth.decorators.js";
import { DomainError } from "../../errors/domain-error.js";
import { EmailVerifiedGuard } from "../email-verified.guard.js";
import { JwtAuthGuard } from "../jwt-auth.guard.js";
import { RolesGuard } from "../roles.guard.js";
import { VerifiedOrganizerGuard } from "../verified-organizer.guard.js";
import {
  createContext,
  createTestAccount,
  createTestConfig,
  reflector,
} from "./guard-test-utils.js";

class TestController {
  @Public()
  publicRoute(): void {}

  @Roles("STUDENT")
  studentRoute(): void {}

  @Roles("ORGANIZER")
  organizerRoute(): void {}

  plainRoute(): void {}

  @RequireEmailVerified()
  verifiedRoute(): void {}

  @RequireVerifiedOrganizer()
  approvedOrganizerRoute(): void {}
}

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

const config = createTestConfig();
const session = new SessionService(new JwtService(), config);

function requestFor(
  hostname: string,
  cookieName: string,
  token: string,
): Record<string, unknown> {
  return {
    hostname,
    url: "/api/v1/auth/me",
    method: "GET",
    headers: {},
    cookies: { [cookieName]: token },
  };
}

describe("JwtAuthGuard", () => {
  it("membaca akun dari loader dan memasangnya di request", async () => {
    const account = createTestAccount();
    const load = vi.fn().mockResolvedValue(account);
    const loader = { load } as unknown as AccountLoader;
    const guard = new JwtAuthGuard(reflector, session, loader, config);
    const issued = await session.issue(account, "public");
    const request = requestFor("localhost", "rt_session", issued.token);

    await expect(
      guard.canActivate(
        createContext(
          request,
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).resolves.toBe(true);

    expect(load).toHaveBeenCalledWith("STUDENT", account.id);
    expect(request.account).toEqual(account);
  });

  it("melewati rute publik tanpa membaca cookie", async () => {
    const load = vi.fn();
    const loader = { load } as unknown as AccountLoader;
    const guard = new JwtAuthGuard(reflector, session, loader, config);

    await expect(
      guard.canActivate(
        createContext(
          { hostname: "localhost", url: "/api/v1/health", method: "GET" },
          TestController.prototype.publicRoute,
          TestController,
        ),
      ),
    ).resolves.toBe(true);
    expect(load).not.toHaveBeenCalled();
  });

  it("menolak request tanpa cookie sesi", async () => {
    const guard = new JwtAuthGuard(
      reflector,
      session,
      { load: vi.fn() } as unknown as AccountLoader,
      config,
    );

    await expect(
      guard.canActivate(
        createContext(
          { hostname: "localhost", url: "/api/v1/auth/me", headers: {} },
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("menolak token rusak", async () => {
    const guard = new JwtAuthGuard(
      reflector,
      session,
      { load: vi.fn() } as unknown as AccountLoader,
      config,
    );

    await expect(
      guard.canActivate(
        createContext(
          requestFor("localhost", "rt_session", "bukan-token"),
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("menolak akun yang sudah dihapus atau tidak ada", async () => {
    const guard = new JwtAuthGuard(
      reflector,
      session,
      {
        load: vi.fn().mockResolvedValue(null),
      } as unknown as AccountLoader,
      config,
    );
    const issued = await session.issue(createTestAccount(), "public");

    await expect(
      guard.canActivate(
        createContext(
          requestFor("localhost", "rt_session", issued.token),
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("mencabut sesi bila iat lebih lama dari password_changed_at", async () => {
    const now = Math.floor(Date.now() / 1000);
    const account = createTestAccount({
      passwordChangedAt: new Date((now - 50) * 1000),
    });
    const guard = new JwtAuthGuard(
      reflector,
      session,
      {
        load: vi.fn().mockResolvedValue(account),
      } as unknown as AccountLoader,
      config,
    );

    const staleToken = await new JwtService().signAsync(
      {
        sub: account.id,
        account_type: "STUDENT",
        role: "STUDENT",
        iat: now - 100,
      },
      {
        secret: config.secretPublic,
        audience: "web",
        issuer: JWT_ISSUER,
        algorithm: "HS256",
        expiresIn: 3600,
      },
    );

    await expect(
      guard.canActivate(
        createContext(
          requestFor("localhost", "rt_session", staleToken),
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("menerima sesi yang diterbitkan ulang pada detik yang sama dengan ganti kata sandi", async () => {
    const passwordChangedAt = new Date();
    const account = createTestAccount({ passwordChangedAt });
    const guard = new JwtAuthGuard(
      reflector,
      session,
      {
        load: vi.fn().mockResolvedValue(account),
      } as unknown as AccountLoader,
      config,
    );
    const issued = await session.issue(account, "public");

    await expect(
      guard.canActivate(
        createContext(
          requestFor("localhost", "rt_session", issued.token),
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).resolves.toBe(true);
  });

  it("menolak token publik yang dikirim sebagai cookie admin", async () => {
    const guard = new JwtAuthGuard(
      reflector,
      session,
      {
        load: vi.fn().mockResolvedValue(createTestAccount()),
      } as unknown as AccountLoader,
      config,
    );
    const issued = await session.issue(createTestAccount(), "public");

    await expect(
      guard.canActivate(
        createContext(
          requestFor("admin.localhost", "rt_admin", issued.token),
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("memilih host kind dari hostname", () => {
    expect(resolveHostKind("admin.localhost", config)).toBe("admin");
    expect(resolveHostKind("localhost", config)).toBe("public");
  });
});

describe("RolesGuard", () => {
  const guard = new RolesGuard(reflector);

  it("mengizinkan role yang cocok dari database", () => {
    const request = { account: createTestAccount() };

    expect(
      guard.canActivate(
        createContext(
          request,
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).toBe(true);
  });

  it("menolak role yang tidak cocok", () => {
    const request = { account: createTestAccount() };

    expectDomainError(
      () =>
        guard.canActivate(
          createContext(
            request,
            TestController.prototype.organizerRoute,
            TestController,
          ),
        ),
      "FORBIDDEN",
      HttpStatus.FORBIDDEN,
    );
  });

  it("menolak rute tanpa @Roles (default tolak)", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext(
            { account: createTestAccount() },
            TestController.prototype.plainRoute,
            TestController,
          ),
        ),
      "FORBIDDEN",
      HttpStatus.FORBIDDEN,
    );
  });

  it("melewati rute publik", () => {
    expect(
      guard.canActivate(
        createContext({}, TestController.prototype.publicRoute, TestController),
      ),
    ).toBe(true);
  });
});

describe("EmailVerifiedGuard", () => {
  const guard = new EmailVerifiedGuard(reflector);

  it("melewati rute tanpa kewajiban verifikasi", () => {
    expect(
      guard.canActivate(
        createContext(
          { account: createTestAccount({ emailVerified: false }) },
          TestController.prototype.studentRoute,
          TestController,
        ),
      ),
    ).toBe(true);
  });

  it("mengizinkan email terverifikasi", () => {
    expect(
      guard.canActivate(
        createContext(
          { account: createTestAccount({ emailVerified: true }) },
          TestController.prototype.verifiedRoute,
          TestController,
        ),
      ),
    ).toBe(true);
  });

  it("menolak email belum terverifikasi", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext(
            { account: createTestAccount({ emailVerified: false }) },
            TestController.prototype.verifiedRoute,
            TestController,
          ),
        ),
      "EMAIL_NOT_VERIFIED",
      HttpStatus.FORBIDDEN,
    );
  });
});

describe("VerifiedOrganizerGuard", () => {
  const guard = new VerifiedOrganizerGuard(reflector);

  it("melewati rute tanpa kewajiban verifikasi organisasi", () => {
    expect(
      guard.canActivate(
        createContext(
          { account: createTestAccount() },
          TestController.prototype.organizerRoute,
          TestController,
        ),
      ),
    ).toBe(true);
  });

  it("mengizinkan organisasi APPROVED", () => {
    expect(
      guard.canActivate(
        createContext(
          {
            account: createTestAccount({
              accountType: "ORGANIZER",
              role: "ORGANIZER",
              verificationStatus: "APPROVED",
              hasSubmission: true,
            }),
          },
          TestController.prototype.approvedOrganizerRoute,
          TestController,
        ),
      ),
    ).toBe(true);
  });

  it.each(["PENDING", "NEED_MORE_DOCS", "REJECTED"] as const)(
    "menolak organisasi berstatus %s",
    (verificationStatus) => {
      expectDomainError(
        () =>
          guard.canActivate(
            createContext(
              {
                account: createTestAccount({
                  accountType: "ORGANIZER",
                  role: "ORGANIZER",
                  verificationStatus,
                  hasSubmission: true,
                }),
              },
              TestController.prototype.approvedOrganizerRoute,
              TestController,
            ),
          ),
        "ORGANIZER_NOT_APPROVED",
        HttpStatus.FORBIDDEN,
      );
    },
  );

  it("menolak mahasiswa pada rute penyelenggara", () => {
    expectDomainError(
      () =>
        guard.canActivate(
          createContext(
            { account: createTestAccount() },
            TestController.prototype.approvedOrganizerRoute,
            TestController,
          ),
        ),
      "ORGANIZER_NOT_APPROVED",
      HttpStatus.FORBIDDEN,
    );
  });
});
