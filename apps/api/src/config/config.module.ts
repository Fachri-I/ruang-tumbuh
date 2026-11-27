import { Global, Module } from "@nestjs/common";
import { APP_CONFIG, createAppConfig } from "./app-config.js";

@Global()
@Module({
  providers: [
    {
      provide: APP_CONFIG,
      useFactory: () => createAppConfig(process.env),
    },
  ],
  exports: [APP_CONFIG],
})
export class AppConfigModule {}
