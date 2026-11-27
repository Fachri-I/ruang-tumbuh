"use client";

import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/app-shell";

export interface AdminShellProps {
  displayName: string;
  children: ReactNode;
}

/**
 * FRONTEND 5.1: kerangka host admin (P-15/P-16/P-17). Sejak penyelarasan
 * design-stitch, kerangka ini memakai `AppShell` varian admin yang sama dengan
 * area lain: sidebar 260 px, rail 80 px, bottom nav, penanda "Host admin", dan
 * keluar lewat A-36. Layout guard sudah memastikan pengguna adalah Super Admin.
 */
export function AdminShell({ displayName, children }: AdminShellProps) {
  return (
    <AppShell variant="admin" identity={{ displayName }}>
      {children}
    </AppShell>
  );
}
