import { useId } from "react";

/**
 * Elemen latar belakang dekoratif tunas & bunga geometris organik (Opsi A Ruang Tumbuh).
 *
 * - Zero-dependency: SVG vektor inline murni dengan `pointer-events-none` dan `z-0`.
 * - Hanya diterapkan pada Dashboard Mahasiswa dan Dashboard Penyelenggara (bukan Admin).
 * - Responsif:
 *   - Desktop (>= 768px / lg): Ornamen ~480px di sudut kanan atas dan kiri bawah area kerja.
 *   - Mobile (< 768px): Versi ringkas di bawah header atas & di atas bottom tab bar 56px.
 */
export function SproutBackground() {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const gradTopRightId = `rt-sprout-tr-${uid}`;
  const gradBottomLeftId = `rt-sprout-bl-${uid}`;

  return (
    <div
      data-testid="sprout-background"
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden z-0 select-none"
    >
      {/* ================= DESKTOP (>= 768px) ================= */}

      {/* 1. Sudut Kanan Atas Desktop: Ranting Kurva & Tunas Daun Mekar */}
      <svg
        className="hidden md:block absolute top-0 right-0 w-[400px] h-[400px] lg:w-[480px] lg:h-[480px] text-primary"
        viewBox="0 0 480 480"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradTopRightId} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Busur Orbit Geometris Putus-putus */}
        <circle
          cx="460"
          cy="20"
          r="210"
          stroke="#2563EB"
          strokeOpacity="0.18"
          strokeWidth="1.25"
          strokeDasharray="6 6"
        />
        <circle
          cx="460"
          cy="20"
          r="310"
          stroke="#2563EB"
          strokeOpacity="0.12"
          strokeWidth="1"
          strokeDasharray="4 8"
        />

        {/* Ranting Kurva Utama dari Sudut Kanan Atas */}
        <path
          d="M 480 18 C 395 45, 325 110, 275 195 C 245 245, 225 280, 195 310"
          stroke="#2563EB"
          strokeOpacity="0.35"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M 480 95 C 420 115, 375 155, 345 215"
          stroke="#2563EB"
          strokeOpacity="0.28"
          strokeWidth="1.35"
          strokeLinecap="round"
        />

        {/* Daun Besar Mekar 1 (Atas Tengah) */}
        <path
          d="M 358 100 C 310 68, 255 72, 232 108 C 268 136, 322 132, 358 100 Z"
          fill={`url(#${gradTopRightId})`}
          stroke="#2563EB"
          strokeOpacity="0.38"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M 354 101 C 315 98, 278 100, 245 107"
          stroke="#2563EB"
          strokeOpacity="0.25"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Daun Tunas 2 (Kiri Kurva) */}
        <path
          d="M 275 195 C 228 182, 182 198, 165 235 C 208 250, 252 232, 275 195 Z"
          fill={`url(#${gradTopRightId})`}
          stroke="#2563EB"
          strokeOpacity="0.35"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M 271 196 C 238 206, 206 218, 178 231"
          stroke="#2563EB"
          strokeOpacity="0.24"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Daun Tunas 3 (Sisi Kanan Bawah Ranting) */}
        <path
          d="M 345 215 C 365 256, 405 278, 442 268 C 430 230, 388 205, 345 215 Z"
          fill={`url(#${gradTopRightId})`}
          stroke="#2563EB"
          strokeOpacity="0.32"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />

        {/* Kuncup Daun Kecil Ujung Ranting */}
        <path
          d="M 195 310 C 175 316, 164 334, 172 350 C 190 344, 202 328, 195 310 Z"
          fill={`url(#${gradTopRightId})`}
          stroke="#2563EB"
          strokeOpacity="0.4"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />

        {/* Titik Node Biru Aksen */}
        <circle cx="275" cy="195" r="3.5" fill="#2563EB" fillOpacity="0.38" />
        <circle cx="358" cy="100" r="3.5" fill="#2563EB" fillOpacity="0.38" />
        <circle cx="195" cy="310" r="3" fill="#2563EB" fillOpacity="0.42" />
        <circle cx="298" cy="146" r="2.2" fill="#2563EB" fillOpacity="0.3" />
        <circle cx="404" cy="166" r="2.5" fill="#2563EB" fillOpacity="0.3" />
      </svg>

      {/* 2. Sudut Kiri Bawah Desktop: Rumpun Tunas Daun Muda Bertingkat */}
      <svg
        className="hidden md:block absolute bottom-0 left-0 md:left-[var(--rail-width)] lg:left-[var(--sidebar-width)] w-[400px] h-[400px] lg:w-[480px] lg:h-[480px] text-primary"
        viewBox="0 0 480 480"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id={gradBottomLeftId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#DBEAFE" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#EFF6FF" stopOpacity="0.25" />
          </linearGradient>
        </defs>

        {/* Busur Lengkung Halus Putus-putus */}
        <circle
          cx="20"
          cy="460"
          r="200"
          stroke="#2563EB"
          strokeOpacity="0.18"
          strokeWidth="1.25"
          strokeDasharray="6 6"
        />
        <circle
          cx="20"
          cy="460"
          r="295"
          stroke="#2563EB"
          strokeOpacity="0.12"
          strokeWidth="1"
          strokeDasharray="4 8"
        />

        {/* Tangkai Utama Rumpun Tunas */}
        <path
          d="M 24 480 C 44 395, 90 315, 165 245 C 195 215, 225 195, 260 180"
          stroke="#2563EB"
          strokeOpacity="0.36"
          strokeWidth="1.75"
          strokeLinecap="round"
        />
        <path
          d="M 78 480 C 98 415, 138 360, 198 320"
          stroke="#2563EB"
          strokeOpacity="0.28"
          strokeWidth="1.35"
          strokeLinecap="round"
        />

        {/* Daun Tunas Bertingkat 1 (Bawah Kiri) */}
        <path
          d="M 88 345 C 62 290, 74 235, 114 215 C 142 252, 134 310, 88 345 Z"
          fill={`url(#${gradBottomLeftId})`}
          stroke="#2563EB"
          strokeOpacity="0.38"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M 90 338 C 96 298, 104 260, 112 228"
          stroke="#2563EB"
          strokeOpacity="0.25"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Daun Tunas Bertingkat 2 (Puncak Mekar) */}
        <path
          d="M 165 245 C 196 196, 250 182, 286 205 C 266 248, 212 266, 165 245 Z"
          fill={`url(#${gradBottomLeftId})`}
          stroke="#2563EB"
          strokeOpacity="0.38"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path
          d="M 172 243 C 208 230, 244 218, 274 208"
          stroke="#2563EB"
          strokeOpacity="0.24"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Daun Tunas Bertingkat 3 (Kanan Bawah) */}
        <path
          d="M 148 370 C 190 362, 230 384, 240 422 C 198 432, 160 408, 148 370 Z"
          fill={`url(#${gradBottomLeftId})`}
          stroke="#2563EB"
          strokeOpacity="0.34"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />

        {/* Titik Node Biru */}
        <circle cx="88" cy="345" r="3.5" fill="#2563EB" fillOpacity="0.38" />
        <circle cx="165" cy="245" r="3.5" fill="#2563EB" fillOpacity="0.4" />
        <circle cx="260" cy="180" r="3" fill="#2563EB" fillOpacity="0.42" />
        <circle cx="198" cy="320" r="2.8" fill="#2563EB" fillOpacity="0.32" />
      </svg>

      {/* ================= MOBILE (< 768px) ================= */}

      {/* 3. Mobile Sudut Kanan Atas Ringkas (di bawah header) */}
      <svg
        className="md:hidden absolute top-14 right-0 w-[180px] h-[180px]"
        viewBox="0 0 180 180"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle
          cx="175"
          cy="10"
          r="90"
          stroke="#2563EB"
          strokeOpacity="0.16"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path
          d="M 180 12 C 145 24, 118 52, 98 90"
          stroke="#2563EB"
          strokeOpacity="0.32"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M 134 42 C 114 30, 90 34, 82 52 C 98 64, 120 60, 134 42 Z"
          fill={`url(#${gradTopRightId})`}
          stroke="#2563EB"
          strokeOpacity="0.35"
          strokeWidth="1.25"
        />
        <circle cx="98" cy="90" r="2.5" fill="#2563EB" fillOpacity="0.38" />
      </svg>

      {/* 4. Mobile Sudut Kiri Bawah Ringkas (aman di atas bottom tab 56px) */}
      <svg
        className="md:hidden absolute bottom-16 left-0 w-[170px] h-[160px]"
        viewBox="0 0 170 160"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle
          cx="10"
          cy="155"
          r="85"
          stroke="#2563EB"
          strokeOpacity="0.16"
          strokeWidth="1"
          strokeDasharray="4 4"
        />
        <path
          d="M 10 160 C 22 125, 45 95, 82 72"
          stroke="#2563EB"
          strokeOpacity="0.32"
          strokeWidth="1.4"
          strokeLinecap="round"
        />
        <path
          d="M 42 106 C 32 82, 40 60, 58 54 C 70 72, 62 94, 42 106 Z"
          fill={`url(#${gradBottomLeftId})`}
          stroke="#2563EB"
          strokeOpacity="0.35"
          strokeWidth="1.25"
        />
        <circle cx="82" cy="72" r="2.5" fill="#2563EB" fillOpacity="0.38" />
      </svg>
    </div>
  );
}
