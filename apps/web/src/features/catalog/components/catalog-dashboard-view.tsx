"use client";

import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { DateTime } from "@/components/shared/date-time";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/errors";
import type { EventSummary } from "@/lib/types/contracts";
import { useCatalog } from "../hooks";
import { parseCatalogPage } from "../page-params";
import { CatalogDashboardSkeleton } from "./catalog-dashboard-skeleton";
import { cn } from "@/lib/utils";

const CATEGORY_GRADIENT: Record<string, string> = {
  SEMINAR: "bg-gradient-to-br from-[#2563EB] to-[#1E40AF]",
  WORKSHOP: "bg-gradient-to-br from-[#9333EA] to-[#6B21A8]",
  KEPANITIAAN: "bg-gradient-to-br from-[#C2410C] to-[#9A3412]",
  LAINNYA: "bg-gradient-to-br from-[#475569] to-[#1E293B]",
};

const CATEGORY_BADGE: Record<string, { bg: string; text: string; label: string }> = {
  SEMINAR: { bg: "bg-[#DBEAFE]", text: "text-[#1D4ED8]", label: "Seminar" },
  WORKSHOP: { bg: "bg-[#F3E8FF]", text: "text-[#7E22CE]", label: "Workshop" },
  KEPANITIAAN: { bg: "bg-[#FFEDD5]", text: "text-[#C2410C]", label: "Kepanitiaan" },
  LAINNYA: { bg: "bg-[#E2E8F0]", text: "text-[#334155]", label: "Lainnya" },
};

const CATEGORY_ICON: Record<string, string> = {
  SEMINAR: "devices",
  WORKSHOP: "palette",
  KEPANITIAAN: "groups",
  LAINNYA: "event",
};

const STATUS_BADGE: Record<string, { bg: string; text: string; border: string; label: string }> = {
  OPEN: { bg: "bg-[#ECFDF5]", text: "text-[#047857]", border: "border-[#A7F3D0]", label: "Dibuka" },
  CLOSED: { bg: "bg-[#FEF2F2]", text: "text-[#B45309]", border: "border-[#FECACA]", label: "Tutup" },
  CANCELLED: { bg: "bg-[#FEF2F2]", text: "text-[#B45309]", border: "border-[#FECACA]", label: "Dibatalkan" },
};

function pageFromLocation(): number {
  return parseCatalogPage(
    new URLSearchParams(window.location.search).get("page") ?? undefined,
  );
}

export function CatalogDashboardView() {
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const { data: result, error, refetch, isLoading } = useCatalog(page);

  useEffect(() => {
    setPage(pageFromLocation());

    function handlePopState() {
      setPage(pageFromLocation());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  useEffect(() => {
    if (result && result.meta.totalPages > 0 && page > result.meta.totalPages) {
      const lastPage = result.meta.totalPages;
      setPage(lastPage);
      window.history.replaceState(
        null,
        "",
        lastPage <= 1 ? "/" : `?page=${lastPage}`,
      );
    }
  }, [page, result]);

  const events = result?.data ?? [];

  const filteredEvents = events.filter((event) => {
    const matchesCategory =
      activeCategory === "all" || event.category === activeCategory;
    const query = searchQuery.toLowerCase().trim();
    const matchesQuery =
      query === "" ||
      event.title.toLowerCase().includes(query) ||
      event.organizer.name.toLowerCase().includes(query) ||
      event.location.toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  if (isLoading && !result) {
    return <CatalogDashboardSkeleton />;
  }

  if (!result) {
    return (
      <div className="mt-[var(--space-8)]">
        <ErrorState
          error={
            error instanceof ApiError
              ? error
              : { message: "Gagal memuat katalog. Coba lagi." }
          }
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  return (
    <>
      {/* Desktop layout */}
      <section className="hidden lg:block">
        <div className="w-full max-w-[1200px] mx-auto p-6">
          {/* Page Header */}
          <div className="flex flex-col gap-2 mb-8">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary-soft text-primary-ink font-micro text-micro">
                  NEW
                </span>
                <span className="font-label text-label uppercase text-text-subtle tracking-wider">
                  Aktivitas Mahasiswa
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-micro text-text-muted bg-surface shadow-sm">
                <svg fill="none" height="13" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="13" xmlns="http://www.w3.org/2000/svg"><rect height="18" rx="2" ry="2" width="18" x="3" y="4"></rect><line x1="16" x2="16" y1="2" y2="6"></line><line x1="8" x2="8" y1="2" y2="6"></line><line x1="3" x2="21" y1="10" y2="10"></line></svg>
                Semester Ganjil 2026/2027
              </span>
              <div className="flex flex-col mt-0.5">
                <h1 className="font-h2 text-h2 text-text font-bold tracking-tight">Katalog Acara Kampus</h1>
                <p className="font-body text-body text-text-muted mt-1 leading-snug">
                  Temukan seminar, workshop, dan kepanitiaan untuk mengembangkan potensimu.
                </p>
              </div>
            </div>
          </div>

          {/* Search & Category */}
          <div className="flex flex-col gap-4 mb-8">
            <div className="relative w-full">
              <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-text-subtle text-[20px]">
                search
              </span>
              <input
                id="search-input"
                type="search"
                placeholder="Cari nama acara, topik, atau penyelenggara..."
                className="w-full h-11 pl-11 pr-4 bg-[#FFFFFF] rounded-xl border border-[#E2E8F0] text-[#0F172A] font-body text-body placeholder:text-text-subtle focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {[
                { label: "Semua", value: "all" },
                { label: "Seminar", value: "SEMINAR" },
                { label: "Workshop", value: "WORKSHOP" },
                { label: "Kepanitiaan", value: "KEPANITIAAN" },
                { label: "Lainnya", value: "LAINNYA" },
              ].map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setActiveCategory(cat.value)}
                  className={cn(
                    "category-btn whitespace-nowrap px-4 py-2 rounded-full font-label text-label transition-all",
                    activeCategory === cat.value
                      ? "bg-primary-container text-on-primary shadow-sm"
                      : "bg-surface border border-border text-text hover:bg-[#F8FAFC]",
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Event Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((event) => (
              <CatalogDashboardCard key={event.id} event={event} />
            ))}
            {filteredEvents.length === 0 && (
              <div className="col-span-3 flex flex-col items-center justify-center py-20">
                <EmptyState
                  icon={<CalendarDays className="size-6" />}
                  title="Tidak ada acara yang cocok"
                  description="Coba ganti kata kunci pencarian atau pilih kategori lainnya."
                  action={
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className={cn(
                        Button,
                        "bg-primary-container text-on-primary",
                      )}
                    >
                      Reset filter
                    </button>
                  }
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Mobile layout */}
      <section className="lg:hidden">
        <div className="w-full max-w-[375px] mx-auto px-4 space-y-6">
          {/* Page Header */}
          <div className="space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-space-xs">
              <span className="inline-flex items-center px-2.5 py-1 rounded-full font-label text-micro font-semibold uppercase tracking-wider bg-primary-soft text-primary-ink">
                AKTIVITAS MAHASISWA
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-label text-micro text-text-muted bg-surface shadow-sm">
                <svg fill="none" height="13" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="13" xmlns="http://www.w3.org/2000/svg"><rect height="18" rx="2" ry="2" width="18" x="3" y="4"></rect><line x1="16" x2="16" y1="2" y2="6"></line><line x1="8" x2="8" y1="2" y2="6"></line><line x1="3" x2="21" y1="10" y2="10"></line></svg>
                Semester Ganjil 2026/2027
              </span>
            </div>
            <div className="flex flex-col mt-0.5">
              <h1 className="font-h2 text-h2 text-text font-bold tracking-tight">Katalog Acara Kampus</h1>
              <p className="font-body text-body text-text-muted mt-1 leading-snug">
                Temukan seminar, workshop, dan kepanitiaan untuk mengembangkan potensimu.
              </p>
            </div>
          </div>

          {/* Search */}
          <div className="flex flex-col gap-space-md mb-space-xl">
            <div className="relative w-full">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-text-subtle">
                <svg fill="none" height="18" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="18" xmlns="http://www.w3.org/2000/svg"><circle cx="11" cy="11" r="8"></circle><line x1="21" x2="16.65" y1="21" y2="16.65"></line></svg>
              </div>
              <input
                id="search-input-mobile"
                type="search"
                placeholder="Cari acara, topik, penyelenggara..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface text-text font-body text-body placeholder:text-text-subtle shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-container transition-all"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-gutter px-gutter py-1">
              {[
                { label: "Semua", value: "all" },
                { label: "Seminar", value: "SEMINAR" },
                { label: "Workshop", value: "WORKSHOP" },
                { label: "Kepanitiaan", value: "KEPANITIAAN" },
                { label: "Lainnya", value: "LAINNYA" },
              ].map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setActiveCategory(cat.value)}
                  className={cn(
                    "filter-btn shrink-0 h-10 px-4 rounded-full font-label text-label font-semibold transition-all",
                    activeCategory === cat.value
                      ? "bg-primary-container text-on-primary shadow-sm"
                      : "bg-surface text-text-muted shadow-sm hover:text-text",
                  )}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Event Cards */}
          <div className="flex flex-col gap-space-lg" id="event-list-mobile">
            {filteredEvents.map((event) => (
              <CatalogDashboardCardMobile key={event.id} event={event} />
            ))}
            {filteredEvents.length === 0 && (
              <EmptyState
                icon={<CalendarDays className="size-6" />}
                title="Tidak ada acara yang cocok"
                description="Coba ganti kata kunci pencarian atau pilih kategori lainnya."
                action={
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    className={cn(
                      Button,
                      "bg-primary-container text-on-primary",
                    )}
                  >
                    Reset filter
                  </button>
                }
              />
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function CatalogDashboardCard({ event }: { event: EventSummary }) {
  const category = event.category;
  const gradientClass = CATEGORY_GRADIENT[category] ?? CATEGORY_GRADIENT.LAINNYA;
  const badge = CATEGORY_BADGE[category] ?? CATEGORY_BADGE.LAINNYA;
  const status = STATUS_BADGE[event.displayStatus as keyof typeof STATUS_BADGE] ?? STATUS_BADGE.OPEN;
  const percentage = event.maxQuota > 0
    ? Math.round((event.currentRegistered / event.maxQuota) * 100)
    : 0;
  const isFull = percentage >= 100;
  const statusLabel = event.displayStatus === "OPEN" ? "Dibuka" : event.displayStatus === "CANCELLED" ? "Dibatalkan" : event.displayStatus;

  return (
    <article
      className={cn(
        "event-card group flex flex-col bg-surface rounded-2xl border border-border overflow-hidden shadow-sm hover:border-border-strong hover:shadow-md transition-all cursor-pointer",
      )}
      data-category={category}
    >
      <div className={cn(
        "relative w-full aspect-video flex items-center justify-between overflow-hidden",
        gradientClass,
        "p-5",
      )}>
        <div className="absolute -right-6 -bottom-6 w-32 h-32 bg-white/10 rounded-full blur-2xl group-hover:scale-125 transition-transform duration-500" />
        <div className="relative z-10 flex items-center justify-between gap-2">
          <span className={cn(
            "inline-flex items-center px-3 py-1 rounded-full font-label text-label font-semibold",
            badge!.bg,
            badge!.text,
          )}>
            {badge!.label}
          </span>
          <span className={cn(
            "inline-flex items-center px-3 py-1 rounded-full font-label text-label font-semibold",
            status!.bg,
            status!.text,
            status!.border,
          )}>
            {statusLabel}
          </span>
        </div>
        <div className="relative z-10 flex items-center gap-2 text-white/90">
          <span className="material-symbols-outlined text-[20px]">{CATEGORY_ICON[category] ?? "event"}</span>
          <span className="font-micro text-micro tracking-widest uppercase font-semibold">{badge!.label}</span>
        </div>
      </div>
      <div className="p-6 flex flex-col flex-1 justify-between gap-5">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-small text-small text-text-subtle font-medium">{event.organizer.name}</span>
            <h4 className="font-h4 text-h4 text-text group-hover:text-primary-ink transition-colors line-clamp-2">{event.title}</h4>
          </div>
          <div className="flex flex-col gap-2 pt-1">
            <div className="flex items-center gap-2 text-text-muted">
              <span className="material-symbols-outlined text-[18px] text-text-subtle">calendar_today</span>
              <span className="font-small text-small"><DateTime value={event.eventDate} mode="full" /></span>
            </div>
            <div className="flex items-center gap-2 text-text-muted">
              <span className="material-symbols-outlined text-[18px] text-text-subtle">location_on</span>
              <span className="font-small text-small truncate">{event.location}</span>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center">
              <span className="font-micro text-micro text-text-subtle uppercase">Kapasitas Peserta</span>
              <span className="font-small text-small text-text-muted font-medium">{event.currentRegistered} / {event.maxQuota} terisi</span>
            </div>
            <div className="w-full h-2 bg-[#E2E8F0] rounded-full overflow-hidden border border-[#E2E8F0]">
              <div className="h-full rounded-full bg-[#2563EB]" style={{ width: `${percentage}%` }} />
            </div>
          </div>
          <button
            type="button"
            className={cn(
              "w-full h-11 rounded-xl flex items-center justify-center gap-2 transition-colors shadow-sm font-h4 text-h4",
              isFull
                ? "bg-surface-container-low text-text hover:bg-surface-container"
                : "bg-primary-container hover:bg-primary-hover active:bg-[#1E40AF] text-on-primary",
            )}
            disabled={isFull}
          >
            <span>{isFull ? "Lihat detail" : "Daftar sekarang"}</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </article>
  );
}

function CatalogDashboardCardMobile({ event }: { event: EventSummary }) {
  const category = event.category;
  const gradientClass = CATEGORY_GRADIENT[category] ?? CATEGORY_GRADIENT.LAINNYA;
  const badge = CATEGORY_BADGE[category] ?? CATEGORY_BADGE.LAINNYA;
  const status = STATUS_BADGE[event.displayStatus as keyof typeof STATUS_BADGE] ?? STATUS_BADGE.OPEN;
  const percentage = event.maxQuota > 0
    ? Math.round((event.currentRegistered / event.maxQuota) * 100)
    : 0;
  const isFull = percentage >= 100;
  const statusLabel = event.displayStatus === "OPEN" ? "Dibuka" : event.displayStatus === "CANCELLED" ? "Dibatalkan" : event.displayStatus;

  return (
    <article className="event-card flex flex-col w-full bg-surface rounded-xl shadow-sm overflow-hidden" data-category={category}>
      <div className={cn(
        "relative w-full aspect-video flex items-center justify-between overflow-hidden",
        gradientClass,
        "p-5",
      )}>
        <div className="absolute -right-6 -bottom-6 w-36 h-36 bg-[#FFFFFF]/10 rounded-full blur-xl pointer-events-none" />
        <div className="flex items-center justify-between z-10">
          <span className={cn(
            "inline-flex items-center px-2 py-0.5 rounded-full font-micro text-micro font-semibold",
            badge!.bg,
            badge!.text,
          )}>
            {badge!.label}
          </span>
          <span className={cn(
            "inline-flex items-center px-2 py-0.5 rounded-full font-micro text-micro font-semibold",
            status!.bg,
            status!.text,
          )}>
            {statusLabel}
          </span>
        </div>
        <div className="relative z-10 flex flex-col">
          <span className="font-micro text-micro tracking-widest uppercase font-bold text-on-primary/75">{badge!.label}</span>
          <h2 className="font-h3 text-h3 font-bold text-on-primary leading-tight mt-0.5 line-clamp-1">{event.title}</h2>
        </div>
      </div>
      <div className="p-4 flex flex-col gap-space-sm">
        <div className="flex flex-col">
          <span className="font-micro text-micro font-medium text-text-subtle uppercase tracking-wider">{event.organizer.name}</span>
          <h2 className="font-h4 text-h4 font-bold text-text mt-0.5 leading-snug">{event.title}</h2>
        </div>
        <div className="flex flex-col gap-1.5 py-1">
          <div className="flex items-center gap-2 font-small text-small text-text-muted">
            <svg className="shrink-0 text-text-subtle" fill="none" height="15" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="15" xmlns="http://www.w3.org/2000/svg"><rect height="18" rx="2" ry="2" width="18" x="3" y="4"></rect><line x1="16" x2="16" y1="2" y2="6"></line><line x1="8" x2="8" y1="2" y2="6"></line><line x1="3" x2="21" y1="10" y2="10"></line></svg>
            <span className="truncate"><DateTime value={event.eventDate} mode="full" /></span>
          </div>
          <div className="flex items-center gap-2 font-small text-small text-text-muted">
            <svg className="shrink-0 text-text-subtle" fill="none" height="15" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="15" xmlns="http://www.w3.org/2000/svg"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            <span className="truncate">{event.location}</span>
          </div>
        </div>
        <div className="flex flex-col gap-1.5 pt-1">
          <div className="flex items-center justify-between font-micro text-micro">
            <span className="text-text-muted">Kapasitas Peserta</span>
            <span className={`font-semibold text-text ${isFull ? "text-[#B45309]" : ""}`}>{event.currentRegistered} / {event.maxQuota} terisi</span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#E2E8F0] overflow-hidden">
            <div className={`h-full rounded-full ${isFull ? "bg-[#B45309]" : "bg-[#2563EB]"}`} style={{ width: `${percentage}%` }} />
          </div>
        </div>
        <button
          type="button"
          className={cn(
            "mt-2 w-full h-11 px-4 rounded-xl flex items-center justify-center gap-2 shadow-sm transition-colors font-label text-label font-semibold",
            isFull
              ? "bg-surface-container-low hover:bg-surface-container text-text"
              : "bg-primary-container hover:bg-primary-hover active:bg-[#1E40AF] text-on-primary",
          )}
          disabled={isFull}
        >
          <span>{isFull ? "Lihat detail" : "Daftar sekarang"}</span>
          <svg fill="none" height="16" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" viewBox="0 0 24 24" width="16" xmlns="http://www.w3.org/2000/svg"><line x1="5" x2="19" y1="12" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </button>
      </div>
    </article>
  );
}
