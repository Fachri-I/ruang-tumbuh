import { Injectable } from "@nestjs/common";
import type { AuthenticatedAccount } from "../../common/auth/account.types.js";
import { notFound } from "../../common/guards/guard.utils.js";
import { EventsRepository } from "../events/events.repository.js";
import { toOrganizerEventListItemDto } from "../events/events.presenter.js";
import { StorageService } from "../uploads/storage.service.js";
import {
  toOrganizerProfileDto,
  type OrganizerDashboardDto,
  type OrganizerProfileDto,
} from "./organizations.presenter.js";
import { OrganizationsRepository } from "./organizations.repository.js";

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly organizations: OrganizationsRepository,
    private readonly events: EventsRepository,
    private readonly storage: StorageService,
  ) {}

  /** A-19: terbuka untuk penyelenggara dengan status apa pun (D-20). */
  async profile(account: AuthenticatedAccount): Promise<OrganizerProfileDto> {
    const record = await this.organizations.findProfile(account.id);
    if (!record) {
      throw notFound();
    }

    return toOrganizerProfileDto(record);
  }

  /** A-23: hitungan dasbor dan 5 acara terbaru milik pemanggil. */
  async dashboard(
    account: AuthenticatedAccount,
  ): Promise<OrganizerDashboardDto> {
    const { counts, recentEvents } = await this.events.dashboard(account.id);

    return {
      counts,
      recentEvents: recentEvents.map((record) =>
        toOrganizerEventListItemDto(record, this.storage),
      ),
    };
  }
}
