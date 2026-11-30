# Troubleshooting UI Reference — Ruang Tumbuh

> Dokumentasi akar masalah UI yang sering muncul & solusinya. Gunakan sebagai checklist saat halaman baru tampil "rusak" (skeleton, kosong, ikon hilang, layout berantakan).

---

## 🔴 Critical: Font Material Symbols Tidak Di-Load

### Gejala
- Ikon `material-symbols-outlined` tidak muncul (area kosong)
- Poster biru polos tanpa ikon kategori
- Ikon Waktu/Lokasi/Penyelenggara/Back/Schedule hilang
- 65+ pemakaian di codebase semua gagal render

### Akar Masalah
Design-stitch memuat font via Google Fonts CDN di `<head>`:
```html
<link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap" rel="stylesheet">
```
**Next.js app TIDAK memuat font ini** — tidak ada di `layout.tsx`, `globals.css`, atau `_document`.

### Solusi
**File: `apps/web/src/app/layout.tsx`** — Tambah di `<head>`:
```tsx
<head>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
  <link
    rel="stylesheet"
    href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
  />
</head>
```

**File: `apps/web/src/app/globals.css`** — Tambah rule:
```css
.material-symbols-outlined {
  font-family: var(--font-material-symbols), "Material Symbols Outlined";
  font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 24;
  font-style: normal;
  font-weight: 400;
  line-height: 1;
  letter-spacing: normal;
  text-transform: none;
  white-space: nowrap;
  word-wrap: normal;
  direction: ltr;
  font-feature-settings: 'liga';
  -webkit-font-smoothing: antialiased;
}
```

### Verifikasi Cepat
```bash
# Cek font di-load di raw HTML
curl -s http://localhost:3000 | grep -i "material.*symbols"
```
Harus muncul link stylesheet Google Fonts Material Symbols.

---

## 🔴 Critical: Server-Side Rendering Menampilkan Skeleton

### Gejala
- HTML server berisi `CardSkeleton` (animate-pulse) bukan kartu asli
- Panel kanan kosong/loading saat pertama load
- User melihat "loading" padahal data sudah ada

### Akar Masalah
1. **Wrapper hydration tidak efektif**: `HydratedRegistrationCard` bungkus dengan `new QueryClient()` → hanya hydrate event data, **tidak hydrate session**
2. **Logic tunggu session**: `RegistrationCard` punya `if (sessionQuery.isPending) return <CardSkeleton />` → selalu true saat pertama load

### Solusi
**File: `apps/web/src/app/(public)/events/[id]/page.tsx`** — Hapus wrapper:
```tsx
// SEBELUM (salah)
function HydratedRegistrationCard({ event }) {
  const queryClient = new QueryClient();
  queryClient.setQueryData(qk.event(event.id), event);
  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <RegistrationCard eventId={event.id} eventData={event} />
    </HydrationBoundary>
  );
}

// SESUDAH (benar)
function HydratedRegistrationCard({ event }) {
  return <RegistrationCard eventId={event.id} eventData={event} />;
}
```

**File: `apps/web/src/features/registrations/components/registration-card.tsx`** — Render segera:
```tsx
// Prioritaskan eventData dari server (ISR), fallback ke client query
const event = eventData ?? eventQuery.data;

// Hanya skeleton jika TIDAK ADA eventData DAN query pending
if (eventQuery.isPending && !eventData) {
  return <CardSkeleton />;
}

// JANGAN tunggu sessionQuery — render dengan session=null (show "Belum login")
// Session akan update di background dan trigger re-render via React Query
const state = resolveCardState(event, session, registrationQuery.data ?? null);
```

### Pola Umum: Jangan Tunggu Client Query di SSR
| ❌ Salah | ✅ Benar |
|----------|----------|
| `if (query.isPending) return <Skeleton />` | Gunakan `eventData` dari server (props) |
| `new QueryClient()` di Server Component | Pass data via props, hydrate client-side |
| Tunggu `useSession()` sebelum render | Render `session=null` dulu, update background |

---

## 🟠 High: Tailwind v4 Default ≠ Tailwind v3 (Design-Stitch)

### Gejala
- Border, shadow, ring, button default beda dari design-stitch
- Progress bar quota beda mobile vs desktop
- Spacing/spacing token tidak konsisten

### Akar Masalah
| Properti | Tailwind v3 (Stitch CDN) | Tailwind v4 (Next.js) |
|----------|--------------------------|------------------------|
| Border default | `#E2E8F0` (abu-abu) | `currentColor` (ikut teks) |
| Shadow `shadow-sm` | `0 1px 2px 0 rgb(0 0 0 / 0.05)` | Lebih kecil |
| Ring default | `3px` | `1px` |
| Button/placeholder/rounded-sm | Default v3 | Default v4 beda |

### Solusi: Lapisan Kompatibilitas di `globals.css`
```css
/* ============================================================
 * Lapisan kompatibilitas Tailwind v3 → v4
 * ============================================================ */

/* 1. Border default: setiap elemen pakai --color-border (abu-abu seperti v3) */
@layer base {
  * {
    border-color: var(--color-border);
  }
}

/* 2. Shadow: override skala agar sesuai v3 */
@layer utilities {
  .shadow-sm {
    --tw-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05), 0 1px 1px -1px rgb(0 0 0 / 0.04);
    box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000),
      var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  }
  .shadow-md {
    --tw-shadow: 0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1);
    box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000),
      var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  }
  .shadow-lg {
    --tw-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);
    box-shadow: var(--tw-ring-offset-shadow, 0 0 #0000),
      var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow);
  }
}

/* 3. Ring default lebih tebal (3px seperti v3) */
@layer base {
  [class*="ring-"] {
    --tw-ring-shadow: var(--tw-ring-inset) 0 0 0
      calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color);
  }
}
```

### Checklist Verifikasi Per Halaman
- [ ] Border abu-abu (`border-border` / `--color-border`) di semua card/input
- [ ] Shadow `shadow-sm`/`md`/`lg` konsisten desktop & mobile
- [ ] Ring `focus:ring-2` tebal 3px (bukan 1px)
- [ ] Progress bar quota: track `bg-slate-100 h-2.5`, fill `bg-primary h-2.5` **sama di mobile & desktop**

---

## 🟠 High: View Components Tidak Render Kartu Putih Proper

### Gejala
- Halaman auth (P-05 Verifikasi Email, P-06 Lupa Sandi) tidak punya kartu putih border
- Layout terlihat "mengapung" tanpa container

### Akar Masalah
`AuthSplitLayout` hanya menyediakan:
- Panel kiri (biru, 50% desktop)
- Container kanan (canvas background, centered max-w-420px)

**Kartu form putih (`bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-8`) HARUS dirender view component sendiri** — bukan tugas layout.

### Solusi
**File: `verify-email-view.tsx`, `forgot-password-view.tsx`, dll** — Bungkus konten:
```tsx
return (
  <>
    {/* Verification Card — persis design-stitch */}
    <div className="w-full bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-8 flex flex-col gap-6">
      {/* Heading */}
      <h1 className="font-display text-[28px] leading-[36px] font-bold tracking-[-0.02em] text-[#0F172A]">
        Verifikasi email Anda dulu
      </h1>
      {/* ... konten ... */}
    </div>
  </>
);
```

### Pola: Auth Split Layout vs View Component
| Layer | Tanggung Jawab |
|-------|----------------|
| `AuthSplitLayout` | Panel kiri (brand), container kanan (centering, max-width, mobile header) |
| View Component (`*-view.tsx`) | Kartu putih form, heading, input, button, alert, link |

---

## 🟡 Medium: Hydration Mismatch (Date/Time, User Agent)

### Gejala
- Console: `Hydration failed` / `Text content did not match`
- Tanggal/waktu beda server vs client (timezone)
- User agent detection beda SSR vs CSR

### Solusi
**Komponen `DateTime`** — Pakai zona waktu tetap (bukan `Intl.DateTimeFormat().resolvedOptions().timeZone`):
```tsx
// SEBELUM (mismatch)
const [userZone, setUserZone] = useState(DEFAULT_TIME_ZONE);
useEffect(() => { setUserZone(resolveUserTimeZone()); }, []);

// SESUDAH (konsisten)
const DEFAULT_TIME_ZONE = "Asia/Jakarta";
// Selalu gunakan DEFAULT_TIME_ZONE — render identik server & client
```

**Untuk user agent detection** — Hindari di SSR, gunakan `useEffect` + state atau CSS media queries.

---

## 🟡 Medium: Conditional Class Mobile vs Desktop Tidak Konsisten

### Gejala
- Progress bar quota: mobile `bg-surface-container h-2`, desktop `bg-slate-100 h-2.5`
- Card border: simple variant tanpa border, complex variant dengan border
- Button radius/tinggi beda per varian

### Solusi: Satu Sumber Kebenaran (Single Source of Truth)
```tsx
// ❌ SALAH: Conditional beda mobile/desktop
<div className={cn(
  "w-full rounded-full overflow-hidden",
  "md:bg-slate-100 md:h-2.5 bg-surface-container h-2"
)}>

// ✅ BENAR: Konsisten semua viewport
<div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
```

### Checklist Konsistensi
- [ ] Progress bar: track & fill sama mobile & desktop
- [ ] Card border: **selalu** `border border-border` (tidak ada variant tanpa border)
- [ ] Button: simple variant `h-11 rounded-lg`, complex `min-h-[44px] rounded-xl`
- [ ] Typography: quota text `font-body text-body` (14px) di mobile, bukan `font-small text-small`

---

## 🟢 Low: Checklist Validasi Visual per Halaman Baru

Saat buat halaman baru, jalankan checklist ini sebelum PR:

### 1. Font & Ikon
- [ ] Material Symbols font load (cek `<head>` di raw HTML)
- [ ] Semua ikon `material-symbols-outlined` terlihat
- [ ] Plus Jakarta Sans load via `next/font`

### 2. Server-Side Render
- [ ] Raw HTML (`curl`) **tidak berisi skeleton** (`animate-pulse`)
- [ ] Data utama (judul, deskripsi, info) sudah di HTML
- [ ] Tidak ada `new QueryClient()` di Server Component

### 3. Tailwind v3→v4 Consistency
- [ ] Border default abu-abu (`border-border`)
- [ ] Shadow skala v3 (`shadow-sm`/`md`/`lg`)
- [ ] Ring default 3px
- [ ] Progress bar quota konsisten mobile/desktop

### 4. Auth Pages (P-03 s.d P-07)
- [ ] View component render kartu putih proper (`bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-8`)
- [ ] `AuthSplitLayout` hanya handle panel kiri + container kanan
- [ ] Mobile header (logo + back button) muncul di `< 900px`

### 5. Verifikasi Otomatis
```bash
# 1. Generate screenshot bandingan
powershell -ExecutionPolicy Bypass -File tests/e2e/visual/compare.ps1 -Pages "P-XX"

# 2. Buka pembanding
# tests/e2e/screenshots/student/compare/index.html

# 3. Jika drift → screenshot ke problematic/, catat di comparison-log.md
```

---

## 📁 File Terkait (Quick Access)

| File | Fungsi |
|------|--------|
| `apps/web/src/app/layout.tsx` | Load Material Symbols font, root HTML |
| `apps/web/src/app/globals.css` | Tailwind v3→v4 compat, Material Symbols rule, design tokens |
| `apps/web/src/app/(public)/events/[id]/page.tsx` | Event detail page, SSR + client hydration |
| `apps/web/src/features/registrations/components/registration-card.tsx` | Registration card logic (jangan tunggu session) |
| `apps/web/src/features/auth/components/*-view.tsx` | Auth view components (harus render kartu putih) |
| `apps/web/src/components/layout/auth-split-layout.tsx` | Auth split layout (panel kiri + container kanan) |
| `tests/e2e/visual/compare.ps1` | Harness screenshot bandingan stitch vs React |
| `tests/e2e/screenshots/student/compare/index.html` | Pembanding visual (buka di browser) |
| `tests/e2e/screenshots/student/problematic/` | Screenshot yang bermasalah (bukti) |
| `tests/e2e/screenshots/student/comparison-log.md` | Log perbandingan & catatan |

---

## 🚨 Quick Debug Commands

```bash
# 1. Cek raw HTML server (tanpa hydration)
curl -s http://localhost:3000/events/<EVENT_ID> | head -c 5000

# 2. Cek font Material Symbols di-load
curl -s http://localhost:3000 | grep -i "material.*symbols"

# 3. Cek skeleton di HTML
curl -s http://localhost:3000/events/<EVENT_ID> | grep -i "animate-pulse"

# 4. Restart web + clear cache
docker compose exec web rm -rf .next/cache && docker compose restart web

# 5. Type-check
pnpm --filter web typecheck

# 6. Generate ulang screenshot bandingan
powershell -ExecutionPolicy Bypass -File tests/e2e/visual/compare.ps1 -Pages "P-XX"
```

---

## 📝 Catatan Penting

> **Jika halaman tampil "rusak" tapi raw HTML sudah benar** → Masalah **client-side** (hydration, CSS, JS error). Cek DevTools Console + Elements tab Styles.

> **Jika raw HTML sudah skeleton** → Masalah **server-side** (SSR logic, query pending, wrapper hydration).

> **Selalu bandingkan dengan design-stitch** via `tests/e2e/screenshots/student/compare/index.html` — jangan "tebak" visual.

---

## 🔴 Critical: Blank White Screen — Silent React Render Crash

### Gejala
- Halaman tampil **putih bersih** (blank white) tanpa error di console
- Network request ke API **200 OK** dan response data lengkap
- Data di database **ada** (SQL query langsung kembali result)
- Empty state "Belum ada pendaftaran" **hilang** (artinya data diterima)
- Tetapi **kartu/list tidak render** sama sekali

### Akar Masalah
**Akses property tanpa optional chaining** saat data belum sepenuhnya ready (loading/race condition):

```tsx
// ❌ SALAH — crash silent jika organizer undefined
<p>{event.organizer.name}</p>

// ✅ BENAR — defensive rendering
<p>{event.organizer?.name ?? "Penyelenggara"}</p>
```

**Kondisi yang memicu:**
1. **Loading state**: TanStack Query `placeholderData: keepPreviousData` menjaga data lama saat tab berganti — struktur `event.organizer` bisa undefined sementara
2. **Race condition**: Data tiba tapi `organizer` belum di-join (mis. query gagal/sementara null)
3. **Tanpa ErrorBoundary**: React error di component → unmount tree → blank screen tanpa error di console

### Solusi
**File: `registration-row.tsx` & `registrations-view.tsx` (MobileRegistrationCard)**

```tsx
// SEBELUM (crash)
<span>{event.organizer.name}</span>

// SESUDAH (defensive)
<span>{event.organizer?.name ?? "Penyelenggara"}</span>
```

**Best Practice:**
- Selalu gunakan optional chaining `?.` untuk nested object dari API
- Berikan fallback `?? "Default Value"` untuk UX yang baik
- Tambahkan ErrorBoundary di layout (opsional tapi direkomendasikan)

### Debug Checklist Saat Blank Screen
| Step | Aksi | Indikator |
|------|------|-----------|
| 1 | Cek DevTools Console (F12) | Error merah? → Fix error tersebut |
| 2 | Network tab → API request | 200 OK + data ada? → Bukan masalah backend |
| 3 | Raw HTML (`curl`) | Skeleton di HTML? → SSR issue. Data di HTML? → Client render issue |
| 4 | DevTools Elements | Component tree kosong? → Silent React crash |

### Root Cause Kesimpulan
> **Blank screen = Silent React render crash** karena `event.organizer.name` diakses tanpa `?.` saat `organizer` undefined (loading/race condition). Fix: Defensive rendering + rewrite component.

---

*File ini diperbarui seiring temuan baru. Tambahkan masalah & solusi baru di sini agar tim tidak mengulang debug yang sama.*