"use client";

import { DateTime } from "@/components/shared/date-time";
import { ResponsiveTable } from "@/components/shared/responsive-table";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import type { Registrant } from "@/lib/types/contracts";

export interface RegistrantTableProps {
  registrants: Registrant[];
  requiresSelection: boolean;
  currentRegistered: number;
  maxQuota: number | null;
  onViewAnswers: (registrant: Registrant) => void;
  onAccept: (registrant: Registrant) => void;
  onReject: (registrant: Registrant) => void;
}

/** Inisial dua kata pertama untuk avatar lingkaran (UIUX P-14). */
export function registrantInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);

  return (
    parts
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

function RegistrantIdentity({ registrant }: { registrant: Registrant }) {
  return (
    <div className="flex min-w-0 items-center gap-[var(--space-3)] text-left">
      <span
        aria-hidden="true"
        className="flex size-10 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-label font-semibold text-primary-ink"
      >
        {registrantInitials(registrant.student.fullName)}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-body font-semibold text-text">
          {registrant.student.fullName}
        </span>
        <span className="truncate text-small text-text-muted">
          {registrant.student.email}
        </span>
        {registrant.student.nim ? (
          <span className="truncate text-small text-text-subtle">
            NIM {registrant.student.nim}
          </span>
        ) : null}
      </span>
    </div>
  );
}

/**
 * Tabel pendaftar P-14 (FRONTEND 5.6 `RegistrantTable`): identitas, tanggal
 * daftar, status, dan aksi. Terima/Tolak hanya muncul untuk `PENDING` pada
 * acara seleksi; Terima dinonaktifkan saat kuota penuh agar `QUOTA_FULL`
 * tampil jelas tanpa menunggu galat server.
 */
export function RegistrantTable({
  registrants,
  requiresSelection,
  currentRegistered,
  maxQuota,
  onViewAnswers,
  onAccept,
  onReject,
}: RegistrantTableProps) {
  const quotaFull = maxQuota !== null && currentRegistered >= maxQuota;

  return (
    <ResponsiveTable
      rows={registrants}
      rowKey={(registrant) => registrant.id}
      caption="Daftar pendaftar acara"
      columns={[
        {
          key: "registrant",
          header: "Pendaftar",
          cell: (registrant) => <RegistrantIdentity registrant={registrant} />,
        },
        {
          key: "registrationDate",
          header: "Tanggal daftar",
          cell: (registrant) => (
            <DateTime
              value={registrant.registrationDate}
              mode="full"
              className="whitespace-nowrap text-text-muted"
            />
          ),
        },
        {
          key: "status",
          header: "Status",
          cell: (registrant) => (
            <StatusBadge
              kind="registration"
              value={registrant.status}
              requiresSelection={requiresSelection}
            />
          ),
        },
        {
          key: "actions",
          header: "Aksi",
          headerClassName: "text-right",
          cell: (registrant) => {
            const canDecide =
              requiresSelection && registrant.status === "PENDING";
            const name = registrant.student.fullName;

            return (
              <div className="flex flex-wrap items-center justify-start gap-[var(--space-2)] md:justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => onViewAnswers(registrant)}
                  aria-label={`Lihat jawaban ${name}`}
                >
                  Lihat jawaban
                </Button>

                {canDecide ? (
                  <>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => onAccept(registrant)}
                      disabled={quotaFull}
                      title={quotaFull ? "Kuota sudah penuh" : undefined}
                      aria-label={`Terima ${name}`}
                    >
                      Terima
                    </Button>
                    <Button
                      type="button"
                      variant="danger-outline"
                      size="sm"
                      onClick={() => onReject(registrant)}
                      aria-label={`Tolak ${name}`}
                    >
                      Tolak
                    </Button>
                  </>
                ) : null}
              </div>
            );
          },
        },
      ]}
    />
  );
}
