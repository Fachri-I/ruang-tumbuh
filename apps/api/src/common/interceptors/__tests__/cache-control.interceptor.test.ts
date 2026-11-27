import type { CallHandler, ExecutionContext } from "@nestjs/common";
import type { FastifyReply } from "fastify";
import { of } from "rxjs";
import { describe, expect, it } from "vitest";
import { DefaultCacheControlInterceptor } from "../cache-control.interceptor.js";

function contextWith(reply: {
  getHeader: (name: string) => unknown;
  header: (name: string, value: string) => unknown;
}): ExecutionContext {
  return {
    switchToHttp: () => ({
      getResponse: () => reply as unknown as FastifyReply,
    }),
  } as unknown as ExecutionContext;
}

const next: CallHandler = { handle: () => of("ok") };

describe("DefaultCacheControlInterceptor", () => {
  it("memasang no-store bila handler belum menentukan kebijakan cache", () => {
    const headers = new Map<string, string>();
    const reply = {
      getHeader: (name: string) => headers.get(name.toLowerCase()),
      header: (name: string, value: string) => {
        headers.set(name.toLowerCase(), value);
        return reply;
      },
    };

    new DefaultCacheControlInterceptor().intercept(contextWith(reply), next);

    expect(headers.get("cache-control")).toBe("no-store");
  });

  it("tidak menimpa kebijakan cache publik A-11/A-12", () => {
    const headers = new Map<string, string>([
      ["cache-control", "public, max-age=15, s-maxage=60"],
    ]);
    const reply = {
      getHeader: (name: string) => headers.get(name.toLowerCase()),
      header: (name: string, value: string) => {
        headers.set(name.toLowerCase(), value);
        return reply;
      },
    };

    new DefaultCacheControlInterceptor().intercept(contextWith(reply), next);

    expect(headers.get("cache-control")).toBe(
      "public, max-age=15, s-maxage=60",
    );
  });
});
