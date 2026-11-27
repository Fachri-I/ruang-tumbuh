import { Controller, Get } from "@nestjs/common";
import { Public } from "../../common/decorators/auth.decorators.js";
import { HealthService } from "./health.service.js";

@Controller("health")
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Public()
  @Get()
  async getHealth() {
    return this.healthService.checkHealth();
  }
}
