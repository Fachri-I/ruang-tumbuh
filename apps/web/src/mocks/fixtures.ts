import type {
  AccountRole,
  DisplayEventStatus,
  DynamicFormField,
  EventCategory,
  EventStatus,
  RegistrationStatus,
  VerificationStatus,
} from "@ruang-tumbuh/shared";

/**
 * Contoh respons kontrak DESIGN_PLAN 3.8 untuk MSW. Nilai mengikuti bentuk
 * objek bersama (`Account`, `EventSummary`, `EventDetail`, A-42) dan tidak
 * menambah field di luar kontrak.
 */

export interface AccountFixture {
  id: string;
  accountType: "STUDENT" | "ORGANIZER" | "ADMIN";
  role: AccountRole;
  email: string;
  displayName: string;
  emailVerified: boolean;
  verificationState: VerificationStatus | null;
  homePath: string;
}

export interface EventSummaryFixture {
  id: string;
  title: string;
  category: EventCategory;
  posterUrl: string | null;
  location: string;
  eventDate: string;
  registrationDeadline: string;
  maxQuota: number;
  currentRegistered: number;
  requiresSelection: boolean;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  organizer: { id: string; name: string };
}

export interface EventDetailFixture extends EventSummaryFixture {
  description: string;
  dynamicFormSchema: DynamicFormField[];
  publishedAt: string;
  cancellationReason?: string;
}

export interface StudentRegistrationFixture {
  id: string;
  status: RegistrationStatus;
  registrationDate: string;
  cancelledAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, string | number | boolean | null>;
  event: EventSummaryFixture & { cancellationReason?: string | null };
}

export interface DailySignupsFixture {
  range: { from: string; to: string; timezone: "Asia/Jakarta" };
  series: Array<{ date: string; students: number; organizers: number }>;
  totals: {
    newStudents: number;
    newOrganizers: number;
    totalStudents: number;
    pendingVerifications: number;
  };
  previousTotals?: {
    newStudents: number;
    newOrganizers: number;
  };
}

export const MOCK_PASSWORD = "Rahasia#2026";

/** Token verifikasi email contoh untuk MSW (A-03). */
export const MOCK_VERIFY_TOKEN = "v".repeat(43);
export const MOCK_VERIFY_ORGANIZER_TOKEN = "o".repeat(43);

/** Token reset kata sandi contoh untuk MSW (A-09). */
export const MOCK_RESET_TOKEN = "r".repeat(43);

/** Email yang selalu kena jeda kirim ulang pada MSW (A-04, A-05, A-08). */
export const RATE_LIMITED_EMAIL = "rate.limited@example.com";

export const RESEND_VERIFICATION_MESSAGE =
  "Jika alamat itu terdaftar dan belum terverifikasi, kami telah mengirim tautan baru.";

export const FORGOT_PASSWORD_MESSAGE =
  "Jika alamat itu terdaftar, kami telah mengirim tautan pengaturan ulang.";

export const STUDENT_ACCOUNT: AccountFixture = {
  id: "11111111-1111-4111-8111-111111111111",
  accountType: "STUDENT",
  role: "STUDENT",
  email: "nabila.r@gmail.com",
  displayName: "Nabila Rahma",
  emailVerified: true,
  verificationState: null,
  homePath: "/student/registrations",
};

/** Penyelenggara `APPROVED` untuk A-05; `homePath` menuju P-19. */
export const ORGANIZER_ACCOUNT: AccountFixture = {
  id: "44444444-4444-4444-8444-444444444444",
  accountType: "ORGANIZER",
  role: "ORGANIZER",
  email: "hmj.ekonomi@uin-walisongo.ac.id",
  displayName: "HMJ Ekonomi Syariah UIN Walisongo",
  emailVerified: true,
  verificationState: "APPROVED",
  homePath: "/organizer",
};

/** Penyelenggara `PENDING`: D-20 mengarahkannya ke P-11 lewat `homePath`. */ export const PENDING_ORGANIZER_ACCOUNT: AccountFixture =
  {
    id: "55555555-5555-4555-8555-555555555555",
    accountType: "ORGANIZER",
    role: "ORGANIZER",
    email: "bem.fst@uin-walisongo.ac.id",
    displayName: "BEM Fakultas Sains dan Teknologi",
    emailVerified: true,
    verificationState: "PENDING",
    homePath: "/organizer/verification",
  };

/** Profil mahasiswa contoh untuk A-13/A-14 (DESIGN_PLAN 3.8.3). */
export interface StudentProfileFixture {
  id: string;
  email: string;
  fullName: string;
  nim: string | null;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export const STUDENT_PROFILE: StudentProfileFixture = {
  id: STUDENT_ACCOUNT.id,
  email: STUDENT_ACCOUNT.email,
  fullName: STUDENT_ACCOUNT.displayName,
  nim: "2206012345",
  emailVerifiedAt: "2026-10-25T08:00:00.000Z",
  createdAt: "2026-10-25T07:50:00.000Z",
};

/** Profil penyelenggara contoh untuk A-19 (DESIGN_PLAN 3.8.3). */
export interface OrganizerProfileFixture {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  emailVerifiedAt: string | null;
  verificationState:
    "NOT_SUBMITTED" | "PENDING" | "NEED_MORE_DOCS" | "REJECTED" | "APPROVED";
  approvedAt: string | null;
}

export const ORGANIZER_PROFILE: OrganizerProfileFixture = {
  id: ORGANIZER_ACCOUNT.id,
  name: ORGANIZER_ACCOUNT.displayName,
  email: ORGANIZER_ACCOUNT.email,
  createdAt: "2026-10-20T03:00:00.000Z",
  emailVerifiedAt: "2026-10-20T03:10:00.000Z",
  verificationState: "APPROVED",
  approvedAt: "2026-10-22T04:00:00.000Z",
};

/** Batas unggah A-20 untuk berkas legalitas (DESIGN_PLAN A-22). */
export const VERIFICATION_LIMITS = {
  maxFiles: 5,
  maxFileSizeBytes: 5 * 1024 * 1024,
  allowedMimeTypes: ["application/pdf", "image/jpeg", "image/png"],
} as const;

export interface VerificationDocumentFixture {
  id: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  purged?: boolean;
}

export type VerificationSubmissionStatusFixture =
  "PENDING" | "APPROVED" | "REJECTED" | "NEED_MORE_DOCS";

export interface VerificationSubmissionFixture {
  id: string;
  status: VerificationSubmissionStatusFixture;
  notes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  documents: VerificationDocumentFixture[];
}

export interface OrganizerVerificationFixture {
  verificationState:
    "NOT_SUBMITTED" | "PENDING" | "NEED_MORE_DOCS" | "REJECTED" | "APPROVED";
  emailVerified: boolean;
  canSubmit: boolean;
  current: VerificationSubmissionFixture | null;
  history: VerificationSubmissionFixture[];
  limits: {
    maxFiles: number;
    maxFileSizeBytes: number;
    allowedMimeTypes: string[];
  };
}

export const MOCK_VERIFICATION_ID = "99999999-9999-4999-8999-999999999991";
export const MOCK_VERIFICATION_DOCUMENT_ID =
  "99999999-9999-4999-8999-999999999992";

/** Satu `VerificationSubmission` contoh; status dapat diubah per uji. */
export function verificationSubmissionFixture(
  overrides: Partial<VerificationSubmissionFixture> = {},
): VerificationSubmissionFixture {
  return {
    id: MOCK_VERIFICATION_ID,
    status: "PENDING",
    notes: null,
    createdAt: "2026-10-27T02:20:00.000Z",
    reviewedAt: null,
    documents: [
      {
        id: MOCK_VERIFICATION_DOCUMENT_ID,
        originalFilename: "sk-kepengurusan.pdf",
        mimeType: "application/pdf",
        sizeBytes: 482113,
        createdAt: "2026-10-27T02:20:00.000Z",
      },
    ],
    ...overrides,
  };
}

/** A-20 bawaan MSW: penyelenggara terverifikasi email, sudah APPROVED. */
export const ORGANIZER_VERIFICATION: OrganizerVerificationFixture = {
  verificationState: "APPROVED",
  emailVerified: true,
  canSubmit: false,
  current: verificationSubmissionFixture({
    status: "APPROVED",
    reviewedAt: "2026-10-28T04:00:00.000Z",
  }),
  history: [],
  limits: {
    maxFiles: VERIFICATION_LIMITS.maxFiles,
    maxFileSizeBytes: VERIFICATION_LIMITS.maxFileSizeBytes,
    allowedMimeTypes: [...VERIFICATION_LIMITS.allowedMimeTypes],
  },
};

/** A-20 bawaan MSW: penyelenggara PENDING (belum upload dokumen). */
export const PENDING_ORGANIZER_VERIFICATION: OrganizerVerificationFixture = {
  verificationState: "PENDING",
  emailVerified: true,
  canSubmit: true,
  current: null,
  history: [],
  limits: {
    maxFiles: VERIFICATION_LIMITS.maxFiles,
    maxFileSizeBytes: VERIFICATION_LIMITS.maxFileSizeBytes,
    allowedMimeTypes: [...VERIFICATION_LIMITS.allowedMimeTypes],
  },
};

const ORGANIZER = {
  id: "22222222-2222-4222-8222-222222222222",
  name: "HMJ Ekonomi Syariah UIN Walisongo",
} as const;

const ORGANIZER_2 = {
  id: "33333333-3333-4333-8333-333333333333",
  name: "BEM Fakultas Sains dan Teknologi",
} as const;

const EVENT_SEMINAR: EventSummaryFixture = {
  id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  title: "Seminar Karier: Jalur Beasiswa Luar Negeri",
  category: "SEMINAR",
  posterUrl: "/images/posters/seminar.jpg",
  location: "Aula Kampus 3 UIN Walisongo",
  eventDate: "2026-11-15T03:00:00.000Z",
  registrationDeadline: "2026-11-13T16:59:00.000Z",
  maxQuota: 150,
  currentRegistered: 88,
  requiresSelection: false,
  status: "PUBLISHED",
  displayStatus: "OPEN",
  organizer: ORGANIZER,
};

const EVENT_WORKSHOP: EventSummaryFixture = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  title: "Workshop Desain Poster dengan Figma",
  category: "WORKSHOP",
  posterUrl: "/images/posters/workshop.jpg",
  location: "Lab Multimedia Gedung B",
  eventDate: "2026-11-20T02:00:00.000Z",
  registrationDeadline: "2026-11-18T16:59:00.000Z",
  maxQuota: 40,
  currentRegistered: 40,
  requiresSelection: true,
  status: "PUBLISHED",
  displayStatus: "QUOTA_FULL",
  organizer: ORGANIZER_2,
};

const EVENT_KEPANITIAAN: EventSummaryFixture = {
  id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
  title: "Open Recruitment Panitia PKKMB 2027",
  category: "KEPANITIAAN",
  posterUrl: "/images/posters/kepanitiaan.jpg",
  location: "Sekretariat BEM FST",
  eventDate: "2026-12-01T01:00:00.000Z",
  registrationDeadline: "2026-11-10T16:59:00.000Z",
  maxQuota: 60,
  currentRegistered: 12,
  requiresSelection: true,
  status: "PUBLISHED",
  displayStatus: "REGISTRATION_CLOSED",
  organizer: ORGANIZER_2,
};

/** Katalog A-11: hanya acara `PUBLISHED` yang masih menerima pendaftaran. */
export const CATALOG: EventSummaryFixture[] = [
  EVENT_SEMINAR,
  EVENT_WORKSHOP,
  EVENT_KEPANITIAAN,
];

export const EVENT_DETAILS: EventDetailFixture[] = [
  {
    ...EVENT_SEMINAR,
    description:
      "Ingin lanjut studi ke luar negeri? Ikuti seminar ini untuk memahami **jalur beasiswa**, penyusunan esai, dan persiapan wawancara.\n\n- Studi kasus penerima beasiswa\n- Sesi tanya jawab",
    dynamicFormSchema: [],
    publishedAt: "2026-10-20T04:00:00.000Z",
  },
  {
    ...EVENT_WORKSHOP,
    description:
      "Workshop intensif membuat poster kegiatan kampus dengan Figma, dari **grid** sampai ekspor siap cetak.",
    dynamicFormSchema: [
      {
        field: "motivasi",
        label: "Alasan mengikuti",
        type: "textarea",
        required: true,
        options: null,
      },
      {
        field: "perangkat",
        label: "Perangkat yang dipakai",
        type: "dropdown",
        required: false,
        options: ["Laptop pribadi", "Laptop laboratorium"],
      },
    ],
    publishedAt: "2026-10-18T06:30:00.000Z",
  },
  {
    ...EVENT_KEPANITIAAN,
    description:
      "Pendaftaran panitia PKKMB 2027 telah ditutup. Terima kasih atas antusiasme seluruh mahasiswa.",
    dynamicFormSchema: [
      {
        field: "divisi",
        label: "Divisi pilihan",
        type: "dropdown",
        required: true,
        options: ["Acara", "Publikasi", "Logistik"],
      },
    ],
    publishedAt: "2026-10-01T02:15:00.000Z",
  },
];

/** ID pendaftaran contoh untuk MSW (A-15/A-16/A-17/A-18). */
export const MOCK_REGISTRATION_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

/** NIM contoh pada objek `student` A-17. */
export const MOCK_STUDENT_NIM = "2206012345";

/** A-17: `RT-` + 12 heksadesimal pertama UUID pendaftaran. */
export function mockTicketCode(registrationId: string): string {
  return `RT-${registrationId.replace(/-/g, "").slice(0, 12).toUpperCase()}`;
}

export interface TicketDetailFixture extends StudentRegistrationFixture {
  student: { fullName: string; nim: string | null };
  ticket: { code: string | null; available: boolean };
}

/**
 * Membentuk `StudentRegistration` dari detail acara untuk uji kartu P-02.
 * `overrides` dipakai menyiapkan status, catatan keputusan, dan jawaban form.
 */
export function studentRegistrationFixture(
  eventId: string,
  status: RegistrationStatus,
  overrides: Partial<Omit<StudentRegistrationFixture, "event">> = {},
): StudentRegistrationFixture {
  const event = EVENT_DETAILS.find((item) => item.id === eventId);

  if (!event) {
    throw new Error(`Fixture acara ${eventId} tidak ada.`);
  }

  return {
    id: MOCK_REGISTRATION_ID,
    status,
    registrationDate: "2026-10-28T03:00:00.000Z",
    cancelledAt: status === "CANCELLED" ? "2026-10-29T02:00:00.000Z" : null,
    decidedAt: status === "REJECTED" ? "2026-10-29T02:00:00.000Z" : null,
    decisionNote: null,
    dynamicFormResponses: {},
    event,
    ...overrides,
  };
}

/** Tanggal akhir deret A-42 pada contoh kontrak. */
export const DAILY_END_DATE = "2026-10-28";

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function dateSeries(days: number): string[] {
  const end = Date.parse(`${DAILY_END_DATE}T00:00:00.000Z`);

  return Array.from({ length: days }, (_, index) =>
    new Date(end - (days - 1 - index) * DAY_IN_MS).toISOString().slice(0, 10),
  );
}

/**
 * A-42: deret `days` hari kalender WIB tanpa celah dan urut naik. Angka dibuat
 * deterministik agar uji dan pratinjau selalu sama.
 */
export function dailySignupsFor(days: number): DailySignupsFixture {
  const dates = dateSeries(days);
  const series = dates.map((date, index) => ({
    date,
    students: (index * 3 + days) % 7,
    organizers: index % 3,
  }));

  const newStudents = series.reduce((total, point) => total + point.students, 0);
  const newOrganizers = series.reduce(
    (total, point) => total + point.organizers,
    0,
  );

  // Simulasi data periode sebelumnya (sekitar 80% dari periode saat ini)
  const previousNewStudents = Math.round(newStudents * 0.8);
  const previousNewOrganizers = Math.round(newOrganizers * 0.8);

  return {
    range: {
      from: dates[0] ?? DAILY_END_DATE,
      to: DAILY_END_DATE,
      timezone: "Asia/Jakarta",
    },
    series,
    totals: {
      newStudents,
      newOrganizers,
      totalStudents: 1820,
      pendingVerifications: 48,
    },
    previousTotals: {
      newStudents: previousNewStudents,
      newOrganizers: previousNewOrganizers,
    },
  };
}

/**
 * Objek A-25 sampai A-28 (DESIGN_PLAN 3.8.3): `EventDetail` ditambah data
 * pengelolaan. Field draf yang belum diisi bernilai `null` (D-10).
 */
export interface OrganizerEventFixture {
  id: string;
  title: string;
  category: EventCategory | null;
  posterUrl: string | null;
  posterKey: string | null;
  location: string | null;
  description: string | null;
  dynamicFormSchema: DynamicFormField[];
  cancellationReason?: string | null;
  publishedAt: string | null;
  eventDate: string | null;
  registrationDeadline: string | null;
  maxQuota: number | null;
  currentRegistered: number;
  pendingCount: number;
  hasRegistrations: boolean;
  requiresSelection: boolean;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  organizer: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
}

export const MOCK_ORGANIZER_EVENT_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

/**
 * Draf contoh P-13 dengan tanggal jauh di masa depan agar A-28 dapat diuji
 * tanpa bergantung pada jam mesin.
 */
export function organizerEventFixture(
  overrides: Partial<OrganizerEventFixture> = {},
): OrganizerEventFixture {
  return {
    id: MOCK_ORGANIZER_EVENT_ID,
    title: "Open Recruitment Panitia Literasi Digital",
    category: "KEPANITIAAN",
    posterUrl: "/images/posters/kepanitiaan.jpg",
    posterKey: null,
    location: "Gedung Fakultas Sains dan Teknologi, Ruang 301",
    description:
      "Kami membuka **30 posisi** panitia untuk kegiatan literasi digital.",
    dynamicFormSchema: [
      {
        field: "alasan",
        label: "Alasan bergabung",
        type: "textarea",
        required: true,
        options: null,
      },
    ],
    publishedAt: null,
    eventDate: "2027-06-01T02:00:00.000Z",
    registrationDeadline: "2027-05-25T16:59:00.000Z",
    maxQuota: 25,
    currentRegistered: 0,
    pendingCount: 0,
    hasRegistrations: false,
    requiresSelection: true,
    status: "DRAFT",
    displayStatus: "DRAFT",
    organizer: {
      id: ORGANIZER_ACCOUNT.id,
      name: ORGANIZER_ACCOUNT.displayName,
    },
    createdAt: "2026-11-01T02:00:00.000Z",
    updatedAt: "2026-11-01T02:00:00.000Z",
    ...overrides,
  };
}

/** Baris A-24 untuk uji tabel P-12 (tanpa field detail yang tidak dikirim). */
export interface OrganizerEventListItemFixture {
  id: string;
  title: string;
  category: EventCategory | null;
  posterUrl: string | null;
  requiresSelection: boolean;
  eventDate: string | null;
  registrationDeadline: string | null;
  maxQuota: number | null;
  currentRegistered: number;
  pendingCount: number;
  status: EventStatus;
  displayStatus: DisplayEventStatus;
  updatedAt: string;
}

export function organizerEventListItemFixture(
  overrides: Partial<OrganizerEventListItemFixture> = {},
): OrganizerEventListItemFixture {
  return {
    id: MOCK_ORGANIZER_EVENT_ID,
    title: "Open Recruitment Panitia Literasi Digital",
    category: "KEPANITIAAN",
    posterUrl: "/images/posters/kepanitiaan.jpg",
    requiresSelection: true,
    eventDate: "2027-06-01T02:00:00.000Z",
    registrationDeadline: "2027-05-25T16:59:00.000Z",
    maxQuota: 25,
    currentRegistered: 0,
    pendingCount: 0,
    status: "DRAFT",
    displayStatus: "DRAFT",
    updatedAt: "2026-11-01T02:00:00.000Z",
    ...overrides,
  };
}

/** ID pendaftar contoh untuk A-31/A-32/A-33. */
export const MOCK_REGISTRANT_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";

/** Objek `Registrant` A-31 (DESIGN_PLAN 3.8.3). */
export interface RegistrantFixture {
  id: string;
  status: RegistrationStatus;
  registrationDate: string;
  cancelledAt: string | null;
  decidedAt: string | null;
  decisionNote: string | null;
  dynamicFormResponses: Record<string, string | number | boolean | null>;
  student: { fullName: string; email: string; nim: string | null };
}

export function registrantFixture(
  overrides: Partial<RegistrantFixture> = {},
): RegistrantFixture {
  return {
    id: MOCK_REGISTRANT_ID,
    status: "PENDING",
    registrationDate: "2026-11-20T07:20:00.000Z",
    cancelledAt: null,
    decidedAt: null,
    decisionNote: null,
    dynamicFormResponses: {},
    student: {
      fullName: "Ahmad Dahlan",
      email: "ahmad.dahlan@univ.ac.id",
      nim: "2206012345",
    },
    ...overrides,
  };
}

/** Akun Super Admin contoh untuk A-35/A-37; `homePath` menuju P-17. */
export const ADMIN_ACCOUNT: AccountFixture = {
  id: "77777777-7777-4777-8777-777777777777",
  accountType: "ADMIN",
  role: "SUPER_ADMIN",
  email: "admin@ruangtumbuh.id",
  displayName: "Super Admin",
  emailVerified: true,
  verificationState: null,
  homePath: "/",
};

/** Organisasi pada A-38/A-39 menambah domain dan tanggal akun. */
export interface AdminVerificationOrganizationFixture {
  id: string;
  name: string;
  email: string;
  emailDomain: string;
  domainAutoValidated: boolean;
  createdAt: string;
  emailVerifiedAt: string | null;
}

/**
 * Satu baris `organization_verifications` untuk antrean A-38 dan detail A-39.
 * `isOverdue` disimpan sebagai data uji agar banner SLA deterministik.
 */
export interface AdminVerificationFixture {
  id: string;
  status: VerificationSubmissionStatusFixture;
  notes: string | null;
  createdAt: string;
  reviewedAt: string | null;
  isOverdue: boolean;
  reviewedBy: { id: string; fullName: string } | null;
  organization: AdminVerificationOrganizationFixture;
  documents: VerificationDocumentFixture[];
  history: VerificationSubmissionFixture[];
}

export const MOCK_ADMIN_VERIFICATION_ID =
  "88888888-8888-4888-8888-888888888881";
export const MOCK_ADMIN_OVERDUE_VERIFICATION_ID =
  "88888888-8888-4888-8888-888888888882";
export const MOCK_ADMIN_PURGED_VERIFICATION_ID =
  "88888888-8888-4888-8888-888888888884";
export const MOCK_ADMIN_PURGED_DOCUMENT_ID =
  "88888888-8888-4888-8888-888888888894";

function adminDocument(
  id: string,
  originalFilename: string,
  sizeBytes: number,
  overrides: Partial<VerificationDocumentFixture> = {},
): VerificationDocumentFixture {
  return {
    id,
    originalFilename,
    mimeType: "application/pdf",
    sizeBytes,
    createdAt: "2026-12-11T02:15:00.000Z",
    ...overrides,
  };
}

function adminOrganization(
  id: string,
  name: string,
  email: string,
): AdminVerificationOrganizationFixture {
  const emailDomain = email.split("@")[1] ?? "";

  return {
    id,
    name,
    email,
    emailDomain,
    domainAutoValidated: emailDomain.endsWith("ac.id"),
    createdAt: "2026-12-01T02:00:00.000Z",
    emailVerifiedAt: "2026-12-01T02:10:00.000Z",
  };
}

function adminVerificationFixture(
  overrides: Partial<AdminVerificationFixture> &
    Pick<AdminVerificationFixture, "id">,
): AdminVerificationFixture {
  return {
    status: "PENDING",
    notes: null,
    createdAt: "2026-12-11T02:20:00.000Z",
    reviewedAt: null,
    isOverdue: false,
    reviewedBy: null,
    organization: adminOrganization(
      "99999999-9999-4999-8999-999999999901",
      "HIMA Informatika",
      "himatif@univ.ac.id",
    ),
    documents: [
      adminDocument(
        "99999999-9999-4999-8999-999999999911",
        "SK Organisasi Mahasiswa.pdf",
        2516582,
      ),
      adminDocument(
        "99999999-9999-4999-8999-999999999912",
        "Surat Pengantar Pembina.pdf",
        1153433,
      ),
    ],
    history: [],
    ...overrides,
  };
}

/** Delapan pengajuan contoh: 4 menunggu, 2 perlu dokumen, 1 disetujui, 1 ditolak. */
function defaultAdminVerifications(): AdminVerificationFixture[] {
  return [
    adminVerificationFixture({
      id: MOCK_ADMIN_VERIFICATION_ID,
      createdAt: "2026-12-11T02:20:00.000Z",
      documents: [
        adminDocument(
          "99999999-9999-4999-8999-999999999911",
          "SK Organisasi Mahasiswa.pdf",
          2516582,
        ),
        adminDocument(
          "99999999-9999-4999-8999-999999999912",
          "Surat Pengantar Pembina.pdf",
          1153433,
        ),
        adminDocument(
          "99999999-9999-4999-8999-999999999913",
          "Struktur Kepengurusan.pdf",
          870400,
        ),
      ],
      history: [
        {
          id: "99999999-9999-4999-8999-999999999921",
          status: "NEED_MORE_DOCS",
          notes: "Mohon lampirkan surat pengantar pembina terbaru.",
          createdAt: "2026-11-28T03:00:00.000Z",
          reviewedAt: "2026-11-29T04:30:00.000Z",
          documents: [
            adminDocument(
              "99999999-9999-4999-8999-999999999922",
              "SK Organisasi Mahasiswa.pdf",
              2516582,
            ),
          ],
        },
      ],
    }),
    adminVerificationFixture({
      id: MOCK_ADMIN_OVERDUE_VERIFICATION_ID,
      createdAt: "2026-12-03T01:15:00.000Z",
      isOverdue: true,
      organization: adminOrganization(
        "99999999-9999-4999-8999-999999999902",
        "HIMTI UIN Walisongo",
        "himti@walisongo.ac.id",
      ),
      documents: [
        adminDocument(
          "99999999-9999-4999-8999-999999999923",
          "SK HIMTI.pdf",
          1310720,
        ),
      ],
    }),
    adminVerificationFixture({
      id: "88888888-8888-4888-8888-888888888883",
      createdAt: "2026-12-12T06:40:00.000Z",
      organization: adminOrganization(
        "99999999-9999-4999-8999-999999999903",
        "BEM Fakultas Sains dan Teknologi",
        "bem.fst@uin-walisongo.ac.id",
      ),
    }),
    adminVerificationFixture({
      id: MOCK_ADMIN_PURGED_VERIFICATION_ID,
      createdAt: "2026-12-13T07:05:00.000Z",
      organization: adminOrganization(
        "99999999-9999-4999-8999-999999999904",
        "Komunitas Fotografi Kampus",
        "fotografi@univ.ac.id",
      ),
      documents: [
        adminDocument(
          "99999999-9999-4999-8999-999999999913",
          "Struktur Kepengurusan.pdf",
          870400,
        ),
        adminDocument(
          MOCK_ADMIN_PURGED_DOCUMENT_ID,
          "Surat Mandat.pdf",
          640000,
          { purged: true },
        ),
      ],
    }),
    adminVerificationFixture({
      id: "88888888-8888-4888-8888-888888888885",
      status: "NEED_MORE_DOCS",
      notes: "Surat pengantar pembina belum ditandatangani.",
      createdAt: "2026-12-05T02:00:00.000Z",
      reviewedAt: "2026-12-06T03:10:00.000Z",
      reviewedBy: {
        id: ADMIN_ACCOUNT.id,
        fullName: ADMIN_ACCOUNT.displayName,
      },
      organization: adminOrganization(
        "99999999-9999-4999-8999-999999999905",
        "UKM Musik Kampus",
        "musik@univ.ac.id",
      ),
    }),
    adminVerificationFixture({
      id: "88888888-8888-4888-8888-888888888886",
      status: "NEED_MORE_DOCS",
      notes: "Domain email belum terbaca sebagai institusi.",
      createdAt: "2026-12-06T04:30:00.000Z",
      reviewedAt: "2026-12-07T01:20:00.000Z",
      reviewedBy: {
        id: ADMIN_ACCOUNT.id,
        fullName: ADMIN_ACCOUNT.displayName,
      },
      organization: adminOrganization(
        "99999999-9999-4999-8999-999999999906",
        "Klub Bisnis Non-Kampus",
        "bisnisluar@mail.com",
      ),
    }),
    adminVerificationFixture({
      id: "88888888-8888-4888-8888-888888888887",
      status: "APPROVED",
      notes: "Dokumen lengkap dan domain institusi terverifikasi.",
      createdAt: "2026-12-01T03:00:00.000Z",
      reviewedAt: "2026-12-02T04:00:00.000Z",
      reviewedBy: {
        id: ADMIN_ACCOUNT.id,
        fullName: ADMIN_ACCOUNT.displayName,
      },
      organization: adminOrganization(
        "99999999-9999-4999-8999-999999999907",
        "HMJ Ekonomi Syariah UIN Walisongo",
        "hmj.ekonomi@uin-walisongo.ac.id",
      ),
    }),
    adminVerificationFixture({
      id: "88888888-8888-4888-8888-888888888888",
      status: "REJECTED",
      notes: "Dokumen legalitas tidak dapat diverifikasi.",
      createdAt: "2026-12-02T05:00:00.000Z",
      reviewedAt: "2026-12-03T06:00:00.000Z",
      reviewedBy: {
        id: ADMIN_ACCOUNT.id,
        fullName: ADMIN_ACCOUNT.displayName,
      },
      organization: adminOrganization(
        "99999999-9999-4999-8999-999999999908",
        "Komunitas E-Sport Kampus",
        "esport@univ.ac.id",
      ),
    }),
  ];
}

const ADMIN_VERIFICATIONS = defaultAdminVerifications();

/** A-38..A-41: state tiruan; `afterEach` memanggil `resetMockAdminVerifications`. */
let adminVerifications: AdminVerificationFixture[] = cloneAdminVerifications();

function cloneAdminVerifications(): AdminVerificationFixture[] {
  return JSON.parse(
    JSON.stringify(ADMIN_VERIFICATIONS),
  ) as AdminVerificationFixture[];
}

export function resetMockAdminVerifications(): void {
  adminVerifications = cloneAdminVerifications();
}

/** Mengosongkan antrean agar uji paginasi/kosong menentukan datanya sendiri. */
export function clearMockAdminVerifications(): void {
  adminVerifications = [];
}

export function listMockAdminVerifications(): AdminVerificationFixture[] {
  return adminVerifications;
}

/** Mengganti pengajuan ber-ID sama atau menambah yang baru (data uji khusus). */
export function seedMockAdminVerification(
  fixture: AdminVerificationFixture,
): void {
  const index = adminVerifications.findIndex((item) => item.id === fixture.id);

  if (index >= 0) {
    adminVerifications[index] = fixture;
  } else {
    adminVerifications.push(fixture);
  }
}

/** Membuat pengajuan contoh (ID wajib) untuk uji paginasi/status lain. */
export function createMockAdminVerification(
  overrides: Partial<AdminVerificationFixture> &
    Pick<AdminVerificationFixture, "id">,
): AdminVerificationFixture {
  return adminVerificationFixture(overrides);
}
