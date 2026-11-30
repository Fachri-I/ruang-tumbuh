import { Inject, Injectable } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { FastifyReply } from "fastify";
import type { AccountRole } from "@ruang-tumbuh/shared";
import {
  APP_CONFIG,
  JWT_ISSUER,
  type AppConfig,
  type HostKind,
} from "../../config/app-config.js";
import type { SessionAccountType, SessionClaims } from "./account.types.js";

export interface SessionAccount {
  id: string;
  accountType: SessionAccountType;
  role: AccountRole;
  passwordChangedAt: Date | null;
}

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
  domain?: string;
}

function isProduction(): boolean {
  return process.env.NODE_ENV === "production";
}

export interface IssuedSession {
  token: string;
  cookieName: string;
  maxAgeSeconds: number;
  cookieOptions: SessionCookieOptions;
}

/**
 * Penerbitan dan verifikasi JWT HS256 dengan dua rahasia dan dua `aud`
 * terpisah (S-02). Token publik tidak pernah sah di host admin dan sebaliknya.
 */
@Injectable()
export class SessionService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  async issue(
    account: SessionAccount,
    hostKind: HostKind,
  ): Promise<IssuedSession> {
    const secret =
      hostKind === "admin" ? this.config.secretAdmin : this.config.secretPublic;
    const audience = hostKind === "admin" ? "admin" : "web";
    const maxAgeSeconds =
      hostKind === "admin"
        ? this.config.sessionTtlAdminSeconds
        : this.config.sessionTtlPublicSeconds;

    // `iat` dalam detik. Bila kata sandi baru saja diubah, bulatkan ke atas
    // agar sesi baru tidak langsung dianggap dicabut (BACKEND 5.2).
    const nowSeconds = Math.floor(Date.now() / 1000);
    const passwordSeconds = account.passwordChangedAt
      ? Math.ceil(account.passwordChangedAt.getTime() / 1000)
      : 0;
    const issuedAt = Math.max(nowSeconds, passwordSeconds);

    const token = await this.jwt.signAsync(
      {
        sub: account.id,
        account_type: account.accountType,
        role: account.role,
        iat: issuedAt,
      },
      {
        secret,
        audience,
        issuer: JWT_ISSUER,
        algorithm: "HS256",
        expiresIn: maxAgeSeconds,
      },
    );

    return {
      token,
      cookieName: this.cookieName(hostKind),
      maxAgeSeconds,
      cookieOptions: {
        httpOnly: true,
        secure: isProduction(),
        sameSite: "lax",
        path: "/",
        maxAge: maxAgeSeconds,
        domain: this.config.cookieDomain ?? undefined,
      },
    };
  }

  async verify(
    token: string,
    hostKind: HostKind,
  ): Promise<SessionClaims | null> {
    const secret =
      hostKind === "admin" ? this.config.secretAdmin : this.config.secretPublic;
    const audience = hostKind === "admin" ? "admin" : "web";

    try {
      return await this.jwt.verifyAsync<SessionClaims>(token, {
        secret,
        audience,
        issuer: JWT_ISSUER,
        algorithms: ["HS256"],
      });
    } catch {
      return null;
    }
  }

  cookieName(hostKind: HostKind): string {
    return hostKind === "admin"
      ? this.config.cookieAdmin
      : this.config.cookiePublic;
  }

  /** Menulis cookie sesi pada respons login (A-05). */
  setSessionCookie(reply: FastifyReply, issued: IssuedSession): void {
    reply.setCookie(issued.cookieName, issued.token, issued.cookieOptions);
  }

  /** Menghapus cookie sesi; logout idempoten (A-06). */
  clearSessionCookie(reply: FastifyReply, hostKind: HostKind): void {
    const cookieOpts = {
      httpOnly: true,
      secure: isProduction(),
      sameSite: "lax" as const,
      path: "/",
      domain: this.config.cookieDomain ?? undefined,
    };
    reply.clearCookie(this.cookieName(hostKind), cookieOpts);
  }
}
