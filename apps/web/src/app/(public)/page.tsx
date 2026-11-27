import type { Metadata } from "next";
import {
  HydrationBoundary,
  QueryClient,
  dehydrate,
} from "@tanstack/react-query";
import { qk } from "@/lib/api/query-keys";
import { serverFetch } from "@/lib/api/server";
import { ApiError } from "@/lib/api/errors";
import { RetryError } from "@/components/feedback/retry-error";
import { CATALOG_PAGE_SIZE, type CatalogResult } from "@/features/catalog/api";
import { CatalogView } from "@/features/catalog/components/catalog-view";
import type { EventSummary } from "@/lib/types/contracts";

/**
 * P-01 (FRONTEND 3.1): ISR 60 detik. `searchParams` tidak dibaca di server
 * karena Next 16 menjadikan halaman dinamis bila melakukannya; halaman 1
 * dirender statis dan halaman berikutnya dimuat klien lewat A-11.
 */
export const revalidate = 60;

export const metadata: Metadata = {
  title: "Katalog kegiatan",
  description:
    "Temukan seminar, workshop, dan kepanitiaan kampus dari organisasi terverifikasi, lalu daftar dalam beberapa klik.",
};

async function fetchCatalog(page: number): Promise<CatalogResult> {
  const { data, meta } = await serverFetch<EventSummary[]>("/events", {
    query: { page, pageSize: CATALOG_PAGE_SIZE },
    revalidate: 60,
    tags: ["events"],
  });

  return {
    data,
    meta: meta ?? {
      page,
      pageSize: CATALOG_PAGE_SIZE,
      totalItems: data.length,
      totalPages: 1,
    },
  };
}

/** Data server di-*hydrate* ke TanStack Query (FRONTEND 6.1). */
function HydratedCatalog({ result }: { result: CatalogResult }) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(qk.catalog({ page: 1 }), result);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <CatalogView />
    </HydrationBoundary>
  );
}

export default async function CatalogPage() {
  let result: CatalogResult | null = null;
  let error: { message: string; requestId?: string } | null = null;

  try {
    result = await fetchCatalog(1);
  } catch (cause) {
    error =
      cause instanceof ApiError
        ? { message: cause.message, requestId: cause.requestId }
        : {
            message:
              "Gagal memuat katalog. Periksa koneksi Anda lalu coba lagi.",
          };
  }

  return (
    <main
      id="main"
      className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]"
    >
      {result ? (
        <HydratedCatalog result={result} />
      ) : (
        <RetryError
          message={error?.message ?? ""}
          requestId={error?.requestId}
          className="mt-[var(--space-8)]"
        />
      )}
    </main>
  );
}
