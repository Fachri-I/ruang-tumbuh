// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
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
  clearMockOrganizerEvents,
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
  usePathname: () => "/",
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

function stepperItem(step: number) {
  // Stepper horizontal variant uses list items with spans, not buttons
  // Grid variant uses buttons. Use getByText for step labels.
  return screen.getByText(new RegExp(`Langkah\\s+${step}`));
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
  it("menolak lanjut tanpa judul, lalu navigasi ke langkah 2 setelah valid", async () => {
    const user = userEvent.setup();

    clearMockOrganizerEvents();
    renderWizard({});

    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Judul wajib diisi").length).toBeGreaterThan(0);
    expect(nav.replace).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText(/Judul/),
      "Seminar Literasi Digital",
    );
    await user.selectOptions(screen.getByLabelText(/Kategori/), "SEMINAR");
    await user.type(
      screen.getByLabelText(/Lokasi/),
      "Aula Kampus 3",
    );
    await user.type(
      screen.getByLabelText(/Deskripsi/),
      "Ikuti **seminar** ini.",
    );

    // No "Pratinjau deskripsi" in design-stitch - no markdown preview in component
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    // Local navigation only - no API call on step transition
    expect(nav.replace).not.toHaveBeenCalled();
    expect(
      await screen.findByRole("heading", { name: "Jadwal dan Kuota Kegiatan" }),
    ).toBeInTheDocument();
    // No draft created yet
    expect(getMockOrganizerEvents()).toHaveLength(0);
  });

  it("menyimpan draf tanpa berpindah langkah dan tidak membuat draf ganda", async () => {
    const user = userEvent.setup();

    // Use edit mode with existing event to test duplicate draft prevention
    const existingEvent = organizerEventFixture({
      title: "Workshop Figma",
      category: "WORKSHOP",
      location: "Ruang Lab Komputer",
      description: "Belajar **Figma** dasar.",
      eventDate: "2027-07-01T10:00:00.000Z",
      registrationDeadline: "2027-06-30T10:00:00.000Z",
      maxQuota: 30,
      requiresSelection: false,
      status: "DRAFT",
      displayStatus: "DRAFT",
    });
    seedMockOrganizerEvent(existingEvent);

    renderWizard({ event: existingEvent });

    // Go to step 4 directly (all fields already filled)
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ })); // to step 2
    await screen.findByRole("heading", { name: "Jadwal dan Kuota Kegiatan" });
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ })); // to step 3
    await screen.findByRole("heading", { name: "Formulir Pendaftaran Tambahan" });
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ })); // to step 4

    // Step 4 - "Simpan Draf" is available
    await screen.findByRole("heading", { name: "Tinjau dan Terbitkan" });
    await user.click(screen.getByRole("button", { name: "Simpan Draf" }));

    expect(await screen.findByText("Draf tersimpan.")).toBeInTheDocument();
    // In edit mode, clicking Simpan Draf multiple times updates the same event (no new event created)
    expect(getMockOrganizerEvents()).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Simpan Draf" }));
    await waitFor(() =>
      expect(screen.getByText("Draf tersimpan.")).toBeInTheDocument(),
    );
    expect(getMockOrganizerEvents()).toHaveLength(1);
  });

  it("memvalidasi batas pendaftaran pada langkah 2", async () => {
    const user = userEvent.setup();

    renderWizard({});

    // Fill all required fields on step 1
    await user.type(screen.getByLabelText(/Judul/), "Seminar Karier");
    await user.selectOptions(screen.getByLabelText(/Kategori/), "SEMINAR");
    await user.type(screen.getByLabelText(/Lokasi/), "Aula Kampus");
    await user.type(screen.getByLabelText(/Deskripsi/), "Seminar tentang **karier**.");
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    await screen.findByRole("heading", { name: "Jadwal dan Kuota Kegiatan" });
    // Fill step 2 fields (matching design-stitch labels)
    // Waktu mulai (event date)
    fireEvent.change(screen.getByPlaceholderText("Pilih tanggal dan jam mulai..."), {
      target: { value: "2027-07-01T10:00" },
    });
    // Waktu selesai (event end date - must be after waktu mulai)
    fireEvent.change(screen.getByPlaceholderText("Pilih tanggal dan jam selesai..."), {
      target: { value: "2027-07-01T12:00" },
    });
    // Batas pendaftaran (registration deadline - after event date to trigger error)
    fireEvent.change(screen.getByPlaceholderText("Pilih batas akhir pendaftaran..."), {
      target: { value: "2027-07-02T10:00" },
    });
    // Fill quota
    fireEvent.change(screen.getByPlaceholderText("Contoh: 100"), {
      target: { value: "50" },
    });
    // Click "Selanjutnya" - should validate step 2 and show error, stay on step 2
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    // Should stay on step 2 and show error
    expect(
      screen.getAllByText(
        "Batas pendaftaran tidak boleh melewati tanggal acara",
      ).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: "Jadwal dan Kuota Kegiatan" }),
    ).toBeInTheDocument();
  });

  it("mencegah kuota di bawah jumlah pendaftar", async () => {
    const user = userEvent.setup();

    seedMockOrganizerEvent(organizerEventFixture({ currentRegistered: 10 }));
    renderWizard({
      event: organizerEventFixture({ currentRegistered: 10 }),
      initialStep: 2,
    });

    const quota = screen.getByPlaceholderText("Contoh: 100");
    await user.clear(quota);
    await user.type(quota, "5");
    // Click "Selanjutnya" - should validate step 2 and show error, stay on step 2
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    // Should stay on step 2 and show error
    expect(
      screen.getByRole("heading", { name: "Jadwal dan Kuota Kegiatan" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText("Kuota tidak boleh di bawah jumlah pendaftar (10).")
        .length,
    ).toBeGreaterThan(0);

    // Fix quota and proceed
    await user.clear(quota);
    await user.type(quota, "12");
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    // Go to step 3
    await screen.findByRole("heading", { name: "Formulir Pendaftaran Tambahan" });
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    // Step 4 - now "Simpan Draf" is available
    await screen.findByRole("heading", { name: "Tinjau dan Terbitkan" });
    await user.click(screen.getByRole("button", { name: "Simpan Draf" }));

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

    await user.click(screen.getByRole("button", { name: /Terbitkan/ }));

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

    await user.click(screen.getByRole("button", { name: /Terbitkan/ }));

    expect(
      screen.getByText("Lengkapi data wajib sebelum menerbitkan."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Judul/)).not.toBeDisabled();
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
    await user.click(screen.getByRole("button", { name: /Terbitkan/ }));

    expect(
      (await screen.findAllByText("Lokasi acara wajib diisi.")).length,
    ).toBeGreaterThan(0);
    expect(
      screen.getByRole("heading", { name: "Informasi acara" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Lokasi/)).toHaveAttribute(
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

    // Use back button to navigate to step 2 (grid stepper doesn't support click nav)
    await user.click(screen.getByRole("button", { name: /Kembali/ }));
    expect(
      screen.getByRole("heading", { name: "Jadwal dan Kuota Kegiatan" }),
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
      screen.queryByRole("button", { name: "Simpan Draf" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Judul/)).toBeDisabled();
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

    // Use horizontal stepper (step 1) to navigate to step 4
    await user.click(stepperItem(4));
    expect(
      screen.getByRole("heading", { name: "Tinjau dan Terbitkan" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Terbitkan/ }),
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

    renderWizard({ event, initialStep: 2 });
    await user.click(screen.getByRole("checkbox"));
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    await screen.findByRole("heading", { name: "Formulir Pendaftaran Tambahan" });
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    await screen.findByRole("heading", { name: "Tinjau dan Terbitkan" });
    await user.click(screen.getByRole("button", { name: "Simpan Draf" }));

    expect(
      await screen.findByText(
        "Pilihan seleksi tidak dapat diubah setelah acara terbit.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Jadwal dan Kuota Kegiatan" }),
    ).toBeInTheDocument();
  });

  it("memetakan FORM_LOCKED dari submit step 4 ke langkah 3", async () => {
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

    // Start at step 4 (review) and try to save draft
    renderWizard({ event, initialStep: 4 });
    await user.click(screen.getByRole("button", { name: "Simpan Draf" }));

    // Should show error and navigate to step 3
    expect(
      await screen.findByText(
        "Formulir pendaftaran tidak dapat diubah karena acara sudah memiliki pendaftar.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Formulir Pendaftaran Tambahan" }),
    ).toBeInTheDocument();
  });

  it("memetakan QUOTA_BELOW_REGISTERED ke langkah 2", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    server.use(
      http.patch(`${API}/organizer/events/:eventId`, () =>
        HttpResponse.json(
          {
            error: {
              code: "QUOTA_BELOW_REGISTERED",
              message: "Kuota tidak boleh di bawah jumlah pendaftar (10).",
            },
          },
          { status: 409 },
        ),
      ),
    );

    // Start at step 2 since step 1 is already valid from fixture
    renderWizard({ event, initialStep: 2 });
    await screen.findByRole("heading", { name: "Jadwal dan Kuota Kegiatan" });

    const quota = screen.getByLabelText(/Kuota peserta/);
    await user.clear(quota);
    await user.type(quota, "5");
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    await screen.findByRole("heading", { name: "Formulir Pendaftaran Tambahan" });
    await user.click(screen.getByRole("button", { name: /Selanjutnya/ }));

    await screen.findByRole("heading", { name: "Tinjau dan Terbitkan" });
    await user.click(screen.getByRole("button", { name: "Simpan Draf" }));

    expect(
      await screen.findByText("Kuota tidak boleh di bawah jumlah pendaftar (10)."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Jadwal dan Kuota Kegiatan" }),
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

    // Start at step 4 since step 1-3 are already valid from fixture
    renderWizard({ event, initialStep: 4 });
    await screen.findByRole("heading", { name: "Tinjau dan Terbitkan" });
    await user.click(screen.getByRole("button", { name: "Simpan Draf" }));

    expect(
      await screen.findByText(
        "Terjadi kesalahan. Periksa koneksi lalu coba lagi.",
      ),
    ).toBeInTheDocument();
  });

  it("menavigasi langkah lewat stepper horizontal dan tombol kembali", async () => {
    const user = userEvent.setup();
    const event = organizerEventFixture();

    seedMockOrganizerEvent(event);
    // Start at step 1 (horizontal variant supports click navigation)
    renderWizard({ event, initialStep: 1 });

    // Wait for form to be ready (step 1 heading visible)
    await screen.findByRole("heading", { name: "Informasi acara" });

    // Click stepper item 2 (horizontal variant - use text since "Langkah 2" is in hidden sm:flex)
    await user.click(screen.getByText(/Langkah 2/));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Jadwal dan Kuota Kegiatan" }),
      ).toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: /Kembali/ }));
    await waitFor(() =>
      expect(
        screen.getByRole("heading", { name: "Informasi acara" }),
      ).toBeInTheDocument(),
    );
  });
});