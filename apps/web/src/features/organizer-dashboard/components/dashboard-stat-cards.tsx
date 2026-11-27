import Link from "next/link";
import {
  CalendarCheck,
  CalendarDays,
  Clock,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { OrganizerDashboardCounts } from "@/lib/types/contracts";

export interface DashboardStatCardsProps {
  counts: OrganizerDashboardCounts;
}

interface StatCard {
  label: string;
  value: number;
  hint: string;
  href: string;
  icon: LucideIcon;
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
 */
export function DashboardStatCards({ counts }: DashboardStatCardsProps) {
  const cards: StatCard[] = [
    {
      label: "Total acara",
      value: counts.totalEvents,
      hint: "Semua acara yang Anda kelola",
      href: "/organizer/events",
      icon: CalendarDays,
    },
    {
      label: "Acara dibuka",
      value: counts.openEvents,
      hint: "Termasuk yang kuotanya penuh",
      href: "/organizer/events?tab=open",
      icon: CalendarCheck,
    },
    {
      label: "Total terdaftar",
      value: counts.totalRegistered,
      hint: "Akumulasi peserta terdaftar",
      href: "/organizer/events",
      icon: Users,
    },
    {
      label: "Menunggu seleksi",
      value: counts.pendingSelection,
      hint: "Tinjau pendaftar acara dibuka",
      href: "/organizer/events?tab=open",
      icon: Clock,
      action: "Tinjau",
    },
  ];

  return (
    <ul className="grid grid-cols-1 gap-[var(--space-4)] sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;

        return (
          <li key={card.label}>
            <Link
              href={card.href}
              className="flex h-full flex-col rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-5)] shadow-sm transition-shadow hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex items-start justify-between gap-[var(--space-2)]">
                <span className="text-label font-semibold text-text-muted">
                  {card.label}
                </span>
                <Icon
                  aria-hidden="true"
                  className="size-5 shrink-0 text-text-subtle"
                  strokeWidth={1.75}
                />
              </span>
              <span className="mt-[var(--space-3)] text-h1 font-bold tracking-tight text-text">
                {formatCount(card.value)}
              </span>
              <span className="mt-[var(--space-1)] flex items-center gap-[var(--space-1)] text-small text-text-subtle">
                {card.hint}
                {card.action ? (
                  <span className="font-semibold text-primary-ink">
                    · {card.action}
                  </span>
                ) : null}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
