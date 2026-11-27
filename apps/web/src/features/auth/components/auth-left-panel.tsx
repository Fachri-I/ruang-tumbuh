"use client";

import { Building2 } from "lucide-react";

/**
 * Panel kiri gradien biru + ilustrasi gedung (design-stitch exact match untuk P-03).
 * Acuan visual: `docs/design-stitch/mahasiswa/P-03_daftar-akun/desktop/index.html`
 * dan `docs/design-stitch/mahasiswa/P-04_login/desktop/index.html`
 */
export function AuthLeftPanel() {
  return (
    <aside
      className="relative hidden lg:block w-1/2 min-h-[100dvh] overflow-hidden bg-gradient-to-br from-[#2F6DF2] via-[#2563EB] to-[#1D62E8] p-[56px_64px_0] flex flex-col text-white"
      aria-hidden="true"
    >
      {/* Decorative circles */}
      <span
        className="absolute top-[-300px] right-[-120px] size-[520px] rounded-full border border-white/12 pointer-events-none"
      />
      <span
        className="absolute bottom-[-480px] left-[-200px] size-[760px] rounded-full border border-white/12 pointer-events-none"
      />

      {/* Logo */}
      <div className="relative z-10 flex items-center gap-3 font-bold text-[22px] tracking-[-0.02em]">
        <span className="size-10 rounded-[10px] bg-white text-[#2563EB] grid place-items-center">
          <Building2 aria-hidden="true" className="size-[22px]" strokeWidth={2} />
        </span>
        RuangTumbuh
      </div>

      {/* Hero content */}
      <div className="relative z-10 flex-1 flex flex-col justify-center max-w-[460px] pt-[80px]">
        <div className="text-[12px] font-semibold tracking-[0.08em] uppercase text-white/80 mb-[14px]">
          Ruang Bertumbuh Mahasiswa
        </div>
        <h1 className="text-[48px] leading-[1.05] font-extrabold tracking-[-0.035em] mb-[22px]">
          Satu Ruang,<br />Banyak Peluang
        </h1>
        <p className="text-[17px] leading-[1.65] text-white/90">
          Temukan kegiatan terbaik, bangun pengalaman, dan siapkan karirmu bersama RuangTumbuh.
        </p>
      </div>

      {/* Decorative pills */}
      <span className="absolute bottom-[260px] left-[110px] size-[64px] h-[14px] rounded-full bg-white/22 pointer-events-none" />
      <span className="absolute bottom-[280px] right-[150px] size-[56px] h-[14px] rounded-full bg-white/22 pointer-events-none" />

      {/* Building illustration */}
      <svg
        className="relative z-10 w-full max-w-[440px] mx-auto block flex-none h-auto mt-auto"
        viewBox="0 0 440 240"
        preserveAspectRatio="xMidYMax meet"
        aria-hidden="true"
      >
        <rect x="36" y="150" width="8" height="90" rx="4" fill="#93c5fd" />
        <rect x="396" y="150" width="8" height="90" rx="4" fill="#93c5fd" />
        <circle cx="58" cy="108" r="46" fill="#84cc16" />
        <circle cx="50" cy="100" r="34" fill="#a3e635" />
        <circle cx="384" cy="108" r="46" fill="#84cc16" />
        <circle cx="392" cy="100" r="34" fill="#a3e635" />
        <rect x="76" y="120" width="288" height="120" rx="8" fill="#eff6ff" />
        <g fill="#93c5fd">
          <rect x="92" y="136" width="14" height="14" rx="2" />
          <rect x="116" y="136" width="14" height="14" rx="2" />
          <rect x="140" y="136" width="14" height="14" rx="2" />
          <rect x="92" y="164" width="14" height="14" rx="2" />
          <rect x="116" y="164" width="14" height="14" rx="2" />
          <rect x="140" y="164" width="14" height="14" rx="2" />
          <rect x="92" y="192" width="14" height="14" rx="2" />
          <rect x="116" y="192" width="14" height="14" rx="2" />
          <rect x="140" y="192" width="14" height="14" rx="2" />
          <rect x="286" y="136" width="14" height="14" rx="2" />
          <rect x="310" y="136" width="14" height="14" rx="2" />
          <rect x="334" y="136" width="14" height="14" rx="2" />
          <rect x="286" y="164" width="14" height="14" rx="2" />
          <rect x="310" y="164" width="14" height="14" rx="2" />
          <rect x="334" y="164" width="14" height="14" rx="2" />
          <rect x="286" y="192" width="14" height="14" rx="2" />
          <rect x="310" y="192" width="14" height="14" rx="2" />
          <rect x="334" y="192" width="14" height="14" rx="2" />
        </g>
        <path d="M160 70 L220 28 L280 70 V240 H160 Z" fill="#fff" />
        <path d="M152 76 L220 24 L288 76" fill="none" stroke="#dbeafe" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="220" cy="84" r="22" fill="#1d4ed8" />
        <path d="M214 74 V88 H226" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <g fill="#60a5fa">
          <circle cx="180" cy="124" r="3.5" />
          <circle cx="192" cy="124" r="3.5" />
          <circle cx="204" cy="124" r="3.5" />
          <circle cx="216" cy="124" r="3.5" />
          <circle cx="228" cy="124" r="3.5" />
          <circle cx="240" cy="124" r="3.5" />
          <circle cx="252" cy="124" r="3.5" />
          <circle cx="264" cy="124" r="3.5" />
        </g>
        <path d="M198 240 V180 A22 22 0 0 1 242 180 V240 Z" fill="#1e40af" />
        <path d="M208 240 V184 A12 12 0 0 1 232 184 V240 Z" fill="#1e3a8a" />
      </svg>
    </aside>
  );
}