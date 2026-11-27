import { envelope, ref, type JsonSchema } from "./openapi.schemas.js";

/**
 * Manifest 43 endpoint kontrak DESIGN_PLAN 3.8.4/3.8.5. Manifest ini menjadi
 * satu-satunya sumber operasi OpenAPI; path, status, dan kode galat tidak
 * boleh menyimpang dari kontrak.
 */

export type HttpMethod = "get" | "post" | "patch" | "delete";

export type AccessLevel =
  | "public"
  | "publicAdminHost"
  | "student"
  | "studentVerified"
  | "organizer"
  | "organizerVerified"
  | "admin";

export interface ParameterDoc {
  name: string;
  in: "path" | "query";
  required: boolean;
  schema: JsonSchema;
  description?: string;
}

export interface SuccessDoc {
  status: number;
  description: string;
  schema?: JsonSchema;
  content?: Record<string, JsonSchema>;
  headers?: Record<string, JsonSchema>;
}

export interface EndpointDoc {
  id: string;
  method: HttpMethod;
  path: string;
  summary: string;
  description?: string;
  tags: string[];
  access: AccessLevel;
  /** Label tampilan bila kontrak butuh nuansa di luar `AccessLevel`. */
  accessLabel?: string;
  features: string[];
  pages: string[];
  request?: JsonSchema;
  requestRequired?: boolean;
  query?: ParameterDoc[];
  params?: ParameterDoc[];
  success: SuccessDoc;
  errors?: string[];
  planned?: boolean;
}

const uuid: JsonSchema = { type: "string", format: "uuid" };

function pathParam(name: string, description: string): ParameterDoc {
  return {
    name,
    in: "path",
    required: true,
    schema: uuid,
    description,
  };
}

function query(
  name: string,
  schema: JsonSchema,
  description: string,
  required = false,
): ParameterDoc {
  return { name, in: "query", required, schema, description };
}

const pageQuery = query(
  "page",
  { type: "integer", minimum: 1, default: 1 },
  "Halaman yang diminta (mulai 1).",
);
const registrationPageSizeQuery = query(
  "pageSize",
  { type: "integer", minimum: 1, maximum: 50, default: 20 },
  "Jumlah baris per halaman (maks 50).",
);
const catalogPageSizeQuery = query(
  "pageSize",
  { type: "integer", minimum: 1, maximum: 24, default: 12 },
  "Jumlah baris per halaman (maks 24).",
);

const statusFilter = (description: string): ParameterDoc =>
  query(
    "status",
    {
      type: "string",
      enum: ["PENDING", "REGISTERED", "REJECTED", "CANCELLED"],
    },
    description,
  );

const json = (schema: JsonSchema): Record<string, JsonSchema> => ({
  "application/json": { schema },
});

export const openApiManifest: EndpointDoc[] = [
  // ---------------------------------------------------------------------
  // Auth dan akun
  // ---------------------------------------------------------------------
  {
    id: "A-01",
    method: "post",
    path: "/auth/signup/student",
    summary: "Daftar akun mahasiswa",
    description:
      "Membuat akun mahasiswa dan mengantrekan email verifikasi. Tidak membuat sesi. Email yang sudah dipakai di salah satu tabel akun dijawab `409 EMAIL_TAKEN`.",
    tags: ["Auth"],
    access: "public",
    features: ["F-01", "F-03"],
    pages: ["P-03"],
    request: ref("SignupStudentRequest"),
    success: {
      status: 201,
      description: "Akun mahasiswa dibuat dan email verifikasi diantrekan.",
      schema: envelope(ref("SignupResult")),
    },
    errors: ["EMAIL_TAKEN"],
  },
  {
    id: "A-02",
    method: "post",
    path: "/auth/signup/organizer",
    summary: "Daftar akun penyelenggara",
    description:
      "Membuat organisasi dengan status `PENDING`. Domain email gratis ditolak lewat detail `EMAIL_DOMAIN_NOT_ALLOWED`; domain lain lolos ke verifikasi dokumen manual.",
    tags: ["Auth"],
    access: "public",
    features: ["F-02", "F-03"],
    pages: ["P-03"],
    request: ref("SignupOrganizerRequest"),
    success: {
      status: 201,
      description: "Akun penyelenggara dibuat dan email verifikasi diantrekan.",
      schema: envelope(ref("SignupResult")),
    },
    errors: ["EMAIL_TAKEN", "VALIDATION_FAILED"],
  },
  {
    id: "A-03",
    method: "post",
    path: "/auth/verify-email",
    summary: "Verifikasi email dengan token",
    description:
      "Token acak 32 byte berlaku 24 jam dan sekali pakai. Verifikasi akun yang sudah terverifikasi tetap dijawab `200` bila token sah. Tidak membuat sesi.",
    tags: ["Auth"],
    access: "public",
    features: ["F-03"],
    pages: ["P-05"],
    request: ref("VerifyEmailRequest"),
    success: {
      status: 200,
      description: "Email berhasil diverifikasi.",
      schema: envelope(ref("VerifyEmailResult")),
    },
    errors: ["TOKEN_INVALID_OR_EXPIRED"],
  },
  {
    id: "A-04",
    method: "post",
    path: "/auth/resend-verification",
    summary: "Kirim ulang tautan verifikasi email",
    description:
      "Respons identik untuk email tidak terdaftar, sudah terverifikasi, atau terdaftar. Email hanya dikirim bila akun ada dan belum terverifikasi. Jeda 60 detik per email.",
    tags: ["Auth"],
    access: "public",
    features: ["F-03"],
    pages: ["P-05"],
    request: ref("EmailRequest"),
    success: {
      status: 202,
      description: "Permintaan diterima; pesan netral dikembalikan.",
      schema: envelope(ref("MessageResult")),
    },
  },
  {
    id: "A-05",
    method: "post",
    path: "/auth/login",
    summary: "Masuk akun mahasiswa atau penyelenggara",
    description:
      "Memeriksa hanya tabel `students` dan `organizations`. Cookie `__Host-rt_session` dipasang saat berhasil. Login diizinkan walau email belum terverifikasi atau organisasi belum `APPROVED`.",
    tags: ["Auth"],
    access: "public",
    features: ["F-04"],
    pages: ["P-04"],
    request: ref("LoginRequest"),
    success: {
      status: 200,
      description: "Login berhasil dan cookie sesi dipasang.",
      schema: envelope(ref("LoginResult")),
    },
    errors: ["INVALID_CREDENTIALS", "RATE_LIMITED"],
  },
  {
    id: "A-06",
    method: "post",
    path: "/auth/logout",
    summary: "Keluar dari sesi publik",
    description:
      "Menghapus cookie sesi. Idempotent: tanpa cookie pun dijawab `204`. JWT stateless; pencabutan sesi lain terjadi lewat `password_changed_at`. Kontrak 3.8.4 menulis akses S/O, tetapi implementasi (RP-15) memakai `@Public()` agar sesi yang sudah berakhir tetap dapat keluar.",
    tags: ["Auth"],
    access: "public",
    accessLabel: "Publik (idempoten; kontrak: S/O)",
    features: ["F-04"],
    pages: ["P-10", "P-20"],
    success: {
      status: 204,
      description: "Sesi diakhiri; tidak ada isi respons.",
    },
  },
  {
    id: "A-07",
    method: "get",
    path: "/auth/me",
    summary: "Akun yang sedang masuk",
    description:
      "Dipakai header, route guard, dan banner verifikasi. Status verifikasi penyelenggara dibaca dari database, bukan dari JWT.",
    tags: ["Auth"],
    access: "student",
    features: ["F-04", "F-19"],
    pages: ["Semua halaman terproteksi"],
    success: {
      status: 200,
      description: "Akun pemanggil.",
      schema: envelope(ref("Account")),
    },
  },
  {
    id: "A-08",
    method: "post",
    path: "/auth/forgot-password",
    summary: "Minta tautan atur ulang kata sandi",
    description:
      "Respons dan waktu respons sama untuk email terdaftar atau tidak. Hanya `students` dan `organizations`; email admin diperlakukan sebagai tidak terdaftar. Token berlaku 1 jam.",
    tags: ["Auth"],
    access: "public",
    features: ["F-05"],
    pages: ["P-06"],
    request: ref("EmailRequest"),
    success: {
      status: 202,
      description: "Permintaan diterima; pesan netral dikembalikan.",
      schema: envelope(ref("MessageResult")),
    },
  },
  {
    id: "A-09",
    method: "post",
    path: "/auth/reset-password",
    summary: "Atur ulang kata sandi dengan token",
    description:
      "Mengubah `password_hash`, mengisi `password_changed_at`, dan menandai token terpakai dalam satu transaksi. Semua sesi lama berhenti berlaku; tidak membuat sesi baru.",
    tags: ["Auth"],
    access: "public",
    features: ["F-05"],
    pages: ["P-07"],
    request: ref("ResetPasswordRequest"),
    success: {
      status: 200,
      description: "Kata sandi berhasil diatur ulang.",
      schema: envelope(ref("ResetPasswordResult")),
    },
    errors: ["TOKEN_INVALID_OR_EXPIRED", "VALIDATION_FAILED"],
  },
  {
    id: "A-10",
    method: "post",
    path: "/auth/change-password",
    summary: "Ubah kata sandi dari dalam sesi",
    description:
      "Kata sandi baru tidak boleh sama dengan yang lama. Sesi lain berhenti berlaku; sesi saat ini mendapat cookie baru. Laju 5 per 10 menit per akun.",
    tags: ["Auth"],
    access: "student",
    features: ["F-05"],
    pages: ["P-10", "P-20"],
    request: ref("ChangePasswordRequest"),
    success: {
      status: 200,
      description: "Kata sandi berubah dan cookie sesi diperbarui.",
      schema: envelope(ref("ChangePasswordResult")),
    },
    errors: ["VALIDATION_FAILED"],
  },

  // ---------------------------------------------------------------------
  // Katalog dan detail
  // ---------------------------------------------------------------------
  {
    id: "A-11",
    method: "get",
    path: "/events",
    summary: "Katalog acara publik",
    description:
      "Hanya acara `PUBLISHED`, belum dihapus, dan `registration_deadline > now()`. Urut `published_at DESC, id DESC`. Mendukung `ETag` dan cache Redis 15 detik.",
    tags: ["Katalog"],
    access: "public",
    features: ["F-12"],
    pages: ["P-01"],
    query: [pageQuery, catalogPageSizeQuery],
    success: {
      status: 200,
      description: "Daftar acara beserta meta paginasi.",
      schema: envelope(
        { type: "array", items: ref("EventSummary") },
        ref("PaginationMeta"),
      ),
      headers: {
        ETag: { schema: { type: "string" } },
      },
    },
  },
  {
    id: "A-12",
    method: "get",
    path: "/events/{eventId}",
    summary: "Detail acara publik",
    description:
      "Terlihat untuk `PUBLISHED` (termasuk yang sudah ditutup atau selesai) dan `CANCELLED` (memuat `cancellationReason`). `DRAFT`, acara terhapus, dan ID tidak dikenal dijawab `404`.",
    tags: ["Katalog"],
    access: "public",
    features: ["F-12", "F-10"],
    pages: ["P-02"],
    params: [pathParam("eventId", "ID acara.")],
    success: {
      status: 200,
      description: "Detail acara.",
      schema: envelope(ref("EventDetail")),
    },
    errors: ["NOT_FOUND"],
  },

  // ---------------------------------------------------------------------
  // Mahasiswa
  // ---------------------------------------------------------------------
  {
    id: "A-13",
    method: "get",
    path: "/student/profile",
    summary: "Profil mahasiswa",
    tags: ["Mahasiswa"],
    access: "student",
    features: ["F-16"],
    pages: ["P-10"],
    success: {
      status: 200,
      description: "Profil mahasiswa pemanggil.",
      schema: envelope(ref("StudentProfile")),
    },
  },
  {
    id: "A-14",
    method: "patch",
    path: "/student/profile",
    summary: "Perbarui profil mahasiswa",
    description:
      "Hanya `fullName` dan `nim`. `nim: null` atau string kosong menghapus NIM. `email` tidak dapat diubah dan ditolak sebagai `unrecognized_key`.",
    tags: ["Mahasiswa"],
    access: "student",
    features: ["F-16"],
    pages: ["P-10"],
    request: ref("UpdateStudentProfileRequest"),
    success: {
      status: 200,
      description: "Profil setelah diperbarui.",
      schema: envelope(ref("StudentProfile")),
    },
    errors: ["VALIDATION_FAILED"],
  },

  // ---------------------------------------------------------------------
  // Pendaftaran mahasiswa
  // ---------------------------------------------------------------------
  {
    id: "A-15",
    method: "post",
    path: "/events/{eventId}/registrations",
    summary: "Daftar ke acara",
    description:
      "Memerlukan email terverifikasi. Urutan evaluasi galat: `EMAIL_NOT_VERIFIED`, acara (`404`, `EVENT_CANCELLED`, `REGISTRATION_CLOSED`), pendaftaran yang ada (`ALREADY_REGISTERED`, `REGISTRATION_REJECTED`), `QUOTA_FULL`, lalu validasi form. Pendaftaran `CANCELLED` dipulihkan pada baris yang sama.",
    tags: ["Pendaftaran"],
    access: "studentVerified",
    features: ["F-13", "F-14", "F-10"],
    pages: ["P-02", "P-08"],
    params: [pathParam("eventId", "ID acara.")],
    request: ref("CreateRegistrationRequest"),
    requestRequired: false,
    success: {
      status: 201,
      description: "Pendaftaran dibuat atau dipulihkan.",
      schema: envelope(ref("StudentRegistration")),
    },
    errors: [
      "EMAIL_NOT_VERIFIED",
      "NOT_FOUND",
      "EVENT_CANCELLED",
      "REGISTRATION_CLOSED",
      "QUOTA_FULL",
      "ALREADY_REGISTERED",
      "REGISTRATION_REJECTED",
      "VALIDATION_FAILED",
    ],
  },
  {
    id: "A-16",
    method: "get",
    path: "/student/registrations",
    summary: "Riwayat pendaftaran mahasiswa",
    description:
      "Hanya milik pemanggil. `status=REGISTERED` mencakup `ATTENDED`. Acara yang dibatalkan tetap muncul dengan `event.status = CANCELLED`.",
    tags: ["Pendaftaran"],
    access: "student",
    features: ["F-15", "F-14"],
    pages: ["P-08", "P-02"],
    query: [
      statusFilter("Filter status pendaftaran; kosong berarti semua."),
      query("eventId", uuid, "Batasi ke satu acara (dipakai P-02)."),
      pageQuery,
      registrationPageSizeQuery,
    ],
    success: {
      status: 200,
      description: "Daftar pendaftaran beserta hitungan per status.",
      schema: envelope(
        { type: "array", items: ref("StudentRegistration") },
        ref("StudentRegistrationListMeta"),
      ),
    },
  },
  {
    id: "A-17",
    method: "get",
    path: "/student/registrations/{registrationId}",
    summary: "Detail pendaftaran dan tiket",
    description:
      "`ticket` selalu ada. `available = true` hanya untuk `REGISTERED`/`ATTENDED` pada acara bukan `CANCELLED`; selain itu `code = null`. Pendaftaran milik mahasiswa lain dijawab `404`.",
    tags: ["Pendaftaran"],
    access: "student",
    features: ["F-15"],
    pages: ["P-09"],
    params: [pathParam("registrationId", "ID pendaftaran.")],
    success: {
      status: 200,
      description: "Detail pendaftaran, data mahasiswa, dan tiket.",
      schema: envelope(ref("StudentRegistrationDetail")),
    },
    errors: ["NOT_FOUND"],
  },
  {
    id: "A-18",
    method: "post",
    path: "/student/registrations/{registrationId}/cancel",
    summary: "Batalkan pendaftaran",
    description:
      "Hanya dari `PENDING` atau `REGISTERED`, dan hanya bila acara `PUBLISHED` serta belum `ENDED`. Dari `REGISTERED`, `current_registered` dikurangi satu. Email konfirmasi diantrekan setelah commit.",
    tags: ["Pendaftaran"],
    access: "student",
    features: ["F-14"],
    pages: ["P-08", "P-02"],
    params: [pathParam("registrationId", "ID pendaftaran.")],
    success: {
      status: 200,
      description: "Pendaftaran berstatus `CANCELLED`.",
      schema: envelope(ref("StudentRegistration")),
    },
    errors: ["NOT_FOUND", "REGISTRATION_NOT_CANCELLABLE"],
  },

  // ---------------------------------------------------------------------
  // Penyelenggara: profil, verifikasi, unggah
  // ---------------------------------------------------------------------
  {
    id: "A-19",
    method: "get",
    path: "/organizer/profile",
    summary: "Profil penyelenggara",
    description:
      "Terbuka untuk penyelenggara status apa pun (D-20). `approvedAt` = `reviewed_at` pengajuan `APPROVED` terakhir atau `null`.",
    tags: ["Penyelenggara"],
    access: "organizer",
    features: ["F-22"],
    pages: ["P-20"],
    success: {
      status: 200,
      description: "Profil penyelenggara pemanggil.",
      schema: envelope(ref("OrganizerProfile")),
    },
  },
  {
    id: "A-20",
    method: "get",
    path: "/organizer/verification",
    summary: "Ringkasan verifikasi organisasi",
    description:
      "`current` adalah pengajuan terbaru atau `null`; `history` memuat pengajuan sebelumnya. `canSubmit` benar bila email terverifikasi dan status `NOT_SUBMITTED`/`NEED_MORE_DOCS`. Tidak memuat URL atau kunci berkas.",
    tags: ["Penyelenggara"],
    access: "organizer",
    features: ["F-06"],
    pages: ["P-11"],
    success: {
      status: 200,
      description: "Status verifikasi, pengajuan, riwayat, dan batas unggah.",
      schema: envelope(ref("OrganizerVerification")),
    },
  },
  {
    id: "A-21",
    method: "post",
    path: "/organizer/verification",
    summary: "Ajukan verifikasi organisasi",
    description:
      "1 sampai 5 berkas hasil A-22 dengan `purpose=VERIFICATION_DOCUMENT`. `objectKey` wajib berawalan `legal-documents/<organizationId>/` dan belum pernah dipakai. Server memeriksa objek lewat `HEAD`. Pada `NEED_MORE_DOCS`, pengajuan baru dibuat dan baris lama tetap sebagai riwayat.",
    tags: ["Penyelenggara"],
    access: "organizer",
    accessLabel: "O (email terverifikasi)",
    features: ["F-06"],
    pages: ["P-11"],
    request: ref("SubmitVerificationRequest"),
    success: {
      status: 201,
      description: "Pengajuan verifikasi berstatus `PENDING`.",
      schema: envelope(ref("VerificationSubmission")),
    },
    errors: [
      "EMAIL_NOT_VERIFIED",
      "VERIFICATION_ALREADY_PENDING",
      "VERIFICATION_NOT_RESUBMITTABLE",
      "VALIDATION_FAILED",
    ],
  },
  {
    id: "A-22",
    method: "post",
    path: "/organizer/uploads/presign",
    summary: "Buat presigned URL unggah",
    description:
      "`VERIFICATION_DOCUMENT` memerlukan email terverifikasi; `POSTER` memerlukan organisasi `APPROVED`. `Content-Type` dan `Content-Length` ikut ditandatangani; URL berlaku 5 menit. Satu panggilan untuk satu berkas.",
    tags: ["Penyelenggara"],
    access: "organizer",
    accessLabel: "O (VERIFICATION_DOCUMENT: email terverifikasi; POSTER: O✓)",
    features: ["F-06", "F-08"],
    pages: ["P-11", "P-13"],
    request: ref("PresignUploadRequest"),
    success: {
      status: 200,
      description: "URL unggah dan header yang harus dipakai.",
      schema: envelope(ref("PresignUploadResult")),
    },
    errors: [
      "EMAIL_NOT_VERIFIED",
      "ORGANIZER_NOT_APPROVED",
      "VALIDATION_FAILED",
    ],
  },

  // ---------------------------------------------------------------------
  // Penyelenggara: dasbor dan acara
  // ---------------------------------------------------------------------
  {
    id: "A-23",
    method: "get",
    path: "/organizer/dashboard",
    summary: "Dasbor penyelenggara",
    description:
      "`totalEvents` menghitung acara tidak terhapus semua status; `openEvents` acara `OPEN`/`QUOTA_FULL`; `totalRegistered` jumlah `current_registered`; `pendingSelection` pendaftaran `PENDING` pada acara `PUBLISHED` yang belum `ENDED`; `recentEvents` lima acara terbaru.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-22"],
    pages: ["P-19"],
    success: {
      status: 200,
      description: "Hitungan dasbor dan acara terbaru.",
      schema: envelope(ref("OrganizerDashboard")),
    },
  },
  {
    id: "A-24",
    method: "get",
    path: "/organizer/events",
    summary: "Daftar acara penyelenggara",
    description:
      "Hanya acara milik pemanggil dan `deleted_at IS NULL`. Urut `updated_at DESC`.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-08"],
    pages: ["P-12"],
    query: [
      query(
        "tab",
        {
          type: "string",
          enum: ["draft", "open", "closed", "ended", "cancelled"],
        },
        "Tab status tampilan; kosong berarti semua.",
      ),
      pageQuery,
      registrationPageSizeQuery,
    ],
    success: {
      status: 200,
      description: "Daftar acara beserta hitungan per tab.",
      schema: envelope(
        { type: "array", items: ref("OrganizerEventListItem") },
        ref("OrganizerEventListMeta"),
      ),
    },
  },
  {
    id: "A-25",
    method: "post",
    path: "/organizer/events",
    summary: "Buat draf acara",
    description:
      "Hanya `title` wajib; field lain boleh menyusul lewat A-27 (D-10). `posterKey` harus berawalan `posters/<organizationId>/` dan objeknya ada. Deskripsi adalah Markdown tanpa HTML mentah.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-08", "F-10"],
    pages: ["P-13"],
    request: ref("CreateOrganizerEventRequest"),
    success: {
      status: 201,
      description: "Draf acara dibuat dengan `status = DRAFT`.",
      schema: envelope(ref("OrganizerEvent")),
    },
    errors: ["VALIDATION_FAILED"],
  },
  {
    id: "A-26",
    method: "get",
    path: "/organizer/events/{eventId}",
    summary: "Detail acara milik penyelenggara",
    description: "Acara milik penyelenggara lain atau tidak ada dijawab `404`.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-08"],
    pages: ["P-13", "P-14"],
    params: [pathParam("eventId", "ID acara.")],
    success: {
      status: 200,
      description: "Detail acara penyelenggara.",
      schema: envelope(ref("OrganizerEvent")),
    },
    errors: ["NOT_FOUND"],
  },
  {
    id: "A-27",
    method: "patch",
    path: "/organizer/events/{eventId}",
    summary: "Perbarui acara",
    description:
      "JSON merge; hanya field yang dikirim berubah. Pada `DRAFT`, `null` mengosongkan field opsional. Pada `PUBLISHED` yang belum `ENDED`, `requiresSelection` terkunci (`FIELD_LOCKED`), `maxQuota` tidak boleh di bawah `currentRegistered` (`QUOTA_BELOW_REGISTERED`), dan `dynamicFormSchema` terkunci bila sudah ada pendaftaran (`FORM_LOCKED`).",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-08", "F-10"],
    pages: ["P-13"],
    params: [pathParam("eventId", "ID acara.")],
    request: ref("UpdateOrganizerEventRequest"),
    success: {
      status: 200,
      description: "Acara setelah diperbarui.",
      schema: envelope(ref("OrganizerEvent")),
    },
    errors: [
      "NOT_FOUND",
      "EVENT_NOT_EDITABLE",
      "FIELD_LOCKED",
      "FORM_LOCKED",
      "QUOTA_BELOW_REGISTERED",
      "VALIDATION_FAILED",
    ],
  },
  {
    id: "A-28",
    method: "post",
    path: "/organizer/events/{eventId}/publish",
    summary: "Terbitkan acara",
    description:
      "Hanya dari `DRAFT`. Field wajib yang kosong dilaporkan lewat `details[].code = EVENT_INCOMPLETE`. `publishedAt` diisi `now()`.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-08"],
    pages: ["P-13", "P-12"],
    params: [pathParam("eventId", "ID acara.")],
    success: {
      status: 200,
      description: "Acara berstatus `PUBLISHED`.",
      schema: envelope(ref("OrganizerEvent")),
    },
    errors: ["NOT_FOUND", "EVENT_NOT_EDITABLE", "VALIDATION_FAILED"],
  },
  {
    id: "A-29",
    method: "post",
    path: "/organizer/events/{eventId}/cancel",
    summary: "Batalkan acara",
    description:
      "Hanya acara `PUBLISHED` yang belum `ENDED`. Baris pendaftaran dan `current_registered` tidak diubah. Satu email per pendaftar `PENDING`/`REGISTERED` diantrekan setelah commit; `notifiedCount` adalah jumlah email yang diantrekan.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-09"],
    pages: ["P-12"],
    params: [pathParam("eventId", "ID acara.")],
    request: ref("CancelEventRequest"),
    success: {
      status: 200,
      description:
        "Acara dibatalkan beserta jumlah pendaftar yang diberi tahu.",
      schema: envelope(ref("EventCancellationResult")),
    },
    errors: ["NOT_FOUND", "EVENT_NOT_EDITABLE", "VALIDATION_FAILED"],
  },
  {
    id: "A-30",
    method: "delete",
    path: "/organizer/events/{eventId}",
    summary: "Hapus draf acara",
    description:
      "Soft delete hanya untuk `DRAFT`. Acara `PUBLISHED` atau `CANCELLED` dijawab `409 EVENT_NOT_DELETABLE`.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-08"],
    pages: ["P-12"],
    params: [pathParam("eventId", "ID acara.")],
    success: {
      status: 204,
      description: "Draf dihapus; tidak ada isi respons.",
    },
    errors: ["NOT_FOUND", "EVENT_NOT_DELETABLE"],
  },

  // ---------------------------------------------------------------------
  // Penyelenggara: pendaftar dan seleksi
  // ---------------------------------------------------------------------
  {
    id: "A-31",
    method: "get",
    path: "/organizer/events/{eventId}/registrations",
    summary: "Daftar pendaftar acara",
    description:
      "Acara bukan milik pemanggil dijawab `404`. Bila `status` kosong atau `PENDING`, baris `PENDING` diurutkan lebih dulu; selebihnya `registration_date DESC`. `meta.event.dynamicFormSchema` dipakai untuk label jawaban.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-11", "F-21"],
    pages: ["P-14"],
    params: [pathParam("eventId", "ID acara.")],
    query: [
      statusFilter("Filter status pendaftar; kosong berarti semua."),
      pageQuery,
      registrationPageSizeQuery,
    ],
    success: {
      status: 200,
      description: "Daftar pendaftar beserta hitungan dan ringkasan acara.",
      schema: envelope(
        { type: "array", items: ref("Registrant") },
        ref("RegistrantListMeta"),
      ),
    },
    errors: ["NOT_FOUND"],
  },
  {
    id: "A-32",
    method: "post",
    path: "/organizer/events/{eventId}/registrations/{registrationId}/accept",
    summary: "Terima pendaftar",
    description:
      "Acara harus `requires_selection = true`, `PUBLISHED`, belum `ENDED`; pendaftaran harus `PENDING`; kuota harus tersedia. Boleh dilakukan setelah `registration_deadline`. Email diterima diantrekan setelah commit.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-21"],
    pages: ["P-14"],
    params: [
      pathParam("eventId", "ID acara."),
      pathParam("registrationId", "ID pendaftaran."),
    ],
    success: {
      status: 200,
      description: "Pendaftar berstatus `REGISTERED`.",
      schema: envelope(ref("Registrant")),
    },
    errors: [
      "NOT_FOUND",
      "SELECTION_NOT_ENABLED",
      "REGISTRATION_NOT_PENDING",
      "QUOTA_FULL",
      "EVENT_CANCELLED",
      "EVENT_ENDED",
    ],
  },
  {
    id: "A-33",
    method: "post",
    path: "/organizer/events/{eventId}/registrations/{registrationId}/reject",
    summary: "Tolak pendaftar",
    description:
      "`PENDING` menjadi `REJECTED` dan bersifat final; kuota tidak berubah. Email penolakan memuat catatan bila ada.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-21"],
    pages: ["P-14"],
    params: [
      pathParam("eventId", "ID acara."),
      pathParam("registrationId", "ID pendaftaran."),
    ],
    request: ref("RejectRegistrantRequest"),
    requestRequired: false,
    success: {
      status: 200,
      description: "Pendaftar berstatus `REJECTED`.",
      schema: envelope(ref("Registrant")),
    },
    errors: [
      "NOT_FOUND",
      "SELECTION_NOT_ENABLED",
      "REGISTRATION_NOT_PENDING",
      "EVENT_CANCELLED",
      "EVENT_ENDED",
      "VALIDATION_FAILED",
    ],
  },
  {
    id: "A-34",
    method: "get",
    path: "/organizer/events/{eventId}/registrations/export",
    summary: "Ekspor pendaftar",
    description:
      "Mengembalikan isi berkas (bukan JSON) secara streaming. CSV memakai BOM UTF-8; sel yang diawali `=`, `+`, `-`, `@`, tab, atau CR diberi awalan `'` untuk mencegah formula injection.",
    tags: ["Penyelenggara"],
    access: "organizerVerified",
    features: ["F-11"],
    pages: ["P-14"],
    params: [pathParam("eventId", "ID acara.")],
    query: [
      query(
        "format",
        { type: "string", enum: ["csv", "xlsx"] },
        "Format berkas ekspor (wajib).",
        true,
      ),
      statusFilter("Filter status pendaftar; kosong berarti semua."),
    ],
    success: {
      status: 200,
      description: "Berkas CSV atau XLSX.",
      content: {
        "text/csv": { type: "string", format: "binary" },
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
          type: "string",
          format: "binary",
        },
      },
      headers: {
        "Content-Disposition": { schema: { type: "string" } },
        "Cache-Control": { schema: { type: "string", enum: ["no-store"] } },
      },
    },
    errors: ["NOT_FOUND", "VALIDATION_FAILED"],
  },

  // ---------------------------------------------------------------------
  // Super Admin (host admin)
  // ---------------------------------------------------------------------
  {
    id: "A-35",
    method: "post",
    path: "/admin/auth/login",
    summary: "Masuk Super Admin",
    description:
      "Hanya host admin dan hanya tabel `admins`. Cookie `__Host-rt_admin` berlaku 8 jam. Tidak ada endpoint daftar, lupa, atau reset kata sandi admin.",
    tags: ["Admin"],
    access: "publicAdminHost",
    features: ["F-20"],
    pages: ["P-18"],
    request: ref("LoginRequest"),
    success: {
      status: 200,
      description: "Login admin berhasil dan cookie sesi admin dipasang.",
      schema: envelope(ref("LoginResult")),
    },
    errors: ["INVALID_CREDENTIALS", "RATE_LIMITED"],
  },
  {
    id: "A-36",
    method: "post",
    path: "/admin/auth/logout",
    summary: "Keluar dari sesi admin",
    description:
      "Menghapus cookie `__Host-rt_admin`. Idempotent: tanpa cookie pun dijawab `204`. Kontrak 3.8.4 menulis akses A, tetapi implementasi (RP-15, temuan 24) memakai `@Public()` agar sesi yang sudah berakhir tetap dapat keluar.",
    tags: ["Admin"],
    access: "publicAdminHost",
    accessLabel: "Publik (host admin, idempoten; kontrak: A)",
    features: ["F-20"],
    pages: ["Semua halaman admin"],
    success: {
      status: 204,
      description: "Sesi admin diakhiri; tidak ada isi respons.",
    },
  },
  {
    id: "A-37",
    method: "get",
    path: "/admin/auth/me",
    summary: "Akun admin yang sedang masuk",
    tags: ["Admin"],
    access: "admin",
    features: ["F-20"],
    pages: ["Semua halaman admin"],
    success: {
      status: 200,
      description: "Akun admin pemanggil.",
      schema: envelope(ref("Account")),
    },
  },
  {
    id: "A-38",
    method: "get",
    path: "/admin/verifications",
    summary: "Antrean verifikasi organisasi",
    description:
      "Satuan daftar adalah pengajuan. `PENDING` diurutkan `created_at ASC`; status lain `reviewed_at DESC`. `isOverdue` = `PENDING` lebih dari 2 hari kerja (Senin-Jumat WIB) dan `overdueCount` memberi data banner P-15.",
    tags: ["Admin"],
    access: "admin",
    features: ["F-07"],
    pages: ["P-15"],
    query: [
      query(
        "status",
        {
          type: "string",
          enum: ["PENDING", "NEED_MORE_DOCS", "APPROVED", "REJECTED"],
          default: "PENDING",
        },
        "Status pengajuan yang ditampilkan.",
      ),
      pageQuery,
      registrationPageSizeQuery,
    ],
    success: {
      status: 200,
      description: "Daftar pengajuan beserta hitungan dan jumlah terlambat.",
      schema: envelope(
        { type: "array", items: ref("AdminVerificationQueueItem") },
        ref("AdminVerificationQueueMeta"),
      ),
    },
  },
  {
    id: "A-39",
    method: "get",
    path: "/admin/verifications/{verificationId}",
    summary: "Detail pengajuan verifikasi",
    description:
      "Memuat organisasi, peninjau, dan riwayat pengajuan lain milik organisasi yang sama. Tidak memuat URL atau kunci berkas.",
    tags: ["Admin"],
    access: "admin",
    features: ["F-07"],
    pages: ["P-16"],
    params: [pathParam("verificationId", "ID pengajuan verifikasi.")],
    success: {
      status: 200,
      description: "Detail pengajuan verifikasi.",
      schema: envelope(ref("AdminVerificationDetail")),
    },
    errors: ["NOT_FOUND"],
  },
  {
    id: "A-40",
    method: "post",
    path: "/admin/verifications/{verificationId}/documents/{documentId}/preview-url",
    summary: "Buat URL pratinjau dokumen",
    description:
      "Presigned GET berlaku 120 detik dengan `response-content-disposition=inline`. `documentId` harus milik `verificationId`. Setiap penerbitan dicatat di log keamanan.",
    tags: ["Admin"],
    access: "admin",
    features: ["F-07"],
    pages: ["P-16"],
    params: [
      pathParam("verificationId", "ID pengajuan verifikasi."),
      pathParam("documentId", "ID dokumen verifikasi."),
    ],
    success: {
      status: 200,
      description: "URL pratinjau dan metadata dokumen.",
      schema: envelope(ref("PreviewUrl")),
    },
    errors: ["NOT_FOUND"],
  },
  {
    id: "A-41",
    method: "post",
    path: "/admin/verifications/{verificationId}/decision",
    summary: "Putuskan pengajuan verifikasi",
    description:
      "`notes` wajib untuk `REJECTED` dan `NEED_MORE_DOCS`. Transaksi mengunci baris pengajuan, memastikan masih `PENDING`, lalu memperbarui status, catatan, peninjau, dan `organizations.verification_status`. Email hasil diantrekan setelah commit.",
    tags: ["Admin"],
    access: "admin",
    features: ["F-07", "F-17"],
    pages: ["P-16"],
    params: [pathParam("verificationId", "ID pengajuan verifikasi.")],
    request: ref("VerificationDecisionRequest"),
    success: {
      status: 200,
      description: "Detail pengajuan dengan status terbaru.",
      schema: envelope(ref("AdminVerificationDetail")),
    },
    errors: ["NOT_FOUND", "VERIFICATION_ALREADY_DECIDED", "VALIDATION_FAILED"],
  },
  {
    id: "A-42",
    method: "get",
    path: "/admin/analytics/daily-signups",
    summary: "Analitik pendaftaran harian",
    description:
      "Agregasi per hari kalender WIB (D-19), `series` lengkap tanpa celah dan urut naik. Sumber: `students.created_at` dan `organizations.created_at`. `totalStudents` tidak menghitung akun `deleted_at`; `pendingVerifications` adalah jumlah pengajuan `PENDING`. Hasil di-cache 60 detik.",
    tags: ["Admin"],
    access: "admin",
    features: ["F-18"],
    pages: ["P-17"],
    query: [
      query(
        "days",
        { type: "integer", enum: [7, 30, 90], default: 30 },
        "Rentang hari ke belakang.",
      ),
    ],
    success: {
      status: 200,
      description: "Rentang, deret harian, dan total analitik.",
      schema: envelope(ref("DailySignups")),
    },
  },

  // ---------------------------------------------------------------------
  // Operasional
  // ---------------------------------------------------------------------
  {
    id: "A-43",
    method: "get",
    path: "/health",
    summary: "Pemeriksaan kesehatan layanan",
    description:
      "Tersedia di host publik dan host admin. Memeriksa DB dan Redis ringan; bila salah satu gagal dijawab `503 SERVICE_UNAVAILABLE`. Tidak membocorkan versi atau detail.",
    tags: ["Operasional"],
    access: "public",
    features: [],
    pages: [],
    success: {
      status: 200,
      description: "Layanan sehat.",
      schema: envelope(ref("HealthResult")),
    },
    errors: ["SERVICE_UNAVAILABLE"],
  },
];

/** Label akses yang ditampilkan pada ekstensi `x-access`. */
export const ACCESS_LABEL: Record<AccessLevel, string> = {
  public: "Publik",
  publicAdminHost: "Publik (host admin)",
  student: "S (mahasiswa login)",
  studentVerified: "S✓ (mahasiswa dengan email terverifikasi)",
  organizer: "O (penyelenggara login)",
  organizerVerified: "O✓ (penyelenggara APPROVED)",
  admin: "A (Super Admin, host admin)",
};

export { json as jsonContent };
