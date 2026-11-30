"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";

/** 404 Icon - Circle with diagonal line (magnifying glass with X) */
function NotFoundIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn("w-6 h-6 text-primary-ink", className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

/** 403 Icon - Rectangle with lock (shield/lock) */
function ForbiddenIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn("w-6 h-6 text-primary-ink", className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

/** 500 Mobile Icon - Two rectangles with dots */
function ErrorIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn("w-6 h-6 text-primary-ink", className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
      <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
      <line x1="6" y1="6" x2="6.01" y2="6" />
      <line x1="6" y1="18" x2="6.01" y2="18" />
    </svg>
  );
}

/** 500 Desktop Icon - Two rectangles with X crosses */
function ErrorDesktopIcon({ className }: { className?: string }) {
  return (
    <svg
      className={cn("w-6 h-6 text-primary-ink", className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M6 10H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2" />
      <path d="M6 14H4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 0 0-2-2h-2" />
      <path d="M6 6h.01" />
      <path d="M6 18h.01" />
      <path d="m14 10-4 4" />
      <path d="m10 10 4 4" />
    </svg>
  );
}

/** Maintenance Icon - Wrench/cog (mobile uses blue stroke) */
function MaintenanceIcon({ className, isMobile = true }: { className?: string; isMobile?: boolean }) {
  return (
    <svg
      className={cn("w-6 h-6", className)}
      fill="none"
      style={isMobile ? { stroke: "var(--color-primary-ink)" } : undefined}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.5}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
    </svg>
  );
}

/** Icon container: w-12 h-12 rounded-full bg-primary-soft */
function IconContainer({ children, mb = "mb-4" }: { children: React.ReactNode; mb?: string }) {
  return (
    <div className={cn("w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center", mb)}>
      {children}
    </div>
  );
}

/** Title: font-h1 (desktop) / font-h2 (mobile) */
function SystemTitle({ children, isMobile = false, mb = "mb-2" }: { children: React.ReactNode; isMobile?: boolean; mb?: string }) {
  return (
    <h1 className={cn("font-bold text-text", mb, isMobile ? "font-h2 text-h2" : "font-h1 text-h1")}>
      {children}
    </h1>
  );
}

/** Description: font-body text-body text-text-muted */
function SystemDescription({ children, mb = "mb-6", maxW = "max-w-[420px]" }: { children: React.ReactNode; mb?: string; maxW?: string }) {
  return (
    <p className={cn("font-body text-body text-text-muted", mb, maxW)}>
      {children}
    </p>
  );
}

/** Primary button desktop: h-[44px] px-6 rounded-xl bg-primary-container hover:bg-primary-hover text-on-primary */
function SystemPrimaryButton({
  children,
  onClick,
  href,
  type = "button",
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  type?: "button" | "submit";
  className?: string;
}) {
  const base = "inline-flex items-center justify-center h-[44px] px-6 rounded-xl bg-primary-container hover:bg-primary-hover text-on-primary font-h4 text-body transition-colors";
  if (href) {
    return <Link href={href} className={cn(base, className)}>{children}</Link>;
  }
  return (
    <button type={type} onClick={onClick} className={cn(base, className)}>
      {children}
    </button>
  );
}

/** Primary button mobile: w-full h-11 rounded-xl bg-primary-container text-on-primary font-h4 text-h4 font-semibold */
function MobilePrimaryButton({
  children,
  onClick,
  href,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
}) {
  const base = "w-full h-11 rounded-xl bg-primary-container text-on-primary font-h4 text-h4 font-semibold flex items-center justify-center transition-colors hover:bg-primary-hover active:bg-cat-seminar-to";
  if (href) {
    return <Link href={href} className={cn(base, className)}>{children}</Link>;
  }
  return (
    <button type="button" onClick={onClick} className={cn(base, className)}>
      {children}
    </button>
  );
}

/** Secondary button desktop: h-[44px] px-6 rounded-xl bg-surface hover:bg-canvas text-text shadow-sm */
function SystemSecondaryButton({
  children,
  onClick,
  href,
  type = "button",
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  href?: string;
  type?: "button" | "submit";
  className?: string;
}) {
  const base = "inline-flex items-center justify-center h-[44px] px-6 rounded-xl bg-surface hover:bg-canvas text-text font-h4 text-body shadow-sm transition-colors";
  if (href) {
    return <Link href={href} className={cn(base, className)}>{children}</Link>;
  }
  return (
    <button type={type} onClick={onClick} className={cn(base, className)}>
      {children}
    </button>
  );
}

/** Secondary button mobile: w-full h-11 bg-surface text-text rounded-xl font-h4 text-h4 font-semibold shadow-sm */
function MobileSecondaryButton({
  children,
  onClick,
  className,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("w-full h-11 bg-surface text-text rounded-xl font-h4 text-h4 font-semibold shadow-sm active:bg-canvas transition-colors flex items-center justify-center", className)}
    >
      {children}
    </button>
  );
}

/** Link button mobile: w-full h-11 rounded-xl text-primary-ink font-h4 text-h4 font-semibold bg-transparent */
function MobileLinkButton({
  children,
  href,
  className,
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("w-full h-11 rounded-xl text-primary-ink font-h4 text-h4 font-semibold flex items-center justify-center bg-transparent hover:bg-primary-soft transition-colors", className)}
    >
      {children}
    </Link>
  );
}

/** Desktop link: px-3 py-2 text-primary-ink font-h4 hover:underline */
function DesktopLinkButton({
  children,
  href,
  className,
}: {
  children: React.ReactNode;
  href: string;
  className?: string;
}) {
  return (
    <Link href={href} className={cn("px-3 py-2 text-primary-ink font-h4 text-body hover:underline transition-all", className)}>
      {children}
    </Link>
  );
}

/** Mobile 404 Screen */
export function NotFoundScreen() {
  return (
    <div className="flex flex-col w-full px-4 py-8 items-center justify-center">
      <div className="w-full max-w-[343px] bg-surface rounded-2xl shadow-sm p-6 flex flex-col items-center text-center">
        <IconContainer>
          <NotFoundIcon />
        </IconContainer>
        <SystemTitle isMobile mb="mb-2">Halaman tidak ditemukan</SystemTitle>
        <SystemDescription mb="mb-6">Alamat yang Anda buka tidak tersedia.</SystemDescription>
        <MobilePrimaryButton href="/student/katalog">Kembali ke katalog</MobilePrimaryButton>
      </div>
    </div>
  );
}

/** Mobile 403 Screen */
export function ForbiddenScreen() {
  return (
    <div className="flex flex-col w-full min-h-[calc(100vh-3.5rem)] justify-center items-center px-4 py-8">
      <div className="w-full max-w-[343px] bg-surface rounded-2xl shadow-sm p-6 flex flex-col items-center text-center">
        <IconContainer>
          <ForbiddenIcon />
        </IconContainer>
        <SystemTitle isMobile mb="mb-2">Anda tidak memiliki akses</SystemTitle>
        <SystemDescription mb="mb-6">Anda tidak memiliki izin untuk melihat halaman ini.</SystemDescription>
        <MobileSecondaryButton onClick={() => window.history.back()}>
          Kembali
        </MobileSecondaryButton>
      </div>
    </div>
  );
}

/** Mobile 500 Screen */
export interface ErrorScreenProps {
  onReload?: () => void;
}

export function ErrorScreen({ onReload }: ErrorScreenProps) {
  return (
    <div className="flex flex-col w-full px-margin py-space-xl items-center justify-center">
      <div className="w-full max-w-[343px] bg-surface rounded-xl p-space-xl flex flex-col items-center text-center shadow-sm">
        <IconContainer mb="mb-space-lg">
          <ErrorIcon />
        </IconContainer>
        <SystemTitle isMobile mb="mb-space-xs">Terjadi kesalahan</SystemTitle>
        <SystemDescription mb="mb-space-xl">Kami sedang memperbaikinya. Coba lagi sebentar lagi.</SystemDescription>
        <div className="w-full flex flex-col gap-space-md">
          <MobilePrimaryButton onClick={onReload ?? (() => window.location.reload())}>
            Muat ulang
          </MobilePrimaryButton>
          <MobileLinkButton href="/student/katalog">Kembali ke katalog</MobileLinkButton>
        </div>
      </div>
    </div>
  );
}

/** Mobile Maintenance Screen */
export function MaintenanceScreen() {
  return (
    <div className="flex flex-col w-full px-margin items-center justify-center py-space-3xl">
      <div className="w-full max-w-[343px] bg-surface rounded-2xl p-space-xl shadow-sm flex flex-col items-center text-center">
        <IconContainer mb="mb-space-lg">
          <MaintenanceIcon isMobile />
        </IconContainer>
        <SystemTitle isMobile mb="mb-space-sm">Sedang dalam perawatan</SystemTitle>
        <SystemDescription mb="mb-0">Ruang Tumbuh akan kembali sebentar lagi.</SystemDescription>
      </div>
    </div>
  );
}

/** Desktop 404 Screen */
export function DesktopNotFoundScreen() {
  return (
    <div className="w-full max-w-[1200px] mx-auto px-6 py-12 lg:py-16 flex flex-col items-center">
      <div className="w-full max-w-[560px] bg-surface rounded-[16px] shadow-sm p-8 sm:p-10 flex flex-col items-center text-center transition-all duration-200 hover:shadow-md">
        <IconContainer mb="mb-6">
          <NotFoundIcon />
        </IconContainer>
        <SystemTitle mb="mb-3">Halaman tidak ditemukan</SystemTitle>
        <SystemDescription mb="mb-8">Alamat yang Anda buka tidak tersedia.</SystemDescription>
        <SystemPrimaryButton href="/student/katalog">Kembali ke katalog</SystemPrimaryButton>
      </div>
    </div>
  );
}

/** Desktop 403 Screen */
export function DesktopForbiddenScreen() {
  return (
    <div className="w-full max-w-[1200px] mx-auto px-6 py-12 lg:py-16 flex flex-col items-center">
      <div className="w-full max-w-[560px] bg-surface rounded-[16px] shadow-sm p-8 sm:p-10 flex flex-col items-center text-center transition-all duration-200 hover:shadow-md">
        <IconContainer mb="mb-6">
          <ForbiddenIcon />
        </IconContainer>
        <SystemTitle mb="mb-3">Anda tidak memiliki akses</SystemTitle>
        <SystemDescription mb="mb-8">Anda tidak memiliki izin untuk melihat halaman ini.</SystemDescription>
        <SystemSecondaryButton onClick={() => window.history.back()}>
          Kembali
        </SystemSecondaryButton>
      </div>
    </div>
  );
}

/** Desktop 500 Screen */
export function DesktopErrorScreen({ onReload }: ErrorScreenProps) {
  return (
    <div className="w-full max-w-[1200px] mx-auto px-6 py-12 lg:py-16 flex flex-col items-center">
      <div className="w-full max-w-[560px] mx-auto bg-surface rounded-xl shadow-sm p-8 text-center">
        <IconContainer mb="mb-6">
          <ErrorDesktopIcon />
        </IconContainer>
        <SystemTitle mb="mb-2">Terjadi kesalahan</SystemTitle>
        <SystemDescription mb="mb-6">Kami sedang memperbaikinya. Coba lagi sebentar lagi.</SystemDescription>
        <div className="flex items-center justify-center gap-4">
          <SystemPrimaryButton onClick={onReload ?? (() => window.location.reload())} className="min-h-[44px]">
            Muat ulang
          </SystemPrimaryButton>
          <DesktopLinkButton href="/student/katalog">Kembali ke katalog</DesktopLinkButton>
        </div>
      </div>
    </div>
  );
}

/** Desktop Maintenance Screen */
export function DesktopMaintenanceScreen() {
  return (
    <div className="w-full max-w-[1200px] mx-auto px-6 py-12 lg:py-16 flex flex-col items-center">
      <div className="w-full max-w-[560px] mx-auto bg-surface rounded-xl shadow-sm p-8 text-center">
        <IconContainer mb="mb-6">
          <MaintenanceIcon isMobile={false} />
        </IconContainer>
        <SystemTitle mb="mb-2">Sedang dalam perawatan</SystemTitle>
        <SystemDescription mb="mb-0">Ruang Tumbuh akan kembali sebentar lagi.</SystemDescription>
      </div>
    </div>
  );
}

/** Responsive wrapper that shows mobile or desktop version based on viewport */
export function ResponsiveSystemScreen({
  mobile,
  desktop,
}: {
  mobile: React.ReactNode;
  desktop: React.ReactNode;
}) {
  return (
    <div className="flex flex-col">
      <div className="md:hidden">{mobile}</div>
      <div className="hidden md:flex">{desktop}</div>
    </div>
  );
}