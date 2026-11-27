import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from "@nestjs/common";
import {
  ChangePasswordRequestSchema,
  ForgotPasswordRequestSchema,
  LoginRequestSchema,
  OrganizerSignupRequestSchema,
  ResendVerificationRequestSchema,
  ResetPasswordRequestSchema,
  StudentSignupRequestSchema,
  VerifyEmailRequestSchema,
} from "@ruang-tumbuh/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { SessionService } from "../../common/auth/session.service.js";
import {
  CurrentAccount,
  Public,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { AuthService } from "./auth.service.js";
import { EmailVerificationService } from "./email-verification.service.js";
import { PasswordResetService } from "./password-reset.service.js";

/**
 * Auth publik: A-01, A-02 (sign up), A-03 (verifikasi email), A-04 (kirim
 * ulang), A-05 (login), A-06 (logout), A-07 (`me`), A-08 (lupa kata sandi),
 * A-09 (reset kata sandi), dan A-10 (ubah kata sandi).
 */
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly verification: EmailVerificationService,
    private readonly passwordReset: PasswordResetService,
    private readonly sessions: SessionService,
  ) {}

  @Public()
  @Post("signup/student")
  @HttpCode(HttpStatus.CREATED)
  signupStudent(@Body() body: unknown) {
    return this.auth.signupStudent(StudentSignupRequestSchema.parse(body));
  }

  @Public()
  @Post("signup/organizer")
  @HttpCode(HttpStatus.CREATED)
  signupOrganizer(@Body() body: unknown) {
    return this.auth.signupOrganizer(OrganizerSignupRequestSchema.parse(body));
  }

  /** A-03: `200` dengan jenis akun; tidak membuat sesi. */
  @Public()
  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  verifyEmail(@Body() body: unknown, @Req() request: FastifyRequest) {
    return this.verification.verifyEmail(
      VerifyEmailRequestSchema.parse(body).token,
      request.ip,
    );
  }

  /**
   * A-04: `202` dengan pesan seragam. Pekerjaan email dijadwalkan setelah
   * respons; pelanggaran jeda 60 detik dibalas `429` + `Retry-After`.
   */
  @Public()
  @Post("resend-verification")
  @HttpCode(HttpStatus.ACCEPTED)
  resendVerification(@Body() body: unknown) {
    return this.verification.resendVerification(
      ResendVerificationRequestSchema.parse(body).email,
    );
  }

  /** A-05: `200` + cookie sesi publik. */
  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() body: unknown,
    @Req() request: FastifyRequest,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.auth.login(
      LoginRequestSchema.parse(body),
      request.ip,
    );
    this.sessions.setSessionCookie(reply, result.session);

    return { account: result.account };
  }

  /**
   * A-08: `202` dengan pesan seragam. Pekerjaan email dijadwalkan setelah
   * respons; pelanggaran batas laju dibalas `429` + `Retry-After`.
   */
  @Public()
  @Post("forgot-password")
  @HttpCode(HttpStatus.ACCEPTED)
  forgotPassword(@Body() body: unknown, @Req() request: FastifyRequest) {
    return this.passwordReset.forgotPassword(
      ForgotPasswordRequestSchema.parse(body).email,
      request.ip,
    );
  }

  /** A-09: `200 { reset: true }`; tidak membuat sesi baru. */
  @Public()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  resetPassword(@Body() body: unknown, @Req() request: FastifyRequest) {
    const input = ResetPasswordRequestSchema.parse(body);

    return this.passwordReset.resetPassword(
      input.token,
      input.newPassword,
      request.ip,
    );
  }

  /**
   * A-10: `200 { changed: true }` + cookie sesi baru agar sesi ini tidak
   * ikut dicabut oleh `password_changed_at`.
   */
  @Post("change-password")
  @Roles("STUDENT", "ORGANIZER")
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Body() body: unknown,
    @CurrentAccount() account: AuthenticatedAccount,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const input = ChangePasswordRequestSchema.parse(body);
    const result = await this.passwordReset.changePassword(
      account,
      input.currentPassword,
      input.newPassword,
    );
    this.sessions.setSessionCookie(reply, result.session);

    return { changed: true };
  }

  /**
   * A-06: idempoten, tanpa cookie pun `204`. Cookie publik dihapus dengan
   * atribut yang sama seperti saat diterbitkan.
   */
  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Res() reply: FastifyReply): void {
    this.sessions.clearSessionCookie(reply, "public");
    reply.status(HttpStatus.NO_CONTENT).send();
  }

  /** A-07: `Account` dibaca dari database oleh guard pada setiap request. */
  @Get("me")
  @Roles("STUDENT", "ORGANIZER")
  me(@CurrentAccount() account: AuthenticatedAccount) {
    return this.auth.me(account);
  }
}
