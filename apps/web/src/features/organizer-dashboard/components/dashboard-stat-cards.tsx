import Link from "next/link";
import type { OrganizerDashboardCounts } from "@/lib/types/contracts";

export interface DashboardStatCardsProps {
  counts: OrganizerDashboardCounts;
}

interface StatCard {
  label: string;
  value: number;
  hint: string;
  href: string;
  // Material Symbols icon name
  icon: string;
  // Icon background color class for mobile
  iconBgClass: string;
  iconColorClass: string;
  /** Kartu "Menunggu seleksi" adalah tautan tindak lanjut (UIUX P-19). */
  action?: string;
}

function formatCount(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}

/**
 * Empat kartu ringkasan P-19 (UIUX 4). Seluruh kartu adalah tautan: tiga
 * mengarah ke daftar acara, sedangkan "Menunggu seleksi" mengarah ke tab
 * acara dibuka agar pendaftar dapat segera ditinjau.
 * 
 * Desktop: bg-surface p-5 rounded-xl shadow-sm hover:shadow-md, Material Symbols icon
 * Mobile: bg-surface rounded-2xl p-4 shadow-sm hover:shadow-md border border-border, icon in colored badge
 */
export function DashboardStatCards({ counts }: DashboardStatCardsProps) {
  const cards: StatCard[] = [
    {
      label: "Total acara",
      value: counts.totalEvents,
      hint: "Semua acara yang Anda kelola",
      href: "/organizer/events",
      icon: "calendar_today",
      iconBgClass: "bg-slate-50",
      iconColorClass: "text-slate-600",
    },
    {
      label: "Acara dibuka",
      value: counts.openEvents,
      hint: "Termasuk yang kuotanya penuh",
      href: "/organizer/events?tab=open",
      icon: "event_available",
      iconBgClass: "bg-emerald-50",
      iconColorClass: "text-emerald-600",
    },
    {
      label: "Total terdaftar",
      value: counts.totalRegistered,
      hint: "Akumulasi peserta terdaftar",
      href: "/organizer/events",
      icon: "group",
      iconBgClass: "bg-blue-50",
      iconColorClass: "text-blue-600",
    },
    {
      label: "Menunggu seleksi",
      value: counts.pendingSelection,
      hint: "Tinjau pendaftar acara dibuka",
      href: "/organizer/events?tab=open",
      icon: "schedule",
      iconBgClass: "bg-amber-50",
      iconColorClass: "text-amber-600",
      action: "Tinjau",
    },
  ];

  return (
    <ul
      className="grid grid-cols-1 gap-space-lg sm:grid-cols-2 lg:grid-cols-4 mb-space-3xl"
      role="list"
      aria-label="Ringkasan statistik acara"
    >
      {cards.map((card) => (
        <li key={card.label}>
          <Link
            href={card.href}
            className="block bg-surface rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow cursor-pointer sm:rounded-2xl sm:p-4 sm:border sm:border-border"
            aria-label={`${card.label}: ${formatCount(card.value)}`}
          >
            {/* Desktop layout: icon next to label */}
            <div className="flex items-start justify-between gap-[var(--space-2)] hidden sm:flex">
              <span className="font-label text-label text-text-muted">
                {card.label}
              </span>
              <span
                className="material-symbols-outlined text-text-subtle text-[22px] shrink-0"
                style={{ fontVariationSettings: "'FILL' 0, 'wght' 300" }}
                aria-hidden="true"
              >
                {card.icon}
              </span>
            </div>

            {/* Mobile layout: label with icon in colored badge */}
            <div className="flex items-center justify-between mb-2 sm:hidden">
              <span className="font-medium text-[13px] text-text-muted">
                {card.label}
              </span>
              <div
                className={`w-7 h-7 rounded-lg flex items-center justify-center ${card.iconBgClass} ${card.iconColorClass}`}
                aria-hidden="true"
              >
                <span
                  className="material-symbols-outlined text-[16px]"
                  style={{ fontVariationSettings: "'FILL' 0, 'wght' 400" }}
                >
                  {card.icon}
                </span>
              </div>
            </div>

            <div className="font-h1 text-h1 font-bold text-on-surface leading-tight sm:text-[24px]">
              {formatCount(card.value)}
            </div>

            <div className="mt-[var(--space-1)] font-small text-small text-text-subtle sm:font-micro sm:text-micro sm:mt-1">
              {card.hint}
              {card.action ? (
                <span className="font-semibold text-primary-ink ml-1">
                  · {card.action}
                </span>
              ) : null}
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}