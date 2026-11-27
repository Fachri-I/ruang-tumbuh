"use client";

import dynamic from "next/dynamic";
import type { ReactNode } from "react";
import { apiMockingEnabled } from "./should-mock";

const MockBoot = dynamic(() => import("./mock-boot"), { ssr: false });

/**
 * Pembungkus opsional untuk pratinjau tanpa backend. Nonaktif kecuali
 * `NEXT_PUBLIC_API_MOCKING=enabled`; tidak pernah ikut bundel server.
 */
export function MockProvider({ children }: { children: ReactNode }) {
  if (!apiMockingEnabled) return <>{children}</>;

  return <MockBoot>{children}</MockBoot>;
}
