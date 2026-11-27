// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { ErrorState } from "./error-state";

describe("ErrorState", () => {
  it("menampilkan pesan galat dan requestId", () => {
    render(
      <ErrorState
        error={
          new ApiError(
            500,
            "INTERNAL_ERROR",
            "Terjadi kesalahan. Coba lagi.",
            [],
            "req-123",
          )
        }
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Terjadi kesalahan. Coba lagi.",
    );
    expect(screen.getByText("req-123")).toBeInTheDocument();
  });

  it("memanggil onRetry saat tombol Coba lagi diklik", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <ErrorState
        error={new ApiError(500, "INTERNAL_ERROR", "Gagal")}
        onRetry={onRetry}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Coba lagi/ }));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("tidak menampilkan tombol tanpa onRetry", () => {
    render(
      <ErrorState error={new ApiError(404, "EVENT_NOT_FOUND", "Tidak ada")} />,
    );

    expect(
      screen.queryByRole("button", { name: /Coba lagi/ }),
    ).not.toBeInTheDocument();
  });
});
