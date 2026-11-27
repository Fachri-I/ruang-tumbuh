import {
  ACCESS_LABEL,
  openApiManifest,
  type AccessLevel,
  type EndpointDoc,
} from "./openapi.manifest.js";
import { openApiSchemas, ref, type JsonSchema } from "./openapi.schemas.js";

/**
 * Membangun dokumen OpenAPI 3.1 dari manifest kontrak. Dokumen deterministik
 * (tanpa timestamp) agar hasil generate dapat dibandingkan di review.
 */

/** Pemetaan kode galat DESIGN_PLAN 3.8.2 ke status HTTP. */
export const ERROR_STATUS: Readonly<Record<string, number>> = {
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  INVALID_CREDENTIALS: 401,
  TOKEN_INVALID_OR_EXPIRED: 400,
  FORBIDDEN: 403,
  EMAIL_NOT_VERIFIED: 403,
  ORGANIZER_NOT_APPROVED: 403,
  NOT_FOUND: 404,
  EMAIL_TAKEN: 409,
  ALREADY_REGISTERED: 409,
  REGISTRATION_REJECTED: 409,
  REGISTRATION_CLOSED: 409,
  QUOTA_FULL: 409,
  EVENT_CANCELLED: 409,
  EVENT_ENDED: 409,
  EVENT_NOT_EDITABLE: 409,
  EVENT_NOT_DELETABLE: 409,
  FIELD_LOCKED: 409,
  FORM_LOCKED: 409,
  QUOTA_BELOW_REGISTERED: 409,
  SELECTION_NOT_ENABLED: 409,
  REGISTRATION_NOT_PENDING: 409,
  REGISTRATION_NOT_CANCELLABLE: 409,
  VERIFICATION_ALREADY_PENDING: 409,
  VERIFICATION_NOT_RESUBMITTABLE: 409,
  VERIFICATION_ALREADY_DECIDED: 409,
  VALIDATION_FAILED: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
};

const PROTECTED_ACCESS: readonly AccessLevel[] = [
  "student",
  "studentVerified",
  "organizer",
  "organizerVerified",
  "admin",
];

const COMMON_ERRORS_PROTECTED = [
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "VALIDATION_FAILED",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
];

const COMMON_ERRORS_PUBLIC = [
  "BAD_REQUEST",
  "VALIDATION_FAILED",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
];

function securityFor(access: AccessLevel): Array<Record<string, string[]>> {
  if (access === "admin") {
    return [{ adminCookieAuth: [] }];
  }

  if (PROTECTED_ACCESS.includes(access)) {
    return [{ cookieAuth: [] }];
  }

  return [];
}

function commonErrorsFor(endpoint: EndpointDoc): string[] {
  const protectedRoute = PROTECTED_ACCESS.includes(endpoint.access);

  if (endpoint.success.status === 204) {
    return protectedRoute
      ? ["UNAUTHENTICATED", "FORBIDDEN", "INTERNAL_ERROR"]
      : [];
  }

  return protectedRoute
    ? [...COMMON_ERRORS_PROTECTED]
    : [...COMMON_ERRORS_PUBLIC];
}

function accessSpecificErrors(endpoint: EndpointDoc): string[] {
  if (endpoint.access === "studentVerified") {
    return ["EMAIL_NOT_VERIFIED"];
  }

  if (endpoint.access === "organizerVerified") {
    return ["ORGANIZER_NOT_APPROVED"];
  }

  return [];
}

function unique(values: string[]): string[] {
  return [...new Set(values)];
}

function errorResponses(endpoint: EndpointDoc): Record<string, JsonSchema> {
  const codes = unique([
    ...commonErrorsFor(endpoint),
    ...accessSpecificErrors(endpoint),
    ...(endpoint.errors ?? []),
  ]);

  const byStatus = new Map<number, string[]>();

  for (const code of codes) {
    const status = ERROR_STATUS[code];
    if (!status) {
      throw new Error(`Kode galat ${code} tidak ada di kontrak 3.8.2.`);
    }

    const existing = byStatus.get(status) ?? [];
    existing.push(code);
    byStatus.set(status, existing);
  }

  const responses: Record<string, JsonSchema> = {};

  for (const [status, statusCodes] of byStatus) {
    responses[String(status)] = {
      description: `Galat: ${statusCodes.join(", ")}.`,
      content: {
        "application/json": { schema: ref("Error") },
      },
      "x-error-codes": statusCodes,
    };
  }

  return responses;
}

function successResponse(endpoint: EndpointDoc): JsonSchema {
  const { success } = endpoint;

  if (success.status === 204) {
    return { description: success.description };
  }

  const content = success.content
    ? success.content
    : success.schema
      ? { "application/json": { schema: success.schema } }
      : undefined;

  const response: JsonSchema = {
    description: success.description,
    ...(content ? { content } : {}),
  };

  if (success.headers) {
    response.headers = Object.fromEntries(
      Object.entries(success.headers).map(([name, headerSchema]) => [
        name,
        {
          description: `Header ${name}.`,
          schema: headerSchema,
        },
      ]),
    );
  }

  return response;
}

function parametersFor(endpoint: EndpointDoc): JsonSchema[] {
  return [...(endpoint.params ?? []), ...(endpoint.query ?? [])].map(
    (parameter) => ({
      name: parameter.name,
      in: parameter.in,
      required: parameter.required,
      ...(parameter.description ? { description: parameter.description } : {}),
      schema: parameter.schema,
    }),
  );
}

function operationFor(endpoint: EndpointDoc): JsonSchema {
  const parameters = parametersFor(endpoint);

  return {
    operationId: endpoint.id,
    summary: endpoint.summary,
    ...(endpoint.description ? { description: endpoint.description } : {}),
    tags: endpoint.tags,
    security: securityFor(endpoint.access),
    ...(parameters.length > 0 ? { parameters } : {}),
    ...(endpoint.request
      ? {
          requestBody: {
            required: endpoint.requestRequired ?? true,
            content: {
              "application/json": { schema: endpoint.request },
            },
          },
        }
      : {}),
    responses: {
      [String(endpoint.success.status)]: successResponse(endpoint),
      ...errorResponses(endpoint),
    },
    "x-access": endpoint.accessLabel ?? ACCESS_LABEL[endpoint.access],
    "x-features": endpoint.features,
    "x-pages": endpoint.pages,
    ...(endpoint.planned ? { "x-status": "planned" } : {}),
  };
}

export interface OpenApiDocument {
  openapi: string;
  info: Record<string, unknown>;
  servers: Array<Record<string, unknown>>;
  tags: Array<Record<string, unknown>>;
  paths: Record<string, Record<string, JsonSchema>>;
  components: {
    schemas: Record<string, JsonSchema>;
    securitySchemes: Record<string, JsonSchema>;
  };
  "x-contract": Record<string, unknown>;
}

export function buildOpenApiDocument(): OpenApiDocument {
  const paths: Record<string, Record<string, JsonSchema>> = {};

  for (const endpoint of openApiManifest) {
    if (!endpoint.path.startsWith("/")) {
      throw new Error(`Path ${endpoint.id} harus diawali "/".`);
    }

    paths[endpoint.path] = {
      ...(paths[endpoint.path] ?? {}),
      [endpoint.method]: operationFor(endpoint),
    };
  }

  return {
    openapi: "3.1.0",
    info: {
      title: "Ruang Tumbuh API",
      version: "1.0.0",
      summary:
        "Kontrak HTTP platform Ruang Tumbuh untuk mahasiswa, penyelenggara, dan Super Admin.",
      description:
        "Dibangun dari Shared Contract `docs/DESIGN_PLAN_ruang-tumbuh.md` Bagian 3.8. " +
        "Semua respons sukses memakai amplop `{ data }` atau `{ data, meta }`; galat memakai " +
        "`{ error: { code, message, details?, requestId } }`. Base URL `/api/v1`. " +
        "Dokumentasi ini hanya aktif di development/staging (S-35) dan dilindungi sesi Super Admin.",
    },
    servers: [
      {
        url: "/api/v1",
        description: "Base URL kontrak (DESIGN_PLAN 3.8.1).",
      },
    ],
    tags: [
      {
        name: "Auth",
        description: "Pendaftaran, verifikasi email, sesi, dan kata sandi.",
      },
      { name: "Katalog", description: "Katalog dan detail acara publik." },
      { name: "Mahasiswa", description: "Profil mahasiswa." },
      {
        name: "Pendaftaran",
        description: "Pendaftaran acara, riwayat, tiket, dan pembatalan.",
      },
      {
        name: "Penyelenggara",
        description:
          "Profil, verifikasi, unggah, acara, pendaftar, dan ekspor.",
      },
      {
        name: "Admin",
        description:
          "Sesi Super Admin, antrean verifikasi, keputusan, dan analitik.",
      },
      { name: "Operasional", description: "Pemeriksaan kesehatan layanan." },
    ],
    paths,
    components: {
      schemas: openApiSchemas,
      securitySchemes: {
        cookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "__Host-rt_session",
          description:
            "Sesi mahasiswa/penyelenggara. Di development lokal nama cookie adalah `rt_session`.",
        },
        adminCookieAuth: {
          type: "apiKey",
          in: "cookie",
          name: "__Host-rt_admin",
          description:
            "Sesi Super Admin, hanya berlaku di host admin. Di development lokal nama cookie adalah `rt_admin`.",
        },
      },
    },
    "x-contract": {
      source: "docs/DESIGN_PLAN_ruang-tumbuh.md",
      sections: ["3.8.1", "3.8.2", "3.8.3", "3.8.4", "3.8.5"],
      endpointCount: openApiManifest.length,
      planned: openApiManifest
        .filter((endpoint) => endpoint.planned)
        .map((endpoint) => endpoint.id),
    },
  };
}
