# FRONTEND: Ruang Tumbuh

**Versi:** 1.0 (RP-08)
**Tanggal:** 28 Oktober 2026
**Mengacu pada:** `DESIGN_PLAN_ruang-tumbuh.md` v0.8 (Shared Contract dan Kontrak API 3.8), `UIUX_ruang-tumbuh.md` v1.1, Tech Stack V4.0
**Ruang lingkup:** `apps/web` (Next.js). Skema validasi bersama ada di `packages/shared`. Tidak boleh mengimpor `packages/db` (aturan Tech Stack 2.2).

Dokumen ini tidak menamai ulang fitur, halaman, token, atau endpoint. ID `F-xx`, `P-xx`, `A-xx`, dan nama token dirujuk apa adanya.

---

## 1. Ringkasan stack dan alasan

| Kebutuhan | Pilihan (dari Tech Stack) | Alasan singkat |
|---|---|---|
| Framework | Next.js App Router + React, TypeScript strict | ISR untuk katalog (FCP < 3 detik), Server Component untuk guard, satu codebase |
| Styling | Tailwind CSS + shadcn/ui + `lucide-react` | Mobile-first, aksesibel (Radix), ikon sesuai UIUX (pengganti Material Symbols) |
| Data | TanStack Query | Cache, invalidasi per mutasi, status loading dan error seragam |
| Form | React Hook Form + `@hookform/resolvers/zod` | Skema Zod yang sama dengan backend |
| Validasi | Zod dari `packages/shared` | Satu sumber untuk form, form dinamis, dan API |
| PWA | Serwist + `manifest.webmanifest` | F-19, sesuai Out of Scope (bukan native) |
| Grafik | Recharts | P-17 saja, dimuat dinamis |
| QR tiket | `qrcode` | P-09 saja, tampilan, dimuat dinamis |
| Zona waktu | `Intl.DateTimeFormat` dan `date-fns-tz` | Menampilkan `TIMESTAMPTZ` sesuai zona pengguna (PRD 6) |
| Font | `next/font` Plus Jakarta Sans | Token `--font-sans` |

**Tambahan kecil di luar daftar Tech Stack** (tidak mengubah arsitektur, perlu dicatat di `docs/`):

| Paket | Dipakai untuk | Alasan |
|---|---|---|
| `react-markdown` + `rehype-sanitize` | Render deskripsi acara di P-02, pratinjau di P-13 (D-12, Markdown) | Merender Markdown tanpa HTML mentah, sanitasi di sisi klien sebagai lapisan kedua setelah server |
| `@dnd-kit/core` + `@dnd-kit/sortable` | Urut ulang pertanyaan di builder form (P-13) | Mendukung keyboard. Tetap ada tombol Naik dan Turun sebagai alternatif |

Versi paket tidak dikunci di sini (Tech Stack: gunakan *stable* terbaru lalu kunci lewat `pnpm-lock.yaml`). Sintaks Tailwind di dokumen ini memakai v4 (konfigurasi CSS-first). Bila proyek memakai v3, padanannya ada di Bagian 4.

---

## 2. Struktur folder

```
apps/web/
├── next.config.ts                 # rewrites /api/* ke API, images.remotePatterns (CDN poster), headers keamanan
├── public/
│   ├── manifest.webmanifest
│   └── icons/                     # ikon PWA 192, 512, maskable
└── src/
    ├── middleware.ts              # pemisah host, guard kasar berbasis cookie, rewrite admin (Bagian 3)
    ├── app/
    │   ├── layout.tsx             # <html lang="id">, next/font, <Providers>
    │   ├── globals.css            # Tailwind + token (Bagian 4)
    │   ├── sw.ts                  # Serwist service worker
    │   ├── not-found.tsx          # 404 (halaman sistem)
    │   ├── error.tsx              # 500 (halaman sistem)
    │   ├── (system)/system/       # rute sistem: 404, 403, error, maintenance (dipakai middleware dan error boundary)
    │   ├── (public)/              # layout: PublicHeader, tanpa sidebar
    │   │   ├── page.tsx                        # P-01 Katalog
    │   │   └── events/[id]/page.tsx            # P-02 Detail acara dan pendaftaran
    │   ├── (auth)/                # layout: AuthSplitLayout (panel merek + form)
    │   │   ├── signup/page.tsx                 # P-03
    │   │   ├── login/page.tsx                  # P-04
    │   │   ├── verify-email/page.tsx           # P-05
    │   │   ├── forgot-password/page.tsx        # P-06
    │   │   └── reset-password/page.tsx         # P-07
    │   ├── (student)/             # layout: guard STUDENT, AppShell (bottom nav, header)
    │   │   └── student/
    │   │       ├── registrations/page.tsx      # P-08
    │   │       ├── registrations/[id]/page.tsx # P-09
    │   │       └── profile/page.tsx            # P-10
    │   ├── (organizer)/           # layout: guard ORGANIZER, AppShell (sidebar), pengalihan ke P-11 bila belum APPROVED
    │   │   └── organizer/
    │   │       ├── page.tsx                    # P-19 Dasbor
    │   │       ├── verification/page.tsx       # P-11
    │   │       ├── events/page.tsx             # P-12
    │   │       ├── events/new/page.tsx         # P-13 (buat)
    │   │       ├── events/[id]/edit/page.tsx   # P-13 (edit)
    │   │       ├── events/[id]/registrations/page.tsx  # P-14
    │   │       └── profile/page.tsx            # P-20
    │   └── (admin)/adm/           # FOLDER FISIK. URL publiknya tanpa "/adm" (di-rewrite middleware, Bagian 3)
    │       ├── (guarded)/         # layout: guard ADMIN, AppShell admin
    │       │   ├── page.tsx                    # P-17 (URL /)
    │       │   └── verifications/
    │       │       ├── page.tsx                # P-15 (URL /verifications)
    │       │       └── [id]/page.tsx           # P-16 (URL /verifications/[id])
    │       └── login/page.tsx                  # P-18 (URL /login), layout auth admin tanpa guard
    ├── components/
    │   ├── ui/                    # shadcn/ui hasil generate, diarahkan ke token kita
    │   ├── dynamic-form/          # DynamicFormRenderer, DynamicFormBuilder
    │   ├── layout/                # PublicHeader, AuthSplitLayout, AppShell, Sidebar, BottomNav, SkipLink
    │   ├── feedback/              # Alert, EmptyState, ErrorState, Skeletons, Toaster, ConfirmDialog
    │   └── shared/                # StatusBadge, CategoryBadge, QuotaMeter, EventCard, ResponsiveTable, Pagination, TabFilter, PasswordField, FileDropzone, MarkdownContent, DateTime
    ├── features/                  # satu folder per domain: api.ts (fungsi A-xx), hooks.ts (TanStack), components/
    │   ├── auth/                  # A-01 sampai A-10, A-35 sampai A-37
    │   ├── catalog/               # A-11, A-12
    │   ├── registrations/         # A-15 sampai A-18 (sisi mahasiswa)
    │   ├── student-profile/       # A-13, A-14
    │   ├── organizer-verification/# A-19 sampai A-22
    │   ├── organizer-events/      # A-23 sampai A-30
    │   ├── registrants/           # A-31 sampai A-34
    │   └── admin/                 # A-38 sampai A-42
    ├── lib/
    │   ├── api/                   # client.ts, server.ts, errors.ts, query-keys.ts
    │   ├── auth/                  # session.ts (server), safe-redirect.ts, jwt-peek.ts (middleware)
    │   ├── format/                # datetime.ts (WIB/WITA/WIT), status-labels.ts, category.ts
    │   ├── upload/                # upload-file.ts (presign + PUT dengan progres)
    │   └── env.ts                 # validasi env dengan Zod
    └── styles/
        └── tokens.md              # catatan: sumber token ada di UIUX 3.4 dan globals.css
```

Konvensi tata letak: komponen yang hanya dipakai satu domain tinggal di `features/<domain>/components`. Komponen lintas domain di `components/shared`. Halaman (`page.tsx`) hanya merakit komponen dan memanggil hook, tanpa logika bisnis.

---

## 3. Routing, guard, dan strategi render

### 3.1. Tabel route

`Render`: **ISR** = dirender statis dan diperbarui berkala, **SSR** = dirender per request dengan cookie diteruskan, **CSR** = shell dirender server, data diambil klien lewat TanStack Query.

| Route (URL) | Halaman | Host | Guard | Render | Fitur |
|---|---|---|---|---|---|
| `/` | P-01 | publik | tidak ada | ISR 60 detik | F-12 |
| `/events/[id]` | P-02 | publik | tidak ada (bagian pribadi dimuat klien) | ISR 60 detik, kartu pendaftaran CSR | F-12, F-13, F-10 |
| `/signup` | P-03 | publik | tamu saja (sudah login: ke `homePath`) | SSR ringan | F-01, F-02 |
| `/login` | P-04 | publik | tamu saja | SSR ringan | F-04 |
| `/verify-email` | P-05 | publik | tidak ada | CSR (token dari query) | F-03 |
| `/forgot-password` | P-06 | publik | tamu saja | statis | F-05 |
| `/reset-password` | P-07 | publik | tidak ada | CSR (token dari query) | F-05 |
| `/student/registrations` | P-08 | publik | STUDENT | CSR | F-14, F-15 |
| `/student/registrations/[id]` | P-09 | publik | STUDENT | CSR | F-15 |
| `/student/profile` | P-10 | publik | STUDENT | CSR | F-16, F-05 |
| `/organizer` | P-19 | publik | ORGANIZER `APPROVED` | CSR | F-22 |
| `/organizer/verification` | P-11 | publik | ORGANIZER (status apa pun) | CSR | F-06 |
| `/organizer/events` | P-12 | publik | ORGANIZER `APPROVED` | CSR | F-08, F-09 |
| `/organizer/events/new` | P-13 | publik | ORGANIZER `APPROVED` | CSR | F-08, F-10 |
| `/organizer/events/[id]/edit` | P-13 | publik | ORGANIZER `APPROVED` | CSR | F-08, F-10 |
| `/organizer/events/[id]/registrations` | P-14 | publik | ORGANIZER `APPROVED` | CSR | F-11, F-21 |
| `/organizer/profile` | P-20 | publik | ORGANIZER (status apa pun, D-20) | CSR | F-22, F-05 |
| `/login` | P-18 | **admin** | tamu saja | SSR ringan | F-20 |
| `/` | P-17 | **admin** | ADMIN | CSR | F-18 |
| `/verifications` | P-15 | **admin** | ADMIN | CSR | F-07 |
| `/verifications/[id]` | P-16 | **admin** | ADMIN | CSR | F-07 |
| halaman sistem | 404, 403, 500, pemeliharaan | keduanya | tidak ada | statis | (tanpa ID P) |

Halaman terproteksi tidak pernah di-cache publik. Layout guard memanggil `GET /auth/me` (atau `/admin/auth/me`) di server dengan cookie diteruskan.

### 3.2. Tabrakan route `/` dan `/login` di satu codebase

P-01 dan P-17 sama-sama `/`, P-04 dan P-18 sama-sama `/login`. Dua `page.tsx` untuk URL yang sama membuat build gagal. Penyelesaiannya: halaman admin diletakkan di folder fisik `app/(admin)/adm/...` dan `middleware.ts` melakukan *rewrite* berbasis host. Dari luar, URL admin tetap `/`, `/login`, `/verifications` (sesuai peta halaman terkunci).

Aturan:
1. Host admin: hanya path `/`, `/login`, `/verifications`, `/verifications/*`, dan `/health` yang diizinkan. Path lain: rewrite ke `/system/404` dengan status 404. Path lolos di-*rewrite* ke `/adm<path>`.
2. Host publik: path berawalan `/adm` atau `/admin` dijawab 404 (aturan 3.5 nomor 7). Folder `/adm` tidak pernah dapat dibuka langsung di host mana pun.
3. Fallback bila pendekatan ini ditolak: `apps/admin` terpisah (`[PERLU KONFIRMASI]` nomor 5 di Bagian 5 file induk, default tetap satu codebase).

### 3.3. `middleware.ts`

Middleware hanya melakukan **guard kasar untuk UX** (pengalihan cepat). Ia tidak memverifikasi tanda tangan JWT (rahasia JWT hanya milik API) dan tidak mengetahui `verification_status` (tidak ada di JWT). Keputusan akses sebenarnya ada di API dan layout guard.

```ts
// src/middleware.ts
import { NextRequest, NextResponse } from 'next/server';
import { peekAccountType } from '@/lib/auth/jwt-peek'; // decode payload base64url, TANPA verifikasi

const ADMIN_HOST = process.env.ADMIN_HOST!;           // contoh: admin.ruangtumbuh.id
const PUBLIC_COOKIE = '__Host-rt_session';
const ADMIN_COOKIE = '__Host-rt_admin';
const ADMIN_PATHS = [/^\/$/, /^\/login$/, /^\/verifications(\/[^/]+)?$/, /^\/health$/];

const notFound = (req: NextRequest) =>
  NextResponse.rewrite(new URL('/system/404', req.url), { status: 404 });

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const host = (req.headers.get('host') ?? '').split(':')[0];

  if (process.env.MAINTENANCE_MODE === '1' && !pathname.startsWith('/system'))
    return NextResponse.rewrite(new URL('/system/maintenance', req.url), { status: 503 });

  // folder fisik admin tidak boleh dibuka langsung di host mana pun
  if (pathname === '/adm' || pathname.startsWith('/adm/') || pathname.startsWith('/admin')) return notFound(req);

  if (host === ADMIN_HOST) {
    if (!ADMIN_PATHS.some((re) => re.test(pathname))) return notFound(req);
    if (pathname !== '/login' && !req.cookies.has(ADMIN_COOKIE))
      return NextResponse.redirect(new URL('/login', req.url));
    const target = pathname === '/' ? '/adm' : `/adm${pathname}`;
    return NextResponse.rewrite(new URL(target + search, req.url));
  }

  // host publik
  const needsStudent = pathname.startsWith('/student');
  const needsOrganizer = pathname.startsWith('/organizer');
  if (needsStudent || needsOrganizer) {
    const token = req.cookies.get(PUBLIC_COOKIE)?.value;
    if (!token) {
      const url = new URL('/login', req.url);
      url.searchParams.set('next', pathname + search);
      return NextResponse.redirect(url);
    }
    const type = peekAccountType(token); // 'STUDENT' | 'ORGANIZER' | null
    if (needsStudent && type === 'ORGANIZER') return NextResponse.redirect(new URL('/organizer', req.url));
    if (needsOrganizer && type === 'STUDENT') return NextResponse.redirect(new URL('/student/registrations', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|icons/|manifest.webmanifest|sw.js).*)'] };
```

### 3.4. Layout guard (otoritatif di sisi Next, API tetap hakim akhir)

```tsx
// src/app/(organizer)/layout.tsx  (Server Component)
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getSession } from '@/lib/auth/session';

const OPEN_FOR_UNAPPROVED = ['/organizer/verification', '/organizer/profile']; // D-20

export default async function OrganizerLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();                       // GET /auth/me dengan cookie diteruskan
  const path = (await headers()).get('x-pathname') ?? '';   // diisi middleware bila perlu
  if (!session) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (session.accountType !== 'ORGANIZER') redirect(session.homePath);
  if (session.verificationState !== 'APPROVED' && !OPEN_FOR_UNAPPROVED.some((p) => path.startsWith(p)))
    redirect('/organizer/verification');
  return <AppShell variant="organizer" session={session}>{children}</AppShell>;
}
```

`(student)/layout.tsx` sama tanpa cek verifikasi (email belum terverifikasi tetap boleh masuk, 3.5 nomor 1; tombol daftar acara yang dinonaktifkan). `(admin)/adm/(guarded)/layout.tsx` memakai `getAdminSession()` (`/admin/auth/me`) dan mengalihkan ke `/login`.

Lapisan kedua: respons API `401 UNAUTHENTICATED` dan `403 ORGANIZER_NOT_APPROVED` ditangani global (Bagian 6.3).

### 3.5. Pengalihan pasca login

`homePath` dari `Account` dipakai apa adanya. Parameter `next` hanya diterima bila lolos `safeRedirect` (path relatif, diawali satu `/`, bukan `//`, tidak memuat skema, bukan rute auth). Gagal: pakai `homePath`.

```ts
// src/lib/auth/safe-redirect.ts
export function safeRedirect(next: string | null | undefined, fallback: string): string {
  if (!next) return fallback;
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return fallback;
  if (/^\/(login|signup|forgot-password|reset-password|verify-email)(\/|\?|$)/.test(next)) return fallback;
  return next;
}
```

---

## 4. Implementasi design tokens

Sumber kebenaran: blok `:root` di `UIUX_ruang-tumbuh.md` Bagian 3.4 dan `mockups/styles.css`. **Nama dan nilai tidak boleh diubah.** Frontend menyalinnya apa adanya.

### 4.1. `globals.css` (Tailwind v4)

```css
/* src/app/globals.css */
@import "tailwindcss";

/* 1) Salin SELURUH isi :root dari UIUX 3.4 ke dalam @theme static, tanpa mengganti nama.
      "static" membuat semua variabel tetap dikeluarkan sebagai CSS variable walau belum dipakai utilitas. */
@theme static {
  --color-primary: #2563EB;
  --color-primary-hover: #1D4ED8;
  --color-primary-soft: #EFF6FF;
  --color-primary-ink: #1D4ED8;
  --color-on-primary: #FFFFFF;
  --color-canvas: #F8FAFC;
  --color-surface: #FFFFFF;
  --color-border: #E2E8F0;
  --color-border-strong: #CBD5E1;
  --color-text: #0F172A;
  --color-text-muted: #475569;
  --color-text-subtle: #64748B;
  /* ... lanjutkan: --color-success-*, --color-warning-*, --color-danger*, --color-info-*,
         --color-cat-{seminar,workshop,kepanitiaan,lainnya}-{ink,bg,from,to},
         --font-sans, --text-* dan --leading-*, --space-*, --gutter, --page-margin,
         --radius-*, --shadow-*, --focus-ring, --sidebar-width, --rail-width,
         --header-height, --touch-target, --content-max (sama persis dengan UIUX 3.4) ... */

  /* 2) Pasangan tinggi baris agar utilitas text-h1 dst. membawa line-height token */
  --text-h1--line-height: var(--leading-h1);
  --text-h2--line-height: var(--leading-h2);
  --text-h3--line-height: var(--leading-h3);
  --text-h4--line-height: var(--leading-h4);
  --text-body-lg--line-height: var(--leading-body-lg);
  --text-body--line-height: var(--leading-body);
  --text-small--line-height: var(--leading-small);
  --text-label--line-height: var(--leading-label);
  --text-micro--line-height: var(--leading-micro);
  --text-display--line-height: var(--leading-display);

  /* 3) Breakpoint (UIUX 3.3) */
  --breakpoint-sm: 640px;
  --breakpoint-md: 768px;
  --breakpoint-lg: 1024px;
  --breakpoint-xl: 1280px;
}

/* @theme tidak boleh berada di dalam @media, jadi aturan responsif token ditulis terpisah */
@media (min-width: 768px) {
  :root { --gutter: 24px; --page-margin: 32px; }
}

@layer base {
  html { font-family: var(--font-sans); background: var(--color-canvas); color: var(--color-text); }
  :focus-visible { outline: none; box-shadow: var(--focus-ring); border-radius: var(--radius-sm); }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }
}
```

Utilitas yang dihasilkan, contoh: `bg-primary`, `text-text-muted`, `border-border`, `rounded-lg`, `shadow-md`, `text-h2`. Token yang bukan namespace Tailwind (`--space-*`, `--gutter`, `--focus-ring`, `--sidebar-width`, `--touch-target`) dipakai lewat `var(--...)` atau kelas arbitrer, contoh `min-h-[var(--touch-target)]`, `w-[var(--sidebar-width)]`.

Bila proyek memakai Tailwind v3: simpan blok `:root` UIUX 3.4 di `src/styles/tokens.css` (tanpa perubahan), lalu di `tailwind.config.ts` isi `theme.extend.colors` dengan `primary: 'var(--color-primary)'` dan seterusnya, `borderRadius` dengan `var(--radius-*)`, `boxShadow` dengan `var(--shadow-*)`, `fontFamily.sans` dengan `var(--font-sans)`. Nama token CSS tetap sama.

### 4.2. Font

```tsx
// src/app/layout.tsx
import { Plus_Jakarta_Sans } from 'next/font/google';
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], weight: ['400', '600', '700', '800'], display: 'swap', variable: '--font-jakarta' });
// globals.css: --font-sans: var(--font-jakarta), system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
```
Catatan: nilai `--font-sans` di `@theme static` memakai `var(--font-jakarta)` di depan daftar cadangan UIUX. Itu satu-satunya penyesuaian nilai yang diperbolehkan karena `next/font` memberi nama variabel sendiri. Daftar cadangannya tetap identik.

### 4.3. shadcn/ui diarahkan ke token

Setelah `shadcn init`, hapus variabel warna bawaan shadcn dan petakan ke token kita. Jangan membuat token paralel.

| Variabel shadcn | Token kita |
|---|---|
| `--background` | `--color-canvas` |
| `--foreground` | `--color-text` |
| `--card` | `--color-surface` |
| `--primary` / `--primary-foreground` | `--color-primary` / `--color-on-primary` |
| `--secondary` | `--color-primary-soft` |
| `--muted` / `--muted-foreground` | `--color-canvas` / `--color-text-muted` |
| `--destructive` | `--color-danger` |
| `--border` / `--input` | `--color-border` / `--color-border-strong` |
| `--ring` | `--color-primary` (dirender lewat `--focus-ring`) |
| `--radius` | `--radius-lg` (12 px). Tombol dan input 12 px, kartu `--radius-xl` 16 px |

Varian tombol (UIUX 4): `primary`, `secondary`, `ghost`, `danger`, `danger-outline`; ukuran normal 44 px dan `sm` 36 px (menjadi 44 px di bawah `md`). Tombol utama satu per area.

### 4.4. Warna kategori

```ts
// src/lib/format/category.ts
export const CATEGORIES = {
  SEMINAR:     { label: 'Seminar',     token: 'seminar' },
  WORKSHOP:    { label: 'Workshop',    token: 'workshop' },
  KEPANITIAAN: { label: 'Kepanitiaan', token: 'kepanitiaan' },
  LAINNYA:     { label: 'Lainnya',     token: 'lainnya' },
} as const;
// Pemakaian: style={{ background: `var(--color-cat-${token}-bg)`, color: `var(--color-cat-${token}-ink)` }}
// Gradien poster: linear-gradient(135deg, var(--color-cat-${token}-from), var(--color-cat-${token}-to))
```
Daftar final kategori masih `[PERLU KONFIRMASI]`. Karena kategori berasal dari enum di `packages/shared`, menambah kategori hanya menambah satu entri di sini dan satu set token warna.

---

## 5. Komponen

### 5.1. Daftar komponen

`State` memakai istilah UIUX 4: default, hover, focus, disabled, loading, error. Tidak diulang bila tidak khusus.

**Layout dan umpan balik**

| Komponen | Props (tipe) | State dan event khusus | Dipakai di |
|---|---|---|---|
| `PublicHeader` | `session: Account \| null` | tamu: Masuk dan Daftar. Login: "Pendaftaran Saya" dan avatar. Menu avatar: Keluar | P-01, P-02 |
| `AuthSplitLayout` | `variant: 'public' \| 'admin'`, `children` | panel merek kiri di ≥ 1024 px. `admin` memberi penanda host admin | P-03 sampai P-07, P-18 |
| `AppShell` | `variant: 'student' \| 'organizer' \| 'admin'`, `session`, `children` | ≥ 1024 px sidebar 260 px, 768 sampai 1023 px rail 80 px, < 768 px bottom nav (2 sampai 5 item). Item nav aktif `aria-current="page"` | P-08 sampai P-17, P-19, P-20 |
| `SkipLink` | tanpa props | muncul saat fokus, melompat ke `#main` | semua |
| `Alert` | `tone: 'info' \| 'success' \| 'warning' \| 'danger'`, `title?`, `action?: ReactNode` | `warning` dan `danger` memakai `role="alert"`, `success` memakai `role="status"` | banyak halaman |
| `EmptyState` | `icon`, `title`, `description?`, `action?` | satu tindakan paling banyak | P-01, P-08, P-12, P-14, P-15 |
| `ErrorState` | `error: ApiError`, `onRetry` | menampilkan `requestId` untuk dilaporkan | semua data fetching |
| `ConfirmDialog` | `open`, `title`, `description`, `confirmLabel`, `tone: 'default' \| 'danger'`, `onConfirm: () => Promise<void>`, `onClose`, `children?` (untuk catatan) | loading pada tombol aksi. Fokus terkunci, Esc menutup, fokus kembali ke pemicu (Radix Dialog) | P-08, P-12, P-14, P-16 |
| `Toaster` | tanpa props | `aria-live="polite"` | global |
| `Skeleton*` | `EventCardSkeleton`, `TableSkeleton`, `StatCardSkeleton` | menyerupai bentuk konten | semua daftar |

**Komponen berbagi**

| Komponen | Props | Catatan | Dipakai di |
|---|---|---|---|
| `StatusBadge` | `kind: 'event' \| 'registration' \| 'verification'`, `value`, `requiresSelection?: boolean` | Selalu berisi teks (label dari `lib/format/status-labels.ts`, 3.4 file induk). `registration` + `REGISTERED`: "Terdaftar" atau "Diterima" menurut `requiresSelection` | P-02, P-08, P-11, P-12, P-14, P-15 |
| `CategoryBadge` | `category: EventCategory` | warna dari token kategori | P-01, P-02, P-08, P-12 |
| `QuotaMeter` | `current: number`, `max: number` | `role="progressbar"`, `aria-valuenow/max`. Penuh: warna peringatan | P-01, P-02, P-12, P-19 |
| `EventCard` | `event: EventSummary` | Seluruh kartu adalah tautan. Poster 16:9 (`next/image`) atau gradien kategori | P-01 |
| `ResponsiveTable<T>` | `columns: { key; header; cell(row); label }[]`, `rows: T[]`, `rowKey` | ≥ 768 px tabel dengan `<th scope>`. Di bawahnya tiap baris jadi kartu dengan `data-label` | P-12, P-14, P-15 |
| `TabFilter` | `tabs: { value; label; count? }[]`, `value`, `onChange` | pill, dapat digulir horizontal, `aria-selected`. Nilai tersimpan di query string | P-08, P-12, P-14, P-15 |
| `Pagination` | `meta: PageMeta`, `onPage` | "Halaman X dari N", tombol Sebelumnya dan Berikutnya | P-01, P-08, P-12, P-14, P-15 |
| `PasswordField` | `name`, `label`, `showCriteria?: boolean` | ikon mata (`aria-label`), daftar kriteria (8 karakter, huruf besar, angka, karakter khusus) yang menyala saat terpenuhi | P-03, P-04, P-07, P-10, P-20 |
| `FileDropzone` | `accept: string[]`, `maxBytes`, `maxFiles`, `value: UploadItem[]`, `onChange` | state: kosong, mengunggah (progres), sukses, galat (`FILE_TYPE_NOT_ALLOWED`, `FILE_TOO_LARGE`). Tombol hapus per berkas | P-11, P-13 |
| `MarkdownContent` | `source: string` | `react-markdown` + `rehype-sanitize`, tautan eksternal `rel="noopener noreferrer"`, tanpa HTML mentah | P-02, P-13 |
| `DateTime` | `value: string`, `mode: 'date' \| 'time' \| 'full'` | UTC ke zona pengguna, akhiran WIB/WITA/WIT | semua yang menampilkan waktu |

**Domain**

| Komponen | Props | State dan event | Dipakai di |
|---|---|---|---|
| `RegistrationCard` | `event: EventDetail` | 10 jenis (Bagian 5.3). Event: daftar, ajukan, batal, daftar lagi | P-02 |
| `RegistrationRow` (kartu pendaftaran) | `registration: StudentRegistration` | aksi menurut status: Lihat tiket, Batalkan, Daftar lagi | P-08 |
| `Ticket` | `data: TicketData` | QR dimuat dinamis, state tiket tidak tersedia | P-09 |
| `EmailVerificationBanner` | `email: string` | tombol kirim ulang dengan hitung mundur dari `Retry-After` (Bagian 9.3) | P-08, P-10, P-11, P-19 |
| `VerificationStatusCard` | `state: VerificationState`, `current`, `canSubmit` | satu kartu per kondisi (Bagian 5.4) | P-11 |
| `VerificationUploadForm` | `limits`, `onSubmitted` | maks 5 berkas, kirim tertahan sampai semua unggah sukses | P-11 |
| `VerificationHistory` | `history: VerificationSubmission[]` | berkas lama tetap tampil | P-11 |
| `EventWizard` | `eventId?: string` | stepper 4 langkah, tiap langkah punya "Simpan draf" (Bagian 5.5) | P-13 |
| `DynamicFormBuilder` | `value: DynamicFormField[]`, `onChange`, `locked: boolean` | maks 10, urut ulang (dnd dan tombol), `locked` = hanya baca | P-13 |
| `DynamicFormRenderer` | `schema: DynamicFormField[]`, `control` (RHF) | render 5 jenis, error per field | P-02 |
| `EventStatusTable` | `tab`, `page` | tabel acara dan aksi menurut `displayStatus` | P-12 |
| `CancelEventDialog` | `event`, `onDone` | alasan wajib (1 sampai 1.000), tombol danger | P-12 |
| `RegistrantTable` | `eventId`, `schema`, `requiresSelection` | tombol Terima dan Tolak hanya untuk `PENDING` pada acara seleksi. "Lihat jawaban" | P-14 |
| `RegistrantSummaryCards` | `counts`, `event` | diterima / kuota, menunggu, ditolak, dibatalkan | P-14 |
| `ExportButtons` | `eventId`, `status?` | CSV dan Excel, state menyiapkan dan gagal | P-14 |
| `VerificationQueueTable` | `status`, `page` | banner peringatan `overdueCount` | P-15 |
| `DocumentList` | `verificationId`, `documents` | "Pratinjau" (tautan sementara), "Tandai valid" (state lokal) | P-16 |
| `DecisionCard` | `submission` | Setujui aktif jika semua berkas ditandai valid. Catatan wajib untuk dua aksi lain | P-16 |
| `SignupChart` | `series`, `days` | garis penuh biru (mahasiswa), putus-putus oranye (penyelenggara), tabel data 7 hari sebagai alternatif teks. Dimuat dinamis | P-17 |

### 5.2. Contoh kode kunci: `StatusBadge`

```tsx
// src/components/shared/status-badge.tsx
import { STATUS_LABELS, STATUS_TONE } from '@/lib/format/status-labels';

type Props =
  | { kind: 'event'; value: DisplayStatus }
  | { kind: 'registration'; value: RegistrationStatus; requiresSelection: boolean }
  | { kind: 'verification'; value: VerificationState };

export function StatusBadge(p: Props) {
  const label = p.kind === 'registration' && p.value === 'REGISTERED'
    ? (p.requiresSelection ? 'Diterima' : 'Terdaftar')
    : STATUS_LABELS[p.kind][p.value as never];
  const tone = STATUS_TONE[p.kind][p.value as never]; // 'success' | 'warning' | 'danger' | 'info' | 'neutral'
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-label"
          style={{ background: `var(--color-${tone}-bg)`, color: `var(--color-${tone}-ink)` }}>
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}
```
Teks selalu ada, titik warna hanya hiasan (UIUX 7). Pemetaan tone: `OPEN`/`REGISTERED`/`APPROVED` success; `QUOTA_FULL`/`REGISTRATION_CLOSED`/`PENDING` warning; `CANCELLED`/`REJECTED` danger; `NEED_MORE_DOCS` info; `DRAFT`/`ENDED`/`NOT_SUBMITTED` neutral. Warna netral memakai `--color-border`/`--color-text-muted`.

### 5.3. Contoh kode kunci: kartu pendaftaran P-02

UIUX P-02 mencantumkan 13 butir state. Dalam kode itu menjadi **10 jenis** dengan varian. Penentuan jenis adalah fungsi murni yang mudah diuji (urutan evaluasi penting).

```ts
// src/features/registrations/resolve-card-state.ts
export type CardState =
  | { kind: 'event_cancelled'; reason: string | null }
  | { kind: 'viewed_by_organizer' }
  | { kind: 'registered'; registration: StudentRegistration }
  | { kind: 'pending'; registration: StudentRegistration }
  | { kind: 'rejected'; note: string | null }
  | { kind: 'registration_closed'; ended: boolean }
  | { kind: 'quota_full' }
  | { kind: 'login_required' }
  | { kind: 'email_unverified' }
  | { kind: 'can_register'; mode: 'one_click' | 'selection'; hasForm: boolean; reregister: boolean };

export function resolveCardState(
  event: EventDetail,
  session: Account | null,
  registration: StudentRegistration | null,
): CardState {
  if (event.displayStatus === 'CANCELLED') return { kind: 'event_cancelled', reason: event.cancellationReason };
  if (session?.accountType === 'ORGANIZER') return { kind: 'viewed_by_organizer' };

  if (registration) {
    if (registration.status === 'PENDING') return { kind: 'pending', registration };
    if (registration.status === 'REGISTERED' || registration.status === 'ATTENDED') return { kind: 'registered', registration };
    if (registration.status === 'REJECTED') return { kind: 'rejected', note: registration.decisionNote };
    // CANCELLED: lanjut, boleh daftar lagi bila syarat lain terpenuhi
  }
  if (event.displayStatus === 'ENDED' || event.displayStatus === 'REGISTRATION_CLOSED')
    return { kind: 'registration_closed', ended: event.displayStatus === 'ENDED' };
  if (event.displayStatus === 'QUOTA_FULL') return { kind: 'quota_full' };
  if (!session) return { kind: 'login_required' };
  if (!session.emailVerified) return { kind: 'email_unverified' };

  return {
    kind: 'can_register',
    mode: event.requiresSelection ? 'selection' : 'one_click',
    hasForm: event.dynamicFormSchema.length > 0,
    reregister: registration?.status === 'CANCELLED',
  };
}
```

Pemetaan 13 state UIUX ke jenis:

| State UIUX | `kind` dan varian | Teks tombol utama |
|---|---|---|
| default (1-klik) | `can_register`, `one_click`, `hasForm: false` | "Daftar sekarang" |
| dengan form tambahan | `can_register`, `hasForm: true` (renderer tampil di dalam kartu) | "Daftar sekarang" atau "Ajukan pendaftaran" |
| dengan seleksi | `can_register`, `selection` | "Ajukan pendaftaran" |
| setelah membatalkan | `can_register`, `reregister: true` | "Daftar lagi" |
| belum login | `login_required` | "Masuk untuk mendaftar" (ke `/login?next=/events/[id]`) |
| email belum terverifikasi | `email_unverified` | tombol nonaktif, "Verifikasi email Anda dulu", tautan ke banner |
| sudah terdaftar | `registered` | "Lihat tiket", "Batalkan pendaftaran" |
| menunggu seleksi | `pending` | "Batalkan pengajuan" |
| ditolak | `rejected` | tanpa tombol, tampilkan catatan |
| kuota penuh | `quota_full` | tombol nonaktif, "Kuota penuh" |
| pendaftaran ditutup | `registration_closed` | tombol nonaktif |
| acara dibatalkan | `event_cancelled` | tanpa tombol, tampilkan alasan |
| dilihat penyelenggara | `viewed_by_organizer` | tanpa tombol, info "Anda masuk sebagai penyelenggara" |

Pengambilan data kartu: `useSession()` (A-07), dan **hanya jika** `session.accountType === 'STUDENT'` jalankan `useMyRegistrationForEvent(event.id)` (A-16 dengan `eventId`, ambil elemen pertama atau `null`). Data acara (A-12) datang dari server dan dapat di-cache, jadi kartu tidak bergantung pada cookie saat render server.

Aksi pada jenis `can_register`:
1. Tervalidasi `buildResponsesSchema(event.dynamicFormSchema)` (Bagian 8.2) bila `hasForm`.
2. `useRegisterForEvent` (A-15). Sukses: invalidasi (Bagian 7.3), toast, kartu berubah ke `registered` atau `pending`.
3. Galat: `QUOTA_FULL`, `REGISTRATION_CLOSED`, `EVENT_CANCELLED` memicu *refetch* `['events', id]` dan kartu menampilkan jenis yang sesuai. `ALREADY_REGISTERED` memicu *refetch* pendaftaran. `422` memetakan `details[].field` (`dynamicFormResponses.<field>`) ke error per field.

### 5.4. Pemetaan state P-11 (`VerificationStatusCard`)

Dari A-20: `verificationState`, `emailVerified`, `canSubmit`, `current`.

| Kondisi | Tampilan |
|---|---|
| `!emailVerified` | Alert peringatan "Verifikasi email dulu". Form unggah ditahan. Tombol kirim ulang (A-04) |
| `NOT_SUBMITTED` dan `canSubmit` | Judul "Belum mengunggah dokumen", `VerificationUploadForm` |
| `PENDING` | "Dokumen sedang ditinjau", daftar berkas dikirim, tanpa form |
| `NEED_MORE_DOCS` | "Admin meminta dokumen tambahan", catatan `current.notes`, `VerificationUploadForm` |
| `REJECTED` | "Pengajuan ditolak", alasan `current.notes`, tanpa form |
| `APPROVED` | "Organisasi Anda terverifikasi", tombol "Buat acara" ke `/organizer/events/new` |

### 5.5. Contoh kode kunci: wizard acara (P-13) dan draf parsial (D-10)

Aturan Frontend:
- Langkah 1 sampai 3 punya skema Zod parsial sendiri (`eventStep1Schema`, `eventStep2Schema`, `dynamicFormSchemaSchema`). "Simpan draf" hanya memvalidasi bagian yang diisi pada langkah itu, kecuali `title` (wajib sejak draf pertama, A-25).
- Draf pertama: `POST /organizer/events` (A-25), lalu `router.replace('/organizer/events/{id}/edit?step=N')`. Berikutnya `PATCH` (A-27) hanya dengan field yang berubah (`formState.dirtyFields`).
- Langkah 4 "Terbitkan": simpan perubahan terakhir, lalu `POST .../publish` (A-28). `422` dengan `details[].code = EVENT_INCOMPLETE`, `DATE_IN_PAST`, atau `DEADLINE_AFTER_EVENT` dipetakan ke langkah pemilik field dan stepper menandai langkah bermasalah.

```ts
// src/features/organizer-events/field-step-map.ts
export const FIELD_STEP: Record<string, 1 | 2 | 3> = {
  title: 1, category: 1, location: 1, description: 1, posterKey: 1,
  eventDate: 2, registrationDeadline: 2, maxQuota: 2, requiresSelection: 2,
  dynamicFormSchema: 3,
};
```

Aturan tampilan pada edit acara `PUBLISHED`:

| Elemen | Perilaku |
|---|---|
| Toggle "Butuh seleksi?" | nonaktif, penjelasan "Pilihan terkunci setelah acara terbit." (`FIELD_LOCKED`) |
| Input kuota | `min = currentRegistered`. Nilai lebih kecil: error lokal "Kuota tidak boleh di bawah jumlah pendaftar". Server tetap menjawab `QUOTA_BELOW_REGISTERED` |
| `DynamicFormBuilder` | `locked = event.status === 'PUBLISHED' && event.hasRegistrations` (D-11 opsi A). Terkunci: hanya baca dengan Alert "Form dikunci karena sudah ada pendaftar. Pertanyaan tidak dapat diubah." Tanpa pengecualian label |
| Acara `ENDED` atau `CANCELLED` | seluruh wizard hanya baca (`EVENT_NOT_EDITABLE`), tombol simpan tidak ada |
| Pembayaran | teks bantuan di deskripsi: "Untuk acara berbayar, tulis instruksi transfer manual di deskripsi." |

---

## 6. State management dan data fetching

### 6.1. Prinsip

- **Server state** hanya di TanStack Query. Tidak ada salinan data API di state global lain.
- **State UI lokal** (dialog, tab aktif, langkah wizard) di komponen. Tab dan halaman paginasi disimpan di query string agar dapat dibagikan dan bertahan saat muat ulang (`?tab=open&page=2`).
- Halaman publik (P-01, P-02) dirender server dengan `fetch` tanpa cookie (supaya dapat di-cache), lalu di-*hydrate* ke TanStack Query lewat `HydrationBoundary`.
- Tidak ada *optimistic update*. Semua mutasi menunggu server karena aturan kuota dan status ada di server.

### 6.2. `QueryClient` dan kunci query

```ts
// src/lib/api/query-keys.ts
export const qk = {
  session: () => ['session'] as const,
  adminSession: () => ['admin', 'session'] as const,
  catalog: (p: { page: number }) => ['events', 'catalog', p] as const,
  event: (id: string) => ['events', id] as const,
  studentProfile: () => ['student', 'profile'] as const,
  myRegistrations: (p: { status?: string; eventId?: string; page?: number }) => ['student', 'registrations', p] as const,
  ticket: (id: string) => ['student', 'registrations', 'ticket', id] as const,
  organizerProfile: () => ['organizer', 'profile'] as const,
  verification: () => ['organizer', 'verification'] as const,
  dashboard: () => ['organizer', 'dashboard'] as const,
  orgEvents: (p: { tab?: string; page?: number }) => ['organizer', 'events', p] as const,
  orgEvent: (id: string) => ['organizer', 'events', id] as const,
  registrants: (id: string, p: { status?: string; page?: number }) => ['organizer', 'events', id, 'registrants', p] as const,
  adminQueue: (p: { status: string; page: number }) => ['admin', 'verifications', p] as const,
  adminDetail: (id: string) => ['admin', 'verifications', id] as const,
  adminSignups: (days: number) => ['admin', 'signups', days] as const,
};
```

Pengaturan bawaan: `staleTime` 30 detik untuk daftar, 5 menit untuk `session` dan profil, 0 untuk `registrants` dan `adminQueue` (data berubah karena aksi orang lain). `retry`: tidak untuk status 4xx, maksimal 2 kali untuk 5xx dan galat jaringan. `refetchOnWindowFocus` aktif untuk `session`, `registrants`, dan `adminQueue`.

### 6.3. Penanganan galat global

```ts
// src/app/providers.tsx (ringkas)
const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleGlobalError }),
  mutationCache: new MutationCache({ onError: handleGlobalError }),
  defaultOptions: { queries: { retry: (n, e) => !(e instanceof ApiError && e.status < 500) && n < 2 } },
});

function handleGlobalError(e: unknown) {
  if (!(e instanceof ApiError)) return;
  if (e.code === 'UNAUTHENTICATED') { queryClient.clear(); redirectToLogin('session_expired'); return; }
  if (e.code === 'ORGANIZER_NOT_APPROVED') { router.replace('/organizer/verification'); return; }
  if (e.code === 'SERVICE_UNAVAILABLE') { router.replace('/system/maintenance'); return; }
  // 403 FORBIDDEN: router.replace('/system/403')
}
```

Pemetaan kode error ke tampilan (selain `422` yang selalu ke field):

| Kode | Tampilan |
|---|---|
| `UNAUTHENTICATED` | Pengalihan ke P-04 dengan pesan "Sesi berakhir. Silakan masuk lagi." |
| `INVALID_CREDENTIALS` | Alert di form login "Email atau kata sandi salah" |
| `RATE_LIMITED` | Alert dengan menit dari `Retry-After`. Login: "Terlalu banyak percobaan masuk. Coba lagi dalam 10 menit." Kirim ulang: hitung mundur pada tombol |
| `EMAIL_NOT_VERIFIED` | Banner verifikasi dan tombol aksi dinonaktifkan |
| `ORGANIZER_NOT_APPROVED` | Pengalihan ke P-11 |
| `FORBIDDEN` | Halaman 403 |
| `NOT_FOUND` | Halaman 404 (juga untuk acara milik penyelenggara lain, D-14) |
| `409` (kode domain) | Toast atau Alert dengan `message` dari server, ditambah *refetch* data yang basi (Bagian 5.3 dan 7.3) |
| `INTERNAL_ERROR` | `ErrorState` dengan `requestId` dan tombol coba lagi |
| `SERVICE_UNAVAILABLE` | Halaman pemeliharaan |

Pesan error server berbahasa Indonesia dan aman ditampilkan, tetapi pesan khusus pada microcopy UIUX Bagian 8 (contoh "Kuota sudah penuh") tetap dipilih Frontend dari `code` bila ada pemetaan, supaya konsisten.

### 6.4. Strategi render katalog dan detail

```ts
// src/app/(public)/page.tsx
export const revalidate = 60;
export default async function Page({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = Number((await searchParams).page ?? 1);
  const res = await serverFetch<EventSummary[]>('/events', { query: { page, pageSize: 12 }, revalidate: 60, tags: ['events'] });
  return <CatalogView initial={res} page={page} />;
}
```
`serverFetch` pada halaman publik **tidak** meneruskan cookie. Pembatalan cache cepat (opsional): API memanggil route handler `POST /api/revalidate` di web dengan rahasia bersama saat acara terbit, berubah, atau batal. Tanpa itu, katalog paling lama 60 detik basi, dapat diterima untuk MVP.

---

## 7. Integrasi API

### 7.1. Klien

```ts
// src/lib/api/errors.ts
export type FieldDetail = { field: string; code: string; message: string };
export class ApiError extends Error {
  constructor(
    public status: number, public code: string, message: string,
    public details: FieldDetail[] = [], public requestId?: string, public retryAfter?: number,
  ) { super(message); }
}

// src/lib/api/client.ts  (dipakai di browser)
type Opts = { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown; query?: Record<string, string | number | undefined>; signal?: AbortSignal };
export async function apiFetch<T>(path: string, o: Opts = {}): Promise<{ data: T; meta?: any }> {
  const qs = o.query ? '?' + new URLSearchParams(Object.entries(o.query).filter(([, v]) => v !== undefined).map(([k, v]) => [k, String(v)])) : '';
  const res = await fetch(`/api/v1${path}${qs}`, {
    method: o.method ?? 'GET',
    credentials: 'same-origin',                       // cookie HttpOnly dikirim otomatis, Origin diisi browser
    headers: o.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
    signal: o.signal, cache: 'no-store',
  });
  if (res.status === 204) return { data: undefined as T };
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = json?.error;
    throw new ApiError(res.status, e?.code ?? 'INTERNAL_ERROR', e?.message ?? 'Terjadi kesalahan. Coba lagi.',
      e?.details ?? [], e?.requestId, Number(res.headers.get('Retry-After')) || undefined);
  }
  return json;
}

// src/lib/api/server.ts  (Server Component dan layout)
import { cookies } from 'next/headers';
export async function serverFetch<T>(path: string, o: { query?: Record<string, string | number>; withCookies?: boolean; revalidate?: number; tags?: string[]; admin?: boolean } = {}) {
  const headers: Record<string, string> = {};
  if (o.withCookies) headers.cookie = (await cookies()).toString();
  const res = await fetch(`${process.env.API_INTERNAL_URL}/api/v1${path}${toQs(o.query)}`, {
    headers, ...(o.withCookies ? { cache: 'no-store' } : { next: { revalidate: o.revalidate ?? 60, tags: o.tags } }),
  });
  if (!res.ok) throw await toApiError(res);
  return res.json() as Promise<{ data: T; meta?: any }>;
}
```

`next.config.ts` meneruskan `/api/:path*` ke `API_INTERNAL_URL` (dev) atau reverse proxy Caddy/Nginx (production), sehingga web dan API satu *site* (Tech Stack Bagian 4). Header `Host` asli diteruskan supaya API dapat membedakan host publik dan admin.

### 7.2. Pemetaan endpoint ke fungsi, hook, dan halaman

Semua 43 endpoint tercakup. Fungsi `api.ts` hanya membungkus `apiFetch` dengan tipe dari `packages/shared`.

| A-ID | Fungsi dan hook | Halaman dan komponen |
|---|---|---|
| A-01 | `signupStudent` / `useSignupStudent` | P-03 `StudentSignupForm` |
| A-02 | `signupOrganizer` / `useSignupOrganizer` | P-03 `OrganizerSignupForm` |
| A-03 | `verifyEmail` / `useVerifyEmail` | P-05 |
| A-04 | `resendVerification` / `useResendVerification` | P-05, `EmailVerificationBanner` |
| A-05 | `login` / `useLogin` | P-04 `LoginForm` |
| A-06 | `logout` / `useLogout` | `PublicHeader`, P-10, P-20 |
| A-07 | `getMe` / `useSession` (server: `getSession`) | semua layout guard, `PublicHeader`, `RegistrationCard` |
| A-08 | `forgotPassword` / `useForgotPassword` | P-06 |
| A-09 | `resetPassword` / `useResetPassword` | P-07 |
| A-10 | `changePassword` / `useChangePassword` | P-10, P-20 `ChangePasswordCard` |
| A-11 | `getCatalog` / `useCatalog` | P-01 `CatalogView` |
| A-12 | `getEvent` / `useEvent` | P-02 |
| A-13 | `getStudentProfile` / `useStudentProfile` | P-10 |
| A-14 | `updateStudentProfile` / `useUpdateStudentProfile` | P-10 |
| A-15 | `registerForEvent` / `useRegisterForEvent` | P-02 `RegistrationCard` |
| A-16 | `getMyRegistrations` / `useMyRegistrations`, `useMyRegistrationForEvent` | P-08, P-02 |
| A-17 | `getTicket` / `useTicket` | P-09 `Ticket` |
| A-18 | `cancelRegistration` / `useCancelRegistration` | P-08, P-02 |
| A-19 | `getOrganizerProfile` / `useOrganizerProfile` | P-20 |
| A-20 | `getVerification` / `useVerification` | P-11 |
| A-21 | `submitVerification` / `useSubmitVerification` | P-11 `VerificationUploadForm` |
| A-22 | `presignUpload` (dalam `uploadFile`) / `useFileUpload` | P-11, P-13 `FileDropzone` |
| A-23 | `getDashboard` / `useOrganizerDashboard` | P-19 |
| A-24 | `getOrgEvents` / `useOrgEvents` | P-12 `EventStatusTable` |
| A-25 | `createEvent` / `useCreateEvent` | P-13 `EventWizard` |
| A-26 | `getOrgEvent` / `useOrgEvent` | P-13 (edit), P-14 |
| A-27 | `updateEvent` / `useUpdateEvent` | P-13 |
| A-28 | `publishEvent` / `usePublishEvent` | P-13 langkah 4 |
| A-29 | `cancelEvent` / `useCancelEvent` | P-12 `CancelEventDialog` |
| A-30 | `deleteEvent` / `useDeleteEvent` | P-12 |
| A-31 | `getRegistrants` / `useRegistrants` | P-14 `RegistrantTable`, `RegistrantSummaryCards` |
| A-32 | `acceptRegistrant` / `useAcceptRegistrant` | P-14 |
| A-33 | `rejectRegistrant` / `useRejectRegistrant` | P-14 |
| A-34 | `downloadRegistrantExport` (fetch blob, tanpa hook) | P-14 `ExportButtons` |
| A-35 | `adminLogin` / `useAdminLogin` | P-18 |
| A-36 | `adminLogout` / `useAdminLogout` | `AppShell` admin |
| A-37 | `getAdminMe` / `useAdminSession` (server: `getAdminSession`) | layout guard admin |
| A-38 | `getVerificationQueue` / `useVerificationQueue` | P-15 |
| A-39 | `getVerificationDetail` / `useVerificationDetail` | P-16 |
| A-40 | `getDocumentPreviewUrl` / `usePreviewDocument` | P-16 `DocumentList` |
| A-41 | `decideVerification` / `useDecideVerification` | P-16 `DecisionCard` |
| A-42 | `getDailySignups` / `useDailySignups` | P-17 `SignupChart` |
| A-43 | (tidak dipakai Frontend; operasional) | tanpa halaman |

### 7.3. Invalidasi cache per mutasi

| Mutasi | Setelah sukses, invalidasi |
|---|---|
| A-05 login | `session`, lalu navigasi |
| A-06 logout, A-36 | `queryClient.clear()`, navigasi ke `/` (admin: `/login`) |
| A-10 ubah kata sandi | `session` |
| A-14 | `studentProfile`, `session` (nama tampilan) |
| A-15 daftar | `event(id)`, `myRegistrations` (semua), `catalog` |
| A-18 batal | `myRegistrations`, `event(id)`, `ticket(id)`, `catalog` |
| A-21 ajukan verifikasi | `verification`, `session` |
| A-25, A-27 | `orgEvents`, `orgEvent(id)`, `dashboard` |
| A-28 terbitkan | `orgEvents`, `orgEvent(id)`, `dashboard`, `catalog` |
| A-29 batalkan acara | `orgEvents`, `orgEvent(id)`, `dashboard`, `catalog`, `event(id)` |
| A-30 hapus draf | `orgEvents`, `dashboard` |
| A-32, A-33 | `registrants(id)`, `orgEvent(id)`, `orgEvents`, `dashboard` |
| A-41 keputusan | `adminQueue` (semua), `adminDetail(id)`, `adminSignups` (hitungan antrean) |

Mutasi yang gagal dengan `409` pada data yang dapat basi (`QUOTA_FULL`, `REGISTRATION_NOT_PENDING`, `VERIFICATION_ALREADY_DECIDED`, `EVENT_CANCELLED`) menjalankan *refetch* data terkait agar layar menampilkan kondisi terbaru.

### 7.4. Unggah berkas (A-22)

```ts
// src/lib/upload/upload-file.ts
export async function uploadFile(
  purpose: 'POSTER' | 'VERIFICATION_DOCUMENT', file: File, onProgress?: (pct: number) => void,
): Promise<{ objectKey: string }> {
  const { data } = await apiFetch<Presign>('/organizer/uploads/presign', {
    method: 'POST', body: { purpose, filename: file.name, mimeType: file.type, sizeBytes: file.size },
  });
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();                       // XHR dipilih karena fetch belum memberi progres unggah
    xhr.open(data.method, data.uploadUrl);
    for (const [k, v] of Object.entries(data.headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error('UPLOAD_FAILED')));
    xhr.onerror = () => reject(new Error('UPLOAD_FAILED'));
    xhr.send(file);
  });
  return { objectKey: data.objectKey };
}
```
Praperiksa di klien (UX saja, server tetap memeriksa): tipe dan ukuran dari `packages/shared/constants/uploads.ts`: poster JPG/PNG/WebP maks 2 MB (D-16), berkas verifikasi PDF/PNG/JPG maks 5 MB dan 5 berkas (nilai A-20 `limits` dipakai sebagai acuan bila berbeda). Pesan: "[nama berkas] melebihi 5 MB. Kompres berkas atau pilih berkas lain." Pada P-11, tombol kirim aktif hanya bila semua berkas selesai diunggah, lalu `submitVerification` mengirim daftar `objectKey`. Bucket mengembalikan CORS untuk origin web pada metode `PUT` (dicatat untuk `BACKEND` dan `infra`).

### 7.5. Ekspor (A-34)

```ts
export async function downloadRegistrantExport(eventId: string, format: 'csv' | 'xlsx', status?: string) {
  const qs = new URLSearchParams({ format, ...(status ? { status } : {}) });
  const res = await fetch(`/api/v1/organizer/events/${eventId}/registrations/export?${qs}`, { credentials: 'same-origin' });
  if (!res.ok) throw await toApiError(res);                 // mis. 429 RATE_LIMITED
  const blob = await res.blob();
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? `pendaftar.${format}`;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click(); URL.revokeObjectURL(a.href);
}
```
State "ekspor disiapkan" = tombol dalam keadaan `aria-busy` selama `fetch` berjalan.

---

## 8. Form dan validasi

### 8.1. Skema bersama (`packages/shared/src/schemas`)

Frontend mengimpor, tidak menulis ulang. Pesan galat berbahasa Indonesia ikut di skema.

| Berkas skema | Skema | Dipakai di |
|---|---|---|
| `auth.ts` | `signupStudentSchema`, `signupOrganizerSchema` (varian form menambah `passwordConfirm`), `loginSchema`, `forgotPasswordSchema`, `resetPasswordSchema`, `changePasswordSchema`, `passwordPolicy` | P-03 sampai P-07, P-10, P-18, P-20 |
| `student.ts` | `updateStudentProfileSchema` | P-10 |
| `organization.ts` | `submitVerificationSchema`, `presignUploadSchema` | P-11, P-13 |
| `event.ts` | `eventDraftSchema` (hanya `title` wajib), `eventStep1Schema`, `eventStep2Schema`, `eventPublishSchema` (semua wajib), `cancelEventSchema`, `categoryEnum` | P-13, P-12 |
| `dynamic-form.ts` | `dynamicFormFieldSchema`, `dynamicFormSchemaSchema` (maks 10, `field` unik), `buildResponsesSchema(schema)` | P-13, P-02 |
| `registration.ts` | `registerSchema`, `rejectRegistrantSchema` | P-02, P-14 |
| `verification.ts` | `decisionSchema` (`notes` wajib untuk `REJECTED` dan `NEED_MORE_DOCS`) | P-16 |

Kebijakan password (F-05): 8 sampai 128 karakter, satu huruf besar, satu angka, satu karakter khusus. `PasswordField` menampilkan keempat kriteria secara langsung. Konfirmasi kata sandi hanya divalidasi di klien.

### 8.2. Form dinamis (F-10)

```ts
// packages/shared/src/schemas/dynamic-form.ts
export function buildResponsesSchema(fields: DynamicFormField[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of fields) {
    let s: z.ZodTypeAny;
    switch (f.type) {
      case 'text':     s = f.required ? z.string().trim().min(1, 'Wajib diisi').max(255) : z.string().trim().max(255); break;
      case 'textarea': s = f.required ? z.string().trim().min(1, 'Wajib diisi').max(2000) : z.string().trim().max(2000); break;
      case 'number':   s = z.number({ message: 'Isi dengan angka' }); break;
      case 'dropdown': s = z.enum(f.options as [string, ...string[]], { message: 'Pilih salah satu' }); break;
      case 'checkbox': s = f.required ? z.literal(true, { message: 'Wajib dicentang' }) : z.boolean(); break;
    }
    shape[f.field] = f.required ? s : s.nullish();
  }
  return z.object(shape).strict();
}
```

`DynamicFormRenderer` membuat resolver dari `buildResponsesSchema(event.dynamicFormSchema)`:

| `type` | Kontrol | Catatan |
|---|---|---|
| `text` | `Input` | |
| `textarea` | `Textarea` | penghitung karakter dekat batas 2.000 |
| `number` | `Input type="number"` dengan `valueAsNumber` | string kosong menjadi `null` |
| `dropdown` | `Select` (Radix) | placeholder "Pilih..." bukan nilai |
| `checkbox` | `Checkbox` | area klik seluruh baris, target 44 px |

Setiap kontrol: `<label>` terhubung, `aria-invalid`, `aria-describedby` ke pesan error (UIUX 7).

`DynamicFormBuilder` menghasilkan `DynamicFormField[]`:
- `label` diketik pengguna. `field` dibuat otomatis dari label (`slugify`: huruf kecil, spasi jadi `_`, buang karakter selain `a-z0-9_`, awali huruf, maks 40) dan diberi akhiran `_2`, `_3` bila bentrok. `field` tidak berubah lagi setelah acara pernah disimpan, supaya kunci jawaban stabil.
- Jenis `dropdown` memunculkan editor pilihan (2 sampai 20, unik). Jenis lain mengosongkan `options` menjadi `null`.
- Maks 10 pertanyaan. Tombol "Tambah pertanyaan" nonaktif di batas dengan penjelasan.
- Urut ulang lewat `@dnd-kit` dan tombol Naik/Turun (keyboard dan pembaca layar).
- `locked` (Bagian 5.5): seluruh kontrol `disabled`, tampil hanya baca.

### 8.3. Memetakan galat server ke form

```ts
export function applyServerErrors<T extends FieldValues>(e: unknown, setError: UseFormSetError<T>, fallback: (msg: string) => void) {
  if (!(e instanceof ApiError)) return fallback('Terjadi kesalahan. Coba lagi.');
  if (e.status === 422 && e.details.length) {
    for (const d of e.details) setError(d.field as Path<T>, { type: d.code, message: d.message });
    return;
  }
  fallback(e.message);
}
```
`details[].field` memakai notasi titik (`dynamicFormResponses.motivasi`), sama dengan nama field RHF. Kode detail khusus dipetakan ke pesan UIUX: `EMAIL_TAKEN` ("Email sudah terdaftar"), `EMAIL_DOMAIN_NOT_ALLOWED` (penjelasan domain institusi), `CURRENT_PASSWORD_INCORRECT` ("Kata sandi lama salah"), `NOTES_REQUIRED` ("Catatan wajib diisi untuk meminta dokumen tambahan atau menolak." atau "Alasan pembatalan wajib diisi.").

### 8.4. Waktu pada form

Input `datetime-local` bernilai waktu lokal tanpa zona. Konversi ke ISO UTC memakai zona pengguna (`Intl.DateTimeFormat().resolvedOptions().timeZone`) lewat `date-fns-tz` (`fromZonedTime`) sebelum dikirim, dan sebaliknya saat menampilkan nilai server (`toZonedTime`). Label zona: `Asia/Jakarta` WIB, `Asia/Makassar` WITA, `Asia/Jayapura` WIT, selain itu `GMT+n`. Validasi lokal: batas pendaftaran tidak melewati waktu acara (pesan "Batas pendaftaran tidak boleh melewati waktu pelaksanaan"), waktu acara di masa depan.

---

## 9. Autentikasi di sisi klien

### 9.1. Prinsip

- Token JWT **tidak pernah** dapat dibaca JavaScript (cookie `HttpOnly`). Frontend tidak menyimpan token di `localStorage`, `sessionStorage`, atau state.
- Identitas sesi diketahui dari `GET /auth/me` (`useSession`) yang di-*hydrate* dari layout server.
- Perlindungan CSRF: browser mengirim `Origin` otomatis, dan API memeriksanya. Frontend tidak menambahkan token CSRF. Semua permintaan ke path relatif `/api/v1` (same-origin).
- Admin memakai cookie dan sesi terpisah (`__Host-rt_admin`) di host admin. Frontend admin hanya memanggil `/admin/*`.

### 9.2. Alur

| Peristiwa | Perilaku |
|---|---|
| Login berhasil (A-05) | `setQueryData(qk.session(), account)`, lalu `router.replace(safeRedirect(next, account.homePath))` |
| Login dari P-02 | tautan "Masuk untuk mendaftar" membawa `?next=/events/[id]` |
| Logout | `useLogout`, `queryClient.clear()`, navigasi ke `/` |
| Sesi berakhir (`401 UNAUTHENTICATED`) | `queryClient.clear()`, navigasi ke `/login?reason=session_expired` dan pesan "Sesi berakhir. Silakan masuk lagi." |
| Ubah atau reset kata sandi | sesi lain berhenti berlaku. A-10 memberi cookie baru untuk sesi ini. A-09 tidak membuat sesi, pengguna menuju P-04 |
| Mahasiswa dan penyelenggara salah halaman | middleware mengalihkan kasar, layout guard memastikan |
| Admin membuka `/login` saat sudah login | layout auth admin mengalihkan ke `/` |

### 9.3. Banner verifikasi email dan hitung mundur

```tsx
// src/features/auth/components/email-verification-banner.tsx
export function EmailVerificationBanner({ email }: { email: string }) {
  const resend = useResendVerification();
  const [cooldown, setCooldown] = useCooldown();          // detik tersisa
  const onClick = async () => {
    try { await resend.mutateAsync({ email }); setCooldown(60); toast('Tautan baru dikirim. Periksa kotak masuk Anda.'); }
    catch (e) { if (e instanceof ApiError && e.status === 429) setCooldown(e.retryAfter ?? 60); }
  };
  return (
    <Alert tone="warning" title="Verifikasi email Anda dulu"
      action={<Button size="sm" onClick={onClick} disabled={cooldown > 0 || resend.isPending}>
        {cooldown > 0 ? `Kirim ulang (${cooldown} dtk)` : 'Kirim ulang tautan'}</Button>} />
  );
}
```
Ditampilkan bila `session.emailVerified === false`. Respons A-04 sama untuk semua kasus (aturan 3.5 nomor 6), jadi Frontend tidak menyimpulkan apa pun dari hasilnya.

### 9.4. P-05 verifikasi email

`/verify-email?token=...`: otomatis memanggil A-03 saat dibuka. State: memverifikasi, berhasil, tautan tidak valid atau kedaluwarsa (`TOKEN_INVALID_OR_EXPIRED`, tombol kirim ulang), terlalu banyak permintaan. Tanpa token di query: tampil state "periksa email" dengan form kirim ulang dan hitung mundur. Berhasil: mahasiswa menuju `/login`, penyelenggara menuju `/login?next=/organizer/verification` (atau langsung ke sana bila sudah login). Token dibuang dari URL setelah dibaca (`history.replaceState`).

---

## 10. Performa, SEO, PWA, dan aksesibilitas

### 10.1. Performa (target FCP < 3 detik, PRD 6)

- P-01 dan P-02 ISR 60 detik. Hanya kartu pendaftaran (P-02) yang bergantung pada sesi dan dimuat klien.
- Gambar lewat `next/image` dengan `remotePatterns` untuk host CDN poster. Poster 16:9, ukuran `sizes` sesuai kolom (3, 2, 1 kolom). Poster pertama pada P-02 `priority`.
- `next/font` dengan subset `latin` dan `display: swap`.
- *Code splitting* per route group. Impor dinamis (`next/dynamic`, tanpa SSR): `recharts` (hanya P-17), `qrcode` (hanya P-09), `@dnd-kit` dan `DynamicFormBuilder` (hanya P-13), `react-markdown` pada P-13 (pratinjau). P-02 merender Markdown di server.
- Skeleton menyerupai bentuk konten untuk mencegah lompatan tata letak. Dimensi gambar dan blok poster ditentukan (rasio 16:9).
- Tanpa JavaScript pihak ketiga bertipe pelacak di MVP.

### 10.2. SEO

- Hanya P-01 dan P-02 yang diindeks. `generateMetadata` pada P-02: `title` (judul acara), `description` (160 karakter pertama deskripsi tanpa Markdown), Open Graph dengan poster. `<html lang="id">`.
- `robots`: halaman auth, student, organizer, sistem memakai `noindex`. Host admin mengirim `X-Robots-Tag: noindex, nofollow` dan `robots.txt` yang melarang semua.
- `sitemap.xml` memuat P-01 dan acara `PUBLISHED` (diambil dari A-11, halaman demi halaman).
- Data terstruktur `Event` (schema.org) pada P-02 (opsional, nilai tambah kecil).

### 10.3. PWA (F-19)

| Aspek | Keputusan |
|---|---|
| Manifest | `name` "Ruang Tumbuh", `display: standalone`, `theme_color` `#2563EB`, `background_color` `#F8FAFC`, ikon 192, 512, maskable |
| Service worker | Serwist. *Precache* shell dan aset statis |
| Cache runtime | `GET /api/v1/events*` publik: *StaleWhileRevalidate* 60 detik. Semua endpoint lain di `/api/v1/*` (berisi data pribadi): **NetworkOnly**, tidak pernah di-cache. Halaman terproteksi tidak di-cache |
| Offline | Halaman cadangan "Anda sedang offline" untuk navigasi gagal. Tiket offline tidak ada di MVP (data pribadi, QR hanya tampilan) |
| Pembaruan | Pesan "Versi baru tersedia" lewat `Toaster` dengan tombol muat ulang |
| Host admin | Tidak memasang service worker (tanpa PWA di host admin) |

### 10.4. Aksesibilitas (UIUX Bagian 7)

| Aturan | Implementasi |
|---|---|
| Kontras ≥ 4,5:1 | Hanya memakai pasangan token yang tercantum di UIUX 3.1. `--color-text-subtle` tidak di atas abu `#E2E8F0` |
| Fokus terlihat | `:focus-visible` memakai `--focus-ring` (globals.css). Urutan fokus mengikuti urutan visual. `SkipLink` ke `#main` |
| Label dan error | Setiap input punya `<label for>`. Error: `aria-invalid` dan `aria-describedby`. Alert `role="alert"`, sukses `role="status"` |
| Dialog | Radix Dialog: `role="dialog"`, `aria-modal`, `aria-labelledby`, fokus terkunci, Esc, fokus kembali |
| Target sentuh | `min-h-[var(--touch-target)]` pada tombol, input, baris nav, area checkbox |
| Tabel | `<th scope>`. Di mobile `ResponsiveTable` menampilkan `data-label` per sel |
| Grafik | Judul, deskripsi, dan tabel data 7 hari terakhir sebagai alternatif teks |
| Gerak | `prefers-reduced-motion` mematikan animasi dan angkat kartu |
| Waktu | Selalu dengan zona (WIB/WITA/WIT) |
| Navigasi bottom nav | 2 sampai 5 item, `aria-current`, label terlihat |

Pengujian: `eslint-plugin-jsx-a11y`, dan `@axe-core/playwright` di setiap halaman utama pada E2E.

---

## 11. Konvensi kode, linting, dan testing

### 11.1. Konvensi

| Hal | Aturan (selaras 3.3 file induk) |
|---|---|
| Berkas dan folder | `kebab-case` (`event-wizard.tsx`, `use-session.ts` untuk hook berdiri sendiri) |
| Komponen | `PascalCase`, satu komponen utama per berkas, ekspor bernama |
| Hook | `useXxx`. Hook TanStack per domain di `features/<domain>/hooks.ts` |
| Route dan endpoint | `kebab-case` |
| Tipe | Dari `packages/shared` (tidak membuat ulang tipe API) |
| Token | Hanya `--color-*`, `--space-*`, `--radius-*`, `--shadow-*`, `--text-*` dari UIUX 3. Dilarang nilai heks, piksel warna, atau bayangan mentah di komponen |
| Teks UI | Bahasa Indonesia. Teks tetap (microcopy) dikumpulkan di `lib/copy.ts` mengikuti UIUX Bagian 8, bukan tersebar di komponen |
| Impor | `apps/web` dilarang mengimpor `packages/db` dan `packages/email-templates` (aturan `no-restricted-imports`) |
| TypeScript | `strict`, tanpa `any` implisit, `noUncheckedIndexedAccess` |
| Komit | Husky, lint-staged, Commitlint (Tech Stack 3.6) |

### 11.2. Linting

`packages/config-eslint` dipakai bersama: `next/core-web-vitals`, `@typescript-eslint`, `jsx-a11y`, `no-restricted-imports` (aturan di atas), larangan `localStorage` dan `sessionStorage` untuk menyimpan sesi, `eslint-plugin-security`. Tambahan aturan kustom ringan: larangan `dangerouslySetInnerHTML` (Markdown hanya lewat `MarkdownContent`).

### 11.3. Testing

| Jenis | Alat | Cakupan |
|---|---|---|
| Unit | Vitest | `resolveCardState` (semua kombinasi, termasuk urutan evaluasi), `safeRedirect`, `slugify`, `buildResponsesSchema`, konversi zona waktu, `jwt-peek` |
| Komponen | Vitest + Testing Library | `StatusBadge`, `RegistrationCard` (13 state), `DynamicFormRenderer` dan `Builder` (kunci, batas 10), `FileDropzone`, `PasswordField` |
| Mock API | MSW, handler dibangkitkan dari kontrak 3.8 (contoh respons per endpoint) | Semua uji komponen dan hook tanpa backend |
| E2E | Playwright | Sign up 2 tab, verifikasi email, verifikasi organizer sampai `APPROVED`, daftar 1-klik, batal dan daftar ulang, alur seleksi (ajukan, terima, tolak), batalkan acara, ekspor, login admin di host terpisah, `/admin/*` di host publik 404 |
| Aksesibilitas | `@axe-core/playwright` | Tiap halaman utama pada 375 dan 1280 px |
| Visual (opsional) | Playwright screenshot | Bandingkan dengan mockup untuk P-01, P-02, P-13 |
| Performa | Lighthouse CI | FCP < 3 detik di P-01 dan P-02 (profil mobile) |

Skenario kuota (race condition) diuji di sisi API (Tech Stack 3.6). Frontend hanya memastikan layar menampilkan hasil `QUOTA_FULL` dengan benar.

---

## 12. Daftar `[PERLU KONFIRMASI]` dan catatan untuk Fase 4 Backend

1. Pendekatan satu codebase dengan folder fisik `adm` dan *rewrite* host (Bagian 3.2), atau `apps/admin` terpisah.
2. Pembatalan cache katalog lewat route handler `/api/revalidate` (Bagian 6.4): dipakai atau cukup `revalidate: 60`.
3. Paket tambahan `react-markdown`, `rehype-sanitize`, `@dnd-kit/*` (Bagian 1) perlu dicatat di Tech Stack.
4. CORS bucket untuk `PUT` dari origin web (Bagian 7.4) dan `remotePatterns` CDN: bergantung nama domain produksi dan bucket.
5. Penyesuaian mockup P-12, P-13, P-14, P-19 ke UIUX 1.1 (state lama masih tampil di mockup).

**Hal yang diminta dari `BACKEND`:** `hasRegistrations` pada `OrganizerEvent` (A-26, A-27), header `Retry-After` pada setiap `429`, `requestId` pada setiap error, `Content-Disposition` pada A-34, dan peneruasan `Host` asli melalui proxy.
