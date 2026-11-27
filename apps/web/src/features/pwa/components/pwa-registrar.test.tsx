// @vitest-environment jsdom
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { reloadWindow } from "@/lib/pwa/reload-window";
import { PwaRegistrar } from "./pwa-registrar";

vi.mock("@/lib/pwa/reload-window", () => ({ reloadWindow: vi.fn() }));

interface FakeWorker {
  state: ServiceWorkerState;
  postMessage: ReturnType<typeof vi.fn>;
  addEventListener: ReturnType<typeof vi.fn>;
  removeEventListener: ReturnType<typeof vi.fn>;
}

function createWorker(state: ServiceWorkerState = "installed"): FakeWorker {
  return {
    state,
    postMessage: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };
}

function installServiceWorker(options: {
  waiting?: FakeWorker | null;
  controller?: object | null;
}) {
  const controllerListeners = new Set<(event: Event) => void>();
  const registration = {
    waiting: options.waiting ?? null,
    installing: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  } as unknown as ServiceWorkerRegistration;

  const container = {
    controller: options.controller ?? null,
    register: vi.fn().mockResolvedValue(registration),
    addEventListener: vi.fn(
      (type: string, listener: (event: Event) => void) => {
        if (type === "controllerchange") controllerListeners.add(listener);
      },
    ),
    removeEventListener: vi.fn(
      (type: string, listener: (event: Event) => void) => {
        if (type === "controllerchange") controllerListeners.delete(listener);
      },
    ),
  };

  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: container,
  });

  return {
    container,
    registration,
    emitControllerChange() {
      for (const listener of controllerListeners) {
        listener(new Event("controllerchange"));
      }
    },
  };
}

afterEach(() => {
  Reflect.deleteProperty(navigator, "serviceWorker");
});

beforeEach(() => {
  vi.mocked(reloadWindow).mockClear();
});

describe("PwaRegistrar", () => {
  it("tidak mendaftarkan service worker saat dinonaktifkan", () => {
    const { container } = installServiceWorker({});

    render(<PwaRegistrar enabled={false} />);

    expect(container.register).not.toHaveBeenCalled();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("mendaftarkan /sw.js dengan scope root dan cache pembaruan dimatikan", async () => {
    const { container } = installServiceWorker({});

    render(<PwaRegistrar enabled />);

    await waitFor(() => {
      expect(container.register).toHaveBeenCalledWith("/sw.js", {
        scope: "/",
        updateViaCache: "none",
      });
    });
  });

  it("menampilkan banner dan mengaktifkan versi baru setelah tombol ditekan", async () => {
    const waiting = createWorker();
    const { emitControllerChange } = installServiceWorker({
      waiting,
      controller: {},
    });

    render(<PwaRegistrar enabled />);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Versi baru Ruang Tumbuh tersedia.",
    );

    fireEvent.click(screen.getByRole("button", { name: "Muat ulang" }));

    expect(waiting.postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    expect(reloadWindow).not.toHaveBeenCalled();

    act(() => emitControllerChange());

    expect(reloadWindow).toHaveBeenCalledTimes(1);
  });

  it("tidak menampilkan banner pada instalasi pertama", async () => {
    const waiting = createWorker();
    const { container } = installServiceWorker({
      waiting,
      controller: null,
    });

    render(<PwaRegistrar enabled />);

    await waitFor(() => expect(container.register).toHaveBeenCalledTimes(1));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByRole("status")).toBeNull();
  });

  it("tidak menampilkan banner saat belum ada versi menunggu", async () => {
    const { container } = installServiceWorker({ controller: {} });

    render(<PwaRegistrar enabled />);

    await waitFor(() => expect(container.register).toHaveBeenCalledTimes(1));
    await act(async () => {
      await Promise.resolve();
    });

    expect(screen.queryByRole("status")).toBeNull();
  });
});
