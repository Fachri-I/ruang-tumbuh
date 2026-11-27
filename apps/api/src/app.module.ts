import { Module } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { AuthCommonModule } from "./common/auth/auth-common.module.js";
import { DbModule } from "./common/db/db.module.js";
import { EmailModule } from "./common/email/email.module.js";
import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter.js";
import { EmailVerifiedGuard } from "./common/guards/email-verified.guard.js";
import { HostGuard } from "./common/guards/host.guard.js";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard.js";
import { OpenApiAvailabilityGuard } from "./common/guards/openapi-availability.guard.js";
import { OriginGuard } from "./common/guards/origin.guard.js";
import { RolesGuard } from "./common/guards/roles.guard.js";
import { VerifiedOrganizerGuard } from "./common/guards/verified-organizer.guard.js";
import { DefaultCacheControlInterceptor } from "./common/interceptors/cache-control.interceptor.js";
import { ResponseEnvelopeInterceptor } from "./common/interceptors/response-envelope.interceptor.js";
import { RedisModule } from "./common/redis/redis.module.js";
import { AppConfigModule } from "./config/config.module.js";
import { DocsModule } from "./docs/docs.module.js";
import { AdminAnalyticsModule } from "./modules/admin-analytics/admin-analytics.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { EventsModule } from "./modules/events/events.module.js";
import { ExportsModule } from "./modules/exports/exports.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { OrganizationsModule } from "./modules/organizations/organizations.module.js";
import { OrganizerVerificationModule } from "./modules/organizer-verification/organizer-verification.module.js";
import { RegistrationsModule } from "./modules/registrations/registrations.module.js";
import { StudentsModule } from "./modules/students/students.module.js";
import { UploadsModule } from "./modules/uploads/uploads.module.js";

@Module({
  imports: [
    AppConfigModule,
    AuthCommonModule,
    DbModule,
    RedisModule,
    EmailModule,
    AdminAnalyticsModule,
    AuthModule,
    DocsModule,
    EventsModule,
    ExportsModule,
    HealthModule,
    OrganizationsModule,
    OrganizerVerificationModule,
    RegistrationsModule,
    StudentsModule,
    UploadsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: HostGuard,
    },
    {
      provide: APP_GUARD,
      useClass: OpenApiAvailabilityGuard,
    },
    {
      provide: APP_GUARD,
      useClass: OriginGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: EmailVerifiedGuard,
    },
    {
      provide: APP_GUARD,
      useClass: VerifiedOrganizerGuard,
    },
    {
      provide: APP_FILTER,
      useClass: AllExceptionsFilter,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseEnvelopeInterceptor,
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: DefaultCacheControlInterceptor,
    },
  ],
})
export class AppModule {}
