import { Global, Module } from "@nestjs/common";
import { JwtModule } from "@nestjs/jwt";
import { AccountLoader } from "./account-loader.service.js";
import { SessionService } from "./session.service.js";

@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [AccountLoader, SessionService],
  exports: [AccountLoader, SessionService],
})
export class AuthCommonModule {}
