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
import { LoginRequestSchema } from "@ruang-tumbuh/shared";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { SessionService } from "../../common/auth/session.service.js";
import {
  CurrentAccount,
  Public,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { AdminAuthService } from "./admin-auth.service.js";

/**
 * Auth Super Admin di host admin: A-35 (login), A-36 (logout), dan A-37
 * (`me`). `HostGuard` memastikan rute `/admin/*` hanya dilayani host admin
 * dan tidak terlihat di host publik (3.5 nomor 7).
 */
@Controller("admin/auth")
export class AdminAuthController {
  constructor(
    private readonly auth: AdminAuthService,
    private readonly sessions: SessionService,
  ) {}

  /** A-35: `200` + cookie sesi admin (8 jam). */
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
   * A-36: `@Public()` idempoten seperti A-06 (temuan 24) agar sesi yang sudah
   * kedaluwarsa tetap dapat menghapus cookie. Hanya host admin yang melayani.
   */
  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  logout(@Res() reply: FastifyReply): void {
    this.sessions.clearSessionCookie(reply, "admin");
    reply.status(HttpStatus.NO_CONTENT).send();
  }

  /** A-37: `Account` dengan `accountType ADMIN` dan `role SUPER_ADMIN`. */
  @Get("me")
  @Roles("SUPER_ADMIN")
  me(@CurrentAccount() account: AuthenticatedAccount) {
    return this.auth.me(account);
  }
}
