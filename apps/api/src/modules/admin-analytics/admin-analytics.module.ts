import { Module } from "@nestjs/common";
import { AdminAnalyticsController } from "./admin-analytics.controller.js";
import { AdminAnalyticsRepository } from "./admin-analytics.repository.js";
import { AdminAnalyticsService } from "./admin-analytics.service.js";

@Module({
  controllers: [AdminAnalyticsController],
  providers: [AdminAnalyticsRepository, AdminAnalyticsService],
})
export class AdminAnalyticsModule {}
