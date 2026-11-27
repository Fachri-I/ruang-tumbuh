import { CatalogSkeleton } from "@/features/catalog/components/catalog-skeleton";

/** State memuat P-01: tiga kartu skeleton (UIUX 5). */
export default function CatalogLoading() {
  return (
    <div className="mx-auto w-full max-w-[var(--content-max)] px-[var(--gutter)] py-[var(--space-8)]">
      <CatalogSkeleton />
    </div>
  );
}
