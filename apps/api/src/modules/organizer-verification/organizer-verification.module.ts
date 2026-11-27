import { Module } from "@nestjs/common";
import { StorageModule } from "../uploads/storage.module.js";
import { AdminVerificationController } from "./admin-verification.controller.js";
import { AdminVerificationRepository } from "./admin-verification.repository.js";
import { AdminVerificationService } from "./admin-verification.service.js";
import { OrganizerVerificationController } from "./organizer-verification.controller.js";
import { OrganizerVerificationRepository } from "./organizer-verification.repository.js";
import { OrganizerVerificationService } from "./organizer-verification.service.js";

@Module({
  imports: [StorageModule],
  controllers: [OrganizerVerificationController, AdminVerificationController],
  providers: [
    OrganizerVerificationRepository,
    OrganizerVerificationService,
    AdminVerificationRepository,
    AdminVerificationService,
  ],
})
export class OrganizerVerificationModule {}
