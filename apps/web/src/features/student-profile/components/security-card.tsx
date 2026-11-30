"use client";

import { Shield } from "lucide-react";
import type { StudentProfile } from "@/lib/types/contracts";
import { cn } from "@/lib/utils";

interface SecurityCardProps {
  profile: StudentProfile;
  mobile?: boolean;
}

export function SecurityCard({ profile, mobile = false }: SecurityCardProps) {
  const isEmailVerified = !!profile.emailVerifiedAt;

  const desktopCard = (
    <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 shadow-sm flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
          <Shield className="w-5 h-5" strokeWidth={1.75} />
        </div>
        <div>
          <h4 className="text-[15px] font-semibold text-[#0F172A]">Keamanan Akun</h4>
          <p className="text-[12px] text-[#64748B]">Status proteksi mahasiswa</p>
        </div>
      </div>
      <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col gap-2 text-[12px]">
        <div className="flex items-center justify-between text-[#475569]">
          <span>Verifikasi email</span>
          <span className={cn(
            "font-semibold",
            isEmailVerified ? "text-[#047857]" : "text-[#B45309]"
          )}>
            {isEmailVerified ? "Aktif" : "Belum terverifikasi"}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#475569]">
          <span>Tipe otorisasi</span>
          <span className="font-semibold text-[#0F172A]">SSO Kampus</span>
        </div>
      </div>
    </div>
  );

  const mobileCard = (
    <section
      aria-labelledby="profile-security-heading"
      className="bg-surface rounded-xl p-4 shadow-sm space-y-4"
    >
      <h2 id="profile-security-heading" className="font-h4 text-h4 text-text font-semibold">
        Keamanan Akun
      </h2>
      <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col gap-2 text-[12px]">
        <div className="flex items-center justify-between text-[#475569]">
          <span>Verifikasi email</span>
          <span className={cn(
            "font-semibold",
            isEmailVerified ? "text-[#047857]" : "text-[#B45309]"
          )}>
            {isEmailVerified ? "Aktif" : "Belum terverifikasi"}
          </span>
        </div>
        <div className="flex items-center justify-between text-[#475569]">
          <span>Tipe otorisasi</span>
          <span className="font-semibold text-[#0F172A]">SSO Kampus</span>
        </div>
      </div>
    </section>
  );

  return mobile ? mobileCard : desktopCard;
}