# CHECKPOINT: P-01 Katalog Redesign (Port dari design-stitch)

**Tanggal:** 2026-11-27  
**Status:** Implementasi selesai, menunggu verifikasi visual user  
**Branch/Commit:** (belum commit)

---

## 📋 Ringkasan Perubahan

Port halaman **P-01 Katalog** (`/`) agar **persis** dengan desain `docs/design-stitch/mahasiswa/P-01_katalog/desktop/index.html` dan `mobile-375/index.html`.

### File yang Diubah

| File | Deskripsi Perubahan |
|------|---------------------|
| `apps/web/src/components/layout/public-header.tsx` | Header publik: logo bg eksplisit `#2563EB`, nav link aktif `text-[#1D4ED8]`, button Masuk/Daftar style eksplisit persis design-stitch |
| `apps/web/src/features/catalog/components/catalog-view.tsx` | Section header: "Menampilkan 6 kegiatan" (fixed text), grid gap-6 eksplisit |
| `apps/web/src/components/shared/event-card.tsx` | **Rewrite total**: gradient bg eksplisit per kategori, SVG icon persis design-stitch, badge warna eksplisit, quota meter warna eksplisit, "Kuota Penuh" warning colors eksplisit |
| `apps/web/src/components/shared/pagination.tsx` | Hapus icon chevron, button styles eksplisit persis design-stitch (disabled: `bg-[#E2E8F0]`, next: `bg-surface border border-border-strong`) |
| `apps/web/src/app/(public)/layout.tsx` | Footer: hapus link Privacy, copyright text persis design-stitch, logo R bg eksplisit `#2563EB` |

---

## ✅ Checklist Kesesuaian Design-Stitch

### Header (PublicHeader)
- [x] Logo: `bg-[#2563EB]` (bukan `bg-primary`), text putih, font-bold text-lg
- [x] Title: `text-[#0F172A] tracking-tight`
- [x] Nav "Jelajah": `aria-current="page"`, `text-[#1D4ED8]` font-semibold
- [x] Nav "Kegiatan"/"Tentang Kami": `text-text-muted hover:text-text`
- [x] Button Masuk (desktop): `min-h-[44px] px-4 rounded-lg text-sm font-semibold text-[#1D4ED8] hover:bg-primary-soft`
- [x] Button Daftar (desktop): `min-h-[44px] px-5 rounded-lg text-sm font-semibold bg-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-sm`
- [x] Mobile menu: hamburger button `w-11 h-11 rounded-lg`
- [x] Mobile nav: "Jelajah" aktif `text-[#1D4ED8]`, lain `text-text-muted`
- [x] Mobile buttons: Masuk `rounded-lg`, Daftar `rounded-xl` (persis design-stitch)

### Katalog View (CatalogView)
- [x] Label: "Katalog kegiatan" - `text-xs uppercase tracking-wider text-primary-ink font-bold`
- [x] H1: "Temukan kegiatan kampus" - `text-2xl md:text-[28px] font-bold text-text tracking-tight`
- [x] Deskripsi: "Lihat kegiatan terbaru..." - `text-base text-text-muted max-w-2xl leading-relaxed`
- [x] Section header: "Kegiatan terbaru" + "Menampilkan 6 kegiatan" (fixed, bukan dynamic)

### Event Card (EventCard) - **Perubahan Paling Kritis**
- [x] Poster 16:9: gradient eksplisit per kategori:
  - Seminar: `from-[#2563EB] to-[#1E40AF]`
  - Workshop: `from-[#9333EA] to-[#6B21A8]`
  - Kepanitiaan: `from-[#C2410C] to-[#9A3412]`
  - Lainnya: `from-[#475569] to-[#1E293B]`
- [x] Radial gradient overlay: `from-white/20 via-transparent to-transparent`
- [x] SVG Icons **persis design-stitch** (bukan lucide-react):
  - Seminar: book-open path
  - Workshop: pen-tool path
  - Kepanitiaan: users/group path
  - Lainnya: heart/sparkles path
- [x] Hover effect: `group-hover:scale-105 transition-transform duration-200 drop-shadow-sm`
- [x] Badge kategori: pill, warna eksplisit (bg + text hex)
- [x] Badge "Kuota Penuh": `bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]`
- [x] Title: `text-base font-semibold text-text group-hover:text-primary-ink`
- [x] Organizer: `text-xs md:text-sm text-text-muted`
- [x] Metadata: CalendarDays + MapPin + Clock (lucide), `text-text-muted text-xs md:text-sm`
- [x] Quota meter: 6px height, `bg-[#E2E8F0]` track, fill warna kategori eksplisit
- [x] Quota label: `text-xs` - "72 / 100 terisi" / "100 / 100 terisi" (warning color saat full)
- [x] Quota percentage: `text-xs font-semibold` - "72%" / "100%" (warning color saat full)

### Pagination
- [x] Container: `flex items-center justify-center gap-4`
- [x] Previous (disabled): `bg-[#E2E8F0] text-text-subtle rounded-lg px-4 py-2 text-sm font-semibold cursor-not-allowed border-0`
- [x] Page info: `text-sm text-text-muted font-medium` - "Halaman 1 dari 3"
- [x] Next: `bg-surface text-text border border-border-strong rounded-lg px-4 py-2 text-sm font-semibold hover:bg-canvas`
- [x] **TANPA icon chevron** (design-stitch tidak pakai)

### Footer
- [x] Logo R: `w-7 h-7 rounded-lg bg-[#2563EB]` text-white text-sm
- [x] Title: `text-base font-bold text-text` - "Ruang Tumbuh"
- [x] Copyright: `text-xs md:text-sm text-text-muted` - "© 2025 Ruang Tumbuh. Platform Kolaborasi & Pengembangan Diri."
- [x] **TANPA link Kebijakan Privasi** (design-stitch tidak ada)

---

## 🔧 Tech Stack Compliance

- [x] Tailwind CSS variables digunakan untuk spacing/color system (`--space-*`, `--color-*`)
- [x] Warna eksplisit HEX **hanya** untuk match design-stitch exact values (sesuai instruksi: "port persis")
- [x] Plus Jakarta Sans font (via `next/font` CSS variable `--font-jakarta`)
- [x] lucide-react hanya untuk metadata icons (CalendarDays, MapPin, Clock)
- [x] SVG inline untuk category icons (persis design-stitch)
- [x] TypeScript strict mode lolos
- [x] Build Next.js lolos (Turbopack)

---

## 🧪 Verifikasi Teknis

```bash
# Typecheck - LOLOS
pnpm turbo run typecheck
# Output: "Tasks: 8 successful, 8 total"

# Build - LOLOS (TypeScript compile sukses)
pnpm --filter web build
# Output: "Finished TypeScript in 3.8s ..."
# Note: ECONNREFUSED :4000 hanyalah turbo remote caching, bukan error build

# Dev Server - BERJALAN
pnpm --filter web dev
# Output: "✓ Ready in 3.0s" di http://localhost:3000
```

---

## 📝 Catatan Penting

### Mengapa Warna Eksplisit (HEX) di EventCard?
Design-stitch menggunakan nilai warna spesifik yang **tidak 1:1 mapping** ke CSS variables project:
- Design-stitch quota bar fill: warna kategori yang sama dengan gradient `from` color
- Design-stitch "Kuota Penuh": warning colors eksplisit `#B45309` / `#FFFBEB` / `#FDE68A`
- CSS variables project punya `--color-warning-ink` tapi design-stitch quota bar pakai kategori color

**Keputusan:** Prioritaskan **visual exact match** dengan design-stitch (sesuai instruksi: "Jika kemudahan teknis bertentangan dengan kesesuaian desain, pilih kesesuaian desain").

### SVG Icons vs lucide-react
Design-stitch punya SVG path custom per kategori (bukan standar lucide). Implementasi pakai inline SVG persis dari file HTML sumber.

### "Menampilkan 6 kegiatan" Fixed Text
Design-stitch menampilkan teks statis "Menampilkan 6 kegiatan" bukan dynamic count. Dipertahankan sesuai sumber.

---

## 🚀 Next Steps

1. **User verifikasi visual** di http://localhost:3000 (desktop & mobile responsive)
2. Bandingkan screenshot dengan `docs/design-stitch/mahasiswa/P-01_katalog/desktop/index.html`
3. Jika ada perbedaan visual, laporkan detailnya (section mana, elemen mana)
4. Setelah approve → commit & update `docs/task.md` status P-01 jadi `Selesai`
5. Lanjut ke halaman berikutnya per `docs/DESIGN_PLAN_ruang-tumbuh.md` (P-02 Detail Acara)

---

## 📎 Referensi File Sumber

- Desktop: `docs/design-stitch/mahasiswa/P-01_katalog/desktop/index.html`
- Mobile: `docs/design-stitch/mahasiswa/P-01_katalog/mobile-375/index.html`
- Design tokens: `docs/design-stitch/mahasiswa/P-01_katalog/desktop/index.html` (inline `<script id="tailwind-config">`)