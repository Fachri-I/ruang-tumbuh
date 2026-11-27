import { describe, expect, it } from "vitest";
import { z, ZodError } from "zod";
import {
  OrganizerSignupRequestSchema,
  StudentSignupRequestSchema,
} from "@ruang-tumbuh/shared";
import { mapZodIssue } from "../zod-issue.js";

function issuesOf(result: {
  success: boolean;
  error?: ZodError;
}): ReturnType<typeof mapZodIssue>[] {
  if (!result.error) {
    throw new Error("Skema seharusnya gagal");
  }
  return result.error.issues.map(mapZodIssue);
}

function codesOf(issues: ReturnType<typeof mapZodIssue>[]): string[] {
  return issues.map((issue) => issue.code ?? "missing");
}

describe("mapZodIssue", () => {
  it("memetakan field wajib yang hilang menjadi required", () => {
    const issues = issuesOf(
      StudentSignupRequestSchema.safeParse({ nim: undefined }),
    );

    expect(codesOf(issues)).toContain("required");
    expect(issues.some((issue) => issue.field === "email")).toBe(true);
  });

  it("memetakan format email salah menjadi invalid_format", () => {
    const issues = issuesOf(
      StudentSignupRequestSchema.safeParse({
        fullName: "Nabila Rahma",
        email: "bukan-email",
        password: "Tumbuh#2026",
      }),
    );

    expect(issues).toContainEqual(
      expect.objectContaining({ field: "email", code: "invalid_format" }),
    );
  });

  it("memetakan panjang berlebih menjadi too_big", () => {
    const issues = issuesOf(
      StudentSignupRequestSchema.safeParse({
        fullName: "a".repeat(256),
        email: "nabila@example.com",
        password: "Tumbuh#2026",
      }),
    );

    expect(issues).toContainEqual(
      expect.objectContaining({ field: "fullName", code: "too_big" }),
    );
  });

  it("memakai errorCode khusus dari skema domain penyelenggara", () => {
    const issues = issuesOf(
      OrganizerSignupRequestSchema.safeParse({
        name: "HIMTI",
        email: "himti@gmail.com",
        password: "Tumbuh#2026",
      }),
    );

    expect(issues).toContainEqual(
      expect.objectContaining({
        field: "email",
        code: "EMAIL_DOMAIN_NOT_ALLOWED",
      }),
    );
  });

  it("memakai errorCode PASSWORD_POLICY untuk kebijakan kata sandi", () => {
    const issues = issuesOf(
      StudentSignupRequestSchema.safeParse({
        fullName: "Nabila Rahma",
        email: "nabila@example.com",
        password: "tumbuh2026",
      }),
    );

    expect(issues).toContainEqual(
      expect.objectContaining({
        field: "password",
        code: "PASSWORD_POLICY",
      }),
    );
  });

  it("memetakan kunci asing menjadi unrecognized_key", () => {
    const issues = issuesOf(
      StudentSignupRequestSchema.safeParse({
        fullName: "Nabila Rahma",
        email: "nabila@example.com",
        password: "Tumbuh#2026",
        role: "SUPER_ADMIN",
      }),
    );

    expect(issues).toContainEqual(
      expect.objectContaining({ field: "role", code: "unrecognized_key" }),
    );
  });

  it("memetakan nilai enum tidak dikenal menjadi invalid_enum", () => {
    const result = z.enum(["A", "B"]).safeParse("C");

    expect(issuesOf(result)).toContainEqual(
      expect.objectContaining({ code: "invalid_enum" }),
    );
  });
});
