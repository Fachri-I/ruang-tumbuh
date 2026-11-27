import { Module } from "@nestjs/common";
import { CatalogVersionService } from "../../common/catalog/catalog-version.service.js";
import { RedisModule } from "../../common/redis/redis.module.js";
import { StorageModule } from "../uploads/storage.module.js";
import { EventsController } from "./events.controller.js";
import { EventsPublicController } from "./events.public.controller.js";
import { EventsRepository } from "./events.repository.js";
import { EventsService } from "./events.service.js";

@Module({
  imports: [StorageModule, RedisModule],
  controllers: [EventsController, EventsPublicController],
  providers: [EventsRepository, EventsService, CatalogVersionService],
  exports: [EventsRepository],
})
export class EventsModule {}
