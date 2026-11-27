"use client";

import { useEffect, useState } from "react";
import { CalendarDays } from "lucide-react";
import { EmptyState } from "@/components/feedback/empty-state";
import { ErrorState } from "@/components/feedback/error-state";
import { EventCard } from "@/components/shared/event-card";
import { Pagination } from "@/components/shared/pagination";
import { ApiError } from "@/lib/api/errors";
import { useCatalog } from "../hooks";
import { parseCatalogPage } from "../page-params";
import { CatalogCardSkeletons } from "./catalog-skeleton";

function pageFromLocation(): number {
  return parseCatalogPage(
    new URLSearchParams(window.location.search).get("page") ?? undefined,
  );
}

/**
 * P-01 (FRONTEND 3.1, match design-stitch): layout grid 3 kolom di ≥1024px,
 * icon Material (lucide), badge pill, quota meter 6px.
 * Halaman 1 di-*hydrate* dari Server Component; halaman lain diambil klien
 * lewat A-11 dan URL diperbarui dengan `history.pushState` agar route `/`
 * tetap statis/ISR.
 */
export function CatalogView() {
  const [page, setPage] = useState(1);
  const { data: result, error, refetch, isLoading } = useCatalog(page);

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

  const { data: events, meta } = result;

  return (
    <section aria-labelledby="catalog-heading" className="mt-[var(--space-8)]">
      {/* HEADER & INTRO SECTION (sesuai Stitch) */}
      <section className="flex flex-col items-start pt-2">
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

      {/* SECTION HEADER - persis design-stitch: "Menampilkan 6 kegiatan" (fixed) */}
      <div className="flex items-center justify-between mt-8 mb-6">
        <h2
          id="catalog-heading"
          className="text-xl md:text-2xl font-bold text-text tracking-tight"
        >
          Kegiatan terbaru
        </h2>
        <p className="text-xs md:text-sm text-text-muted font-normal">
          Menampilkan 6 kegiatan
        </p>
      </div>

      {/* EVENT CARDS GRID - persis design-stitch: gap-6 eksplisit */}
      {events.length === 0 ? (
        <EmptyState
          icon={<CalendarDays aria-hidden="true" className="size-6" />}
          title="Belum ada kegiatan yang membuka pendaftaran"
          description="Kegiatan baru dari organisasi kampus akan muncul di sini. Cek lagi nanti, ya."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full">
          {events.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      )}

      {/* PAGINATION */}
      {meta.totalItems > 0 ? (
        <div className="flex items-center justify-center gap-[var(--space-4)] mt-[var(--space-12)] mb-[var(--space-8)]">
          <Pagination meta={{ ...meta, page }} onPage={goToPage} />
        </div>
      ) : null}
    </section>
  );
}