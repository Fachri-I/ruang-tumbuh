import { describe, expect, it, vi } from "vitest";
import { EmailProducer } from "../email-producer.service.js";
import { buildEmailJobId, type EmailJobData } from "../email.types.js";

interface AddCall {
  name: string;
  data: EmailJobData;
  jobId: string;
}

class FakeQueue {
  readonly calls: AddCall[] = [];
  failing = false;

  async add(
    name: string,
    data: EmailJobData,
    options: { jobId?: string },
  ): Promise<unknown> {
    if (this.failing) {
      throw new Error("Redis tidak tersedia");
    }
    this.calls.push({ name, data, jobId: String(options.jobId) });
    return { id: options.jobId };
  }

  async addBulk(
    jobs: Array<{ name: string; data: EmailJobData; opts: { jobId?: string } }>,
  ): Promise<unknown[]> {
    if (this.failing) {
      throw new Error("Redis tidak tersedia");
    }

    return jobs.map((job) => {
      this.calls.push({
        name: job.name,
        data: job.data,
        jobId: String(job.opts.jobId),
      });
      return { id: job.opts.jobId };
    });
  }
}

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";

describe("EmailProducer", () => {
  it("mengantrekan verifikasi dengan jobId deterministik dan isi minimal", async () => {
    const queue = new FakeQueue();
    const producer = new EmailProducer(queue as never);

    const ok = await producer.enqueueVerification(
      "STUDENT",
      ACCOUNT_ID,
      "token-uji",
    );

    expect(ok).toBe(true);
    expect(queue.calls).toHaveLength(1);
    const call = queue.calls[0]!;
    expect(call.name).toBe("verify-email");
    expect(call.data).toEqual({
      template: "verify-email",
      accountType: "STUDENT",
      accountId: ACCOUNT_ID,
      token: "token-uji",
    });
    expect(call.data).not.toHaveProperty("email");
    expect(call.jobId).toMatch(new RegExp(`^verify-${ACCOUNT_ID}-[0-9a-f]{8}$`));
    expect(call.jobId).not.toContain(":");
  });

  it("jobId verifikasi dan reset stabil untuk token yang sama", () => {
    const verify = buildEmailJobId({
      template: "verify-email",
      accountType: "STUDENT",
      accountId: ACCOUNT_ID,
      token: "token-sama",
    });
    const reset = buildEmailJobId({
      template: "reset-password",
      accountType: "STUDENT",
      accountId: ACCOUNT_ID,
      token: "token-sama",
    });

    expect(verify).toBe(
      buildEmailJobId({
        template: "verify-email",
        accountType: "STUDENT",
        accountId: ACCOUNT_ID,
        token: "token-sama",
      }),
    );
    expect(verify).not.toBe(reset);
  });

  it("mengantrekan reset dan perubahan kata sandi", async () => {
    const queue = new FakeQueue();
    const producer = new EmailProducer(queue as never);

    await producer.enqueuePasswordReset("ORGANIZER", ACCOUNT_ID, "reset-token");
    await producer.enqueuePasswordChanged("ORGANIZER", ACCOUNT_ID);

    expect(queue.calls.map((call) => call.name)).toEqual([
      "reset-password",
      "password-changed",
    ]);
    expect(queue.calls[0]!.data).not.toHaveProperty("email");
    expect(queue.calls[1]!.data).not.toHaveProperty("token");
  });

  it("mengantrekan email pendaftaran dengan jobId reg-<id>-<jenis>-<epoch>", async () => {
    const queue = new FakeQueue();
    const producer = new EmailProducer(queue as never);
    const registrationId = "3f2a91bc-04d7-4a11-8f01-123456789abc";

    await producer.enqueueRegistration(
      "registration-confirmed",
      ACCOUNT_ID,
      registrationId,
      1_769_000_000,
    );
    await producer.enqueueRegistration(
      "registration-cancelled",
      ACCOUNT_ID,
      registrationId,
      1_769_000_100,
    );

    expect(queue.calls.map((call) => call.name)).toEqual([
      "registration-confirmed",
      "registration-cancelled",
    ]);
    expect(queue.calls[0]!.data).toEqual({
      template: "registration-confirmed",
      accountType: "STUDENT",
      accountId: ACCOUNT_ID,
      registrationId,
      occurredAt: 1_769_000_000,
    });
    expect(queue.calls[0]!.data).not.toHaveProperty("email");
    expect(queue.calls[0]!.jobId).toBe(
      `reg-${registrationId}-confirmed-1769000000`,
    );
    expect(queue.calls[1]!.jobId).toBe(
      `reg-${registrationId}-cancelled-1769000100`,
    );
  });

  it("jobId hasil seleksi memakai jenis accepted/rejected", () => {
    const registrationId = "3f2a91bc-04d7-4a11-8f01-123456789abc";

    expect(
      buildEmailJobId({
        template: "registration-accepted",
        accountType: "STUDENT",
        accountId: ACCOUNT_ID,
        registrationId,
        occurredAt: 1_769_000_200,
      }),
    ).toBe(`reg-${registrationId}-accepted-1769000200`);
    expect(
      buildEmailJobId({
        template: "registration-rejected",
        accountType: "STUDENT",
        accountId: ACCOUNT_ID,
        registrationId,
        occurredAt: 1_769_000_300,
      }),
    ).toBe(`reg-${registrationId}-rejected-1769000300`);
  });

  it("menolak job pendaftaran tanpa registrationId/occurredAt", () => {
    expect(() =>
      buildEmailJobId({
        template: "registration-confirmed",
        accountType: "STUDENT",
        accountId: ACCOUNT_ID,
      }),
    ).toThrow(/registrationId/);
  });

  it("tidak melempar saat Redis gagal dan mencatat kegagalan", async () => {
    const queue = new FakeQueue();
    queue.failing = true;
    const producer = new EmailProducer(queue as never);
    const errorSpy = vi
      .spyOn(producer["logger"], "error")
      .mockImplementation(() => undefined);

    const ok = await producer.enqueueVerification("STUDENT", ACCOUNT_ID, "t");

    expect(ok).toBe(false);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("[email_enqueue_failed]"),
    );
  });

  it("A-29 mengantrekan pembatalan acara secara massal dengan jobId per pendaftar", async () => {
    const queue = new FakeQueue();
    const producer = new EmailProducer(queue as never);
    const eventId = "11111111-1111-4111-8111-111111111111";
    const first = "3f2a91bc-04d7-4a11-8f01-123456789abc";
    const second = "4f2a91bc-04d7-4a11-8f01-123456789abc";

    const count = await producer.enqueueEventCancelledBulk(eventId, [
      { registrationId: first, studentId: ACCOUNT_ID },
      {
        registrationId: second,
        studentId: "22222222-2222-4222-8222-222222222222",
      },
    ]);

    expect(count).toBe(2);
    expect(queue.calls.map((call) => call.name)).toEqual([
      "event-cancelled",
      "event-cancelled",
    ]);
    expect(queue.calls[0]!.data).toEqual({
      template: "event-cancelled",
      accountType: "STUDENT",
      accountId: ACCOUNT_ID,
      registrationId: first,
      eventId,
    });
    expect(queue.calls[0]!.data).not.toHaveProperty("email");
    expect(queue.calls[0]!.jobId).toBe(`event-cancelled-${eventId}-${first}`);
    expect(queue.calls[1]!.jobId).toBe(`event-cancelled-${eventId}-${second}`);
  });

  it("A-29 tanpa pendaftar tidak menambah job", async () => {
    const queue = new FakeQueue();
    const producer = new EmailProducer(queue as never);

    const count = await producer.enqueueEventCancelledBulk(
      "11111111-1111-4111-8111-111111111111",
      [],
    );

    expect(count).toBe(0);
    expect(queue.calls).toHaveLength(0);
  });

  it("A-29 mengembalikan 0 saat Redis gagal pada pengantrean massal", async () => {
    const queue = new FakeQueue();
    queue.failing = true;
    const producer = new EmailProducer(queue as never);
    const errorSpy = vi
      .spyOn(producer["logger"], "error")
      .mockImplementation(() => undefined);

    const count = await producer.enqueueEventCancelledBulk(
      "11111111-1111-4111-8111-111111111111",
      [
        {
          registrationId: "3f2a91bc-04d7-4a11-8f01-123456789abc",
          studentId: ACCOUNT_ID,
        },
      ],
    );

    expect(count).toBe(0);
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining("[email_enqueue_failed]"),
    );
  });

  it("A-41 mengantrekan email hasil verifikasi dengan jobId deterministik", async () => {
    const queue = new FakeQueue();
    const producer = new EmailProducer(queue as never);
    const verificationId = "55555555-5555-4555-8555-555555555555";

    await producer.enqueueVerificationDecision(
      "verification-approved",
      ACCOUNT_ID,
      verificationId,
    );
    await producer.enqueueVerificationDecision(
      "verification-rejected",
      ACCOUNT_ID,
      verificationId,
    );
    await producer.enqueueVerificationDecision(
      "verification-need-more-docs",
      ACCOUNT_ID,
      verificationId,
    );

    expect(queue.calls.map((call) => call.name)).toEqual([
      "verification-approved",
      "verification-rejected",
      "verification-need-more-docs",
    ]);
    expect(queue.calls[0]!.data).toEqual({
      template: "verification-approved",
      accountType: "ORGANIZER",
      accountId: ACCOUNT_ID,
      verificationId,
    });
    expect(queue.calls.map((call) => call.jobId)).toEqual([
      `verification-approved-${verificationId}`,
      `verification-rejected-${verificationId}`,
      `verification-need-more-docs-${verificationId}`,
    ]);
  });

  it("menolak job verifikasi tanpa verificationId", () => {
    expect(() =>
      buildEmailJobId({
        template: "verification-approved",
        accountType: "ORGANIZER",
        accountId: ACCOUNT_ID,
      }),
    ).toThrow(/verificationId/);
  });

  it("menolak job pembatalan acara tanpa eventId/registrationId", () => {
    expect(() =>
      buildEmailJobId({
        template: "event-cancelled",
        accountType: "STUDENT",
        accountId: ACCOUNT_ID,
        registrationId: "3f2a91bc-04d7-4a11-8f01-123456789abc",
      }),
    ).toThrow(/eventId/);
  });

  it("menolak job bertautan tanpa token", () => {
    expect(() =>
      buildEmailJobId({
        template: "verify-email",
        accountType: "STUDENT",
        accountId: ACCOUNT_ID,
      }),
    ).toThrow(/Token wajib/);
  });
});
