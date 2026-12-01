"use client";

import { Shield } from "lucide-react";
import { DateTime } from "@/components/shared/date-time";
import type { OrganizerProfile } from "@/lib/types/contracts";
import { cn } from "@/lib/utils";

export interface OrganizerSecurityCardProps {
  profile: OrganizerProfile;
}

const STATE_LABEL: Record<OrganizerProfile["verificationState"], string> = {
  APPROVED: "Aktif & Terverifikasi",
  PENDING: "Dalam Peninjauan",
  NEED_MORE_DOCS: "Perlu Dokumen Tambahan",
  REJECTED: "Ditolak",
  NOT_SUBMITTED: "Belum Diajukan",
};

/**
 * Kartu "Keamanan Akun" untuk profil penyelenggara, menyelaraskan desain
 * blok Keamanan Akun pada Profil Mahasiswa (P-10) untuk desktop dan mobile.
 */
export function OrganizerSecurityCard({ profile }: OrganizerSecurityCardProps) {
  const isApproved = profile.verificationState === "APPROVED";
  const isRejected = profile.verificationState === "REJECTED";

  return (
    <section
      aria-labelledby="organizer-security-heading"
      className="bg-white border border-[#E2E8F0] rounded-xl p-4 lg:p-5 shadow-sm flex flex-col gap-4"
    >
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
          <Shield aria-hidden="true" className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <div>
          <h2
            id="organizer-security-heading"
            className="text-[15px] font-semibold text-[#0F172A]"
          >
            Keamanan Akun
          </h2>
          <p className="text-[12px] text-[#64748B]">
            Status proteksi organisasi
          </p>
        </div>
      </div>

      <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col gap-2 text-[12px]">
        <div className="flex items-center justify-between gap-2 text-[#475569]">
          <span>Verifikasi organisasi</span>
          <span
            className={cn(
              "font-semibold text-right",
              isApproved
                ? "text-[#047857]"
                : isRejected
                  ? "text-[#B91C1C]"
                  : "text-[#B45309]",
            )}
          >
            {STATE_LABEL[profile.verificationState]}
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-[#475569]">
          <span>Tipe otorisasi</span>
          <span className="font-semibold text-[#0F172A]">Akun Institusi</span>
        </div>
        <div className="flex items-center justify-between gap-2 text-[#475569]">
          <span>Bergabung sejak</span>
          <span className="font-semibold text-[#0F172A]">
            <DateTime value={profile.createdAt} mode="date" />
          </span>
        </div>
      </div>
    </section>
  );
}
