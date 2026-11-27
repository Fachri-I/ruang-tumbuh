import { HttpStatus, Injectable, Logger } from "@nestjs/common";
import type { LoginRequest } from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { SessionService } from "../../common/auth/session.service.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { type AccountDto, toAccountDto } from "./account.presenter.js";
import { AdminLoginThrottleService } from "./admin-login-throttle.service.js";
import { AuthRepository } from "./auth.repository.js";
import { DUMMY_PASSWORD_HASH, type LoginResult } from "./auth.service.js";
import { PasswordService } from "./password.service.js";

function invalidCredentials(): DomainError {
  return new DomainError(
    "INVALID_CREDENTIALS",
    HttpStatus.UNAUTHORIZED,
    "Email atau kata sandi salah.",
  );
}

/**
 * Login admin A-35. Hanya membaca tabel `admins` (S-06), selalu menjalankan
 * `argon2.verify` dengan hash tiruan agar waktu respons seragam, dan memakai
 * throttle yang lebih ketat (5 gagal per 15 menit per email, 10 per IP).
 * Sesi diterbitkan dengan rahasia dan `aud` admin sehingga token publik tidak
 * pernah sah di host admin (S-02).
 */
@Injectable()
export class AdminAuthService {
  private readonly logger = new Logger(AdminAuthService.name);

  constructor(
    private readonly passwords: PasswordService,
    private readonly repository: AuthRepository,
    private readonly throttle: AdminLoginThrottleService,
    private readonly sessions: SessionService,
  ) {}

  async login(input: LoginRequest, ip: string): Promise<LoginResult> {
    const email = input.email.trim().toLowerCase();

    await this.throttle.assertNotLocked(email, ip);

    const candidate = await this.repository.findAdminLoginCandidate(email);
    const passwordMatches = await this.passwords.verify(
      candidate?.passwordHash ?? DUMMY_PASSWORD_HASH,
      input.password,
    );

    if (!candidate || !passwordMatches) {
      await this.throttle.recordFailure(email, ip);
      this.logger.warn(`[admin_login_failed] ip=${ip}`);
      throw invalidCredentials();
    }

    await this.throttle.reset(email);

    const session = await this.sessions.issue(
      {
        id: candidate.id,
        accountType: candidate.accountType,
        role: candidate.role,
        passwordChangedAt: candidate.passwordChangedAt,
      },
      "admin",
    );

    this.logger.log(`[admin_login_success] adminId=${candidate.id}`);

    return { account: toAccountDto(candidate), session };
  }

  /** A-37: `Account` dari akun yang sudah dibaca guard dari database. */
  me(account: AuthenticatedAccount): AccountDto {
    return toAccountDto(account);
  }
}
