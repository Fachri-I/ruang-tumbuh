import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  HydrationBoundary,
  QueryClient,
  dehydrate,
} from "@tanstack/react-query";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { RetryError } from "@/components/feedback/retry-error";
import {
  EventBreadcrumb,
  EventDetailContent,
} from "@/features/catalog/components/event-detail";
import { RegistrationCard } from "@/features/registrations/components/registration-card";
import { qk } from "@/lib/api/query-keys";
import { ApiError } from "@/lib/api/errors";
import { serverFetch } from "@/lib/api/server";
import { getServerEnv } from "@/lib/env";
import { toPlainText } from "@/lib/format/markdown-text";
import type { EventDetail, EventSummary } from "@/lib/types/contracts";

/**
 * P-02 (FRONTEND 3.1/10.1): ISR 60 detik. Hanya kartu pendaftaran yang
 * bergantung pada sesi dan dimuat klien; poster, judul, info, dan deskripsi
 * sudah ada pada HTML yang di-cache.
 */
export const revalidate = 60;

const NOT_FOUND_TITLE = "Acara tidak ditemukan";

/** A-12: detail acara publik; `404` untuk draf, terhapus, dan ID tak dikenal. */
async function fetchEvent(eventId: string): Promise<EventDetail> {
  const { data } = await serverFetch<EventDetail>(`/events/${eventId}`, {
    revalidate: 60,
    tags: ["events", `event:${eventId}`],
  });

  return data;
}

/**
 * Prerender halaman 1 katalog saat build. Bila API belum siap, daftar kosong
 * dipakai agar build tetap hijau; Next 16 memprerender rute ini sesuai
 * permintaan (`dynamicParams` bawaan `true`).
 */
export async function generateStaticParams() {
  try {
    const { data } = await serverFetch<EventSummary[]>("/events", {
      query: { page: 1, pageSize: 24 },
      revalidate: 60,
      tags: ["events"],
    });

    return data.map((event) => ({ id: event.id }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  if (!UuidSchema.safeParse(id).success) {
    return { title: NOT_FOUND_TITLE };
  }

  try {
    const event = await fetchEvent(id);
    const description =
      toPlainText(event.description, 160) ||
      `Kegiatan ${event.category.toLowerCase()} oleh ${event.organizer.name} di ${event.location}.`;
    const canonical = new URL(
      `/events/${event.id}`,
      getServerEnv().WEB_URL,
    ).toString();

    return {
      title: event.title,
      description,
      alternates: { canonical },
      openGraph: {
        type: "article",
        url: canonical,
        siteName: "Ruang Tumbuh",
        locale: "id_ID",
        title: event.title,
        description,
        ...(event.posterUrl
          ? {
              images: [{ url: event.posterUrl, alt: `Poster ${event.title}` }],
            }
          : {}),
      },
      twitter: {
        card: event.posterUrl ? "summary_large_image" : "summary",
        title: event.title,
        description,
        ...(event.posterUrl ? { images: [event.posterUrl] } : {}),
      },
    };
  } catch (cause) {
    // Galat jaringan/5xx bukan "tidak ditemukan"; halaman menampilkan galat
    // yang dapat dicoba ulang, jadi metadata memakai judul umum.
    return {
      title:
        cause instanceof ApiError && cause.status === 404
          ? NOT_FOUND_TITLE
          : "Detail acara",
    };
  }
}

/** Detail acara di-*hydrate* agar `refetch` setelah galat `409` bekerja. */
function HydratedRegistrationCard({ event }: { event: EventDetail }) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(qk.event(event.id), event);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <RegistrationCard eventId={event.id} eventData={event} />
    </HydrationBoundary>
  );
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!UuidSchema.safeParse(id).success) {
    notFound();
  }

  let event: EventDetail | null = null;
  let missing = false;
  let error: { message: string; requestId?: string } | null = null;

  try {
    event = await fetchEvent(id);
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 404) {
      missing = true;
    } else {
      error =
        cause instanceof ApiError
          ? { message: cause.message, requestId: cause.requestId }
          : {
              message:
                "Gagal memuat detail acara. Periksa koneksi Anda lalu coba lagi.",
            };
    }
  }

  // `notFound()` harus dipanggil di luar `try` agar galatnya tidak tertelan.
  if (missing) {
    notFound();
  }

  return (
    <main id="main" className="w-full pt-16 bg-canvas flex-grow">
      <div className="flex flex-col w-full">
        <div className="max-w-[1200px] w-full mx-auto px-4 md:px-8 py-8">
          <div className="mb-6">
            <EventBreadcrumb />
          </div>

          {event ? (
            <div className="flex flex-col lg:flex-row items-start gap-8">
              <div className="flex-1 w-full flex flex-col gap-8 min-w-0">
                <EventDetailContent event={event} />
              </div>

              <aside className="w-full lg:w-[360px] shrink-0 sticky top-24 space-y-6">
                <HydratedRegistrationCard event={event} />
              </aside>
            </div>
          ) : (
            <RetryError
              message={error?.message ?? ""}
              requestId={error?.requestId}
              className="mt-[var(--space-8)]"
            />
          )}
        </div>
      </div>
    </main>
  );
}
