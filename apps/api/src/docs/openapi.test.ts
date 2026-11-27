import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  buildOpenApiDocument,
  ERROR_STATUS,
  type OpenApiDocument,
} from "./openapi.builder.js";
import { openApiManifest } from "./openapi.manifest.js";

interface OperationEntry {
  path: string;
  method: string;
  operation: Record<string, unknown>;
}

function operationsOf(document: OpenApiDocument): OperationEntry[] {
  return Object.entries(document.paths).flatMap(([path, methods]) =>
    Object.entries(methods).map(([method, operation]) => ({
      path,
      method,
      operation: operation as Record<string, unknown>,
    })),
  );
}

function operationById(
  document: OpenApiDocument,
  id: string,
): Record<string, unknown> {
  const found = operationsOf(document).find(
    (entry) => entry.operation.operationId === id,
  );

  if (!found) {
    throw new Error(`Operasi ${id} tidak ditemukan.`);
  }

  return found.operation;
}

function collectRefs(value: unknown, refs: string[] = []): string[] {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectRefs(item, refs);
    }
    return refs;
  }

  if (value && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      if (key === "$ref" && typeof child === "string") {
        refs.push(child);
      } else {
        collectRefs(child, refs);
      }
    }
  }

  return refs;
}

function errorCodesOf(operation: Record<string, unknown>): string[] {
  const responses = operation.responses as Record<string, unknown>;
  return Object.values(responses).flatMap((response) => {
    const codes = (response as Record<string, unknown>)["x-error-codes"];
    return Array.isArray(codes) ? (codes as string[]) : [];
  });
}

describe("spesifikasi OpenAPI (W3-17)", () => {
  const document = buildOpenApiDocument();
  const operations = operationsOf(document);

  it("memuat tepat 43 operasi A-01 sampai A-43", () => {
    const ids = openApiManifest.map((endpoint) => endpoint.id);

    expect(ids).toEqual(
      Array.from(
        { length: 43 },
        (_, index) => `A-${String(index + 1).padStart(2, "0")}`,
      ),
    );
    expect(operations).toHaveLength(43);
    expect(document["x-contract"].endpointCount).toBe(43);
  });

  it("memakai OpenAPI 3.1 dan base URL kontrak", () => {
    expect(document.openapi).toBe("3.1.0");
    expect(document.servers).toEqual([
      expect.objectContaining({ url: "/api/v1" }),
    ]);
  });

  it("tidak menduplikasi operationId dan setiap operasi punya ringkasan", () => {
    const operationIds = operations.map((entry) => entry.operation.operationId);

    expect(new Set(operationIds).size).toBe(operationIds.length);

    for (const entry of operations) {
      expect(entry.operation.summary).toBeTruthy();
      expect(entry.operation.tags).toBeInstanceOf(Array);
      expect(entry.operation["x-access"]).toBeTruthy();
      expect(entry.operation.responses).toBeTruthy();
    }
  });

  it("mendokumentasikan A-42 sebagai operasi aktif", () => {
    const operation = operationById(document, "A-42");

    expect(operation["x-status"]).toBeUndefined();
    expect(document["x-contract"].planned).toEqual([]);
    expect(
      openApiManifest.find((endpoint) => endpoint.id === "A-42")?.planned,
    ).toBeUndefined();
  });

  it("memetakan keamanan sesuai akses kontrak", () => {
    expect(operationById(document, "A-11").security).toEqual([]);
    expect(operationById(document, "A-15").security).toEqual([
      { cookieAuth: [] },
    ]);
    expect(operationById(document, "A-38").security).toEqual([
      { adminCookieAuth: [] },
    ]);
    expect(operationById(document, "A-35").security).toEqual([]);
    expect(operationById(document, "A-43").security).toEqual([]);
    // RP-15: logout publik idempoten walau kolom akses 3.8.4 menulis S/O dan A.
    expect(operationById(document, "A-06").security).toEqual([]);
    expect(operationById(document, "A-36").security).toEqual([]);
  });

  it("hanya memakai kode galat dari DESIGN_PLAN 3.8.2", () => {
    const known = new Set(Object.keys(ERROR_STATUS));

    for (const entry of operations) {
      for (const code of errorCodesOf(entry.operation)) {
        expect(known.has(code), `${entry.operation.operationId}: ${code}`).toBe(
          true,
        );
      }
    }
  });

  it("mencantumkan galat khusus endpoint pada responsnya", () => {
    const expected: Record<string, string[]> = {
      "A-01": ["EMAIL_TAKEN"],
      "A-05": ["INVALID_CREDENTIALS"],
      "A-12": ["NOT_FOUND"],
      "A-15": [
        "EMAIL_NOT_VERIFIED",
        "EVENT_CANCELLED",
        "REGISTRATION_CLOSED",
        "QUOTA_FULL",
        "ALREADY_REGISTERED",
        "REGISTRATION_REJECTED",
      ],
      "A-18": ["REGISTRATION_NOT_CANCELLABLE"],
      "A-21": [
        "VERIFICATION_ALREADY_PENDING",
        "VERIFICATION_NOT_RESUBMITTABLE",
      ],
      "A-27": ["FIELD_LOCKED", "FORM_LOCKED", "QUOTA_BELOW_REGISTERED"],
      "A-32": ["SELECTION_NOT_ENABLED", "REGISTRATION_NOT_PENDING"],
      "A-41": ["VERIFICATION_ALREADY_DECIDED"],
      "A-43": ["SERVICE_UNAVAILABLE"],
    };

    for (const [id, codes] of Object.entries(expected)) {
      const actual = errorCodesOf(operationById(document, id));
      for (const code of codes) {
        expect(actual, `${id} harus memuat ${code}`).toContain(code);
      }
    }
  });

  it("menutup endpoint terproteksi dengan 401 dan endpoint O✓ dengan 403", () => {
    expect(errorCodesOf(operationById(document, "A-16"))).toContain(
      "UNAUTHENTICATED",
    );
    expect(errorCodesOf(operationById(document, "A-24"))).toContain(
      "ORGANIZER_NOT_APPROVED",
    );
    expect(errorCodesOf(operationById(document, "A-15"))).toContain(
      "EMAIL_NOT_VERIFIED",
    );
  });

  it("mendokumentasikan ekspor sebagai berkas, bukan amplop JSON", () => {
    const responses = operationById(document, "A-34").responses as Record<
      string,
      Record<string, unknown>
    >;
    const content = responses["200"]?.content as Record<string, unknown>;

    expect(Object.keys(content)).toEqual([
      "text/csv",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ]);
  });

  it("menyatakan 204 tanpa isi respons", () => {
    for (const id of ["A-06", "A-30", "A-36"]) {
      const responses = operationById(document, id).responses as Record<
        string,
        Record<string, unknown>
      >;
      expect(responses["204"]?.content).toBeUndefined();
    }
  });

  it("semua $ref menunjuk komponen yang ada", () => {
    const refs = collectRefs(document);
    const schemaNames = new Set(Object.keys(document.components.schemas));

    expect(refs.length).toBeGreaterThan(0);

    for (const reference of refs) {
      const prefix = "#/components/schemas/";
      expect(reference.startsWith(prefix), reference).toBe(true);
      expect(schemaNames.has(reference.slice(prefix.length)), reference).toBe(
        true,
      );
    }
  });

  it("setiap parameter path dideklarasikan dan wajib", () => {
    for (const { path, operation } of operations) {
      const names = [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1]);
      const parameters = (operation.parameters ?? []) as Array<
        Record<string, unknown>
      >;

      for (const name of names) {
        expect(
          parameters.find(
            (parameter) =>
              parameter.name === name &&
              parameter.in === "path" &&
              parameter.required === true,
          ),
          `${operation.operationId} ${name}`,
        ).toBeDefined();
      }
    }
  });

  it("tidak membocorkan field internal", () => {
    const serialized = JSON.stringify(document);

    for (const forbidden of [
      "passwordHash",
      "password_hash",
      "documentKey",
      "document_key",
      "deletedAt",
      "deleted_at",
      "organizerId",
      "studentId",
    ]) {
      expect(serialized).not.toContain(`"${forbidden}"`);
    }

    expect(
      document.components.schemas.VerificationSubmission,
    ).not.toHaveProperty("documentKey");
  });

  it("menyertakan objek bersama DESIGN_PLAN 3.8.3", () => {
    for (const name of [
      "Account",
      "DynamicFormField",
      "EventSummary",
      "EventDetail",
      "OrganizerEvent",
      "StudentRegistration",
      "Registrant",
      "VerificationSubmission",
      "Error",
    ]) {
      expect(document.components.schemas[name], name).toBeDefined();
    }
  });

  it("docs/openapi.json sinkron dengan builder", () => {
    const artifactPath = fileURLToPath(
      new URL("../../../../docs/openapi.json", import.meta.url),
    );
    const artifact = JSON.parse(readFileSync(artifactPath, "utf8")) as unknown;

    expect(artifact).toEqual(JSON.parse(JSON.stringify(document)));
  });
});
