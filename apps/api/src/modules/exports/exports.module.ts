import { Module } from "@nestjs/common";
import { RegistrationsModule } from "../registrations/registrations.module.js";
import { ExportsController } from "./exports.controller.js";
import { ExportsService } from "./exports.service.js";

@Module({
  imports: [RegistrationsModule],
  controllers: [ExportsController],
  providers: [ExportsService],
})
export class ExportsModule {}
