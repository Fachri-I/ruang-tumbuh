import { Module } from "@nestjs/common";
import { EventsModule } from "../events/events.module.js";
import { StorageModule } from "../uploads/storage.module.js";
import { OrganizationsController } from "./organizations.controller.js";
import { OrganizationsRepository } from "./organizations.repository.js";
import { OrganizationsService } from "./organizations.service.js";

@Module({
  imports: [EventsModule, StorageModule],
  controllers: [OrganizationsController],
  providers: [OrganizationsRepository, OrganizationsService],
})
export class OrganizationsModule {}
