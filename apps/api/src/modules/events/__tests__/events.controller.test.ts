import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import {
  REQUIRE_VERIFIED_ORGANIZER_KEY,
  ROLES_KEY,
} from "../../../common/decorators/auth.decorators.js";
import { EventsController } from "../events.controller.js";
import type { EventsService } from "../events.service.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "22222222-2222-4222-8222-222222222222",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "himti@walisongo.ac.id",
  displayName: "HIMTI UIN Walisongo",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

const EVENT_ID = "11111111-1111-4111-8111-111111111111";

function createController() {
  const events = {
    list: vi.fn(async () => ({ data: [], meta: {} })),
    create: vi.fn(async () => ({ id: EVENT_ID })),
    get: vi.fn(async () => ({ id: EVENT_ID })),
    update: vi.fn(async () => ({ id: EVENT_ID })),
    publish: vi.fn(async () => ({ id: EVENT_ID })),
    cancel: vi.fn(async () => ({ event: { id: EVENT_ID }, notifiedCount: 0 })),
    remove: vi.fn(async () => undefined),
  };

  return {
    controller: new EventsController(events as unknown as EventsService),
    events,
  };
}

describe("EventsController", () => {
  it("seluruh rute hanya untuk ORGANIZER yang sudah APPROVED", () => {
    expect(Reflect.getMetadata(ROLES_KEY, EventsController)).toEqual([
      "ORGANIZER",
    ]);
    expect(
      Reflect.getMetadata(REQUIRE_VERIFIED_ORGANIZER_KEY, EventsController),
    ).toBe(true);
  });

  it("A-24 mengubah query string menjadi angka", async () => {
    const { controller, events } = createController();

    await controller.list({ page: "2", pageSize: "10", tab: "open" }, ACCOUNT);

    expect(events.list).toHaveBeenCalledWith(ACCOUNT, {
      page: 2,
      pageSize: 10,
      tab: "open",
    });
  });

  it("A-24 menolak tab yang tidak dikenal", () => {
    const { controller, events } = createController();

    expect(() => controller.list({ tab: "arsip" }, ACCOUNT)).toThrow();
    expect(events.list).not.toHaveBeenCalled();
  });

  it("A-25 memvalidasi body dan menolak kunci asing", async () => {
    const { controller, events } = createController();

    await controller.create({ title: "  Seminar  " }, ACCOUNT);

    expect(events.create).toHaveBeenCalledWith(ACCOUNT, {
      title: "Seminar",
      requiresSelection: false,
      dynamicFormSchema: [],
    });

    expect(() =>
      controller.create({ title: "Seminar", organizerId: ACCOUNT.id }, ACCOUNT),
    ).toThrow();
  });

  it("A-26 sampai A-30 menjawab 404 untuk eventId bukan UUID", () => {
    const { controller, events } = createController();
    const params = { eventId: "bukan-uuid" };

    function errorFrom(fn: () => unknown): unknown {
      try {
        fn();
      } catch (error) {
        return error;
      }

      throw new Error("Fungsi seharusnya melempar galat.");
    }

    for (const call of [
      () => controller.detail(params, ACCOUNT),
      () => controller.update(params, {}, ACCOUNT),
      () => controller.publish(params, ACCOUNT),
      () => controller.cancel(params, { reason: "Dibatalkan." }, ACCOUNT),
      () => controller.remove(params, ACCOUNT),
    ]) {
      expect(errorFrom(call)).toMatchObject({ code: "NOT_FOUND" });
    }

    expect(events.get).not.toHaveBeenCalled();
    expect(events.update).not.toHaveBeenCalled();
    expect(events.publish).not.toHaveBeenCalled();
    expect(events.cancel).not.toHaveBeenCalled();
    expect(events.remove).not.toHaveBeenCalled();
  });

  it("A-27 memvalidasi body dan meneruskan eventId", async () => {
    const { controller, events } = createController();

    await controller.update(
      { eventId: EVENT_ID },
      { maxQuota: "50" },
      ACCOUNT,
    );

    expect(events.update).toHaveBeenCalledWith(ACCOUNT, EVENT_ID, {
      maxQuota: 50,
    });
  });

  it("A-29 memvalidasi alasan wajib dan meneruskan eventId", async () => {
    const { controller, events } = createController();

    await controller.cancel(
      { eventId: EVENT_ID },
      { reason: "  Pembicara berhalangan hadir.  " },
      ACCOUNT,
    );

    expect(events.cancel).toHaveBeenCalledWith(ACCOUNT, EVENT_ID, {
      reason: "Pembicara berhalangan hadir.",
    });

    expect(() =>
      controller.cancel({ eventId: EVENT_ID }, { reason: "   " }, ACCOUNT),
    ).toThrow();
    expect(events.cancel).toHaveBeenCalledTimes(1);
  });
});
