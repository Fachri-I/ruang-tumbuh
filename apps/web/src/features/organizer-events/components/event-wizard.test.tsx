// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { organizerEventFixture } from "@/mocks/fixtures";
import {
  getMockOrganizerEvents,
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import type { OrganizerEvent } from "@/lib/types/contracts";
import type { WizardStep } from "../field-step-map";
import { EventWizard } from "./event-wizard";

const API = "*/api/v1";

const nav = vi.hoisted(() => ({
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: nav.replace, push: nav.push }),
}));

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

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

function renderWizard(props: {
  event?: OrganizerEvent;
  initialStep?: WizardStep;
}) {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  return render(<EventWizard {...props} />, { wrapper: Wrapper });
}

function stepButton(step: number) {
  return screen.getByRole("button", {
    name: new RegExp(`Langkah ${step}`),
  });
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

beforeEach(() => {
  nav.replace.mockReset();
  nav.push.mockReset();
  resetMockOrganizerEvents();
});

afterEach(() => {
  server.resetHandlers();
  resetMockOrganizerEvents();
});

afterAll(() => {
  server.close();
});

describe("EventWizard (P-13)", () => {
  it("menolak lanjut tanpa judul lalu membuat draf lewat A-25", async () => {
    const user = userEvent.setup();

    renderWizard({});

    await user.click(screen.getByRole("button", { name: "Lanjut" }));

    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Judul wajib diisi").length).toBeGreaterThan(0);
    expect(nav.replace).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText(/Judul acara/),
      "Seminar Literasi Digital",
    );
    await user.selectOptions(screen.getByLabelText(/Kategori/), "SEMINAR");
    await user.type(
      screen.getByLabelText(/Lokasi atau tautan/),
      "Aula Kampus 3",
    );
    await user.type(
      screen.getByLabelText(/Deskripsi/),
      "Ikuti **seminar** ini.",
    );

    expect(screen.getByText("Pratinjau deskripsi")).toBeInTheDocument();
    expect(screen.getByText("seminar")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lanjut" }));

    await waitFor(() => expect(nav.replace).toHaveBeenCalledTimes(1));
    expect(nav.replace.mock.calls[0]?.[0]).toMatch(
      /^\/organizer\/events\/[0-9a-f-]+\/edit\?step=1$/,
    );
    expect(
      await screen.findByRole("heading", { name: "Jadwal dan kuota" }),
    ).toBeInTheDocument();
    expect(getMockOrganizerEvents()).toHaveLength(2);
    expect(getMockOrganizerEvents()[0]?.title).toBe("Seminar Literasi Digital");
  });

  it("menyimpan draf tanpa berpindah langkah dan tidak membuat draf ganda", async () => {
    const user = userEvent.setup();

    renderWizard({});

    await user.type(screen.getByLabelText(/Judul acara/), "Workshop Figma");
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(await screen.findByText("Draf tersimpan.")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
    expect(getMockOrganizerEvents()).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Simpan draf" }));
    await waitFor(() =>
      expect(screen.getByText("Draf tersimpan.")).toBeInTheDocument(),
    );
    expect(getMockOrganizerEvents()).toHaveLength(2);
  });

  it("memvalidasi batas pendaftaran pada langkah 2", async () => {
    const user = userEvent.setup();

    renderWizard({});

    await user.type(screen.getByLabelText(/Judul acara/), "Seminar Karier");
    await user.click(screen.getByRole("button", { name: "Lanjut" }));

    await screen.findByRole("heading", { name: "Jadwal dan kuota" });
    await user.type(
      screen.getByLabelText("Waktu pelaksanaan"),
      "2027-07-01T10:00",
    );
    await user.type(
      screen.getByLabelText("Batas pendaftaran"),
      "2027-07-02T10:00",
    );
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(
      screen.getAllByText(
        "Batas pendaftaran tidak boleh melewati tanggal acara",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: "Jadwal dan kuota" }),
    ).toBeInTheDocument();
  });

  it("mencegah kuota di bawah jumlah pendaftar", async () => {
    const user = userEvent.setup();

    seedMockOrganizerEvent(organizerEventFixture({ currentRegistered: 10 }));
    renderWizard({
      event: organizerEventFixture({ currentRegistered: 10 }),
      initialStep: 2,
    });

    const quota = screen.getByLabelText(/Kuota peserta/);
    await user.clear(quota);
    await user.type(quota, "5");
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(
      screen.getAllByText("Kuota tidak boleh di bawah jumlah pendaftar (10).")
        .length,
    ).toBeGreaterThan(0);

    await user.clear(quota);
    await user.type(quota, "12");
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(await screen.findByText("Draf tersimpan.")).toBeInTheDocument();
    expect(getMockOrganizerEvents()[0]?.maxQuota).toBe(12);
  });

  it("menerbitkan acara lengkap lewat A-28", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    renderWizard({ event, initialStep: 4 });

    expect(
      screen.getByText("Open Recruitment Panitia Literasi Digital"),
    ).toBeInTheDocument();
    expect(screen.getByText("Kepanitiaan")).toBeInTheDocument();
    expect(screen.getByText("25 orang")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Terbitkan" }));

    expect(
      await screen.findByText(
        "Acara berhasil diterbitkan dan sudah tampil di katalog.",
      ),
    ).toBeInTheDocument();
    expect(getMockOrganizerEvents()[0]?.status).toBe("PUBLISHED");
    expect(
      screen.getByRole("button", { name: "Acara sudah terbit" }),
    ).toBeDisabled();
  });

  it("memetakan data belum lengkap ke langkah 1", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture({
      category: null,
      location: null,
      description: null,
    });

    seedMockOrganizerEvent(event);
    renderWizard({ event, initialStep: 4 });

    await user.click(screen.getByRole("button", { name: "Terbitkan" }));

    expect(
      screen.getByText("Lengkapi data wajib sebelum menerbitkan."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Judul acara/)).not.toBeDisabled();
    expect(screen.getByText("memiliki kesalahan")).toBeInTheDocument();
  });

  it("memetakan 422 A-28 ke langkah pemilik field", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    server.use(
      http.post(`${API}/organizer/events/:eventId/publish`, () =>
        HttpResponse.json(
          {
            error: {
              code: "VALIDATION_FAILED",
              message: "Permintaan tidak valid.",
              details: [
                {
                  field: "location",
                  code: "EVENT_INCOMPLETE",
                  message: "Lokasi acara wajib diisi.",
                },
              ],
            },
          },
          { status: 422 },
        ),
      ),
    );

    renderWizard({ event, initialStep: 4 });
    await user.click(screen.getByRole("button", { name: "Terbitkan" }));

    expect(
      (await screen.findAllByText("Lokasi acara wajib diisi.")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Lokasi atau tautan/)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
  });

  it("mengunci seleksi dan builder setelah acara terbit dengan pendaftar", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture({
      status: "PUBLISHED",
      displayStatus: "OPEN",
      publishedAt: "2026-11-10T02:00:00.000Z",
      currentRegistered: 12,
      hasRegistrations: true,
    });

    seedMockOrganizerEvent(event);
    renderWizard({ event, initialStep: 3 });

    expect(screen.getByText("Formulir terkunci")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Tambah pertanyaan" }),
    ).not.toBeInTheDocument();

    await user.click(stepButton(2));
    expect(
      screen.getByRole("heading", { name: "Jadwal dan kuota" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(
      screen.getByText("Pilihan terkunci setelah acara terbit."),
    ).toBeInTheDocument();
  });

  it("menampilkan acara dibatalkan sebagai hanya baca", () => {
    const event = organizerEventFixture({
      status: "CANCELLED",
      displayStatus: "CANCELLED",
      cancellationReason: "Jadwal bentrok",
      currentRegistered: 3,
      hasRegistrations: true,
    });

    seedMockOrganizerEvent(event);
    renderWizard({ event, initialStep: 1 });

    expect(screen.getByText("Acara tidak dapat diubah")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Simpan draf" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Judul acara/)).toBeDisabled();
  });

  it("menampilkan acara selesai sebagai hanya baca", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture({
      status: "PUBLISHED",
      displayStatus: "ENDED",
      eventDate: "2026-01-01T02:00:00.000Z",
    });

    seedMockOrganizerEvent(event);
    renderWizard({ event, initialStep: 1 });

    expect(screen.getByText("Acara tidak dapat diubah")).toBeInTheDocument();

    await user.click(stepButton(4));
    expect(
      screen.getByRole("heading", { name: "Tinjau dan terbitkan" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Terbitkan" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan galat 409 dari A-27", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    server.use(
      http.patch(`${API}/organizer/events/:eventId`, () =>
        HttpResponse.json(
          {
            error: {
              code: "FIELD_LOCKED",
              message:
                "Pilihan seleksi tidak dapat diubah setelah acara terbit.",
            },
          },
          { status: 409 },
        ),
      ),
    );

    renderWizard({ event, initialStep: 1 });
    await user.type(screen.getByLabelText(/Judul acara/), " (baru)");
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(
      await screen.findByText(
        "Pilihan seleksi tidak dapat diubah setelah acara terbit.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
  });

  it("mengunci wizard saat server menjawab EVENT_NOT_EDITABLE", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    server.use(
      http.patch(`${API}/organizer/events/:eventId`, () =>
        HttpResponse.json(
          {
            error: {
              code: "EVENT_NOT_EDITABLE",
              message: "Acara tidak dapat diubah.",
            },
          },
          { status: 409 },
        ),
      ),
    );

    renderWizard({ event, initialStep: 1 });
    await user.type(screen.getByLabelText(/Judul acara/), " (baru)");
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(
      await screen.findByText("Acara tidak dapat diubah"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Simpan draf" }),
    ).not.toBeInTheDocument();
  });

  it("menavigasi langkah lewat stepper dan tombol kembali", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    renderWizard({ event, initialStep: 3 });

    expect(
      screen.getByRole("heading", { name: "Form pendaftaran" }),
    ).toBeInTheDocument();

    await user.click(stepButton(2));
    await user.click(screen.getByRole("button", { name: "Kembali" }));

    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
  });

  it("menampilkan pesan koneksi saat galat bukan ApiError", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    server.use(
      http.patch(`${API}/organizer/events/:eventId`, () =>
        HttpResponse.error(),
      ),
    );

    renderWizard({ event, initialStep: 1 });
    await user.type(screen.getByLabelText(/Judul acara/), " (baru)");
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(
      await screen.findByText(
        "Terjadi kesalahan. Periksa koneksi lalu coba lagi.",
      ),
    ).toBeInTheDocument();
  });

  it("membuka langkah 3 saat server menjawab FORM_LOCKED", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    server.use(
      http.patch(`${API}/organizer/events/:eventId`, () =>
        HttpResponse.json(
          {
            error: {
              code: "FORM_LOCKED",
              message:
                "Formulir pendaftaran tidak dapat diubah karena acara sudah memiliki pendaftar.",
            },
          },
          { status: 409 },
        ),
      ),
    );

    renderWizard({ event, initialStep: 3 });
    await user.click(
      screen.getByRole("button", { name: "Ubah pertanyaan Alasan bergabung" }),
    );
    const label = screen.getByLabelText("Label");
    await user.clear(label);
    await user.type(label, "Motivasi");
    await user.click(screen.getByRole("button", { name: "Simpan pertanyaan" }));
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(
      await screen.findByText(
        "Formulir pendaftaran tidak dapat diubah karena acara sudah memiliki pendaftar.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Form pendaftaran" }),
    ).toBeInTheDocument();
  });

  it("memetakan QUOTA_BELOW_REGISTERED ke langkah 2", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture({ currentRegistered: 10 });

    seedMockOrganizerEvent(event);
    server.use(
      http.patch(`${API}/organizer/events/:eventId`, () =>
        HttpResponse.json(
          {
            error: {
              code: "QUOTA_BELOW_REGISTERED",
              message:
                "Kuota tidak boleh lebih kecil dari jumlah pendaftar saat ini.",
            },
          },
          { status: 409 },
        ),
      ),
    );

    renderWizard({ event, initialStep: 1 });
    await user.type(screen.getByLabelText(/Judul acara/), " (baru)");
    await user.click(screen.getByRole("button", { name: "Simpan draf" }));

    expect(
      await screen.findByRole("heading", { name: "Jadwal dan kuota" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(
        "Kuota tidak boleh lebih kecil dari jumlah pendaftar saat ini.",
      ).length,
    ).toBeGreaterThan(0);
  });
});
