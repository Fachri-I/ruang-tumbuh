import http from "k6/http";
import { check } from "k6";
import exec from "k6/execution";
import { Rate, Trend } from "k6/metrics";
import { BASE_URL } from "./lib/config.js";
import {
  envelopeData,
  envelopeMeta,
  errorCode,
  readHeaders,
  writeHeaders,
} from "./lib/http.js";
import { sessionCookie } from "./lib/session.js";

/**
 * W3-16: skenario campuran (BACKEND 14): login, katalog, detail, dan riwayat
 * pendaftaran berjalan bersamaan. Beban naik bertahap sampai 60 VU agar
 * campuran baca/tulis terwakili tanpa mendominasi biaya argon2 login.
 */

const fixture = JSON.parse(open("./fixtures/war-ticket.json"));

const PEAK_VUS = Number(__ENV.LOAD_MIXED_VUS || 60);
const RAMP_UP = __ENV.LOAD_MIXED_RAMP_UP || "30s";
const HOLD = __ENV.LOAD_MIXED_HOLD || "1m";
const RAMP_DOWN = __ENV.LOAD_MIXED_RAMP_DOWN || "30s";

if (
  !fixture.eventId ||
  !Array.isArray(fixture.students) ||
  fixture.students.length === 0
) {
  throw new Error("Fixture campuran tidak valid. Jalankan db:seed-k6.");
}

if (!fixture.studentPassword) {
  throw new Error("Fixture tidak memuat studentPassword untuk skenario login.");
}

const catalogDuration = new Trend("catalog_duration", true);
const detailDuration = new Trend("detail_duration", true);
const historyDuration = new Trend("history_duration", true);
const loginDuration = new Trend("login_duration", true);
const serverErrors = new Rate("server_errors");
const failedChecks = new Rate("failed_checks");

export const options = {
  scenarios: {
    mixed: {
      executor: "ramping-vus",
      exec: "mixed",
      startVUs: 0,
      stages: [
        { duration: RAMP_UP, target: PEAK_VUS },
        { duration: HOLD, target: PEAK_VUS },
        { duration: RAMP_DOWN, target: 0 },
      ],
      gracefulRampDown: "10s",
    },
  },
  thresholds: {
    catalog_duration: ["p(95)<300"],
    detail_duration: ["p(95)<600"],
    history_duration: ["p(95)<400"],
    login_duration: ["p(95)<1200"],
    server_errors: ["rate==0"],
    failed_checks: ["rate<0.01"],
  },
};

function record(response) {
  serverErrors.add(response.status === 0 || response.status >= 500);
  return response;
}

function expect(condition, label, response) {
  const passed = check(response, { [label]: () => condition });
  failedChecks.add(!passed);
}

function studentForVu() {
  return fixture.students[(exec.vu.idInTest - 1) % fixture.students.length];
}

export function mixed() {
  const action = __ITER % 10;

  if (action <= 4) {
    const page = (__ITER % 3) + 1;
    const response = record(
      http.get(`${BASE_URL}/events?page=${page}&pageSize=12`, {
        headers: readHeaders(),
        tags: { endpoint: "A-11" },
      }),
    );
    catalogDuration.add(response.timings.duration);
    expect(response.status === 200, "A-11 200", response);
    expect(Array.isArray(envelopeData(response)), "A-11 data array", response);
    return;
  }

  if (action <= 6) {
    const response = record(
      http.get(`${BASE_URL}/events/${fixture.eventId}`, {
        headers: readHeaders(),
        tags: { endpoint: "A-12" },
      }),
    );
    detailDuration.add(response.timings.duration);
    expect(response.status === 200, "A-12 200", response);
    return;
  }

  if (action <= 8) {
    const student = studentForVu();
    const response = record(
      http.get(`${BASE_URL}/student/registrations?page=1&pageSize=20`, {
        headers: readHeaders(sessionCookie(student.id)),
        tags: { endpoint: "A-16" },
      }),
    );
    historyDuration.add(response.timings.duration);
    expect(response.status === 200, "A-16 200", response);
    expect(Array.isArray(envelopeData(response)), "A-16 data array", response);
    expect(envelopeMeta(response) !== null, "A-16 meta", response);
    return;
  }

  const student = studentForVu();
  const response = record(
    http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({
        email: student.email,
        password: fixture.studentPassword,
      }),
      {
        headers: writeHeaders(),
        tags: { endpoint: "A-05" },
      },
    ),
  );
  loginDuration.add(response.timings.duration);
  expect(response.status === 200, "A-05 200", response);
  const account = envelopeData(response);
  expect(
    Boolean(
      account && account.account && account.account.accountType === "STUDENT",
    ),
    "A-05 akun mahasiswa",
    response,
  );
  if (response.status !== 200) {
    console.warn(
      `[k6] Login gagal status=${response.status} code=${errorCode(response)}`,
    );
  }
}
