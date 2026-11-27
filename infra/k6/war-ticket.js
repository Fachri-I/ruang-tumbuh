import http from "k6/http";
import { check, fail } from "k6";
import exec from "k6/execution";
import { Counter, Rate, Trend } from "k6/metrics";
import { BASE_URL } from "./lib/config.js";
import {
  readHeaders,
  writeHeaders,
  errorCode,
  envelopeData,
} from "./lib/http.js";
import { sessionCookie } from "./lib/session.js";

/**
 * W3-16: skenario *war tiket* (BACKEND 14).
 *
 * 500 VU memperebutkan kuota 100 pada A-15 sambil terus membaca katalog A-11
 * dan detail A-12. Sesi mahasiswa ditandatangani langsung (lihat
 * `lib/session.js`) agar latensi A-15 tidak tercampur biaya argon2 login.
 *
 * Fixture dibuat oleh `pnpm --filter @ruang-tumbuh/db db:seed-k6` dan ditulis
 * ke `infra/k6/fixtures/war-ticket.json`.
 */

const fixture = JSON.parse(open("./fixtures/war-ticket.json"));

const VUS = Number(__ENV.LOAD_VUS || 500);
const QUOTA = Number(__ENV.LOAD_QUOTA || fixture.quota);
const BROWSE_VUS = Number(__ENV.LOAD_BROWSE_VUS || 50);
const BROWSE_DURATION = __ENV.LOAD_BROWSE_DURATION || "30s";
const MAX_DURATION = __ENV.LOAD_MAX_DURATION || "5m";

if (
  !fixture.eventId ||
  !Array.isArray(fixture.students) ||
  fixture.students.length === 0
) {
  throw new Error("Fixture war tiket tidak valid. Jalankan db:seed-k6.");
}

if (VUS > fixture.students.length) {
  throw new Error(
    `LOAD_VUS (${VUS}) melebihi jumlah mahasiswa fixture (${fixture.students.length}). ` +
      "Naikkan K6_STUDENT_COUNT saat seeding.",
  );
}

const catalogDuration = new Trend("catalog_duration", true);
const detailDuration = new Trend("detail_duration", true);
const registerDuration = new Trend("register_duration", true);
const serverErrors = new Rate("server_errors");
const unexpectedRegistration = new Rate("unexpected_registration");
const registrationSuccess = new Counter("registration_success");
const registrationQuotaFull = new Counter("registration_quota_full");

export const options = {
  scenarios: {
    war_ticket: {
      executor: "per-vu-iterations",
      exec: "warTicket",
      vus: VUS,
      iterations: 1,
      maxDuration: MAX_DURATION,
      tags: { scenario: "war_ticket" },
    },
    // Pembaca katalog hanya dijalankan bila diminta. Mesin uji tunggal
    // (mis. laptop) dapat kehabisan port sementara saat 500 VU dan pembaca
    // berjalan bersamaan; setel LOAD_BROWSE_VUS=0 untuk mengukur A-15 saja.
    ...(BROWSE_VUS > 0
      ? {
          browse: {
            executor: "constant-vus",
            exec: "browse",
            vus: BROWSE_VUS,
            duration: BROWSE_DURATION,
            startTime: "1s",
            tags: { scenario: "browse" },
          },
        }
      : {}),
  },
  thresholds: {
    // BACKEND 14: p95 A-11 < 300 ms, p95 A-15 < 800 ms, 5xx 0%.
    catalog_duration: ["p(95)<300"],
    detail_duration: ["p(95)<600"],
    register_duration: ["p(95)<800"],
    server_errors: ["rate==0"],
    unexpected_registration: ["rate==0"],
    // Tidak boleh ada lebih dari kuota pendaftaran yang berhasil.
    registration_success: [`count<=${QUOTA}`],
  },
};

function recordServerError(response) {
  // Status 0 berarti koneksi gagal (mis. port habis di mesin uji) dan tetap
  // dihitung sebagai galat server agar tidak lolos dari ambang.
  serverErrors.add(response.status === 0 || response.status >= 500);
}

export function setup() {
  const detail = http.get(`${BASE_URL}/events/${fixture.eventId}`, {
    headers: readHeaders(),
    tags: { endpoint: "A-12" },
  });

  if (detail.status !== 200) {
    throw new Error(
      `Acara fixture tidak dapat dibaca (status ${detail.status}). ` +
        "Pastikan fixture masih PUBLISHED dan API berjalan.",
    );
  }

  const event = envelopeData(detail);
  if (!event) {
    throw new Error("Respons A-12 tidak memuat data acara.");
  }

  if (event.maxQuota !== QUOTA) {
    throw new Error(
      `Kuota fixture ${event.maxQuota} tidak sama dengan LOAD_QUOTA ${QUOTA}.`,
    );
  }

  console.log(
    `[k6] Mulai war tiket: ${VUS} VU, kuota ${QUOTA}, terdaftar awal ${event.currentRegistered}.`,
  );

  return { initialRegistered: event.currentRegistered };
}

export function warTicket() {
  // Nomor VU (`__VU`, `exec.vu.idInTest`) dipakai bersama seluruh skenario,
  // sehingga blok VU skenario ini tidak selalu mulai dari 1. Karena itu
  // mahasiswa dipilih lewat `iterationInTest`, yang unik 0..VUS-1 pada
  // executor `per-vu-iterations`. Satu iterasi = satu mahasiswa, sehingga
  // tidak ada pendaftaran ganda.
  const student = fixture.students[exec.scenario.iterationInTest];
  if (!student) {
    fail(
      `Tidak ada mahasiswa fixture untuk iterasi ${exec.scenario.iterationInTest}.`,
    );
  }

  const cookie = sessionCookie(student.id);

  const catalog = http.get(`${BASE_URL}/events?page=1&pageSize=12`, {
    headers: readHeaders(),
    tags: { endpoint: "A-11" },
  });
  catalogDuration.add(catalog.timings.duration);
  recordServerError(catalog);
  check(catalog, {
    "A-11 200": (response) => response.status === 200,
    "A-11 amplop data array": (response) =>
      Array.isArray(envelopeData(response)),
  });

  const detail = http.get(`${BASE_URL}/events/${fixture.eventId}`, {
    headers: readHeaders(),
    tags: { endpoint: "A-12" },
  });
  detailDuration.add(detail.timings.duration);
  recordServerError(detail);
  check(detail, {
    "A-12 200": (response) => response.status === 200,
    "A-12 tidak melebihi kuota": (response) => {
      const event = envelopeData(response);
      return Boolean(event && event.currentRegistered <= event.maxQuota);
    },
  });

  const registration = http.post(
    `${BASE_URL}/events/${fixture.eventId}/registrations`,
    JSON.stringify({ dynamicFormResponses: {} }),
    {
      headers: writeHeaders(cookie),
      tags: { endpoint: "A-15" },
    },
  );
  registerDuration.add(registration.timings.duration);
  recordServerError(registration);

  const code = errorCode(registration);
  const expected =
    registration.status === 201 ||
    (registration.status === 409 && code === "QUOTA_FULL");

  unexpectedRegistration.add(!expected);
  check(registration, {
    "A-15 201 atau 409 QUOTA_FULL": () => expected,
  });

  if (!expected) {
    console.warn(
      `[k6] A-15 tak terduga status=${registration.status} code=${code} body=${String(
        registration.body,
      ).slice(0, 200)}`,
    );
  }

  if (registration.status === 201) {
    registrationSuccess.add(1);
  } else if (code === "QUOTA_FULL") {
    registrationQuotaFull.add(1);
  }
}

export function browse() {
  const page = (__ITER % 3) + 1;

  const catalog = http.get(`${BASE_URL}/events?page=${page}&pageSize=12`, {
    headers: readHeaders(),
    tags: { endpoint: "A-11" },
  });
  catalogDuration.add(catalog.timings.duration);
  recordServerError(catalog);
  check(catalog, {
    "A-11 200 (browse)": (response) => response.status === 200,
  });

  const detail = http.get(`${BASE_URL}/events/${fixture.eventId}`, {
    headers: readHeaders(),
    tags: { endpoint: "A-12" },
  });
  detailDuration.add(detail.timings.duration);
  recordServerError(detail);
  check(detail, {
    "A-12 200 (browse)": (response) => response.status === 200,
  });
}

export function teardown(data) {
  const detail = http.get(`${BASE_URL}/events/${fixture.eventId}`, {
    headers: readHeaders(),
    tags: { endpoint: "A-12" },
  });

  if (detail.status !== 200) {
    throw new Error(`Pemeriksaan akhir gagal: A-12 status ${detail.status}.`);
  }

  const event = envelopeData(detail);
  if (!event) {
    throw new Error("Pemeriksaan akhir gagal: respons A-12 tanpa data.");
  }

  console.log(
    `[k6] Selesai: currentRegistered=${event.currentRegistered}, maxQuota=${event.maxQuota}, awal=${data.initialRegistered}.`,
  );

  if (event.currentRegistered > event.maxQuota) {
    throw new Error(
      `OVERSELING: currentRegistered=${event.currentRegistered} > maxQuota=${event.maxQuota}.`,
    );
  }

  if (VUS >= QUOTA && event.currentRegistered !== QUOTA) {
    throw new Error(
      `Kuota tidak terisi penuh: currentRegistered=${event.currentRegistered}, ` +
        `diharapkan ${QUOTA}. Periksa galat tak terduga pada A-15.`,
    );
  }
}
