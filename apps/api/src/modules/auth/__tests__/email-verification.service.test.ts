import { describe, expect, it, vi } from "vitest";
import type { RateLimitService } from "../../../common/redis/rate-limit.service.js";
import type { AuthRepository } from "../auth.repository.js";
import {
  EmailVerificationService,
  RESEND_VERIFICATION_MESSAGE,
  VERIFY_EMAIL_IP_LIMIT,
  VERIFY_EMAIL_IP_WINDOW_SECONDS,
} from "../email-verification.service.js";
import type { ResendThrottleService } from "../resend-throttle.service.js";
import type { TaskScheduler } from "../task-scheduler.js";
import {
  hashEmailVerificationToken,
  type TokenService,
} from "../token.service.js";

class FakeScheduler implements TaskScheduler {
  readonly tasks: Array<() => Promise<void>> = [];

  schedule(task: () => Promise<void>): void {
    this.tasks.push(task);
  }

  async flush(): Promise<void> {
    const tasks = this.tasks.splice(0, this.tasks.length);
    await Promise.all(tasks.map((task) => task()));
  }
}

function createService(overrides: {
  account?: { id: string; accountType: "STUDENT" | "ORGANIZER" } | null;
  consume?: "STUDENT" | "ORGANIZER" | null;
} = {}) {
  const repository = {
    consumeEmailVerification: vi.fn(
      async () => ("consume" in overrides ? overrides.consume : "STUDENT"),
    ),
    findUnverifiedAccount: vi.fn(
      async () =>
        "account" in overrides
          ? overrides.account
          : { id: "11111111-1111-4111-8111-111111111111", accountType: "STUDENT" },
    ),
  } as unknown as AuthRepository;

  const tokens = {
    issueEmailVerification: vi.fn(async () => ({
      token: "baru",
      expiresAt: new Date(),
    })),
  } as unknown as TokenService;

  const throttle = {
    assertAllowed: vi.fn(async () => undefined),
  } as unknown as ResendThrottleService;

  const rateLimit = {
    assertWithin: vi.fn(async () => undefined),
  } as unknown as RateLimitService;

  const scheduler = new FakeScheduler();
  const service = new EmailVerificationService(
    repository,
    tokens,
    throttle,
    rateLimit,
    scheduler,
  );

  return { service, repository, tokens, throttle, rateLimit, scheduler };
}

describe("EmailVerificationService", () => {
  it("A-03 memakai hash token, membatasi per IP, dan mengembalikan jenis akun", async () => {
    const { service, repository, rateLimit } = createService();
    const token = "a".repeat(43);

    const result = await service.verifyEmail(token, "10.0.0.1");

    expect(rateLimit.assertWithin).toHaveBeenCalledWith(
      "verify:ip:10.0.0.1",
      VERIFY_EMAIL_IP_LIMIT,
      VERIFY_EMAIL_IP_WINDOW_SECONDS,
    );
    expect(repository.consumeEmailVerification).toHaveBeenCalledWith(
      hashEmailVerificationToken(token),
    );
    expect(result).toEqual({ accountType: "STUDENT", verified: true });
  });

  it("A-03 memetakan token tidak sah ke 400 TOKEN_INVALID_OR_EXPIRED", async () => {
    const { service } = createService({ consume: null });

    await expect(
      service.verifyEmail("b".repeat(43), "10.0.0.1"),
    ).rejects.toMatchObject({
      code: "TOKEN_INVALID_OR_EXPIRED",
      httpStatus: 400,
    });
  });

  it("A-03 menolak sebelum menyentuh database saat batas IP terlampaui", async () => {
    const { service, repository, rateLimit } = createService();
    vi.mocked(rateLimit.assertWithin).mockRejectedValueOnce(
      Object.assign(new Error("batas"), {
        code: "RATE_LIMITED",
        httpStatus: 429,
        retryAfter: 120,
      }),
    );

    await expect(
      service.verifyEmail("c".repeat(43), "10.0.0.2"),
    ).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfter: 120 });
    expect(repository.consumeEmailVerification).not.toHaveBeenCalled();
  });

  it("A-04 membalas pesan seragam dan baru bekerja setelah respons", async () => {
    const { service, repository, tokens, scheduler } = createService();

    const result = await service.resendVerification("  NABILA@EXAMPLE.COM ");

    expect(result).toEqual({ message: RESEND_VERIFICATION_MESSAGE });
    expect(repository.findUnverifiedAccount).not.toHaveBeenCalled();
    expect(tokens.issueEmailVerification).not.toHaveBeenCalled();
    expect(scheduler.tasks).toHaveLength(1);

    await scheduler.flush();

    expect(repository.findUnverifiedAccount).toHaveBeenCalledWith(
      "nabila@example.com",
    );
    expect(tokens.issueEmailVerification).toHaveBeenCalledWith(
      "STUDENT",
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("A-04 tidak mengirim email untuk akun yang tidak ada", async () => {
    const { service, tokens, scheduler } = createService({ account: null });

    await service.resendVerification("tidak-ada@example.com");
    await scheduler.flush();

    expect(tokens.issueEmailVerification).not.toHaveBeenCalled();
  });

  it("A-04 meneruskan penolakan jeda sebelum menjadwalkan pekerjaan", async () => {
    const { service, throttle, scheduler } = createService();
    const rateLimited = Object.assign(new Error("jeda"), {
      code: "RATE_LIMITED",
      httpStatus: 429,
      retryAfter: 42,
    });
    vi.mocked(throttle.assertAllowed).mockRejectedValueOnce(rateLimited);

    await expect(
      service.resendVerification("nabila@example.com"),
    ).rejects.toMatchObject({ code: "RATE_LIMITED", retryAfter: 42 });
    expect(scheduler.tasks).toHaveLength(0);
  });

  it("kegagalan pengantrean email dicatat dan tidak dilempar", async () => {
    const { service, tokens, scheduler } = createService();
    vi.mocked(tokens.issueEmailVerification).mockRejectedValueOnce(
      new Error("Redis mati"),
    );
    const errorSpy = vi
      .spyOn(service["logger"], "error")
      .mockImplementation(() => undefined);

    await service.resendVerification("nabila@example.com");
    await expect(scheduler.flush()).resolves.toBeUndefined();

    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("[resend_verification_failed]"),
    );
  });
});
