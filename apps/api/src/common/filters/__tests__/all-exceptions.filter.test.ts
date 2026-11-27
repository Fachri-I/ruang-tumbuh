import type { ArgumentsHost } from "@nestjs/common";
import type { FastifyReply, FastifyRequest } from "fastify";
import { describe, expect, it } from "vitest";
import { DomainError } from "../../errors/domain-error.js";
import { AllExceptionsFilter } from "../all-exceptions.filter.js";

function createHost() {
  const headers = new Map<string, string>();
  let statusCode = 200;
  let body: unknown;

  const reply = {
    header(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
      return reply;
    },
    status(code: number) {
      statusCode = code;
      return reply;
    },
    send(payload: unknown) {
      body = payload;
      return reply;
    },
  };

  const host = {
    switchToHttp: () => ({
      getResponse: () => reply as unknown as FastifyReply,
      getRequest: () => ({ id: "req-test" }) as unknown as FastifyRequest,
    }),
  } as unknown as ArgumentsHost;

  return {
    host,
    headers,
    get statusCode() {
      return statusCode;
    },
    get body() {
      return body;
    },
  };
}

describe("AllExceptionsFilter", () => {
  it("memetakan DomainError dan memasang no-store (S-23)", () => {
    const harness = createHost();

    new AllExceptionsFilter().catch(
      new DomainError("NOT_FOUND", 404, "Tidak ada."),
      harness.host,
    );

    expect(harness.statusCode).toBe(404);
    expect(harness.headers.get("cache-control")).toBe("no-store");
    expect(harness.headers.get("x-request-id")).toBe("req-test");
    expect(harness.body).toEqual({
      error: {
        code: "NOT_FOUND",
        message: "Tidak ada.",
        requestId: "req-test",
      },
    });
  });

  it("memasang no-store pada galat tak terduga", () => {
    const harness = createHost();

    new AllExceptionsFilter().catch(new Error("boom"), harness.host);

    expect(harness.statusCode).toBe(500);
    expect(harness.headers.get("cache-control")).toBe("no-store");
    expect(harness.body).toMatchObject({
      error: { code: "INTERNAL_ERROR", requestId: "req-test" },
    });
  });
});
