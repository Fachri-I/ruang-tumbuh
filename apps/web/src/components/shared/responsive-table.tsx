import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface ResponsiveTableColumn<T> {
  /** Kunci unik kolom. */
  key: string;
  /** Judul kolom pada tabel desktop. */
  header: string;
  /** Label sel pada kartu mobile; jatuh ke `header` bila kosong. */
  label?: string;
  /** Isi sel; boleh memuat tombol aksi. */
  cell: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
}

export interface ResponsiveTableProps<T> {
  columns: ResponsiveTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  /** Keterangan tabel untuk pembaca layar (disembunyikan secara visual). */
  caption?: string;
  className?: string;
  /** Render kustom untuk tampilan kartu di perangkat mobile (< 768px). */
  renderMobileCard?: (row: T) => ReactNode;
}

/**
 * Tabel responsif UIUX 4: tabel dengan `<th scope>` pada ≥ 768 px, dan kartu
 * per baris di bawahnya dengan `data-label` pada setiap sel. Keadaan kosong
 * ditangani pemanggil memakai `EmptyState`.
 */
export function ResponsiveTable<T>({
  columns,
  rows,
  rowKey,
  caption,
  className,
  renderMobileCard,
}: ResponsiveTableProps<T>) {
  return (
    <>
      <div
        className={cn(
          "hidden overflow-x-auto rounded-[var(--radius-xl)] border border-border bg-surface shadow-sm md:block",
          className,
        )}
      >
        <table className="w-full border-collapse text-left">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr className="border-b border-border">
              {columns.map((column) => (
                <th
                  key={column.key}
                  scope="col"
                  className={cn(
                    "px-[var(--space-6)] py-[var(--space-3)] text-label font-semibold uppercase tracking-wider text-text-subtle",
                    column.headerClassName,
                  )}
                >
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="border-b border-border last:border-0"
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={cn(
                      "px-[var(--space-6)] py-[var(--space-4)] text-body text-text",
                      column.className,
                    )}
                  >
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul
        className={cn(
          "flex flex-col gap-[var(--space-3)] md:hidden",
          className,
        )}
      >
        {rows.map((row) => (
          <li
            key={rowKey(row)}
            className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-4)] shadow-sm"
          >
            {renderMobileCard ? (
              renderMobileCard(row)
            ) : (
              <dl className="flex flex-col gap-[var(--space-2)]">
                {columns.map((column) => {
                  const label = column.label ?? column.header;

                  return (
                    <div
                      key={column.key}
                      data-label={label}
                      className="flex items-start justify-between gap-[var(--space-3)]"
                    >
                      <dt className="shrink-0 text-label font-semibold uppercase tracking-wide text-text-subtle">
                        {label}
                      </dt>
                      <dd className="min-w-0 text-right text-body text-text">
                        {column.cell(row)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
