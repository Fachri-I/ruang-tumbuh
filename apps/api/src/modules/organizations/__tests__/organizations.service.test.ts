import type { AuthenticatedAccount } from "../../../common/auth/account.types.js";
import { describe, expect, it, vi } from "vitest";
import type { OrganizerEventRecord } from "../../events/events.repository.js";
import type { EventsRepository } from "../../events/events.repository.js";
import type { StorageService } from "../../uploads/storage.service.js";
import { OrganizationsService } from "../organizations.service.js";
import type { OrganizationsRepository } from "../organizations.repository.js";

const ACCOUNT: AuthenticatedAccount = {
  id: "33333333-3333-4333-8333-333333333333",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "himti@walisongo.ac.id",
  displayName: "HIMTI UIN Walisongo",
  emailVerified: true,
  verificationStatus: "APPROVED",
  hasSubmission: true,
  passwordChangedAt: null,
};

const EVENT: OrganizerEventRecord = {
  id: "22222222-2222-4222-8222-222222222222",
  organizerId: ACCOUNT.id,
  organizerName: "HIMTI UIN Walisongo",
  title: "Seminar Karier",
  category: "SEMINAR",
  location: "Aula Kampus 3",
  description: "Deskripsi aman.",
  posterKey: "posters/seminar.jpg",
  eventDate: new Date("2026-12-20T02:00:00.000Z"),
  registrationDeadline: new Date("2026-12-18T02:00:00.000Z"),
  maxQuota: 10,
  currentRegistered: 3,
  requiresSelection: true,
  dynamicFormSchema: [],
  status: "PUBLISHED",
  publishedAt: new Date("2026-11-01T02:00:00.000Z"),
  cancellationReason: null,
  cancelledAt: null,
  createdAt: new Date("2026-10-30T02:00:00.000Z"),
  updatedAt: new Date("2026-11-10T02:00:00.000Z"),
  pendingCount: 2,
  hasRegistrations: true,
};

function createHarness() {
  const organizations = {
    findProfile: vi.fn(async () => null),
  };
  const events = {
    dashboard: vi.fn(async () => ({
      counts: {
        totalEvents: 6,
        openEvents: 2,
        totalRegistered: 97,
        pendingSelection: 14,
      },
      recentEvents: [EVENT],
    })),
  };
  const storage = {
    publicUrl: vi.fn((key: string) => `https://cdn.test/${key}`),
  };

  const service = new OrganizationsService(
    organizations as unknown as OrganizationsRepository,
    events as unknown as EventsRepository,
    storage as unknown as StorageService,
  );

  return { service, events, storage };
}

describe("OrganizationsService A-23", () => {
  it("mengembalikan counts dan recentEvents dalam bentuk kontrak", async () => {
    const { service, events, storage } = createHarness();

    const result = await service.dashboard(ACCOUNT);

    expect(events.dashboard).toHaveBeenCalledWith(ACCOUNT.id);
    expect(storage.publicUrl).toHaveBeenCalledWith("posters/seminar.jpg");
    expect(result.counts).toEqual({
      totalEvents: 6,
      openEvents: 2,
      totalRegistered: 97,
      pendingSelection: 14,
    });
    expect(result.recentEvents[0]).toMatchObject({
      id: EVENT.id,
      title: "Seminar Karier",
      posterUrl: "https://cdn.test/posters/seminar.jpg",
      pendingCount: 2,
      displayStatus: "OPEN",
      updatedAt: "2026-11-10T02:00:00.000Z",
    });
  });
});
