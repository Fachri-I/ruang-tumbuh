// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  EVENT_DETAILS,
  MOCK_REGISTRATION_ID,
  ORGANIZER_ACCOUNT,
  STUDENT_ACCOUNT,
  studentRegistrationFixture,
  type EventDetailFixture,
} from "@/mocks/fixtures";
import {
  resetMockEventDetails,
  resetMockRegistrations,
  seedMockEventDetail,
  seedMockRegistration,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { qk } from "@/lib/api/query-keys";
import { RegistrationCard } from "./registration-card";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const API = "*/api/v1";

const SEMINAR_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const WORKSHOP_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const KEPANITIAAN_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

function eventById(eventId: string): EventDetailFixture {
  const event = EVENT_DETAILS.find((item) => item.id === eventId);

  if (!event) {
    throw new Error(`Fixture acara ${eventId} tidak ada.`);
  }

  return event;
}

/** Acara workshop yang masih membuka pendaftaran, untuk uji form dinamis. */
function openWorkshop(): EventDetailFixture {
  return {
    ...eventById(WORKSHOP_ID),
    displayStatus: "OPEN",
    currentRegistered: 39,
  };
}

function renderCard(event: EventDetailFixture) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  client.setQueryData(qk.event(event.id), event);

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<RegistrationCard eventId={event.id} />, { wrapper: Wrapper });
}

/**
 * Batasi kueri ke kartu utama: CTA mobile lengket merender tombol yang sama,
 * sehingga `screen` akan menemukan dua elemen untuk aksi yang sama.
 */
async function card() {
  const heading = await screen.findByRole("heading", { name: "Pendaftaran" });
  const section = heading.closest("section");

  if (!section) {
    throw new Error("Kartu pendaftaran tidak ditemukan.");
  }

  return within(section);
}

function useSession(account: typeof STUDENT_ACCOUNT | null) {
  server.use(
    http.get(`${API}/auth/me`, () =>
      account
        ? HttpResponse.json({ data: account })
        : HttpResponse.json(
            {
              error: {
                code: "UNAUTHENTICATED",
                message: "Sesi tidak ditemukan.",
                requestId: "mock-request",
              },
            },
            { status: 401 },
          ),
    ),
  );
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

afterEach(() => {
  server.resetHandlers();
  resetMockRegistrations();
  resetMockEventDetails();
});

afterAll(() => {
  server.close();
});

describe("RegistrationCard", () => {
  it("tamu diarahkan masuk lalu kembali ke acara ini", async () => {
    useSession(null);
    renderCard(eventById(SEMINAR_ID));

    const link = await (
      await card()
    ).findByRole("link", {
      name: "Masuk untuk mendaftar",
    });

    expect(link).toHaveAttribute(
      "href",
      `/login?next=${encodeURIComponent(`/events/${SEMINAR_ID}`)}`,
    );
    expect(
      screen.getByText("Masuk dengan akun mahasiswa untuk mendaftar."),
    ).toBeInTheDocument();
  });

  it("mendaftar satu klik lalu menampilkan tiket", async () => {
    const user = userEvent.setup();
    useSession(STUDENT_ACCOUNT);
    renderCard(eventById(SEMINAR_ID));

    await user.click(
      await (await card()).findByRole("button", { name: "Daftar sekarang" }),
    );

    expect(
      await screen.findByText("Pendaftaran berhasil. Sampai jumpa di acara!"),
    ).toBeInTheDocument();
    expect(
      await (await card()).findByRole("link", { name: "Lihat tiket" }),
    ).toHaveAttribute("href", `/student/registrations/${MOCK_REGISTRATION_ID}`);
  });

  it("memvalidasi form dinamis di klien sebelum mengirim A-15", async () => {
    const user = userEvent.setup();
    useSession(STUDENT_ACCOUNT);
    const event = openWorkshop();
    seedMockEventDetail(event);
    renderCard(event);

    await user.click(
      await (await card()).findByRole("button", { name: "Ajukan pendaftaran" }),
    );

    expect(
      await screen.findByText("Periksa kembali jawaban formulir."),
    ).toBeInTheDocument();
    expect(screen.getByText("Wajib diisi")).toBeInTheDocument();
  });

  it("memetakan galat 422 A-15 ke field form", async () => {
    const user = userEvent.setup();
    useSession(STUDENT_ACCOUNT);
    const event = openWorkshop();
    seedMockEventDetail(event);
    server.use(
      http.post(`${API}/events/:eventId/registrations`, () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "Validasi data gagal.",
              details: [
                {
                  field: "dynamicFormResponses.motivasi",
                  code: "ANSWER_INVALID",
                  message: "Jawaban maksimal 2.000 karakter",
                },
              ],
              requestId: "mock-request",
            },
          },
          { status: 422 },
        ),
      ),
    );

    renderCard(event);

    await user.type(
      await screen.findByLabelText(/Alasan mengikuti/),
      "Ingin belajar desain.",
    );
    await user.click(
      (await card()).getByRole("button", { name: "Ajukan pendaftaran" }),
    );

    expect(
      await screen.findByText("Jawaban maksimal 2.000 karakter"),
    ).toBeInTheDocument();
  });

  it("galat QUOTA_FULL memuat ulang A-12 dan menampilkan kuota penuh", async () => {
    const user = userEvent.setup();
    useSession(STUDENT_ACCOUNT);
    const event = openWorkshop();
    seedMockEventDetail(event);
    server.use(
      http.post(`${API}/events/:eventId/registrations`, () => {
        seedMockEventDetail({
          ...event,
          displayStatus: "QUOTA_FULL",
          currentRegistered: event.maxQuota,
        });

        return HttpResponse.json(
          {
            error: {
              code: "QUOTA_FULL",
              message: "Kuota acara sudah penuh.",
              requestId: "mock-request",
            },
          },
          { status: 409 },
        );
      }),
    );

    renderCard(event);

    await user.type(
      await screen.findByLabelText(/Alasan mengikuti/),
      "Ingin belajar desain.",
    );
    await user.click(
      (await card()).getByRole("button", { name: "Ajukan pendaftaran" }),
    );

    expect(
      await screen.findByText("Kuota acara sudah penuh."),
    ).toBeInTheDocument();
    expect(
      await (await card()).findByRole("button", { name: "Kuota penuh" }),
    ).toBeDisabled();
  });

  it("membatalkan pendaftaran lewat A-18 lalu menawarkan daftar lagi", async () => {
    const user = userEvent.setup();
    useSession(STUDENT_ACCOUNT);
    const event = eventById(SEMINAR_ID);
    seedMockRegistration(studentRegistrationFixture(event.id, "REGISTERED"));
    renderCard(event);

    await user.click(
      await (
        await card()
      ).findByRole("button", { name: "Batalkan pendaftaran" }),
    );

    expect(
      await screen.findByText("Pendaftaran dibatalkan."),
    ).toBeInTheDocument();

    const again = await (
      await card()
    ).findByRole("button", {
      name: "Daftar lagi",
    });

    expect(again).toBeInTheDocument();

    await user.click(again);

    expect(
      await screen.findByText("Pendaftaran berhasil. Sampai jumpa di acara!"),
    ).toBeInTheDocument();
    expect(
      await (await card()).findByRole("link", { name: "Lihat tiket" }),
    ).toBeInTheDocument();
  });

  it("pengajuan PENDING menampilkan tombol batalkan pengajuan", async () => {
    useSession(STUDENT_ACCOUNT);
    const event = eventById(WORKSHOP_ID);
    seedMockRegistration(studentRegistrationFixture(event.id, "PENDING"));
    renderCard(event);

    expect(await screen.findByText("Menunggu seleksi")).toBeInTheDocument();
    expect(
      (await card()).getByRole("button", { name: "Batalkan pengajuan" }),
    ).toBeInTheDocument();
  });

  it("email belum terverifikasi menampilkan banner dan menahan pendaftaran", async () => {
    useSession({ ...STUDENT_ACCOUNT, emailVerified: false });
    renderCard(eventById(SEMINAR_ID));

    expect(
      await screen.findByText("Verifikasi email Anda untuk mendaftar."),
    ).toBeInTheDocument();
    // Link to verify-email page, not a "Kirim ulang" button
    expect(
      screen.getByRole("link", { name: "Verifikasi email" }),
    ).toBeInTheDocument();
  });

  it("acara dibatalkan menampilkan alasan dan tanpa meter kuota", async () => {
    const event: EventDetailFixture = {
      ...eventById(SEMINAR_ID),
      status: "CANCELLED",
      displayStatus: "CANCELLED",
      cancellationReason: "Kendala operasional panitia.",
    };
    seedMockEventDetail(event);
    renderCard(event);

    expect(
      await screen.findByText("Kendala operasional panitia."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("penyelenggara melihat info khusus, bukan tombol daftar", async () => {
    useSession(ORGANIZER_ACCOUNT);
    renderCard(eventById(SEMINAR_ID));

    expect(
      await screen.findByText("Anda masuk sebagai penyelenggara"),
    ).toBeInTheDocument();
    expect(
      (await card()).queryByRole("button", { name: "Daftar sekarang" }),
    ).not.toBeInTheDocument();
  });

  it("pendaftaran ditolak menampilkan catatan tanpa tombol aksi", async () => {
    useSession(STUDENT_ACCOUNT);
    const event = eventById(WORKSHOP_ID);
    seedMockRegistration(
      studentRegistrationFixture(event.id, "REJECTED", {
        decisionNote: "Kuota divisi penuh.",
      }),
    );
    renderCard(event);

    expect(
      await screen.findByText("Pendaftaran tidak diterima"),
    ).toBeInTheDocument();
    expect(screen.getByText("Kuota divisi penuh.")).toBeInTheDocument();
    expect(
      (await card()).queryByRole("button", { name: "Batalkan pendaftaran" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    [WORKSHOP_ID, "Kuota penuh"],
    [KEPANITIAAN_ID, "Pendaftaran ditutup"],
  ])("acara %s menonaktifkan tombol %s", async (eventId, label) => {
    useSession(STUDENT_ACCOUNT);
    renderCard(eventById(eventId));

    expect(
      await (await card()).findByRole("button", { name: label }),
    ).toBeDisabled();
  });
});
