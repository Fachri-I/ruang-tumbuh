// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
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
  resetMockOrganizerEvents,
  seedMockOrganizerEvent,
} from "@/mocks/handlers";
import { server } from "@/mocks/server";
import { EventWizardView } from "./event-wizard-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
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

function renderView(eventId?: string, initialStep: 1 | 2 | 3 | 4 = 1) {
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

  return render(
    <EventWizardView eventId={eventId} initialStep={initialStep} />,
    {
      wrapper: Wrapper,
    },
  );
}

beforeAll(() => {
  server.listen({ onUnhandledFrame: "error" });
});

beforeEach(() => {
  resetMockOrganizerEvents();
});

afterEach(() => {
  server.resetHandlers();
  resetMockOrganizerEvents();
});

afterAll(() => {
  server.close();
});

describe("EventWizardView (P-13)", () => {
  it("merender wizard buat acara tanpa permintaan A-26", () => {
    renderView();

    expect(
      screen.getByRole("heading", { name: "Buat acara", level: 1 }),
    ).toBeInTheDocument();
  });

  it("memuat A-26 untuk mode edit", async () => {
    const event = organizerEventFixture();
    seedMockOrganizerEvent(event);

    renderView(event.id, 1);

    expect(
      await screen.findByRole("heading", { name: "Edit acara" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Judul acara/)).toHaveValue(event.title);
  });

  it("menampilkan keadaan tidak ditemukan untuk acara organisasi lain", async () => {
    renderView("ffffffff-ffff-4fff-8fff-ffffffffffff");

    expect(await screen.findByText("Gagal memuat data")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Acara tidak ditemukan atau bukan milik organisasi Anda.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Kembali ke daftar acara" }),
    ).toHaveAttribute("href", "/organizer/events");
    expect(
      screen.queryByRole("button", { name: "Coba lagi" }),
    ).not.toBeInTheDocument();
  });
});
