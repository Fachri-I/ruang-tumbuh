"use client";

import type { CSSProperties } from "react";
import { useId } from "react";
import { cn } from "@/lib/utils";

export interface LogoLoadingProps {
  size?: number; // ukuran SVG (px)
  responsiveSize?: boolean; // otomatis sesuaikan ukuran mobile (90px) & desktop (130px)
  text?: string; // default: "Memuat Ruang Tumbuh..."
  showText?: boolean; // default: true
  speed?: "normal" | "fast"; // normal: 3.6s, fast: 1.8s
  className?: string;
}

/**
 * Komponen Animasi Loading Resmi "Ruang Tumbuh"
 *
 * Filosofi Desain:
 * - Buku Terbuka: Landasan ilmu dan wadah kegiatan kampus.
 * - Tunas Hijau-Biru & Daun Mekar: Pertumbuhan potensi mahasiswa.
 * - Fajar Emas / Titik Potensi: Masa depan cerah dan pencapaian.
 *
 * Spesifikasi Siklus (Seamless 3.6 Detik Infinite Loop):
 * - 0.0s - 0.4s: Buku tertutup rapat di garis tengah vertikal.
 * - 0.4s - 1.0s: Lembaran buku mekar membuka ke kiri (blue-300) dan kanan (blue-100 / putih)
 *   menggunakan spring curve natural.
 * - 1.0s - 2.5s: Buku terbuka stabil menopang pertumbuhan tunas; garis tulang buku menjulang ke atas.
 * - 2.5s - 3.1s: Lembaran buku menutup kembali ke tengah.
 * - 3.1s - 3.6s: Buku tertutup istirahat sejenak sebelum siklus berulang.
 *
 * Tunas & Daun Tumbuh:
 * - 0.0s - 0.7s: Tersembunyi di lipatan buku (scale 0, translateY 35px).
 * - 0.7s - 1.4s: Tunas melesat naik dan mekar (daun kiri tunas blue-400, daun kanan mekar putih).
 * - 1.4s - 2.3s: Mengayun anggun di puncak mekar bersama kilau fajar emas (amber-400 / amber-200).
 * - 2.3s - 2.9s: Daun menguncup, tunas turun menyusut kembali ke dalam buku.
 * - 2.9s - 3.6s: Hilang ke dalam lipatan buku.
 */
export function LogoLoadingAnimation({
  size,
  responsiveSize = true,
  text = "Memuat Ruang Tumbuh...",
  showText = true,
  speed = "normal",
  className,
}: LogoLoadingProps) {
  const rawId = useId();
  // Buat ID aman untuk SVG defs/filter
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, "");

  const tileGradId = `rt-tile-grad-${uid}`;
  const goldGradId = `rt-gold-grad-${uid}`;
  const leftPageGradId = `rt-left-page-grad-${uid}`;
  const rightPageGradId = `rt-right-page-grad-${uid}`;
  const dropShadowId = `rt-drop-shadow-${uid}`;
  const sparkGlowId = `rt-spark-glow-${uid}`;

  // Bersihkan teks dari titik di akhir agar dianimasikan lewat 3 span dots
  const cleanText = text.replace(/\.{3}$|…$/, "");

  const svgDimensionClass = responsiveSize
    ? "w-[95px] h-[95px] sm:w-[130px] sm:h-[130px]"
    : "";

  const inlineSvgStyle = !responsiveSize && size ? { width: size, height: size } : undefined;
  const cycleStyle = {
    "--rt-cycle": speed === "fast" ? "1.8s" : "3.6s",
    "--rt-dot-cycle": speed === "fast" ? "0.8s" : "1.4s",
  } as CSSProperties;

  return (
    <div
      role="status"
      aria-live="polite"
      data-speed={speed}
      style={cycleStyle}
      className={cn("flex flex-col items-center justify-center select-none", className)}
    >
      <span className="sr-only">{text}</span>

      {/* Kontainer SVG Logo */}
      <div className={cn("relative flex items-center justify-center rt-loading-tile-box", svgDimensionClass)}>
        <svg
          viewBox="0 0 120 120"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={cn("w-full h-full overflow-visible", svgDimensionClass)}
          style={inlineSvgStyle}
          aria-hidden="true"
        >
          <defs>
            {/* Latar Belakang Tile: Cobalt Blue (37, 99, 235) -> Deep Spine Blue (29, 78, 216) */}
            <linearGradient id={tileGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgb(37, 99, 235)" />
              <stop offset="100%" stopColor="rgb(29, 78, 216)" />
            </linearGradient>

            {/* Titik Potensi / Fajar Emas: Amber 200 (253, 230, 138) -> Amber 400 (251, 191, 36) */}
            <linearGradient id={goldGradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="rgb(253, 230, 138)" />
              <stop offset="100%" stopColor="rgb(251, 191, 36)" />
            </linearGradient>

            {/* Lembar Buku Kiri: Blue 300 (147, 197, 253) */}
            <linearGradient id={leftPageGradId} x1="100%" y1="50%" x2="0%" y2="50%">
              <stop offset="0%" stopColor="rgb(191, 219, 254)" />
              <stop offset="100%" stopColor="rgb(147, 197, 253)" />
            </linearGradient>

            {/* Lembar Buku Kanan: Blue 100 (219, 234, 254) -> White (255, 255, 255) */}
            <linearGradient id={rightPageGradId} x1="0%" y1="50%" x2="100%" y2="50%">
              <stop offset="0%" stopColor="rgb(219, 234, 254)" />
              <stop offset="100%" stopColor="rgb(255, 255, 255)" />
            </linearGradient>

            {/* Filter Drop Shadow Lembut untuk Tile */}
            <filter id={dropShadowId} x="-15%" y="-10%" width="135%" height="135%">
              <feDropShadow dx="0" dy="8" stdDeviation="6" floodColor="rgb(29, 78, 216)" floodOpacity="0.28" />
            </filter>

            {/* Glow untuk Titik Fajar Emas */}
            <filter id={sparkGlowId} x="-30%" y="-30%" width="160%" height="160%">
              <feDropShadow dx="0" dy="0" stdDeviation="2.5" floodColor="rgb(251, 191, 36)" floodOpacity="0.75" />
            </filter>
          </defs>

          {/* 1. Background Tile: Rounded rectangle dengan drop shadow lembut */}
          <rect
            x="10"
            y="10"
            width="100"
            height="100"
            rx="24"
            fill={`url(#${tileGradId})`}
            filter={`url(#${dropShadowId})`}
            className="rt-tile"
          />

          {/* Border Halus Dalam Tile */}
          <rect
            x="10.5"
            y="10.5"
            width="99"
            height="99"
            rx="23.5"
            stroke="rgba(255, 255, 255, 0.2)"
            strokeWidth="1"
            fill="none"
          />

          {/* 2. Buku: Lembar Kiri, Lembar Kanan, dan Tulang Buku */}
          {/* Bayangan Dasar Buku */}
          <path
            d="M 34 85 C 44 87 56 87 60 87 C 64 87 76 87 86 85 C 80 89 60 90 34 85 Z"
            fill="rgba(15, 23, 42, 0.2)"
            className="rt-book-shadow"
          />

          {/* Lembar Buku Kiri */}
          <g className="rt-book-left">
            {/* Lapis kedalaman bawah halaman kiri */}
            <path
              d="M 60 84 C 50 84 40 81 31 78 C 32 75 33 73 34 72 C 42 75 51 78 60 79 Z"
              fill="rgba(29, 78, 216, 0.45)"
            />
            {/* Halaman utama kiri */}
            <path
              d="M 60 83 C 49 83 39 79 32 76 C 32 67 34 61 36 59 C 44 62 53 66 60 68 Z"
              fill={`url(#${leftPageGradId})`}
            />
            {/* Garis lipatan aksen kiri */}
            <path
              d="M 58 79 C 50 78 43 75 37 72"
              stroke="rgba(255, 255, 255, 0.4)"
              strokeWidth="1"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Lembar Buku Kanan */}
          <g className="rt-book-right">
            {/* Lapis kedalaman bawah halaman kanan */}
            <path
              d="M 60 84 C 70 84 80 81 89 78 C 88 75 87 73 86 72 C 78 75 69 78 60 79 Z"
              fill="rgba(29, 78, 216, 0.45)"
            />
            {/* Halaman utama kanan */}
            <path
              d="M 60 83 C 71 83 81 79 88 76 C 88 67 86 61 84 59 C 76 62 67 66 60 68 Z"
              fill={`url(#${rightPageGradId})`}
            />
            {/* Halaman aksen atas kanan (mekar putih) */}
            <path
              d="M 60 81 C 69 80 77 77 83 74 C 83 67 82 62 81 60 C 74 63 66 66 60 68 Z"
              fill="rgba(255, 255, 255, 0.85)"
            />
          </g>

          {/* Garis Tulang Buku Menjulang (Spine Line) */}
          <line
            x1="60"
            y1="85"
            x2="60"
            y2="66"
            stroke="rgb(255, 255, 255)"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="rt-spine"
          />

          {/* 3. Tunas & Daun Tumbuh (Sprout Bloom) */}
          <g className="rt-sprout">
            {/* Batang Tunas */}
            <path
              d="M 60 67 C 60 58 59 49 60 41"
              stroke="rgb(255, 255, 255)"
              strokeWidth="2.75"
              strokeLinecap="round"
              fill="none"
            />

            {/* Daun Kiri (Tunas - Blue 400) */}
            <path
              d="M 59 52 C 50 51 40 44 41 34 C 49 33 56 41 59 46 Z"
              fill="rgb(96, 165, 250)"
              stroke="rgba(255, 255, 255, 0.5)"
              strokeWidth="0.8"
              strokeLinejoin="round"
              className="rt-leaf-left"
            />

            {/* Daun Kanan (Mekar Utama - Putih Bersih) */}
            <path
              d="M 60 48 C 69 46 80 36 79 24 C 69 25 61 34 60 40 Z"
              fill="rgb(255, 255, 255)"
              className="rt-leaf-right"
            />

            {/* Tulang Daun Halus Kanan */}
            <path
              d="M 62 43 C 67 37 72 32 75 28"
              stroke="rgba(219, 234, 254, 0.7)"
              strokeWidth="0.75"
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* 4. Titik Potensi / Fajar Emas & Spark Rays */}
          <g className="rt-spark">
            {/* Lingkaran Aura Cahaya */}
            <circle
              cx="60"
              cy="20"
              r="7"
              fill="rgb(251, 191, 36)"
              opacity="0.35"
              className="rt-spark-aura"
            />

            {/* Sinar Shimmer Silang (Spark Rays) */}
            <path
              d="M 60 12 L 60 28 M 52 20 L 68 20"
              stroke="rgb(253, 230, 138)"
              strokeWidth="1.2"
              strokeLinecap="round"
              className="rt-spark-rays"
            />

            {/* Titik Utama Fajar Emas */}
            <circle
              cx="60"
              cy="20"
              r="4.2"
              fill={`url(#${goldGradId})`}
              filter={`url(#${sparkGlowId})`}
            />
          </g>
        </svg>
      </div>

      {/* 5. Teks Indikator Bawah dengan 3 Titik Berkedip Bergantian */}
      {showText && (
        <div className="mt-4 flex flex-col items-center">
          <p className="font-sans font-semibold text-xs sm:text-sm text-[rgb(71,85,105)] tracking-wide flex items-center justify-center">
            <span>{cleanText}</span>
            <span className="inline-flex ml-0.5 tracking-normal font-bold" aria-hidden="true">
              <span className="rt-dot-1">.</span>
              <span className="rt-dot-2">.</span>
              <span className="rt-dot-3">.</span>
            </span>
          </p>
        </div>
      )}

      {/* Scoped CSS Keyframes (Zero Dependency) */}
      <style>{`
        /* Kontainer Tile Breathe */
        .rt-loading-tile-box {
          animation: rt-tile-breathe var(--rt-cycle, 3.6s) ease-in-out infinite;
        }

        /* Lembar Buku Kiri */
        .rt-book-left {
          transform-box: view-box;
          transform-origin: 60px 84px;
          animation: rt-book-left-anim var(--rt-cycle, 3.6s) cubic-bezier(0.34, 1.3, 0.64, 1) infinite;
        }

        /* Lembar Buku Kanan */
        .rt-book-right {
          transform-box: view-box;
          transform-origin: 60px 84px;
          animation: rt-book-right-anim var(--rt-cycle, 3.6s) cubic-bezier(0.34, 1.3, 0.64, 1) infinite;
        }

        /* Tulang Buku Menjulang */
        .rt-spine {
          transform-box: view-box;
          transform-origin: 60px 85px;
          animation: rt-spine-anim var(--rt-cycle, 3.6s) ease-in-out infinite;
        }

        /* Tunas & Daun Tumbuh */
        .rt-sprout {
          transform-box: view-box;
          transform-origin: 60px 68px;
          animation: rt-sprout-anim var(--rt-cycle, 3.6s) cubic-bezier(0.34, 1.25, 0.64, 1) infinite;
        }

        /* Titik Fajar Emas & Spark */
        .rt-spark {
          transform-box: view-box;
          transform-origin: 60px 20px;
          animation: rt-spark-anim var(--rt-cycle, 3.6s) cubic-bezier(0.34, 1.4, 0.64, 1) infinite;
        }

        .rt-spark-rays {
          transform-box: view-box;
          transform-origin: 60px 20px;
          animation: rt-spark-rays-anim var(--rt-cycle, 3.6s) ease-in-out infinite;
        }

        /* 3 Titik Ellipsis Berkedip Bergantian */
        .rt-dot-1 {
          animation: rt-dot-anim var(--rt-dot-cycle, 1.4s) infinite 0s ease-in-out;
        }
        .rt-dot-2 {
          animation: rt-dot-anim var(--rt-dot-cycle, 1.4s) infinite 0.25s ease-in-out;
        }
        .rt-dot-3 {
          animation: rt-dot-anim var(--rt-dot-cycle, 1.4s) infinite 0.5s ease-in-out;
        }

        /* === KEYFRAMES KOREOGRAFI === */
        @keyframes rt-tile-breathe {
          0%, 100% {
            transform: scale(1);
          }
          45%, 55% {
            transform: scale(1.02);
          }
        }

        /* Buku Kiri (0.0s - 3.6s) */
        @keyframes rt-book-left-anim {
          0%, 11.1% { /* 0.0s - 0.4s: tertutup rapat di garis tengah */
            transform: scaleX(0.08) rotate(2deg);
            opacity: 0.6;
          }
          27.8% { /* 1.0s: lembaran membuka mekar penuh */
            transform: scaleX(1) rotate(0deg);
            opacity: 1;
          }
          69.4% { /* 2.5s: stabil menopang tunas */
            transform: scaleX(1) rotate(0deg);
            opacity: 1;
          }
          86.1% { /* 3.1s: lembaran menutup kembali ke tengah */
            transform: scaleX(0.08) rotate(2deg);
            opacity: 0.6;
          }
          100% { /* 3.6s: istirahat tertutup */
            transform: scaleX(0.08) rotate(2deg);
            opacity: 0.6;
          }
        }

        /* Buku Kanan (0.0s - 3.6s) */
        @keyframes rt-book-right-anim {
          0%, 11.1% { /* 0.0s - 0.4s: tertutup rapat di garis tengah */
            transform: scaleX(0.08) rotate(-2deg);
            opacity: 0.6;
          }
          27.8% { /* 1.0s: lembaran membuka mekar penuh */
            transform: scaleX(1) rotate(0deg);
            opacity: 1;
          }
          69.4% { /* 2.5s: stabil menopang tunas */
            transform: scaleX(1) rotate(0deg);
            opacity: 1;
          }
          86.1% { /* 3.1s: lembaran menutup kembali ke tengah */
            transform: scaleX(0.08) rotate(-2deg);
            opacity: 0.6;
          }
          100% { /* 3.6s: istirahat tertutup */
            transform: scaleX(0.08) rotate(-2deg);
            opacity: 0.6;
          }
        }

        /* Garis Tulang Buku Menjulang */
        @keyframes rt-spine-anim {
          0%, 11.1% {
            transform: scaleY(0.7);
            opacity: 0.6;
          }
          27.8%, 69.4% {
            transform: scaleY(1);
            opacity: 1;
          }
          86.1%, 100% {
            transform: scaleY(0.7);
            opacity: 0.6;
          }
        }

        /* Tunas Melesat Naik, Mekar, dan Mengayun (0.0s - 3.6s) */
        @keyframes rt-sprout-anim {
          0%, 19.4% { /* 0.0s - 0.7s: tersembunyi di dalam lipatan buku */
            transform: translateY(35px) scale(0);
            opacity: 0;
          }
          38.9% { /* 1.4s: melesat naik dan mekar */
            transform: translateY(0px) scale(1) rotate(0deg);
            opacity: 1;
          }
          48% { /* 1.7s: mengayun anggun di puncak mekar */
            transform: translateY(-2px) scale(1.03) rotate(2deg);
            opacity: 1;
          }
          56% { /* 2.0s: mengayun balik */
            transform: translateY(-1px) scale(1.02) rotate(-2deg);
            opacity: 1;
          }
          63.9% { /* 2.3s: bersiap turun */
            transform: translateY(0px) scale(1) rotate(0deg);
            opacity: 1;
          }
          80.6% { /* 2.9s: daun menguncup, tunas turun menyusut */
            transform: translateY(35px) scale(0);
            opacity: 0;
          }
          100% { /* 3.6s: hilang di dalam buku */
            transform: translateY(35px) scale(0);
            opacity: 0;
          }
        }

        /* Titik Potensi / Fajar Emas Spark Pop (0.0s - 3.6s) */
        @keyframes rt-spark-anim {
          0%, 36.1% { /* 0.0s - 1.3s: belum muncul */
            transform: scale(0);
            opacity: 0;
          }
          38.9% { /* 1.4s: sparkPop! */
            transform: scale(1.35);
            opacity: 1;
          }
          48% {
            transform: scale(1.05);
            opacity: 0.95;
          }
          56% {
            transform: scale(1.2);
            opacity: 1;
          }
          63.9% { /* 2.3s: meredup */
            transform: scale(0.75);
            opacity: 0.5;
          }
          72.2%, 100% {
            transform: scale(0);
            opacity: 0;
          }
        }

        /* Shimmer Star Rays Rotate & Flash */
        @keyframes rt-spark-rays-anim {
          0%, 36.1% {
            transform: scale(0) rotate(0deg);
            opacity: 0;
          }
          38.9% {
            transform: scale(1.4) rotate(45deg);
            opacity: 1;
          }
          48% {
            transform: scale(1) rotate(90deg);
            opacity: 0.7;
          }
          56% {
            transform: scale(1.25) rotate(135deg);
            opacity: 0.9;
          }
          63.9% {
            transform: scale(0.6) rotate(180deg);
            opacity: 0.3;
          }
          72.2%, 100% {
            transform: scale(0) rotate(180deg);
            opacity: 0;
          }
        }

        /* Ellipsis Dots Blink */
        @keyframes rt-dot-anim {
          0%, 20% {
            opacity: 0.2;
            transform: translateY(0);
          }
          45%, 65% {
            opacity: 1;
            transform: translateY(-2px);
          }
          85%, 100% {
            opacity: 0.2;
            transform: translateY(0);
          }
        }

        /* Aksesibilitas: prefers-reduced-motion */
        @media (prefers-reduced-motion: reduce) {
          .rt-loading-tile-box {
            animation: rt-fade-pulse 2s ease-in-out infinite !important;
          }
          .rt-book-left,
          .rt-book-right,
          .rt-spine,
          .rt-sprout,
          .rt-spark,
          .rt-spark-rays,
          .rt-tile {
            animation: none !important;
            transform: none !important;
          }
          .rt-book-left,
          .rt-book-right,
          .rt-spine,
          .rt-sprout {
            opacity: 1 !important;
          }
          .rt-spark {
            opacity: 1 !important;
            transform: scale(1) !important;
          }
          .rt-dot-1,
          .rt-dot-2,
          .rt-dot-3 {
            animation: none !important;
            opacity: 1 !important;
          }
        }

        @keyframes rt-fade-pulse {
          0%, 100% {
            opacity: 1;
          }
          50% {
            opacity: 0.55;
          }
        }
      `}</style>
    </div>
  );
}
