"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import {
  BadgeCheck,
  BarChart3,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Compass,
  LayoutDashboard,
  LogOut,
  Plus,
  ShieldCheck,
  User,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdminLogout } from "@/features/admin-auth/hooks";
import { SproutBackground } from "./SproutBackground";

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < breakpoint);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, [breakpoint]);

  return isMobile;
}

export type AppShellVariant = "student" | "organizer" | "admin";

export interface AppShellIdentity {
  displayName: string;
  email?: string | null;
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Path yang juga menandai item ini aktif. */
  activePrefixes?: readonly string[];
  /** Hanya aktif pada path persis (mis. `/` untuk katalog/analitik). */
  exact?: boolean;
}

/**
 * DESIGN-v2 4: item sidebar per peran. Label Bahasa Indonesia mengikuti
 * glosarium DESIGN_PLAN 3.9.
 */
const NAV: Record<AppShellVariant, readonly NavItem[]> = {
  student: [
    {
      href: "/student/registrations",
      label: "Pendaftaran Saya",
      icon: ClipboardList,
      activePrefixes: ["/student/registrations"],
    },
    {
      href: "/student/katalog",
      label: "Katalog",
      icon: Compass,
      // Only match exact /student (landing) or /student/katalog/*
      // NOT /student/registrations or /student/profile
      activePrefixes: ["/student/katalog", "/student"],
      // Use exact matching for /student to avoid matching all /student/* paths
      exact: false, // We'll handle exact /student in isNavItemActive
    },
    {
      href: "/student/profile",
      label: "Profil",
      icon: User,
      activePrefixes: ["/student/profile"],
    },
  ],
  organizer: [
    {
      href: "/organizer",
      label: "Dasbor",
      icon: LayoutDashboard,
      exact: true,
      activePrefixes: ["/organizer"],
    },
    {
      href: "/organizer/events",
      label: "Acara Saya",
      icon: CalendarDays,
      activePrefixes: ["/organizer/events"],
    },
    {
      href: "/organizer/verification",
      label: "Verifikasi",
      icon: BadgeCheck,
      activePrefixes: ["/organizer/verification"],
    },
    {
      href: "/organizer/profile",
      label: "Profil",
      icon: User,
      activePrefixes: ["/organizer/profile"],
    },
  ],
  admin: [
    { href: "/", label: "Analitik", icon: BarChart3, exact: true },
    {
      href: "/verifications",
      label: "Antrean Verifikasi",
      icon: ClipboardCheck,
      activePrefixes: ["/verifications"],
    },
  ],
};

const NAV_LABEL: Record<AppShellVariant, string> = {
  student: "Menu mahasiswa",
  organizer: "Penyelenggara",
  admin: "Navigasi admin",
};

const PROFILE_HREF: Record<AppShellVariant, string | null> = {
  student: "/student/profile",
  organizer: "/organizer/profile",
  admin: null,
};

/** Inisial avatar dari `displayName` (maksimal dua huruf). */
export function identityInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "?";
  const last = parts.length > 1 ? parts[parts.length - 1]?.[0] : "";

  return `${first}${last}`.toUpperCase();
}

export function isNavItemActive(pathname: string, item: NavItem): boolean {
  // If exact match is required, ONLY match the exact path
  if (item.exact) {
    return pathname === item.href;
  }

  return (item.activePrefixes ?? [item.href]).some((prefix) => {
    // Special case: "/student" should ONLY match exact "/student" (landing page)
    // NOT "/student/registrations", "/student/profile", etc.
    if (prefix === "/student") {
      return pathname === "/student";
    }
    return pathname === prefix || pathname.startsWith(`${prefix}/`);
  });
}

export interface AppShellProps {
  variant: AppShellVariant;
  identity: AppShellIdentity;
  children: ReactNode;
}

/**
 * FRONTEND 4.3/UIUX 4: kerangka aplikasi untuk area mahasiswa, penyelenggara,
 * dan admin. Sidebar 260 px pada >= 1024 px, rail ikon 80 px pada 768-1023 px,
 * dan bottom nav 56 px di bawah 768 px. Item aktif memakai `aria-current`.
 */
export function AppShell({ variant, identity, children }: AppShellProps) {
  const pathname = usePathname() ?? "/";
  const items = NAV[variant];

  // Check if we should hide header/bottom nav on mobile (for pages with custom mobile headers/nav)
  const isMobile = useIsMobile(768);
  const isRegistrationsPath = pathname.startsWith("/student/registrations");
  const isKatalogPath = pathname.startsWith("/student/katalog");
  const isProfilePath = pathname.startsWith("/student/profile");
  const isEventDetailPath = pathname.startsWith("/student/events");
  const isStudentPath = pathname === "/student" || pathname.startsWith("/student/");
  const isOrganizerPath = pathname.startsWith("/organizer");
  const isCustomMobilePage = isStudentPath || isOrganizerPath;
  // Bottom nav stays visible for organizer pages on mobile
  const hideMobileBottomNav = isMobile && (isRegistrationsPath || isKatalogPath || isProfilePath || isEventDetailPath);

  return (
    <div className="min-h-[100dvh] bg-canvas overflow-x-clip">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-[var(--space-3)] focus:left-[var(--space-3)] focus:z-60 focus:rounded-[var(--radius-lg)] focus:bg-primary focus:px-[var(--space-4)] focus:py-[var(--space-2)] focus:text-body focus:font-semibold focus:text-on-primary"
      >
        Lewati ke konten
      </a>

      <AppHeader variant={variant} identity={identity} pathname={pathname} />

      <Sidebar variant={variant} items={items} identity={identity} pathname={pathname} />

      {!hideMobileBottomNav && (
        <BottomNav variant={variant} items={items} pathname={pathname} />
      )}

      <div
        className={cn(
          "relative flex flex-col min-h-[100dvh] pb-14 md:pb-0 md:pl-[var(--rail-width)] lg:pl-[var(--sidebar-width)] print:min-h-0 print:pb-0 print:pl-0 print:pt-0",
          isCustomMobilePage ? "pt-0 md:pt-16" : "pt-16",
        )}
      >
        {variant !== "admin" && (
          <div className="print:hidden">
            <SproutBackground />
          </div>
        )}
        <div
          key={pathname}
          className="relative z-10 animate-route-fade motion-reduce:animate-none flex-1 flex flex-col min-h-0"
        >
          {children}
        </div>
      </div>
    </div>
  );
}

function AppHeader({
  variant,
  identity,
  pathname,
}: {
  variant: AppShellVariant;
  identity: AppShellIdentity;
  pathname: string;
}) {
  const isMobile = useIsMobile(768);
  const isStudentPath = pathname === "/student" || pathname.startsWith("/student/");
  const isOrganizerPath = pathname.startsWith("/organizer");
  const isCustomMobilePage = isStudentPath || isOrganizerPath;

  // Hide AppHeader on mobile for all student and organizer pages (they have custom mobile sticky headers)
  if (isMobile && isCustomMobilePage) {
    return null;
  }
  const profileHref = PROFILE_HREF[variant];
  const avatar = (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-label font-bold text-primary-ink"
    >
      {identityInitials(identity.displayName)}
    </span>
  );
  const name = (
    <span className="hidden min-w-0 flex-col text-left md:flex">
      <span className="max-w-[180px] truncate text-h4 leading-tight font-semibold text-text">
        {identity.displayName}
      </span>
      <span className="text-micro text-text-muted">Ruang Tumbuh</span>
    </span>
  );

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-50 h-16 border-b border-border bg-surface shadow-[0_1px_8px_rgba(0,0,0,0.04)] print:hidden",
        isCustomMobilePage && "hidden md:block",
      )}
    >
      <div className="flex h-full w-full items-center justify-between gap-[var(--space-4)] px-[var(--space-4)] md:px-[var(--space-6)]">
        <Link
          href="/"
          aria-label="Ruang Tumbuh - beranda"
          className="flex shrink-0 items-center rounded-[var(--radius-lg)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <img
            src="/images/logo.png"
            alt="Ruang Tumbuh"
            className="h-8 w-auto object-contain"
          />
        </Link>

        <div className="flex min-w-0 items-center gap-[var(--space-3)]">
          {variant === "organizer" ? (
            <span className="hidden items-center gap-[var(--space-1)] rounded-[var(--radius-full)] border border-info-border bg-primary-soft px-[var(--space-3)] py-[var(--space-1)] text-label font-semibold text-primary-ink sm:inline-flex">
              <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
              Ruang Tumbuh Portal
            </span>
          ) : null}

          {variant === "admin" ? (
            <>
              <span className="inline-flex items-center gap-[var(--space-1)] rounded-[var(--radius-full)] border border-info-border bg-info-bg px-[var(--space-3)] py-[var(--space-1)] text-label font-semibold text-info-ink">
                <ShieldCheck aria-hidden="true" className="size-4" />
                Host admin
              </span>
              <AdminLogoutButton compact />
            </>
          ) : null}

          {profileHref ? (
            <Link
              href={profileHref}
              aria-label={`Profil ${identity.displayName}`}
              className="flex min-w-0 items-center gap-[var(--space-3)] rounded-[var(--radius-full)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {avatar}
              {name}
            </Link>
          ) : (
            <div className="flex min-w-0 items-center gap-[var(--space-3)]">
              {avatar}
              {name}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function AdminLogoutButton({ compact = false }: { compact?: boolean }) {
  const logout = useAdminLogout();

  return (
    <button
      type="button"
      onClick={() => logout.mutate()}
      disabled={logout.isPending}
      aria-busy={logout.isPending}
      className={cn(
        "flex items-center justify-center gap-[var(--space-2)] rounded-[var(--radius-lg)] text-body font-medium text-danger-ink transition-colors hover:bg-danger-bg disabled:cursor-not-allowed disabled:text-text-subtle",
        compact
          ? "size-11 md:hidden"
          : "hidden min-h-11 w-full justify-start px-[var(--space-3)] md:flex lg:flex",
      )}
    >
      <LogOut aria-hidden="true" className="size-5 shrink-0" />
      {compact ? (
        <span className="sr-only">Keluar</span>
      ) : (
        <span>{logout.isPending ? "Keluar..." : "Keluar"}</span>
      )}
    </button>
  );
}

function Sidebar({
  variant,
  items,
  identity,
  pathname,
}: {
  variant: AppShellVariant;
  items: readonly NavItem[];
  identity: AppShellIdentity;
  pathname: string;
}) {
  return (
    <aside
      aria-label={NAV_LABEL[variant]}
      className="fixed top-16 bottom-0 left-0 z-40 hidden w-[var(--rail-width)] flex-col justify-between border-r border-border bg-surface py-[var(--space-6)] md:flex lg:w-[var(--sidebar-width)] print:hidden"
    >
      <div className="px-[var(--space-2)] lg:px-[var(--space-4)]">
        <p className="mb-[var(--space-2)] hidden px-[var(--space-3)] text-micro font-bold tracking-wider text-text-subtle uppercase lg:block">
          {NAV_LABEL[variant]}
        </p>
        <nav aria-label={NAV_LABEL[variant]} className="flex flex-col gap-1">
          {items.map((item) => {
            const active = isNavItemActive(pathname, item);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                title={item.label}
                className={cn(
                  "group flex min-h-11 items-center justify-center gap-[var(--space-3)] rounded-[var(--radius-lg)] px-[var(--space-3)] py-2.5 transition-all duration-200 active:scale-[0.98] lg:justify-start",
                  active
                    ? "bg-primary-soft font-bold text-primary-ink shadow-xs"
                    : "text-text-muted hover:bg-canvas hover:text-text",
                )}
              >
                <Icon
                  aria-hidden="true"
                  className={cn(
                    "size-5 shrink-0 transition-transform duration-200",
                    active ? "scale-105" : "group-hover:scale-110",
                  )}
                />
                <span className="hidden whitespace-nowrap lg:inline">
                  {item.label}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="px-[var(--space-2)] lg:px-[var(--space-4)]">
        {variant === "admin" ? (
          <div className="border-t border-border pt-[var(--space-3)]">
            <AdminLogoutButton />
          </div>
        ) : (
          <div className="flex items-center justify-center gap-[var(--space-3)] rounded-[var(--radius-lg)] border border-border bg-canvas p-[var(--space-2)] lg:justify-start lg:p-[var(--space-3)]">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-primary-soft text-label font-bold text-primary-ink"
            >
              {identityInitials(identity.displayName)}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-label font-semibold text-text">
                {identity.displayName}
              </span>
              {identity.email ? (
                <span className="truncate text-micro text-text-subtle">
                  {identity.email}
                </span>
              ) : null}
            </span>
          </div>
        )}
      </div>
    </aside>
  );
}

function BottomNav({
  variant,
  items,
  pathname,
}: {
  variant: AppShellVariant;
  items: readonly NavItem[];
  pathname: string;
}) {
  const isNewEventActive = pathname.startsWith("/organizer/events/new");

  const renderNavItem = (item: NavItem) => {
    const active =
      item.href === "/organizer/events" && isNewEventActive
        ? false
        : isNavItemActive(pathname, item);
    const Icon = item.icon;

    return (
      <li key={item.href} className="flex flex-1 min-w-0">
        <Link
          href={item.href}
          aria-current={active ? "page" : undefined}
          className="flex min-h-[var(--touch-target)] flex-1 flex-col items-center justify-center px-0.5 py-1 text-center transition-transform duration-150 active:scale-95"
        >
          <span
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-full px-1.5 py-1 w-full text-center transition-all duration-200",
              active
                ? "bg-primary-soft text-primary-ink"
                : "text-text-muted",
            )}
          >
            <Icon
              aria-hidden="true"
              className={cn(
                "size-5 shrink-0 mx-auto transition-transform duration-200",
                active && "scale-105",
              )}
            />
            <span className="text-[11px] leading-tight font-semibold text-center block w-full truncate whitespace-nowrap">
              {item.label}
            </span>
          </span>
        </Link>
      </li>
    );
  };

  const [item0, item1, item2, item3] = items;

  return (
    <nav
      aria-label={NAV_LABEL[variant]}
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-surface md:hidden print:hidden"
    >
      <ul className="flex items-stretch">
        {variant === "organizer" && item0 && item1 && item2 && item3 ? (
          <>
            {renderNavItem(item0)}
            {renderNavItem(item1)}
            <li className="flex flex-1 items-center justify-center">
              <Link
                href="/organizer/events/new"
                aria-label="Buat acara"
                aria-current={isNewEventActive ? "page" : undefined}
                className="flex flex-col items-center justify-center -mt-3.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary group"
              >
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full bg-primary text-white shadow-md shadow-primary/30 group-hover:bg-primary-hover group-active:scale-95 transition-all",
                    isNewEventActive && "ring-2 ring-primary ring-offset-2",
                  )}
                >
                  <Plus aria-hidden="true" className="size-6 stroke-[2.5]" />
                </span>
                <span
                  className={cn(
                    "text-micro mt-0.5 leading-none font-semibold",
                    isNewEventActive ? "text-primary font-bold" : "text-text-muted",
                  )}
                >
                  Buat
                </span>
              </Link>
            </li>
            {renderNavItem(item2)}
            {renderNavItem(item3)}
          </>
        ) : (
          items.map(renderNavItem)
        )}
      </ul>
    </nav>
  );
}
