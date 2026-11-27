import type { Account } from "@ruang-tumbuh/shared";
import type { EventDetail, StudentRegistration } from "@/lib/types/contracts";

/**
 * 10 jenis kartu pendaftaran P-02 (FRONTEND 5.3). UIUX mencantumkan 13 butir
 * state; beberapa di antaranya menjadi varian jenis yang sama.
 */
export type CardState =
  | { kind: "event_cancelled"; reason: string | null }
  | { kind: "viewed_by_organizer" }
  | { kind: "registered"; registration: StudentRegistration }
  | { kind: "pending"; registration: StudentRegistration }
  | { kind: "rejected"; note: string | null }
  | { kind: "registration_closed"; ended: boolean }
  | { kind: "quota_full" }
  | { kind: "login_required" }
  | { kind: "email_unverified" }
  | {
      kind: "can_register";
      mode: "one_click" | "selection";
      hasForm: boolean;
      reregister: boolean;
    };

/**
 * Menentukan jenis kartu pendaftaran. Urutan evaluasi penting: acara batal,
 * penyelenggara, pendaftaran yang ada, status acara, sesi, lalu verifikasi
 * email. Pendaftaran `CANCELLED` sengaja diteruskan agar mahasiswa dapat
 * mendaftar lagi (F-14) selama syarat lain terpenuhi.
 */
export function resolveCardState(
  event: EventDetail,
  session: Account | null,
  registration: StudentRegistration | null,
): CardState {
  if (event.displayStatus === "CANCELLED") {
    return {
      kind: "event_cancelled",
      reason: event.cancellationReason ?? null,
    };
  }

  if (session?.accountType === "ORGANIZER") {
    return { kind: "viewed_by_organizer" };
  }

  if (registration) {
    if (registration.status === "PENDING") {
      return { kind: "pending", registration };
    }

    if (
      registration.status === "REGISTERED" ||
      registration.status === "ATTENDED"
    ) {
      return { kind: "registered", registration };
    }

    if (registration.status === "REJECTED") {
      return { kind: "rejected", note: registration.decisionNote };
    }
    // CANCELLED: lanjut, boleh daftar lagi bila syarat lain terpenuhi.
  }

  if (
    event.displayStatus === "ENDED" ||
    event.displayStatus === "REGISTRATION_CLOSED"
  ) {
    return {
      kind: "registration_closed",
      ended: event.displayStatus === "ENDED",
    };
  }

  if (event.displayStatus === "QUOTA_FULL") {
    return { kind: "quota_full" };
  }

  if (!session) {
    return { kind: "login_required" };
  }

  if (!session.emailVerified) {
    return { kind: "email_unverified" };
  }

  return {
    kind: "can_register",
    mode: event.requiresSelection ? "selection" : "one_click",
    hasForm: event.dynamicFormSchema.length > 0,
    reregister: registration?.status === "CANCELLED",
  };
}
