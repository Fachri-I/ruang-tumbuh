/**
 * Kunci query TanStack (FRONTEND 6.2). Satu sumber untuk invalidasi per
 * mutasi (FRONTEND 7.3); jangan menulis kunci literal di komponen.
 */
export const qk = {
  session: () => ["session"] as const,
  adminSession: () => ["admin", "session"] as const,
  catalog: (p: { page: number }) => ["events", "catalog", p] as const,
  /** Awalan seluruh halaman katalog untuk invalidasi A-15/A-18 (7.3). */
  catalogAll: () => ["events", "catalog"] as const,
  event: (id: string) => ["events", id] as const,
  studentProfile: () => ["student", "profile"] as const,
  /** Awalan seluruh daftar pendaftaran mahasiswa (termasuk tiket). */
  registrationsAll: () => ["student", "registrations"] as const,
  myRegistrations: (p: { status?: string; eventId?: string; page?: number }) =>
    ["student", "registrations", p] as const,
  ticket: (id: string) => ["student", "registrations", "ticket", id] as const,
  organizerProfile: () => ["organizer", "profile"] as const,
  verification: () => ["organizer", "verification"] as const,
  dashboard: () => ["organizer", "dashboard"] as const,
  orgEvents: (p: { tab?: string; page?: number }) =>
    ["organizer", "events", p] as const,
  /** Awalan seluruh daftar acara penyelenggara untuk invalidasi A-25..A-28. */
  orgEventsAll: () => ["organizer", "events"] as const,
  orgEvent: (id: string) => ["organizer", "events", id] as const,
  registrants: (id: string, p: { status?: string; page?: number }) =>
    ["organizer", "events", id, "registrants", p] as const,
  /** Awalan seluruh daftar pendaftar satu acara untuk invalidasi A-32/A-33. */
  registrantsAll: (id: string) =>
    ["organizer", "events", id, "registrants"] as const,
  adminQueue: (p: { status: string; page: number }) =>
    ["admin", "verifications", p] as const,
  /** Awalan antrean + detail admin untuk invalidasi A-41. */
  adminQueueAll: () => ["admin", "verifications"] as const,
  adminDetail: (id: string) => ["admin", "verifications", id] as const,
  adminSignups: (days: number) => ["admin", "signups", days] as const,
  /** Awalan seluruh rentang A-42 untuk invalidasi setelah keputusan A-41. */
  adminSignupsAll: () => ["admin", "signups"] as const,
};
