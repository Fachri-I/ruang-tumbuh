import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UuidSchema } from "@ruang-tumbuh/shared";
import { ApiError } from "@/lib/api/errors";
import { serverFetch } from "@/lib/api/server";
import { getServerEnv } from "@/lib/env";
import { toPlainText } from "@/lib/format/markdown-text";
import type { EventDetail, EventSummary } from "@/lib/types/contracts";
import { StudentEventDetailClient } from "./StudentEventDetailClient";
import { getSession } from "@/lib/auth/session";

/**
 * P-02 Student: Detail acara untuk mahasiswa (layout dashboard).
 * Menggunakan layout student (AppShell) tanpa PublicHeader.
 */
export const revalidate = 60;

const NOT_FOUND_TITLE = "Acara tidak ditemukan";

async function fetchEvent(eventId: string): Promise<EventDetail> {
  const { data } = await serverFetch<EventDetail>(`/events/${eventId}`, {
    revalidate: 60,
    tags: ["events", `event:${eventId}`],
  });

  return data;
}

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
      `/student/events/${event.id}`,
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
      robots: { index: false, follow: false },
    };
  } catch (cause) {
    return {
      title:
        cause instanceof ApiError && cause.status === 404
          ? NOT_FOUND_TITLE
          : "Detail acara",
    };
  }
}

export default async function StudentEventDetailPage({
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

  try {
    event = await fetchEvent(id);
  } catch (cause) {
    if (cause instanceof ApiError && cause.status === 404) {
      missing = true;
    }
  }

  if (missing) {
    notFound();
  }

  // Fetch session server-side to pass initial data to client
  const session = await getSession();

  return <StudentEventDetailClient initialEvent={event} initialSession={session} />;
}