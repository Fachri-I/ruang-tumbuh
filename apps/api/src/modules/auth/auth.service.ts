import { HttpStatus, Injectable } from "@nestjs/common";
import {
  isAllowedOrganizerEmail,
  type LoginRequest,
  type OrganizerSignupRequest,
  type StudentSignupRequest,
} from "@ruang-tumbuh/shared";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  type IssuedSession,
  SessionService,
} from "../../common/auth/session.service.js";
import { DomainError } from "../../common/errors/domain-error.js";
import { type AccountDto, toAccountDto } from "./account.presenter.js";
import { AuthRepository } from "./auth.repository.js";
import { LoginThrottleService } from "./login-throttle.service.js";
import { PasswordService } from "./password.service.js";
import { TokenService } from "./token.service.js";

export interface SignupResult {
  email: string;
  accountType: "STUDENT" | "ORGANIZER";
  emailVerificationSent: boolean;
}

export interface LoginResult {
  account: AccountDto;
  session: IssuedSession;
}

/**
 * Hash tiruan dengan parameter Argon2id yang sama. Dipakai saat email tidak
 * ditemukan agar waktu respons login seragam (A-05, anti-enumerasi).
 */
export const DUMMY_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$XTJanhvewMwh50p45D2BFA$Xnt2p6VGczcKmaLmKeRTNwxi8rwzC4zhVL7d/QqY4us";

export const EMAIL_TAKEN_MESSAGE = "Email sudah terdaftar.";
export const EMAIL_DOMAIN_NOT_ALLOWED_MESSAGE =
  "Email penyelenggara tidak boleh memakai domain email publik. Gunakan email institusi.";

function emailTaken(): DomainError {
  return new DomainError(
    "EMAIL_TAKEN",
    HttpStatus.CONFLICT,
    EMAIL_TAKEN_MESSAGE,
    [{ field: "email", message: EMAIL_TAKEN_MESSAGE }],
  );
}

function invalidCredentials(): DomainError {
  return new DomainError(
    "INVALID_CREDENTIALS",
    HttpStatus.UNAUTHORIZED,
    "Email atau kata sandi salah.",
  );
}

function emailDomainNotAllowed(): DomainError {
  return new DomainError(
    "VALIDATION_FAILED",
    HttpStatus.UNPROCESSABLE_ENTITY,
    "Validasi data permintaan gagal",
    [
      {
        field: "email",
        code: "EMAIL_DOMAIN_NOT_ALLOWED",
        message: EMAIL_DOMAIN_NOT_ALLOWED_MESSAGE,
      },
    ],
  );
}

/**
 * Aturan sign up A-01/A-02. Hashing dilakukan sebelum transaksi agar
 * advisory lock tidak ditahan selama proses Argon2 yang mahal (S-01, S-12).
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly repository: AuthRepository,
    private readonly throttle: LoginThrottleService,
    private readonly sessions: SessionService,
  ) {}

  async signupStudent(input: StudentSignupRequest): Promise<SignupResult> {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await this.passwords.hash(input.password);

    const created = await this.repository.createStudent({
      email,
      passwordHash,
      fullName: input.fullName.trim(),
      nim: input.nim ?? null,
    });

    if (!created) {
      throw emailTaken();
    }

    await this.tokens.issueEmailVerification("STUDENT", created.id);

    return {
      email,
      accountType: "STUDENT",
      emailVerificationSent: true,
    };
  }

  async signupOrganizer(input: OrganizerSignupRequest): Promise<SignupResult> {
    const email = input.email.trim().toLowerCase();

    // D-17: validasi domain di API, bukan hanya di skema form frontend.
    if (!isAllowedOrganizerEmail(email)) {
      throw emailDomainNotAllowed();
    }

    const passwordHash = await this.passwords.hash(input.password);

    const created = await this.repository.createOrganizer({
      email,
      passwordHash,
      name: input.name.trim(),
    });

    if (!created) {
      throw emailTaken();
    }

    await this.tokens.issueEmailVerification("ORGANIZER", created.id);

    return {
      email,
      accountType: "ORGANIZER",
      emailVerificationSent: true,
    };
  }

  /**
   * A-05. Selalu menjalankan `argon2.verify` (dengan hash tiruan bila akun
   * tidak ada) agar waktu respons seragam. Yang dihitung untuk throttle hanya
   * percobaan gagal (S-03).
   */
  async login(input: LoginRequest, ip: string): Promise<LoginResult> {
    const email = input.email.trim().toLowerCase();

    await this.throttle.assertNotLocked(email, ip);

    const candidate = await this.repository.findLoginCandidate(email);
    const passwordMatches = await this.passwords.verify(
      candidate?.passwordHash ?? DUMMY_PASSWORD_HASH,
      input.password,
    );

    if (!candidate || !passwordMatches) {
      await this.throttle.recordFailure(email, ip);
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
      "public",
    );

    return { account: toAccountDto(candidate), session };
  }

  /** A-07: objek `Account` dari akun yang sudah dibaca guard dari database. */
  me(account: AuthenticatedAccount): AccountDto {
    return toAccountDto(account);
  }
}
