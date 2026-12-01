import "reflect-metadata";
import type { ExecutionContext } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { AppConfig } from "../../../config/app-config.js";
import type { AuthenticatedAccount } from "../../auth/account.types.js";

export function createTestConfig(
  overrides: Partial<AppConfig> = {},
): AppConfig {
  return {
    adminHost: "admin.localhost",
    webOrigin: "http://localhost:3000",
    adminOrigin: "http://admin.localhost:3000",
    cookiePublic: "rt_session",
    cookieAdmin: "rt_admin",
    secretPublic: "public-secret-public-secret-123456",
    secretAdmin: "admin-secret-admin-secret-1234567",
    sessionTtlPublicSeconds: 7 * 24 * 60 * 60,
    sessionTtlAdminSeconds: 8 * 60 * 60,
    webUrl: "http://localhost:3000",
    emailProvider: "smtp",
    emailFrom: "Ruang Tumbuh <no-reply@ruangtumbuh.id>",
    smtpUrl: "smtp://localhost:1025",
    resendApiKey: null,
    brevoApiKey: null,
    s3Endpoint: "http://localhost:9000",
    s3Region: "us-east-1",
    s3AccessKeyId: "minioadmin",
    s3SecretAccessKey: "minioadmin",
    s3BucketPosters: "ruang-tumbuh-posters",
    s3BucketLegal: "ruang-tumbuh-legal",
    storagePublicBaseUrl: "http://localhost:9000/ruang-tumbuh-posters",
    uploadUrlTtlSeconds: 300,
    openapiEnabled: true,
    ...overrides,
  };
}

export function createTestAccount(
  overrides: Partial<AuthenticatedAccount> = {},
): AuthenticatedAccount {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    accountType: "STUDENT",
    role: "STUDENT",
    email: "nabila@example.com",
    displayName: "Nabila Rahma",
    emailVerified: true,
    verificationStatus: null,
    hasSubmission: false,
    passwordChangedAt: null,
    ...overrides,
  };
}

export function createContext(
  request: Record<string, unknown>,
  handler: (...args: never[]) => unknown = () => undefined,
  controller: new () => unknown = class TestController {},
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
    }),
  } as unknown as ExecutionContext;
}

export const reflector = new Reflector();
