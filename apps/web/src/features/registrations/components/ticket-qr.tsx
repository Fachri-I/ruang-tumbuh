"use client";

import { useEffect, useState } from "react";

type QrState =
  { kind: "loading" } | { kind: "ready"; src: string } | { kind: "failed" };

/**
 * QR tiket P-09 (FRONTEND 10.1): pustaka `qrcode` dimuat dinamis tanpa SSR dan
 * dirender sebagai SVG data URL agar tidak memerlukan canvas. QR hanya
 * tampilan; pemeriksaan kehadiran tetap dilakukan petugas.
 */
export function TicketQr({ value }: { value: string }) {
  const [state, setState] = useState<QrState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });

    void import("qrcode")
      .then(({ toString }) =>
        toString(value, {
          type: "svg",
          margin: 1,
          width: 220,
          errorCorrectionLevel: "M",
        }),
      )
      .then((svg) => {
        if (!active) return;
        setState({
          kind: "ready",
          src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
        });
      })
      .catch(() => {
        if (active) setState({ kind: "failed" });
      });

    return () => {
      active = false;
    };
  }, [value]);

  if (state.kind === "ready") {
    return (
      <img
        src={state.src}
        alt={`Kode QR tiket ${value}`}
        width={220}
        height={220}
        className="size-[220px] rounded-[var(--radius-lg)] bg-surface p-[var(--space-2)]"
      />
    );
  }

  if (state.kind === "failed") {
    return (
      <p className="text-small text-text-muted">
        Kode QR tidak dapat ditampilkan. Tunjukkan kode tiket di bawah kepada
        petugas.
      </p>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex size-[220px] items-center justify-center rounded-[var(--radius-lg)] border border-border bg-canvas"
    >
      <span className="text-small text-text-muted">Menyiapkan kode QR…</span>
    </div>
  );
}
