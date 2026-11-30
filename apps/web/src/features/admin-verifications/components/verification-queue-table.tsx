import Link from "next/link";
import { ChevronRight, FileText, TimerOff } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import {
  ResponsiveTable,
  type ResponsiveTableColumn,
} from "@/components/shared/responsive-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { buttonVariants } from "@/components/ui/button";
import type { AdminVerificationQueueItem } from "@/lib/types/contracts";
import { adminVerificationHref } from "../page-params";

export interface VerificationQueueTableProps {
  items: AdminVerificationQueueItem[];
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function actionLabel(status: AdminVerificationQueueItem["status"]): string {
  return status === "PENDING" || status === "NEED_MORE_DOCS"
    ? "Tinjau"
    : "Detail";
}

/**
 * Tabel P-15 (UIUX P-15): organisasi, tanggal diajukan/diputuskan, jumlah
 * berkas, status, dan aksi. `ResponsiveTable` mengubah baris menjadi kartu di
 * layar kecil. Tanpa aksi batch dan tanpa penghapusan.
 */
export function VerificationQueueTable({ items }: VerificationQueueTableProps) {
  const columns: ResponsiveTableColumn<AdminVerificationQueueItem>[] = [
    {
      key: "organization",
      header: "Organisasi",
      cell: (item) => (
        <div className="flex min-w-0 items-center gap-[var(--space-3)]">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-label md:text-small font-bold text-primary-ink"
          >
            {initials(item.organization.name)}
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-body md:text-h4 font-semibold text-text">
              {item.organization.name}
            </span>
            <span className="truncate text-label md:text-small text-text-muted">
              {item.organization.email}
            </span>
          </span>
        </div>
      ),
    },
    {
      key: "date",
      header: "Diajukan",
      cell: (item) => {
        const reviewed = item.reviewedAt !== null;

        return (
          <span className="flex flex-col gap-[var(--space-1)]">
            <span className="text-small md:text-body font-medium text-text">
              <DateTime
                value={reviewed ? item.reviewedAt! : item.createdAt}
                mode="full"
              />
            </span>
            <span className="text-micro md:text-label text-text-subtle">
              {reviewed ? "Diputuskan" : "Diajukan"}
            </span>
            {item.isOverdue ? (
              <span className="inline-flex items-center gap-1 text-label font-semibold text-warning-ink">
                <TimerOff aria-hidden="true" className="size-3.5" />
                Melewati 2 hari kerja
              </span>
            ) : null}
          </span>
        );
      },
    },
    {
      key: "documents",
      header: "Berkas",
      cell: (item) => (
        <span className="inline-flex items-center gap-[var(--space-2)] text-small md:text-body text-text">
          <FileText
            aria-hidden="true"
            className="size-4 shrink-0 text-text-subtle"
          />
          {item.documentCount} berkas
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (item) => <StatusBadge kind="verification" value={item.status} />,
    },
    {
      key: "action",
      header: "Aksi",
      headerClassName: "text-right",
      className: "text-right",
      cell: (item) => (
        <Link
          href={adminVerificationHref(item.id)}
          aria-label={`${actionLabel(item.status)} ${item.organization.name}`}
          className={buttonVariants({
            variant: "secondary",
            size: "sm",
            className: "whitespace-nowrap text-label md:text-small",
          })}
        >
          {actionLabel(item.status)}
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      ),
    },
  ];

  return (
    <ResponsiveTable
      columns={columns}
      rows={items}
      rowKey={(item) => item.id}
      caption="Antrean pengajuan verifikasi organisasi"
    />
  );
}
