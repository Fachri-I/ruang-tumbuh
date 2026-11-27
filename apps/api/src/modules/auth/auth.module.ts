import { Module } from "@nestjs/common";
import { AdminAuthController } from "./admin-auth.controller.js";
import { AdminAuthService } from "./admin-auth.service.js";
import { AdminLoginThrottleService } from "./admin-login-throttle.service.js";
import { AuthController } from "./auth.controller.js";
import { AuthRepository } from "./auth.repository.js";
import { AuthService } from "./auth.service.js";
import { EmailVerificationService } from "./email-verification.service.js";
import { EmailModule } from "../../common/email/email.module.js";
import { LoginThrottleService } from "./login-throttle.service.js";
import { PasswordResetService } from "./password-reset.service.js";
import { PasswordService } from "./password.service.js";
import { ResendThrottleService } from "./resend-throttle.service.js";
import {
  ImmediateTaskScheduler,
  TASK_SCHEDULER,
} from "./task-scheduler.js";
import { TokenService } from "./token.service.js";

@Module({
  imports: [EmailModule],
  controllers: [AuthController, AdminAuthController],
  providers: [
    AuthService,
    AuthRepository,
    EmailVerificationService,
    PasswordResetService,
    PasswordService,
    TokenService,
    LoginThrottleService,
    AdminAuthService,
    AdminLoginThrottleService,
    ResendThrottleService,
    {
      provide: TASK_SCHEDULER,
      useClass: ImmediateTaskScheduler,
    },
  ],
  exports: [AuthService, PasswordService, TokenService],
})
export class AuthModule {}
