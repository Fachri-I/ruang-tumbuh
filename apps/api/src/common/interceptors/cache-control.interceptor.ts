import { Injectable, type NestInterceptor } from "@nestjs/common";
import type { ExecutionContext, CallHandler } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import type { Observable } from "rxjs";

/**
 * S-23: seluruh respons terproteksi `no-store`. A-11/A-12 menimpa header ini
 * dengan kebijakan cache publiknya sendiri. Header dipasang sebelum handler
 * agar tetap berlaku bila handler melempar galat.
 */
@Injectable()
export class DefaultCacheControlInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const reply = context.switchToHttp().getResponse<FastifyReply>();

    if (!reply.getHeader("cache-control")) {
      reply.header("Cache-Control", "no-store");
    }

    return next.handle();
  }
}
