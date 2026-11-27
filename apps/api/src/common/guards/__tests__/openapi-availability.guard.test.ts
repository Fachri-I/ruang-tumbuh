import { HttpStatus } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { DomainError } from "../../errors/domain-error.js";
import { OpenApiAvailabilityGuard } from "../openapi-availability.guard.js";
import { createContext, createTestConfig } from "./guard-test-utils.js";

function expectNotFound(action: () => unknown): void {
  try {
    action();
    throw new Error("Seharusnya melempar DomainError");
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toMatchObject({
      code: "NOT_FOUND",
      httpStatus: HttpStatus.NOT_FOUND,
    });
  }
}

describe("OpenApiAvailabilityGuard (S-35)", () => {
  it("menjawab 404 untuk dokumentasi saat OPENAPI_ENABLED mati", () => {
    const guard = new OpenApiAvailabilityGuard(
      createTestConfig({ openapiEnabled: false }),
    );

    expectNotFound(() =>
      guard.canActivate(
        createContext({
          hostname: "admin.localhost",
          url: "/api/v1/admin/openapi",
          method: "GET",
          headers: {},
        }),
      ),
    );
  });

  it("tidak mengganggu rute lain saat dokumentasi mati", () => {
    const guard = new OpenApiAvailabilityGuard(
      createTestConfig({ openapiEnabled: false }),
    );

    expect(
      guard.canActivate(
        createContext({
          hostname: "localhost",
          url: "/api/v1/events?page=1",
          method: "GET",
          headers: {},
        }),
      ),
    ).toBe(true);
  });

  it("mengizinkan dokumentasi saat OPENAPI_ENABLED hidup", () => {
    const guard = new OpenApiAvailabilityGuard(
      createTestConfig({ openapiEnabled: true }),
    );

    expect(
      guard.canActivate(
        createContext({
          hostname: "admin.localhost",
          url: "/api/v1/admin/openapi?format=json",
          method: "GET",
          headers: {},
        }),
      ),
    ).toBe(true);
  });
});
