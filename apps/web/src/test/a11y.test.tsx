// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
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
import {
  CATALOG,
  EVENT_DETAILS,
  MOCK_REGISTRATION_ID,
  studentRegistrationFixture,
} from "@/mocks/fixtures";
import {
  resetMockEventDetails,
  resetMockRegistrations,
  resetMockStudentProfile,
  seedMockRegistration,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { qk } from "@/lib/api/query-keys";
import { CatalogView } from "@/features/catalog/components/catalog-view";
import {
  EventBreadcrumb,
  EventDetailContent,
} from "@/features/catalog/components/event-detail";
import { RegistrationCard } from "@/features/registrations/components/registration-card";
import { RegistrationsView } from "@/features/registrations/components/registrations-view";
import { TicketView } from "@/features/registrations/components/ticket-view";
import { ProfileView } from "@/features/student-profile/components/profile-view";
import { ForgotPasswordView } from "@/features/auth/components/forgot-password-view";
import { LoginView } from "@/features/auth/components/login-view";
import { ResetPasswordView } from "@/features/auth/components/reset-password-view";
import { SignupView } from "@/features/auth/components/signup-view";
import { VerifyEmailView } from "@/features/auth/components/verify-email-view";
import {
  A11Y_VIEWPORTS,
  expectNoSeriousViolations,
  seriousViolations,
  setViewportWidth,
} from "./axe";

/**
 * QA W4-12 (FRONTEND 11.3): `axe` pada P-01 sampai P-10 di lebar 375 dan
 * 1280 px. Komponen halaman dirender dengan MSW; lebar viewport disimulasikan
 * karena jsdom tidak menghitung layout (lihat `src/test/axe.ts`).
 */
const API = "*/api/v1";
const TOKEN = "r".repeat(43);

const nav = vi.hoisted(() => ({ push: vi.fn(), search: "" }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push }),
  useSearchParams: () => new URLSearchParams(nav.search),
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

function renderUi(ui: ReactNode, seed?: (client: QueryClient) => void): void {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  seed?.(client);

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  }

  render(ui, { wrapper: Wrapper });
}

function guestSession(): void {
  server.use(
    http.get(`${API}/auth/me`, () =>
      HttpResponse.json(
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

beforeEach(() => {
  window.history.replaceState(null, "", "/");
  nav.search = "";
});

afterEach(() => {
  server.resetHandlers();
  resetMockRegistrations();
  resetMockEventDetails();
  resetMockStudentProfile();
});

afterAll(() => {
  server.close();
});

describe.each(A11Y_VIEWPORTS)("aksesibilitas pada %i px", (width) => {
  it("P-01 katalog", async () => {
    setViewportWidth(width);
    renderUi(<CatalogView />, (client) => {
      client.setQueryData(qk.catalog({ page: 1 }), {
        data: CATALOG,
        meta: {
          page: 1,
          pageSize: 12,
          totalItems: CATALOG.length,
          totalPages: 1,
        },
      });
    });

    await screen.findByRole("heading", { name: "Kegiatan terbaru" });
    await expectNoSeriousViolations(document.body);
  });

  it("P-02 detail acara", async () => {
    const event = EVENT_DETAILS[0]!;

    setViewportWidth(width);
    guestSession();
    renderUi(
      <main id="main">
        <EventBreadcrumb />
        <EventDetailContent event={event} />
        <RegistrationCard eventId={event.id} />
      </main>,
      (client) => client.setQueryData(qk.event(event.id), event),
    );

    await screen.findByRole("heading", { name: "Pendaftaran" });
    await expectNoSeriousViolations(document.body);
  });

  it("P-03 daftar akun", async () => {
    setViewportWidth(width);
    renderUi(<SignupView />);

    // Mobile (375px) uses "Daftar akun", Desktop (1280px) uses "Buat Akun Anda"
    const expectedHeading = width < 900 ? "Daftar akun" : "Buat Akun Anda";
    await screen.findByRole("heading", { name: expectedHeading });
    await expectNoSeriousViolations(document.body);
  });

  it("P-04 masuk", async () => {
    setViewportWidth(width);
    renderUi(<LoginView />);

    await screen.findByRole("heading", { name: "Masuk ke RuangTumbuh" });
    await expectNoSeriousViolations(document.body);
  });

  it("P-05 verifikasi email", async () => {
    setViewportWidth(width);
    renderUi(
      <VerifyEmailView
        initialToken={null}
        initialEmail="nabila.r@gmail.com"
        sessionAccountType={null}
      />,
    );

    await screen.findByRole("heading", { name: "Verifikasi email Anda dulu" });
    await expectNoSeriousViolations(document.body);
  });

  it("P-06 lupa kata sandi", async () => {
    setViewportWidth(width);
    renderUi(<ForgotPasswordView />);

    await screen.findByRole("heading", { name: "Lupa kata sandi" });
    await expectNoSeriousViolations(document.body);
  });

  it("P-07 reset kata sandi", async () => {
    nav.search = `?token=${TOKEN}`;
    setViewportWidth(width);
    renderUi(<ResetPasswordView />);

    await screen.findByLabelText("Kata sandi baru");
    await expectNoSeriousViolations(document.body);
  });

  it("P-08 pendaftaran saya", async () => {
    const registration = studentRegistrationFixture(
      EVENT_DETAILS[1]!.id,
      "REGISTERED",
      { id: MOCK_REGISTRATION_ID },
    );

    seedMockRegistration(registration);
    setViewportWidth(width);
    window.history.replaceState(null, "", "/student/registrations");
    renderUi(<RegistrationsView />);

    await screen.findByRole("heading", { name: "Pendaftaran saya" });
    await waitFor(() =>
      expect(screen.getByText("Lihat tiket")).toBeInTheDocument(),
    );
    await expectNoSeriousViolations(document.body);
  });

  it("P-09 e-ticket", async () => {
    seedMockRegistration(
      studentRegistrationFixture(EVENT_DETAILS[0]!.id, "REGISTERED", {
        id: MOCK_REGISTRATION_ID,
      }),
    );
    setViewportWidth(width);
    renderUi(<TicketView registrationId={MOCK_REGISTRATION_ID} />);

    await screen.findByRole("heading", { name: "Pendaftaran Diterima" });
    await expectNoSeriousViolations(document.body);
  });

  it("P-10 profil mahasiswa", async () => {
    setViewportWidth(width);
    renderUi(<ProfileView />);

    await screen.findByRole("heading", { name: "Data diri" });
    await expectNoSeriousViolations(document.body);
  });
});

/**
 * Kontrol harness: memastikan `axe.run` benar-benar memeriksa DOM di jsdom,
 * sehingga 20 uji halaman di atas tidak lolos karena pemeriksaan kosong.
 */
describe("harness axe", () => {
  it("mendeteksi gambar tanpa alt sebagai pelanggaran serius", async () => {
    renderUi(<img src="/poster.png" />);

    const violations = await seriousViolations(document.body);

    expect(violations.map((violation) => violation.id)).toContain("image-alt");
  });
});
