// @vitest-environment jsdom
import { HttpResponse, http } from "msw";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { ORGANIZER_PROFILE } from "@/mocks/fixtures";
import {
  resetMockOrganizerProfile,
  seedMockOrganizerProfile,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { getOrganizerProfile } from "./api";

const API = "*/api/v1";

beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  resetMockOrganizerProfile();
  server.resetHandlers();
});
afterAll(() => server.close());

describe("getOrganizerProfile (A-19)", () => {
  it("mengembalikan identitas organisasi beserta status verifikasi", async () => {
    const result = await getOrganizerProfile();

    expect(result).toEqual(ORGANIZER_PROFILE);
  });

  it("memakai nilai yang di-seed untuk status belum terverifikasi", async () => {
    seedMockOrganizerProfile({
      verificationState: "NOT_SUBMITTED",
      approvedAt: null,
    });

    const result = await getOrganizerProfile();

    expect(result.verificationState).toBe("NOT_SUBMITTED");
    expect(result.approvedAt).toBeNull();
  });

  it("meneruskan 403 ORGANIZER_NOT_APPROVED sebagai ApiError", async () => {
    server.use(
      http.get(`${API}/organizer/profile`, () =>
        HttpResponse.json(
          {
            error: {
              code: "ORGANIZER_NOT_APPROVED",
              message: "Organisasi belum terverifikasi.",
              requestId: "req-403",
            },
          },
          { status: 403 },
        ),
      ),
    );

    await expect(getOrganizerProfile()).rejects.toMatchObject({
      status: 403,
      code: "ORGANIZER_NOT_APPROVED",
    });
  });
});
