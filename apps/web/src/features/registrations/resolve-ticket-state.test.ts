import { describe, expect, it } from "vitest";
import type { RegistrationStatus } from "@ruang-tumbuh/shared";
import {
  MOCK_REGISTRATION_ID,
  mockTicketCode,
  studentRegistrationFixture,
  type TicketDetailFixture,
} from "@/mocks/fixtures";
import { resolveTicketState } from "./resolve-ticket-state";

const SEMINAR_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function ticket(
  status: RegistrationStatus,
  overrides: Partial<TicketDetailFixture> = {},
): TicketDetailFixture {
  const registration = studentRegistrationFixture(SEMINAR_ID, status);

  return {
    ...registration,
    student: { fullName: "Nabila Rahma", nim: "2206012345" },
    ticket: {
      code: mockTicketCode(MOCK_REGISTRATION_ID),
      available: status === "REGISTERED" || status === "ATTENDED",
    },
    ...overrides,
  };
}

const CANCELLED_EVENT: TicketDetailFixture["event"] = {
  ...studentRegistrationFixture(SEMINAR_ID, "REGISTERED").event,
  id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  status: "CANCELLED",
  displayStatus: "CANCELLED",
  cancellationReason: "Ruangan dipakai untuk kegiatan lain.",
};

describe("resolveTicketState", () => {
  it("mengutamakan acara dibatalkan meski tiket tersedia", () => {
    expect(
      resolveTicketState(
        ticket("REGISTERED", {
          event: CANCELLED_EVENT,
          ticket: { code: "RT-AAAAAAAAAAAA", available: true },
        }),
      ),
    ).toEqual({
      kind: "event_cancelled",
      reason: "Ruangan dipakai untuk kegiatan lain.",
    });
  });

  it("tiket tersedia untuk REGISTERED dan ATTENDED", () => {
    expect(resolveTicketState(ticket("REGISTERED")).kind).toBe("available");
    expect(resolveTicketState(ticket("ATTENDED")).kind).toBe("available");
  });

  it("menunggu seleksi saat tiket belum tersedia", () => {
    expect(
      resolveTicketState(
        ticket("PENDING", { ticket: { code: null, available: false } }),
      ),
    ).toEqual({ kind: "pending" });
  });

  it("ditolak membawa catatan penyelenggara", () => {
    expect(
      resolveTicketState(
        ticket("REJECTED", {
          decisionNote: "Kuota prioritas angkatan 2024.",
          ticket: { code: null, available: false },
        }),
      ),
    ).toEqual({
      kind: "rejected",
      note: "Kuota prioritas angkatan 2024.",
    });
  });

  it("dibatalkan saat pendaftaran berstatus CANCELLED", () => {
    expect(
      resolveTicketState(
        ticket("CANCELLED", { ticket: { code: null, available: false } }),
      ),
    ).toEqual({ kind: "cancelled" });
  });

  it("jatuh ke tidak tersedia bila status tidak dikenal aturan tiket", () => {
    expect(
      resolveTicketState(
        ticket("ATTENDED", { ticket: { code: null, available: false } }),
      ),
    ).toEqual({ kind: "unavailable" });
  });
});
