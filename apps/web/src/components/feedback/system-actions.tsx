"use client";

import Link from "next/link";
import type { ReactNode } from "react";

const BASE =
  "inline-flex h-11 w-full items-center justify-center rounded-[var(--radius-lg)] px-[var(--space-4)] text-h4 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

const VARIANTS = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  secondary: "border border-border-strong bg-surface text-text hover:bg-canvas",
} as const;

export type SystemActionVariant = keyof typeof VARIANTS;

export interface SystemActionLinkProps {
  href: string;
  variant?: SystemActionVariant;
  children: ReactNode;
}

export function SystemActionLink({
  href,
  variant = "primary",
  children,
}: SystemActionLinkProps) {
  return (
    <Link href={href} className={`${BASE} ${VARIANTS[variant]}`}>
      {children}
    </Link>
  );
}

export interface SystemReloadButtonProps {
  label?: string;
  variant?: SystemActionVariant;
  /** `error.tsx` meneruskan `reset` agar segmen dirender ulang, bukan reload penuh. */
  onReload?: () => void;
}

export function SystemReloadButton({
  label = "Muat ulang",
  variant = "primary",
  onReload,
}: SystemReloadButtonProps) {
  return (
    <button
      type="button"
      onClick={onReload ?? (() => window.location.reload())}
      className={`${BASE} ${VARIANTS[variant]}`}
    >
      {label}
    </button>
  );
}
