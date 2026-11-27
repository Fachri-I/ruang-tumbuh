import { Controller, Get } from "@nestjs/common";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import {
  CurrentAccount,
  RequireVerifiedOrganizer,
  Roles,
} from "../../common/decorators/auth.decorators.js";
import { OrganizationsService } from "./organizations.service.js";

@Controller("organizer")
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  /** A-19: profil penyelenggara, termasuk yang belum `APPROVED` (D-20). */
  @Get("profile")
  @Roles("ORGANIZER")
  profile(@CurrentAccount() account: AuthenticatedAccount) {
    return this.organizations.profile(account);
  }

  /** A-23: hanya penyelenggara `APPROVED` (BACKEND 548). */
  @Get("dashboard")
  @Roles("ORGANIZER")
  @RequireVerifiedOrganizer()
  dashboard(@CurrentAccount() account: AuthenticatedAccount) {
    return this.organizations.dashboard(account);
  }
}
