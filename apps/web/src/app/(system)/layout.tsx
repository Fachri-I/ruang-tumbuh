import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SystemHeader } from "@/components/layout/system-header";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function SystemLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SystemHeader />
      <main className="flex-1 flex flex-col relative w-full pt-14 pb-safe bg-canvas min-h-screen">
        {children}
      </main>
    </>
  );
}