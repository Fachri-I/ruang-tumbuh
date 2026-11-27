import { Controller, Get, Query } from "@nestjs/common";
import { AnalyticsDailySignupsQuerySchema } from "@ruang-tumbuh/shared";
import { Roles } from "../../common/decorators/auth.decorators.js";
import { AdminAnalyticsService } from "./admin-analytics.service.js";

/**
 * A-42: analitik pendaftaran harian untuk Super Admin. `HostGuard` membatasi
 * rute `/admin/*` ke host admin dan `RolesGuard` mewajibkan `SUPER_ADMIN`.
 */
@Controller("admin/analytics")
@Roles("SUPER_ADMIN")
export class AdminAnalyticsController {
  constructor(private readonly analytics: AdminAnalyticsService) {}

  @Get("daily-signups")
  dailySignups(@Query() query: unknown) {
    return this.analytics.dailySignups(
      AnalyticsDailySignupsQuerySchema.parse(query),
    );
  }
}
