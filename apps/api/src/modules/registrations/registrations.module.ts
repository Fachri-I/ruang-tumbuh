import { Module } from "@nestjs/common";
import { StorageModule } from "../uploads/storage.module.js";
import { RegistrantsController } from "./registrants.controller.js";
import { RegistrationsController } from "./registrations.controller.js";
import { RegistrationsRepository } from "./registrations.repository.js";
import { RegistrationsService } from "./registrations.service.js";

@Module({
  imports: [StorageModule],
  controllers: [RegistrationsController, RegistrantsController],
  providers: [RegistrationsRepository, RegistrationsService],
  exports: [RegistrationsRepository],
})
export class RegistrationsModule {}
