import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { ZodError } from "zod";
import { DomainError, type ErrorDetail } from "../errors/domain-error.js";
import { findPgError, mapPgError } from "../errors/pg-error-map.js";
import { mapZodIssue } from "../validation/zod-issue.js";

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const reply = ctx.getResponse<FastifyReply>();
    const request = ctx.getRequest<FastifyRequest>();

    const requestId = (request.id as string) || "req-unknown";
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = "INTERNAL_ERROR";
    let message = "Terjadi kesalahan pada server";
    let details: ErrorDetail[] | undefined;
    let retryAfter: number | undefined;

    if (exception instanceof DomainError) {
      status = exception.httpStatus;
      code = exception.code;
      message = exception.message;
      details = exception.details;
      retryAfter = exception.retryAfter;
    } else if (exception instanceof ZodError) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      code = "VALIDATION_FAILED";
      message = "Validasi data permintaan gagal";
      details = exception.issues.map(mapZodIssue);
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === "object" && res !== null) {
        const anyRes = res as Record<string, unknown>;
        code =
          (anyRes.code as string) ||
          (status === 404 ? "NOT_FOUND" : "HTTP_ERROR");
        message = (anyRes.message as string) || exception.message;
      } else {
        message = String(res);
      }
    } else if (findPgError(exception)) {
      const mapped = mapPgError(exception);
      if (mapped) {
        status = mapped.httpStatus;
        code = mapped.code;
        message = mapped.message;
        details = mapped.details;
      } else {
        this.logger.error(
          `[${requestId}] Unmapped PostgreSQL error: ${
            findPgError(exception)?.constraint ?? "unknown_constraint"
          }`,
        );
      }
    } else if (exception instanceof Error) {
      this.logger.error(
        `[${requestId}] Unhandled Exception: ${exception.message}`,
        exception.stack,
      );
    }

    if (retryAfter) {
      reply.header("Retry-After", String(retryAfter));
    }
    reply.header("X-Request-Id", requestId);
    // S-23: galat dari guard terjadi sebelum interceptor default berjalan,
    // sehingga kebijakan `no-store` juga dipasang di filter.
    reply.header("Cache-Control", "no-store");

    reply.status(status).send({
      error: {
        code,
        message,
        ...(details && details.length > 0 ? { details } : {}),
        requestId,
      },
    });
  }
}
