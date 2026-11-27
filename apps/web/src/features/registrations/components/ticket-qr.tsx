"use client";

import { useEffect, useState } from "react";

type QrState =
  | { kind: "loading" }
  | { kind: "ready"; src: string }
  | { kind: "failed" };

/**
 * QR tiket P-09 (FRONTEND 10.1): pustaka `qrcode` dimuat dinamis tanpa SSR dan
 * dirender sebagai SVG data URL. QR hanya tampilan; pemeriksaan kehadiran
 * tetap dilakukan petugas.
 *
 * Design-stitch: SVG 160x160 dengan finder patterns yang presisi (3 kotak
 * sudut + timing + data modules). Kita generate via qrcode library dengan
 * errorCorrectionLevel "M" dan margin 1.
 */
export function TicketQr({ value }: { value: string }) {
  const [state, setState] = useState<QrState>({ kind: "loading" });

  useEffect(() => {
    let active = true;
    setState({ kind: "loading" });

    if (!value || value === "—") {
      if (active) setState({ kind: "failed" });
      return;
    }

    void import("qrcode")
      .then(({ toString }) =>
        toString(value, {
          type: "svg",
          margin: 1,
          width: 160,
          errorCorrectionLevel: "M",
          color: {
            dark: "#0F172A",
            light: "#FFFFFF",
          },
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
        width={160}
        height={160}
        className="w-40 h-40"
      />
    );
  }

  if (state.kind === "failed") {
    // Fallback: SVG placeholder yang mirip design-stitch (static QR pattern)
    return (
      <svg className="w-40 h-40 text-text" fill="none" viewBox="0 0 160 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        {/* Background white canvas */}
        <rect fill="#FFFFFF" height="160" width="160" />
        {/* Top-Left Finder Pattern */}
        <rect fill="#0F172A" height="40" rx="4" width="40" x="12" y="12" />
        <rect fill="#FFFFFF" height="28" rx="2" width="28" x="18" y="18" />
        <rect fill="#0F172A" height="16" rx="1" width="16" x="24" y="24" />
        {/* Top-Right Finder Pattern */}
        <rect fill="#0F172A" height="40" rx="4" width="40" x="108" y="12" />
        <rect fill="#FFFFFF" height="28" rx="2" width="28" x="114" y="18" />
        <rect fill="#0F172A" height="16" rx="1" width="16" x="120" y="24" />
        {/* Bottom-Left Finder Pattern */}
        <rect fill="#0F172A" height="40" rx="4" width="40" x="12" y="108" />
        <rect fill="#FFFFFF" height="28" rx="2" width="28" x="18" y="114" />
        <rect fill="#0F172A" height="16" rx="1" width="16" x="24" y="120" />
        {/* Timing & Random Data Matrix Modules */}
        <rect fill="#0F172A" height="6" width="6" x="58" y="24" />
        <rect fill="#0F172A" height="6" width="6" x="70" y="24" />
        <rect fill="#0F172A" height="6" width="6" x="82" y="24" />
        <rect fill="#0F172A" height="6" width="6" x="94" y="24" />
        <rect fill="#0F172A" height="6" width="6" x="24" y="58" />
        <rect fill="#0F172A" height="6" width="6" x="24" y="70" />
        <rect fill="#0F172A" height="6" width="6" x="24" y="82" />
        <rect fill="#0F172A" height="6" width="6" x="24" y="94" />
        {/* Center Data Grid Clusters */}
        <rect fill="#0F172A" height="12" width="12" x="60" y="60" />
        <rect fill="#0F172A" height="6" width="6" x="76" y="60" />
        <rect fill="#0F172A" height="6" width="12" x="86" y="60" />
        <rect fill="#0F172A" height="12" width="6" x="60" y="76" />
        <rect fill="#0F172A" height="12" width="12" x="70" y="76" />
        <rect fill="#0F172A" height="12" width="6" x="86" y="76" />
        <rect fill="#0F172A" height="6" width="12" x="60" y="92" />
        <rect fill="#0F172A" height="6" width="6" x="76" y="92" />
        <rect fill="#0F172A" height="6" width="12" x="86" y="92" />
        {/* Top Right Flank */}
        <rect fill="#0F172A" height="12" width="6" x="108" y="58" />
        <rect fill="#0F172A" height="6" width="12" x="120" y="64" />
        <rect fill="#0F172A" height="12" width="12" x="136" y="58" />
        <rect fill="#0F172A" height="6" width="6" x="114" y="76" />
        <rect fill="#0F172A" height="12" width="12" x="126" y="76" />
        <rect fill="#0F172A" height="6" width="12" x="108" y="92" />
        <rect fill="#0F172A" height="12" width="6" x="126" y="94" />
        <rect fill="#0F172A" height="6" width="10" x="138" y="92" />
        {/* Bottom Right Flank */}
        <rect fill="#0F172A" height="6" width="12" x="60" y="108" />
        <rect fill="#0F172A" height="12" width="6" x="76" y="114" />
        <rect fill="#0F172A" height="12" width="6" x="60" y="126" />
        <rect fill="#0F172A" height="6" width="12" x="70" y="126" />
        <rect fill="#0F172A" height="18" width="6" x="86" y="108" />
        <rect fill="#0F172A" height="6" width="18" x="60" y="142" />
        <rect fill="#0F172A" height="14" width="12" x="82" y="132" />
        <rect fill="#0F172A" height="12" width="12" x="108" y="108" />
        <rect fill="#0F172A" height="6" width="12" x="126" y="108" />
        <rect fill="#0F172A" height="12" width="6" x="142" y="114" />
        <rect fill="#0F172A" height="6" width="18" x="114" y="126" />
        <rect fill="#0F172A" height="12" width="12" x="136" y="126" />
        <rect fill="#0F172A" height="10" width="6" x="108" y="138" />
        <rect fill="#0F172A" height="10" width="12" x="120" y="138" />
      </svg>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex w-40 h-40 items-center justify-center rounded-xl border border-border bg-canvas"
    >
      <span className="font-small text-sm text-text-muted">Menyiapkan kode QR…</span>
    </div>
  );
}