import type { TicketDetail } from "@/lib/types/contracts";

/**
 * State P-09 (UIUX P-09). Urutan evaluasi: acara dibatalkan lebih dulu karena
 * tiket tidak berlaku apa pun status pendaftarannya, lalu `ticket.available`
 * dari A-17, lalu status pendaftaran yang menjelaskan alasan tiket tidak ada.
 */
export type TicketState =
  | { kind: "event_cancelled"; reason: string | null }
  | { kind: "available"; ticket: TicketDetail }
  | { kind: "pending" }
  | { kind: "rejected"; note: string | null }
  | { kind: "cancelled" }
  | { kind: "unavailable" };

export function resolveTicketState(ticket: TicketDetail): TicketState {
  if (
    ticket.event.status === "CANCELLED" ||
    ticket.event.displayStatus === "CANCELLED"
  ) {
    return {
      kind: "event_cancelled",
      reason: ticket.event.cancellationReason ?? null,
    };
  }

  if (ticket.ticket.available && ticket.ticket.code) {
    return { kind: "available", ticket };
  }

  if (ticket.status === "PENDING") {
    return { kind: "pending" };
  }

  if (ticket.status === "REJECTED") {
    return { kind: "rejected", note: ticket.decisionNote };
  }

  if (ticket.status === "CANCELLED") {
    return { kind: "cancelled" };
  }

  return { kind: "unavailable" };
}
