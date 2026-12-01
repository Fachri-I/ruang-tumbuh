import { NextResponse, type NextRequest } from "next/server";
import { requestHost, resolveHostKind } from "@/lib/auth/host";
import { peekAccountType } from "@/lib/auth/jwt-peek";
import { getProxyEnv, type ProxyEnv } from "@/lib/env";

/**
 * FRONTEND 3.2/3.3 (dikonversi ke `proxy.ts` pada Next 16). Proxy hanya
 * melakukan guard kasar untuk UX: tanda tangan JWT tidak diverifikasi dan
 * status verifikasi tidak diketahui. Keputusan akses sebenarnya ada di API dan
 * layout guard (3.4).
 */

/** Host admin hanya melayani peta halaman terkunci (3.2 aturan 1). */
const ADMIN_PATHS = [
  /^\/$/,
  /^\/login$/,
  /^\/verifications(?:\/[^/]+)?$/,
  /^\/health$/,
];

/**
 * Aset PWA dan sitemap hanya untuk host publik (FRONTEND 10.3, S-06). Host
 * admin tidak boleh menyajikan service worker, manifest, halaman offline,
 * maupun sitemap. `robots.txt` tetap dilayani agar host admin dapat melarang
 * seluruh perayap.
 */
const ADMIN_DENIED_ASSETS = new Set([
  "/sw.js",
  "/manifest.webmanifest",
  "/~offline",
  "/sitemap.xml",
]);

function isSystemPath(pathname: string): boolean {
  return pathname === "/system" || pathname.startsWith("/system/");
}

/** `x-pathname` (path + search) dibaca layout guard untuk `?next=` dan D-20. */
function withPathname(request: NextRequest, pathname: string): Headers {
  const headers = new Headers(request.headers);
  headers.set("x-pathname", pathname);

  return headers;
}

function passThrough(request: NextRequest, pathname: string): NextResponse {
  return NextResponse.next({
    request: { headers: withPathname(request, pathname) },
  });
}

/** FRONTEND 3.5 nomor 7: `/adm` dan `/admin` tidak pernah dapat dibuka. */
function notFound(request: NextRequest): NextResponse {
  return NextResponse.rewrite(new URL("/system/404", request.url), {
    status: 404,
    request: {
      headers: withPathname(request, request.nextUrl.pathname),
    },
  });
}

function rewriteTo(
  request: NextRequest,
  target: string,
  status?: number,
): NextResponse {
  const url = new URL(target, request.url);
  url.search = request.nextUrl.search;

  return NextResponse.rewrite(url, {
    ...(status ? { status } : {}),
    request: {
      headers: withPathname(request, request.nextUrl.pathname),
    },
  });
}

function adminProxy(request: NextRequest, env: ProxyEnv): NextResponse {
  const { pathname } = request.nextUrl;

  // `/robots.txt` adalah route dinamis yang membaca host; host admin memakai
  // aturan `Disallow: /` dari `buildRobots`.
  if (pathname === "/robots.txt") return passThrough(request, pathname);

  if (ADMIN_DENIED_ASSETS.has(pathname)) return notFound(request);

  if (isSystemPath(pathname)) return passThrough(request, pathname);

  if (!ADMIN_PATHS.some((pattern) => pattern.test(pathname))) {
    return notFound(request);
  }

  if (
    pathname !== "/login" &&
    pathname !== "/health" &&
    !request.cookies.has(env.COOKIE_NAME_ADMIN)
  ) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // P-17 (`/`) berada di folder fisik `(admin)/adm/page.tsx`.
  return rewriteTo(request, pathname === "/" ? "/adm" : `/adm${pathname}`);
}

function publicProxy(request: NextRequest, env: ProxyEnv): NextResponse {
  const { pathname, search } = request.nextUrl;
  const needsStudent =
    pathname === "/student" || pathname.startsWith("/student/");
  const needsOrganizer =
    pathname === "/organizer" || pathname.startsWith("/organizer/");

  if (!needsStudent && !needsOrganizer) {
    return passThrough(request, pathname);
  }

  const token = request.cookies.get(env.COOKIE_NAME_PUBLIC)?.value;

  if (!token) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }

  const type = peekAccountType(token);

  if (needsStudent && type === "ORGANIZER") {
    return NextResponse.redirect(new URL("/organizer", request.url));
  }

  if (needsOrganizer && type === "STUDENT") {
    return NextResponse.redirect(
      new URL("/student/registrations", request.url),
    );
  }

  return passThrough(request, pathname);
}

export function proxy(request: NextRequest): NextResponse {
  const env = getProxyEnv();
  const { pathname } = request.nextUrl;

  // API same-origin (rewrite `next.config.ts`) dan aset gambar `/images/*`
  // diteruskan apa adanya, termasuk di host admin agar logo & gambar tampil.
  if (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname.startsWith("/images/")
  ) {
    return NextResponse.next();
  }

  if (env.MAINTENANCE_MODE && !isSystemPath(pathname)) {
    return rewriteTo(request, "/system/maintenance", 503);
  }

  // Folder fisik admin tidak boleh dibuka langsung di host mana pun.
  if (
    pathname === "/adm" ||
    pathname.startsWith("/adm/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  ) {
    return notFound(request);
  }

  const host = requestHost(request.headers);

  return resolveHostKind(host, env.ADMIN_HOST) === "admin"
    ? adminProxy(request, env)
    : publicProxy(request, env);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|images/).*)"],
};
