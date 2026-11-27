/**
 * Komponen JSON Schema untuk spesifikasi OpenAPI (W3-17).
 *
 * Ditulis manual, bukan dibangkitkan dari Zod, karena `zod-to-json-schema`
 * tidak ada di dependensi. Setiap objek mengikuti DESIGN_PLAN 3.8.3 dan
 * presenter yang benar-benar dipakai API; kolom internal seperti
 * `password_hash`, `document_key`, dan `deleted_at` tidak boleh masuk.
 */

export type JsonSchema = Record<string, unknown>;

const uuid: JsonSchema = { type: "string", format: "uuid" };
const dateTime: JsonSchema = { type: "string", format: "date-time" };
const nullableString: JsonSchema = { type: ["string", "null"] };
const nullableDateTime: JsonSchema = {
  type: ["string", "null"],
  format: "date-time",
};

/** Kebijakan 3.8.1: 8-128, minimal satu huruf besar, angka, dan karakter khusus. */
const passwordPolicy: JsonSchema = {
  type: "string",
  minLength: 8,
  maxLength: 128,
  pattern: "^(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9]).{8,128}$",
  description:
    "8-128 karakter, minimal satu huruf besar, satu angka, dan satu karakter khusus.",
};

const passwordInput: JsonSchema = {
  type: "string",
  minLength: 1,
  maxLength: 128,
};

const eventCategory: JsonSchema = {
  type: ["string", "null"],
  enum: ["SEMINAR", "WORKSHOP", "KEPANITIAAN", "LAINNYA", null],
};
const eventStatus: JsonSchema = {
  type: "string",
  enum: ["DRAFT", "PUBLISHED", "CANCELLED"],
};
const displayEventStatus: JsonSchema = {
  type: "string",
  enum: [
    "DRAFT",
    "OPEN",
    "QUOTA_FULL",
    "REGISTRATION_CLOSED",
    "ENDED",
    "CANCELLED",
  ],
};
const registrationStatus: JsonSchema = {
  type: "string",
  enum: ["PENDING", "REGISTERED", "REJECTED", "ATTENDED", "CANCELLED"],
};
const verificationStatus: JsonSchema = {
  type: "string",
  enum: ["PENDING", "APPROVED", "REJECTED", "NEED_MORE_DOCS"],
};
const displayVerificationState: JsonSchema = {
  type: "string",
  enum: ["NOT_SUBMITTED", "PENDING", "NEED_MORE_DOCS", "REJECTED", "APPROVED"],
};

export function ref(name: string): JsonSchema {
  return { $ref: `#/components/schemas/${name}` };
}

function nullableRef(name: string): JsonSchema {
  return { anyOf: [ref(name), { type: "null" }] };
}

function arrayOf(name: string): JsonSchema {
  return { type: "array", items: ref(name) };
}

/** Amplop sukses standar DESIGN_PLAN 3.8.1. */
export function envelope(data: JsonSchema, meta?: JsonSchema): JsonSchema {
  return {
    type: "object",
    required: meta ? ["data", "meta"] : ["data"],
    properties: {
      data,
      ...(meta ? { meta } : {}),
    },
  };
}

function objectSchema(
  properties: Record<string, JsonSchema>,
  required?: string[],
): JsonSchema {
  return {
    type: "object",
    properties,
    ...(required ? { required } : {}),
  };
}

function strictObjectSchema(
  properties: Record<string, JsonSchema>,
  required: string[],
): JsonSchema {
  return {
    ...objectSchema(properties, required),
    additionalProperties: false,
  };
}

const dynamicFormResponses: JsonSchema = {
  type: "object",
  additionalProperties: {
    type: ["string", "number", "boolean", "null"],
  },
};

const countsRegistration: JsonSchema = objectSchema(
  {
    all: { type: "integer", minimum: 0 },
    PENDING: { type: "integer", minimum: 0 },
    REGISTERED: { type: "integer", minimum: 0 },
    REJECTED: { type: "integer", minimum: 0 },
    CANCELLED: { type: "integer", minimum: 0 },
  },
  ["all", "PENDING", "REGISTERED", "REJECTED", "CANCELLED"],
);

const countsOrganizerEvent: JsonSchema = objectSchema(
  {
    all: { type: "integer", minimum: 0 },
    draft: { type: "integer", minimum: 0 },
    open: { type: "integer", minimum: 0 },
    closed: { type: "integer", minimum: 0 },
    ended: { type: "integer", minimum: 0 },
    cancelled: { type: "integer", minimum: 0 },
  },
  ["all", "draft", "open", "closed", "ended", "cancelled"],
);

const countsAdminVerification: JsonSchema = objectSchema(
  {
    PENDING: { type: "integer", minimum: 0 },
    NEED_MORE_DOCS: { type: "integer", minimum: 0 },
    APPROVED: { type: "integer", minimum: 0 },
    REJECTED: { type: "integer", minimum: 0 },
  },
  ["PENDING", "NEED_MORE_DOCS", "APPROVED", "REJECTED"],
);

const paginationProperties: Record<string, JsonSchema> = {
  page: { type: "integer", minimum: 1 },
  pageSize: { type: "integer", minimum: 1 },
  totalItems: { type: "integer", minimum: 0 },
  totalPages: { type: "integer", minimum: 0 },
};
const paginationRequired = ["page", "pageSize", "totalItems", "totalPages"];

/** Komponen `components.schemas` pada dokumen OpenAPI. */
export const openApiSchemas: Record<string, JsonSchema> = {
  ErrorDetail: objectSchema(
    {
      field: { type: "string" },
      code: { type: "string" },
      message: { type: "string" },
    },
    ["field", "code", "message"],
  ),

  Error: objectSchema(
    {
      error: objectSchema(
        {
          code: { type: "string" },
          message: { type: "string" },
          details: { type: "array", items: ref("ErrorDetail") },
          requestId: { type: "string" },
        },
        ["code", "message", "requestId"],
      ),
    },
    ["error"],
  ),

  PaginationMeta: objectSchema(paginationProperties, paginationRequired),

  Account: objectSchema(
    {
      id: uuid,
      accountType: {
        type: "string",
        enum: ["STUDENT", "ORGANIZER", "ADMIN"],
      },
      role: {
        type: "string",
        enum: ["STUDENT", "ORGANIZER", "SUPER_ADMIN"],
      },
      email: { type: "string", format: "email" },
      displayName: { type: "string" },
      emailVerified: { type: "boolean" },
      verificationState: {
        anyOf: [displayVerificationState, { type: "null" }],
      },
      homePath: { type: "string" },
    },
    [
      "id",
      "accountType",
      "role",
      "email",
      "displayName",
      "emailVerified",
      "verificationState",
      "homePath",
    ],
  ),

  DynamicFormField: objectSchema(
    {
      field: {
        type: "string",
        pattern: "^[a-z][a-z0-9_]{0,39}$",
      },
      label: { type: "string", minLength: 1, maxLength: 120 },
      type: {
        type: "string",
        enum: ["text", "textarea", "number", "dropdown", "checkbox"],
      },
      required: { type: "boolean" },
      options: {
        anyOf: [
          {
            type: "array",
            minItems: 2,
            maxItems: 20,
            items: { type: "string", minLength: 1, maxLength: 80 },
          },
          { type: "null" },
        ],
      },
    },
    ["field", "label", "type", "required", "options"],
  ),

  OrganizerSummary: objectSchema(
    {
      id: uuid,
      name: { type: "string" },
    },
    ["id", "name"],
  ),

  EventSummary: objectSchema(
    {
      id: uuid,
      title: { type: "string" },
      category: eventCategory,
      posterUrl: nullableString,
      location: nullableString,
      eventDate: nullableDateTime,
      registrationDeadline: nullableDateTime,
      maxQuota: { type: ["integer", "null"], minimum: 1 },
      currentRegistered: { type: "integer", minimum: 0 },
      requiresSelection: { type: "boolean" },
      status: eventStatus,
      displayStatus: displayEventStatus,
      organizer: ref("OrganizerSummary"),
    },
    [
      "id",
      "title",
      "category",
      "posterUrl",
      "location",
      "eventDate",
      "registrationDeadline",
      "maxQuota",
      "currentRegistered",
      "requiresSelection",
      "status",
      "displayStatus",
      "organizer",
    ],
  ),

  EventDetail: {
    allOf: [
      ref("EventSummary"),
      objectSchema(
        {
          description: nullableString,
          dynamicFormSchema: arrayOf("DynamicFormField"),
          cancellationReason: nullableString,
          publishedAt: nullableDateTime,
        },
        ["description", "dynamicFormSchema", "publishedAt"],
      ),
    ],
  },

  StudentRegistrationEvent: {
    allOf: [
      ref("EventSummary"),
      objectSchema({ cancellationReason: nullableString }),
    ],
  },

  StudentRegistration: objectSchema(
    {
      id: uuid,
      status: registrationStatus,
      registrationDate: dateTime,
      cancelledAt: nullableDateTime,
      decidedAt: nullableDateTime,
      decisionNote: nullableString,
      dynamicFormResponses,
      event: ref("StudentRegistrationEvent"),
    },
    [
      "id",
      "status",
      "registrationDate",
      "cancelledAt",
      "decidedAt",
      "decisionNote",
      "dynamicFormResponses",
      "event",
    ],
  ),

  StudentProfile: objectSchema(
    {
      id: uuid,
      email: { type: "string", format: "email" },
      fullName: { type: "string" },
      nim: nullableString,
      emailVerifiedAt: nullableDateTime,
      createdAt: dateTime,
    },
    ["id", "email", "fullName", "nim", "emailVerifiedAt", "createdAt"],
  ),

  Ticket: objectSchema(
    {
      code: nullableString,
      available: { type: "boolean" },
    },
    ["code", "available"],
  ),

  StudentRegistrationDetail: {
    allOf: [
      ref("StudentRegistration"),
      objectSchema(
        {
          student: ref("StudentProfile"),
          ticket: ref("Ticket"),
        },
        ["student", "ticket"],
      ),
    ],
  },

  Registrant: objectSchema(
    {
      id: uuid,
      status: registrationStatus,
      registrationDate: dateTime,
      cancelledAt: nullableDateTime,
      decidedAt: nullableDateTime,
      decisionNote: nullableString,
      dynamicFormResponses,
      student: objectSchema(
        {
          fullName: { type: "string" },
          email: { type: "string", format: "email" },
          nim: nullableString,
        },
        ["fullName", "email", "nim"],
      ),
    },
    [
      "id",
      "status",
      "registrationDate",
      "cancelledAt",
      "decidedAt",
      "decisionNote",
      "dynamicFormResponses",
      "student",
    ],
  ),

  OrganizerEventListItem: objectSchema(
    {
      id: uuid,
      title: { type: "string" },
      category: eventCategory,
      posterUrl: nullableString,
      requiresSelection: { type: "boolean" },
      eventDate: nullableDateTime,
      registrationDeadline: nullableDateTime,
      maxQuota: { type: ["integer", "null"], minimum: 1 },
      currentRegistered: { type: "integer", minimum: 0 },
      pendingCount: { type: "integer", minimum: 0 },
      status: eventStatus,
      displayStatus: displayEventStatus,
      updatedAt: dateTime,
    },
    [
      "id",
      "title",
      "category",
      "posterUrl",
      "requiresSelection",
      "eventDate",
      "registrationDeadline",
      "maxQuota",
      "currentRegistered",
      "pendingCount",
      "status",
      "displayStatus",
      "updatedAt",
    ],
  ),

  OrganizerEvent: {
    allOf: [
      ref("EventDetail"),
      objectSchema(
        {
          posterKey: nullableString,
          pendingCount: { type: "integer", minimum: 0 },
          hasRegistrations: { type: "boolean" },
          createdAt: dateTime,
          updatedAt: dateTime,
        },
        [
          "posterKey",
          "pendingCount",
          "hasRegistrations",
          "createdAt",
          "updatedAt",
        ],
      ),
    ],
  },

  OrganizerProfile: objectSchema(
    {
      id: uuid,
      name: { type: "string" },
      email: { type: "string", format: "email" },
      createdAt: dateTime,
      emailVerifiedAt: nullableDateTime,
      verificationState: displayVerificationState,
      approvedAt: nullableDateTime,
    },
    [
      "id",
      "name",
      "email",
      "createdAt",
      "emailVerifiedAt",
      "verificationState",
      "approvedAt",
    ],
  ),

  VerificationDocument: objectSchema(
    {
      id: uuid,
      originalFilename: { type: "string" },
      mimeType: { type: "string" },
      sizeBytes: { type: "integer", minimum: 1 },
      createdAt: dateTime,
      purged: { type: "boolean" },
    },
    ["id", "originalFilename", "mimeType", "sizeBytes", "createdAt", "purged"],
  ),

  VerificationSubmission: objectSchema(
    {
      id: uuid,
      status: verificationStatus,
      notes: nullableString,
      createdAt: dateTime,
      reviewedAt: nullableDateTime,
      documents: arrayOf("VerificationDocument"),
    },
    ["id", "status", "notes", "createdAt", "reviewedAt", "documents"],
  ),

  OrganizerVerification: objectSchema(
    {
      verificationState: displayVerificationState,
      emailVerified: { type: "boolean" },
      canSubmit: { type: "boolean" },
      current: nullableRef("VerificationSubmission"),
      history: arrayOf("VerificationSubmission"),
      limits: objectSchema(
        {
          maxFiles: { type: "integer", minimum: 1 },
          maxFileSizeBytes: { type: "integer", minimum: 1 },
          allowedMimeTypes: {
            type: "array",
            items: { type: "string" },
          },
        },
        ["maxFiles", "maxFileSizeBytes", "allowedMimeTypes"],
      ),
    },
    [
      "verificationState",
      "emailVerified",
      "canSubmit",
      "current",
      "history",
      "limits",
    ],
  ),

  OrganizerDashboard: objectSchema(
    {
      counts: objectSchema(
        {
          totalEvents: { type: "integer", minimum: 0 },
          openEvents: { type: "integer", minimum: 0 },
          totalRegistered: { type: "integer", minimum: 0 },
          pendingSelection: { type: "integer", minimum: 0 },
        },
        ["totalEvents", "openEvents", "totalRegistered", "pendingSelection"],
      ),
      recentEvents: arrayOf("OrganizerEventListItem"),
    },
    ["counts", "recentEvents"],
  ),

  StudentRegistrationCounts: countsRegistration,

  StudentRegistrationListMeta: {
    allOf: [
      objectSchema(paginationProperties, paginationRequired),
      objectSchema({ counts: countsRegistration }, ["counts"]),
    ],
  },

  OrganizerEventListMeta: {
    allOf: [
      objectSchema(paginationProperties, paginationRequired),
      objectSchema({ counts: countsOrganizerEvent }, ["counts"]),
    ],
  },

  RegistrantEventSummary: objectSchema(
    {
      id: uuid,
      title: { type: "string" },
      requiresSelection: { type: "boolean" },
      maxQuota: { type: ["integer", "null"], minimum: 1 },
      currentRegistered: { type: "integer", minimum: 0 },
      status: eventStatus,
      displayStatus: displayEventStatus,
      dynamicFormSchema: arrayOf("DynamicFormField"),
    },
    [
      "id",
      "title",
      "requiresSelection",
      "maxQuota",
      "currentRegistered",
      "status",
      "displayStatus",
      "dynamicFormSchema",
    ],
  ),

  RegistrantListMeta: {
    allOf: [
      objectSchema(paginationProperties, paginationRequired),
      objectSchema(
        {
          counts: countsRegistration,
          event: ref("RegistrantEventSummary"),
        },
        ["counts", "event"],
      ),
    ],
  },

  AdminVerificationQueueItem: objectSchema(
    {
      id: uuid,
      status: verificationStatus,
      createdAt: dateTime,
      reviewedAt: nullableDateTime,
      documentCount: { type: "integer", minimum: 0 },
      isOverdue: { type: "boolean" },
      organization: objectSchema(
        {
          id: uuid,
          name: { type: "string" },
          email: { type: "string", format: "email" },
        },
        ["id", "name", "email"],
      ),
    },
    [
      "id",
      "status",
      "createdAt",
      "reviewedAt",
      "documentCount",
      "isOverdue",
      "organization",
    ],
  ),

  AdminVerificationQueueMeta: {
    allOf: [
      objectSchema(paginationProperties, paginationRequired),
      objectSchema(
        {
          counts: countsAdminVerification,
          overdueCount: { type: "integer", minimum: 0 },
        },
        ["counts", "overdueCount"],
      ),
    ],
  },

  AdminVerificationDetail: {
    allOf: [
      ref("VerificationSubmission"),
      objectSchema(
        {
          reviewedBy: {
            anyOf: [
              objectSchema(
                {
                  id: uuid,
                  fullName: { type: "string" },
                },
                ["id", "fullName"],
              ),
              { type: "null" },
            ],
          },
          organization: objectSchema(
            {
              id: uuid,
              name: { type: "string" },
              email: { type: "string", format: "email" },
              emailDomain: { type: "string" },
              domainAutoValidated: { type: "boolean" },
              createdAt: dateTime,
              emailVerifiedAt: nullableDateTime,
            },
            [
              "id",
              "name",
              "email",
              "emailDomain",
              "domainAutoValidated",
              "createdAt",
              "emailVerifiedAt",
            ],
          ),
          history: arrayOf("VerificationSubmission"),
        },
        ["reviewedBy", "organization", "history"],
      ),
    ],
  },

  PreviewUrl: objectSchema(
    {
      url: { type: "string", format: "uri" },
      expiresAt: dateTime,
      mimeType: { type: "string" },
      originalFilename: { type: "string" },
    },
    ["url", "expiresAt", "mimeType", "originalFilename"],
  ),

  SignupResult: objectSchema(
    {
      email: { type: "string", format: "email" },
      accountType: { type: "string", enum: ["STUDENT", "ORGANIZER"] },
      emailVerificationSent: { type: "boolean" },
    },
    ["email", "accountType", "emailVerificationSent"],
  ),

  VerifyEmailResult: objectSchema(
    {
      accountType: { type: "string", enum: ["STUDENT", "ORGANIZER"] },
      verified: { type: "boolean" },
    },
    ["accountType", "verified"],
  ),

  MessageResult: objectSchema({ message: { type: "string" } }, ["message"]),

  LoginResult: objectSchema({ account: ref("Account") }, ["account"]),

  ResetPasswordResult: objectSchema({ reset: { type: "boolean" } }, ["reset"]),

  ChangePasswordResult: objectSchema({ changed: { type: "boolean" } }, [
    "changed",
  ]),

  EventCancellationResult: objectSchema(
    {
      event: ref("OrganizerEvent"),
      notifiedCount: { type: "integer", minimum: 0 },
    },
    ["event", "notifiedCount"],
  ),

  PresignUploadResult: objectSchema(
    {
      objectKey: { type: "string" },
      uploadUrl: { type: "string", format: "uri" },
      method: { type: "string", enum: ["PUT"] },
      headers: {
        type: "object",
        additionalProperties: { type: "string" },
      },
      expiresAt: dateTime,
    },
    ["objectKey", "uploadUrl", "method", "headers", "expiresAt"],
  ),

  HealthResult: objectSchema({ status: { type: "string", enum: ["ok"] } }, [
    "status",
  ]),

  DailySignups: objectSchema(
    {
      range: objectSchema(
        {
          from: { type: "string", format: "date" },
          to: { type: "string", format: "date" },
          timezone: { type: "string", enum: ["Asia/Jakarta"] },
        },
        ["from", "to", "timezone"],
      ),
      series: {
        type: "array",
        items: objectSchema(
          {
            date: { type: "string", format: "date" },
            students: { type: "integer", minimum: 0 },
            organizers: { type: "integer", minimum: 0 },
          },
          ["date", "students", "organizers"],
        ),
      },
      totals: objectSchema(
        {
          newStudents: { type: "integer", minimum: 0 },
          newOrganizers: { type: "integer", minimum: 0 },
          totalStudents: { type: "integer", minimum: 0 },
          pendingVerifications: { type: "integer", minimum: 0 },
        },
        [
          "newStudents",
          "newOrganizers",
          "totalStudents",
          "pendingVerifications",
        ],
      ),
    },
    ["range", "series", "totals"],
  ),

  // ---------------------------------------------------------------------
  // Request bodies
  // ---------------------------------------------------------------------

  SignupStudentRequest: strictObjectSchema(
    {
      fullName: { type: "string", minLength: 1, maxLength: 255 },
      email: { type: "string", format: "email", maxLength: 255 },
      nim: {
        type: ["string", "null"],
        minLength: 1,
        maxLength: 50,
      },
      password: passwordPolicy,
    },
    ["fullName", "email", "password"],
  ),

  SignupOrganizerRequest: strictObjectSchema(
    {
      name: { type: "string", minLength: 1, maxLength: 255 },
      email: { type: "string", format: "email", maxLength: 255 },
      password: passwordPolicy,
    },
    ["name", "email", "password"],
  ),

  VerifyEmailRequest: strictObjectSchema(
    { token: { type: "string", minLength: 1, maxLength: 512 } },
    ["token"],
  ),

  EmailRequest: strictObjectSchema(
    { email: { type: "string", format: "email", maxLength: 255 } },
    ["email"],
  ),

  LoginRequest: strictObjectSchema(
    {
      email: { type: "string", format: "email", maxLength: 255 },
      password: passwordInput,
    },
    ["email", "password"],
  ),

  ResetPasswordRequest: strictObjectSchema(
    {
      token: { type: "string", minLength: 1, maxLength: 512 },
      newPassword: passwordPolicy,
    },
    ["token", "newPassword"],
  ),

  ChangePasswordRequest: strictObjectSchema(
    {
      currentPassword: passwordInput,
      newPassword: passwordPolicy,
    },
    ["currentPassword", "newPassword"],
  ),

  UpdateStudentProfileRequest: strictObjectSchema(
    {
      fullName: { type: "string", minLength: 1, maxLength: 255 },
      nim: { type: ["string", "null"], maxLength: 50 },
    },
    [],
  ),

  CreateRegistrationRequest: strictObjectSchema({ dynamicFormResponses }, []),

  CreateOrganizerEventRequest: strictObjectSchema(
    {
      title: { type: "string", minLength: 1, maxLength: 255 },
      category: {
        type: ["string", "null"],
        enum: ["SEMINAR", "WORKSHOP", "KEPANITIAAN", "LAINNYA", null],
      },
      location: { type: ["string", "null"], maxLength: 255 },
      description: { type: ["string", "null"], maxLength: 10000 },
      posterKey: nullableString,
      eventDate: nullableDateTime,
      registrationDeadline: nullableDateTime,
      maxQuota: {
        type: ["integer", "null"],
        minimum: 1,
        maximum: 100000,
      },
      requiresSelection: { type: "boolean", default: false },
      dynamicFormSchema: {
        type: "array",
        maxItems: 10,
        items: ref("DynamicFormField"),
      },
    },
    ["title"],
  ),

  UpdateOrganizerEventRequest: strictObjectSchema(
    {
      title: { type: "string", minLength: 1, maxLength: 255 },
      category: {
        type: ["string", "null"],
        enum: ["SEMINAR", "WORKSHOP", "KEPANITIAAN", "LAINNYA", null],
      },
      location: { type: ["string", "null"], maxLength: 255 },
      description: { type: ["string", "null"], maxLength: 10000 },
      posterKey: nullableString,
      eventDate: nullableDateTime,
      registrationDeadline: nullableDateTime,
      maxQuota: {
        type: ["integer", "null"],
        minimum: 1,
        maximum: 100000,
      },
      requiresSelection: { type: "boolean" },
      dynamicFormSchema: {
        type: "array",
        maxItems: 10,
        items: ref("DynamicFormField"),
      },
    },
    [],
  ),

  CancelEventRequest: strictObjectSchema(
    { reason: { type: "string", minLength: 1, maxLength: 1000 } },
    ["reason"],
  ),

  RejectRegistrantRequest: strictObjectSchema(
    { note: { type: ["string", "null"], maxLength: 1000 } },
    [],
  ),

  PresignUploadRequest: strictObjectSchema(
    {
      purpose: {
        type: "string",
        enum: ["POSTER", "VERIFICATION_DOCUMENT"],
      },
      filename: { type: "string", minLength: 1, maxLength: 255 },
      mimeType: { type: "string", minLength: 1 },
      sizeBytes: { type: "integer", minimum: 1 },
    },
    ["purpose", "filename", "mimeType", "sizeBytes"],
  ),

  SubmitVerificationRequest: strictObjectSchema(
    {
      documents: {
        type: "array",
        minItems: 1,
        maxItems: 5,
        items: strictObjectSchema(
          {
            objectKey: { type: "string", minLength: 1 },
            originalFilename: { type: "string", minLength: 1 },
            mimeType: { type: "string", minLength: 1 },
            sizeBytes: { type: "integer", minimum: 1 },
          },
          ["objectKey", "originalFilename", "mimeType", "sizeBytes"],
        ),
      },
    },
    ["documents"],
  ),

  VerificationDecisionRequest: strictObjectSchema(
    {
      decision: {
        type: "string",
        enum: ["APPROVED", "REJECTED", "NEED_MORE_DOCS"],
      },
      notes: { type: ["string", "null"], maxLength: 2000 },
    },
    ["decision"],
  ),
};
