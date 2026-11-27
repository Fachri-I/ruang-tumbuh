import { EventDetailSkeleton } from "@/features/catalog/components/event-detail-skeleton";

/** State memuat P-02 (UIUX 5). */
export default function EventDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] pt-[var(--space-3)] pb-24 lg:pb-[var(--space-10)]">
      <div className="mb-[var(--space-3)] h-11 w-40 animate-pulse rounded bg-border" />
      <EventDetailSkeleton />
    </div>
  );
}
