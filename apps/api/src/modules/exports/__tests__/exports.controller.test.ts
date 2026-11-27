import "reflect-metadata";
import { Readable } from "node:stream";
import type { FastifyReply } from "fastify";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import {
  REQUIRE_VERIFIED_ORGANIZER_KEY,
  ROLES_KEY,
} from "../../../common/decorators/auth.decorators.js";
import { ExportsController } from "../exports.controller.js";
import type { ExportsService } from "../exports.service.js";

const EVENT_ID = "22222222-2222-4222-8222-222222222222";

const ACCOUNT: AuthenticatedAccount = {
  id: "33333333-3333-4333-8333-333333333333",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "himti@walisongo.ac.id",
  displayName: "HIMTI UIN Walisongo",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

function createReply() {
  const headers = new Map<string, string>();
  let body: unknown;

  const reply = {
    header(name: string, value: string) {
      headers.set(name.toLowerCase(), value);
      return reply;
    },
    send(payload?: unknown) {
      body = payload;
      return reply;
    },
  };

  return {
    reply: reply as unknown as FastifyReply,
    headers,
    get body() {
      return body;
    },
  };
}

function createController() {
  const stream = Readable.from(["isi-berkas"]);
  const exports = {
    exportRegistrants: vi.fn(async () => ({
      filename: "pendaftar-seminar-karier-20261111.csv",
      contentType: "text/csv; charset=utf-8",
      stream,
    })),
  };

  return {
    controller: new ExportsController(exports as unknown as ExportsService),
    exports,
    stream,
  };
}

describe("ExportsController A-34", () => {
  it("hanya untuk penyelenggara terverifikasi", () => {
    expect(Reflect.getMetadata(ROLES_KEY, ExportsController)).toEqual([
      "ORGANIZER",
    ]);
    expect(
      Reflect.getMetadata(REQUIRE_VERIFIED_ORGANIZER_KEY, ExportsController),
    ).toBe(true);
  });

  it("mengirim berkas dengan header unduhan dan no-store", async () => {
    const { controller, exports, stream } = createController();
    const harness = createReply();

    await controller.registrants(
      { eventId: EVENT_ID },
      { format: "csv", status: "PENDING" },
      ACCOUNT,
      harness.reply,
    );

    expect(exports.exportRegistrants).toHaveBeenCalledWith(ACCOUNT, EVENT_ID, {
      format: "csv",
      status: "PENDING",
    });
    expect(harness.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(harness.headers.get("content-disposition")).toBe(
      'attachment; filename="pendaftar-seminar-karier-20261111.csv"',
    );
    expect(harness.headers.get("cache-control")).toBe("no-store");
    expect(harness.body).toBe(stream);
  });

  it("menolak permintaan tanpa format (422) sebelum menyentuh service", async () => {
    const { controller, exports } = createController();

    await expect(
      controller.registrants(
        { eventId: EVENT_ID },
        {},
        ACCOUNT,
        createReply().reply,
      ),
    ).rejects.toMatchObject({ name: "ZodError" });
    expect(exports.exportRegistrants).not.toHaveBeenCalled();
  });

  it("menolak format di luar csv/xlsx", async () => {
    const { controller, exports } = createController();

    await expect(
      controller.registrants(
        { eventId: EVENT_ID },
        { format: "pdf" },
        ACCOUNT,
        createReply().reply,
      ),
    ).rejects.toMatchObject({ name: "ZodError" });
    expect(exports.exportRegistrants).not.toHaveBeenCalled();
  });

  it("eventId bukan UUID dijawab 404", async () => {
    const { controller, exports } = createController();

    await expect(
      controller.registrants(
        { eventId: "bukan-uuid" },
        { format: "csv" },
        ACCOUNT,
        createReply().reply,
      ),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(exports.exportRegistrants).not.toHaveBeenCalled();
  });
});
