import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";
import { ROLES_KEY } from "../../../common/decorators/auth.decorators.js";
import { AdminAnalyticsController } from "../admin-analytics.controller.js";
import type { AdminAnalyticsService } from "../admin-analytics.service.js";

function createController() {
  const analytics = {
    dailySignups: vi.fn(async () => ({ series: [] })),
  } as unknown as AdminAnalyticsService;

  return {
    controller: new AdminAnalyticsController(analytics),
    analytics,
  };
}

describe("AdminAnalyticsController", () => {
  it("A-42 menerapkan default days 30", async () => {
    const { controller, analytics } = createController();

    await controller.dailySignups({});

    expect(analytics.dailySignups).toHaveBeenCalledWith({ days: 30 });
  });

  it("A-42 mengubah query string menjadi angka", async () => {
    const { controller, analytics } = createController();

    await controller.dailySignups({ days: "7" });

    expect(analytics.dailySignups).toHaveBeenCalledWith({ days: 7 });
  });

  it("A-42 menolak rentang di luar 7/30/90", () => {
    const { controller, analytics } = createController();

    expect(() => controller.dailySignups({ days: "14" })).toThrow();
    expect(analytics.dailySignups).not.toHaveBeenCalled();
  });

  it("seluruh rute hanya untuk SUPER_ADMIN", () => {
    expect(Reflect.getMetadata(ROLES_KEY, AdminAnalyticsController)).toEqual([
      "SUPER_ADMIN",
    ]);
  });
});
