"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Search, SearchX, X } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { EventCard } from "@/components/shared/event-card";
import { Pagination } from "@/components/shared/pagination";
import { ApiError } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import type { EventCategory } from "@ruang-tumbuh/shared";
import { useCatalog } from "../hooks";
import { parseCatalogPage } from "../page-params";
import { CatalogCardSkeletons } from "./catalog-skeleton";

const CATEGORIES: { id: "ALL" | EventCategory; label: string }[] = [
  { id: "ALL", label: "Semua" },
  { id: "SEMINAR", label: "Seminar" },
  { id: "WORKSHOP", label: "Workshop" },
  { id: "KEPANITIAAN", label: "Kepanitiaan" },
  { id: "LAINNYA", label: "Lainnya" },
];

function pageFromLocation(): number {
  return parseCatalogPage(
    new URLSearchParams(window.location.search).get("page") ?? undefined,
  );
}

/**
 * P-01 (FRONTEND 3.1, match design-stitch & Motion Enhancement):
 * - Search bar real-time (debounce 250ms, ikon Search, tombol Clear X)
 * - Filter kategori pill tabs (desktop flex-wrap, mobile horizontal scroll track)
 * - Section header dengan counter dinamis "Menampilkan X kegiatan"
 * - Grid 3 kolom (>=1024px), 2 kolom (768-1023px), 1 kolom (<768px/375px)
 * - Empty state khusus saat filter/pencarian tidak ditemukan (lingkaran 48px #EFF6FF, SearchX, tombol reset)
 * - Animasi masuk bertingkat (staggered entrance) dengan slide-up dan fade-in
 * - Halaman 1 di-*hydrate* dari Server Component; halaman lain diambil klien
 *   lewat A-11 dan URL diperbarui dengan `history.pushState`.
 */
export function CatalogView() {
  const [page, setPage] = useState(1);
  const { data: result, error, refetch, isLoading } = useCatalog(page);

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | EventCategory>("ALL");

  // Debounce search query (250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setPage(pageFromLocation());

    function handlePopState() {
      setPage(pageFromLocation());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  // Tautan lama `?page=` di luar jangkauan diarahkan ke halaman terakhir
  useEffect(() => {
    if (result && result.meta.totalPages > 0 && page > result.meta.totalPages) {
      const lastPage = result.meta.totalPages;

      setPage(lastPage);
      window.history.replaceState(
        null,
        "",
        lastPage <= 1 ? "/" : `/?page=${lastPage}`,
      );
    }
  }, [page, result]);

  function goToPage(next: number) {
    setPage(next);
    window.history.pushState(null, "", next <= 1 ? "/" : `/?page=${next}`);
  }

  function handleClearSearch() {
    setSearchQuery("");
    setDebouncedSearch("");
  }

  function handleResetFilters() {
    setSearchQuery("");
    setDebouncedSearch("");
    setSelectedCategory("ALL");
  }

  // Filter kegiatan berdasarkan kategori dan pencarian live
  const events = result?.data ?? [];

  // Hitung jumlah kegiatan per kategori untuk badge count pada pill tab
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: events.length };
    for (const e of events) {
      counts[e.category] = (counts[e.category] ?? 0) + 1;
    }
    return counts;
  }, [events]);
  const filteredEvents = useMemo(() => {
    return events.filter((event) => {
      // Filter kategori
      if (selectedCategory !== "ALL" && event.category !== selectedCategory) {
        return false;
      }

      // Filter pencarian: judul kegiatan, nama penyelenggara, dan lokasi
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.toLowerCase().trim();
        const matchTitle = event.title.toLowerCase().includes(q);
        const matchOrganizer = event.organizer.name.toLowerCase().includes(q);
        const matchLocation = event.location.toLowerCase().includes(q);
        if (!matchTitle && !matchOrganizer && !matchLocation) {
          return false;
        }
      }

      return true;
    });
  }, [events, selectedCategory, debouncedSearch]);

  if (isLoading && !result) {
    return (
      <div className="mt-[var(--space-8)]" aria-hidden="true">
        <CatalogCardSkeletons />
      </div>
    );
  }

  if (!result) {
    if (error) {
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
      <div className="mt-[var(--space-8)]" aria-hidden="true">
        <CatalogCardSkeletons />
      </div>
    );
  }

  const { meta } = result;

  return (
    <section aria-labelledby="catalog-heading">
      {/* HEADER & INTRO SECTION (sesuai Stitch + hero fade-in) */}
      <section className="flex flex-col items-start animate-hero-fade">
        <p className="text-xs uppercase tracking-wider text-primary-ink font-bold">
          Katalog kegiatan
        </p>
        <h1 className="mt-[var(--space-2)] text-2xl md:text-[28px] font-bold text-text tracking-tight">
          Temukan kegiatan kampus
        </h1>
        <p className="mt-[var(--space-2)] max-w-2xl text-base leading-relaxed text-text-muted">
          Lihat kegiatan terbaru dari organisasi kampus dan daftar dalam beberapa
          klik.
        </p>
      </section>

      {/* SEARCH BAR (Lebar penuh, tinggi min 44px, border #CBD5E1, fokus ring-2 #2563EB, radius 12px) */}
      <div className="w-full mt-6">
        <div className="relative w-full rounded-[12px] transition-all duration-200 focus-within:ring-2 focus-within:ring-[#2563EB] focus-within:ring-offset-2">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#475569]">
            <Search className="w-5 h-5" aria-hidden="true" />
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari acara, seminar, atau organisasi..."
            aria-label="Cari acara, seminar, atau organisasi"
            className="w-full h-[44px] min-h-[44px] pl-11 pr-11 py-2.5 rounded-[12px] bg-white border border-[#CBD5E1] text-[#0F172A] text-sm placeholder:text-[#475569]/70 focus:outline-none transition-all shadow-xs"
          />
          {searchQuery.length > 0 && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Hapus pencarian"
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-[#475569] hover:text-[#0F172A] cursor-pointer transition-all duration-150 active:scale-95"
            >
              <div className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-slate-100 transition-colors">
                <X className="w-4 h-4" aria-hidden="true" />
              </div>
            </button>
          )}
        </div>
      </div>

      {/* FILTER KATEGORI (Pill Tabs dengan Horizontal Scroll Track di Mobile) */}
      <div
        role="tablist"
        aria-label="Filter kategori kegiatan"
        className="overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden flex gap-2 w-full mt-4 pb-1 select-none"
      >
        {CATEGORIES.map((cat) => {
          const isActive = selectedCategory === cat.id;
          const count = categoryCounts[cat.id] ?? 0;
          return (
            <button
              key={cat.id}
              role="tab"
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              aria-selected={isActive}
              aria-label={cat.label}
              className={cn(
                "min-h-[38px] px-3.5 py-1.5 rounded-full font-semibold text-[13px] sm:text-sm whitespace-nowrap transition-all duration-200 active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shrink-0",
                isActive
                  ? "bg-[#2563EB] text-white shadow-xs"
                  : "bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:border-[#BFDBFE]"
              )}
            >
              <span>{cat.label}</span>
              <span
                aria-hidden="true"
                className={cn(
                  "px-1.5 py-0.5 text-xs rounded-full transition-opacity duration-200 font-medium",
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-[#475569]"
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* SECTION HEADER (Judul + Counter Dinamis "Menampilkan X kegiatan") */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 mt-8 mb-6">
        <h2
          id="catalog-heading"
          className="text-xl md:text-2xl font-bold text-text tracking-tight"
        >
          Kegiatan terbaru
        </h2>
        <p className="text-xs md:text-sm text-text-muted font-normal">
          Menampilkan {filteredEvents.length} kegiatan
        </p>
      </div>

      {/* EVENT CARDS GRID / EMPTY STATES */}
      {events.length === 0 ? (
        <EmptyState
          icon={<CalendarDays aria-hidden="true" className="size-6" />}
          title="Belum ada kegiatan yang membuka pendaftaran"
          description="Kegiatan baru dari organisasi kampus akan muncul di sini. Cek lagi nanti, ya."
        />
      ) : filteredEvents.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 px-4 text-center rounded-[16px] border border-[#E2E8F0] bg-white w-full shadow-xs">
          <div className="w-12 h-12 rounded-full bg-[#EFF6FF] flex items-center justify-center text-[#2563EB] mb-3">
            <SearchX className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-[#0F172A] mb-1">
            Kegiatan tidak ditemukan
          </h3>
          <p className="text-xs sm:text-sm text-[#475569] max-w-sm mb-4">
            Tidak ada kegiatan yang sesuai dengan kata kunci atau filter yang Anda
            pilih. Coba gunakan kata kunci lain.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="min-h-[44px] px-4 py-2.5 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-[12px] transition-colors shadow-sm cursor-pointer flex items-center justify-center"
          >
            Reset Pencarian & Filter
          </button>
        </div>
      ) : (
        <div
          key={`${selectedCategory}-${debouncedSearch}`}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full"
        >
          {filteredEvents.map((event, index) => (
            <div
              key={event.id}
              className="animate-card-enter group h-full flex flex-col"
              style={
                {
                  "--stagger": Math.min(index, 8),
                } as React.CSSProperties
              }
            >
              <EventCard event={event} index={index} />
            </div>
          ))}
        </div>
      )}

      {/* PAGINATION */}
      {meta.totalItems > 0 &&
      filteredEvents.length > 0 &&
      selectedCategory === "ALL" &&
      !debouncedSearch ? (
        <div className="flex items-center justify-center gap-[var(--space-4)] mt-[var(--space-12)] mb-[var(--space-8)]">
          <Pagination meta={{ ...meta, page }} onPage={goToPage} />
        </div>
      ) : null}
    </section>
  );
}
