# DESIGN.md: Ruang Tumbuh (v2)

## 1. Overview
Ruang Tumbuh is a campus event platform: students browse and register for events, organizers publish and screen registrants, admins verify organizers. Personality: clean, warm, energetic but calm. Cobalt blue drives actions, category accents mark event types, white space and rounded corners keep it friendly.
Principles: (1) Fast to the goal, one-click registration. (2) Status always readable as text, never color alone. (3) Safe by default: irreversible actions use a confirmation dialog. (4) Mobile first, from 375px. (5) Honest: no fictional claims in production UI.

## 2. Color
| Token | Hex | Role | Usage notes |
|---|---|---|---|
| primary | #2563EB | Brand, primary action | Buttons, active tab; white text 5.17:1 |
| primary-hover | #1D4ED8 | Hover | Primary button hover |
| primary-soft | #EFF6FF | Soft fill | Active nav background |
| primary-ink | #1D4ED8 | Link text | Links, active nav text |
| on-primary | #FFFFFF | Text on primary | |
| canvas | #F8FAFC | Page background | |
| surface | #FFFFFF | Cards, inputs, header | |
| border | #E2E8F0 | Card and divider lines | |
| border-strong | #CBD5E1 | Input borders | |
| text | #0F172A | Primary text | |
| text-muted | #475569 | Secondary text | |
| text-subtle | #64748B | Placeholder, metadata | Never on #E2E8F0 (3.86:1) |
| success-ink / bg / border | #047857 / #ECFDF5 / #A7F3D0 | Verified, open, accepted | |
| warning-ink / bg / border | #B45309 / #FFFBEB / #FDE68A | Pending, full, closed | |
| danger / ink / bg / border | #B91C1C / #B91C1C / #FEF2F2 / #FECACA | Error, reject, cancel | danger-hover #991B1B |
| info-ink / bg / border | #0369A1 / #F0F9FF / #BAE6FD | Information, more docs needed | |
| cat-seminar ink/bg/from/to | #1D4ED8 / #DBEAFE / #2563EB / #1E40AF | Seminar label, poster gradient | |
| cat-workshop ink/bg/from/to | #7E22CE / #F3E8FF / #9333EA / #6B21A8 | Workshop | |
| cat-kepanitiaan ink/bg/from/to | #C2410C / #FFEDD5 / #C2410C / #9A3412 | Committee | |
| cat-lainnya ink/bg/from/to | #334155 / #E2E8F0 / #475569 / #1E293B | Other | |

Rules: one primary button per area; status colors always paired with text; no dark mode in MVP. Disabled controls (bg #E2E8F0, text #64748B) are exempt from contrast rules.

## 3. Typography
- Heading and body font: Plus Jakarta Sans (Google Fonts), fallback system-ui.
| Style | Size | Weight | Line height | Letter spacing | Use |
|---|---|---|---|---|---|
| display | 36px | 800 | 44px | -0.02em | Auth brand panel (desktop) |
| h1 | 28px (mobile 24/32) | 700 | 36px | -0.02em | Page title |
| h2 | 24px (mobile 20/28) | 700 | 32px | 0 | Section title |
| h3 | 20px | 600 | 28px | 0 | Card group title |
| h4 | 16px | 600 | 24px | 0 | Card title |
| body-lg | 16px | 400 | 24px | 0 | Event description |
| body | 14px | 400 | 20px | 0 | Default |
| small | 13px | 400 | 18px | 0 | Help, metadata |
| label | 12px | 600 | 16px | +0.01em | Labels, badges, table heads |
| micro | 11px | 600 | 14px | 0 | Bottom nav labels |

## 4. Layout & Spacing
- Base unit 4px; scale 4, 8, 12, 16, 24, 32, 48.
- Max content width 1200px; gutter and page margin 16px (mobile), 24px / 32px from 768px.
- Breakpoints: sm 640, md 768, lg 1024, xl 1280.
- Navigation: sidebar 260px from 1024px; rail 80px (icon only, label in tooltip) at 768-1023px; bottom nav (2-5 items) below 768px. Header height 64px.
- Sidebar items: student Pendaftaran Saya, Katalog, Profil; organizer Dasbor, Acara Saya, Verifikasi, Profil; admin Analitik, Antrean Verifikasi.

## 5. Shape & Elevation
- Radius: sm 4, md 8, lg 12 (buttons, inputs), xl 16 (cards), full (pills, badges).
- shadow-sm `0 1px 3px 0 rgba(15,23,42,.04), 0 1px 2px -1px rgba(15,23,42,.03)` (cards)
- shadow-md `0 10px 15px -3px rgba(15,23,42,.06), 0 4px 6px -4px rgba(15,23,42,.04)` (hover)
- shadow-lg `0 20px 25px -5px rgba(15,23,42,.10), 0 8px 10px -6px rgba(15,23,42,.06)` (dialog)
- Borders 1px border (#E2E8F0); inputs 1px border-strong (#CBD5E1).

## 6. Components
- Button/primary: `bg-primary text-on-primary rounded-lg min-h-[44px] px-5 font-semibold hover:bg-primary-hover focus-visible:ring-2 ring-primary ring-offset-2`. Variants: secondary (surface + border-strong), ghost (primary-ink), danger (danger), danger-outline. Small 36px (44px on mobile). Disabled: bg border, text text-subtle. Loading: spinner + "Memeriksa...", aria-busy.
- Input: `min-h-[44px] rounded-lg border border-border-strong bg-surface px-3`; label above always visible; error: border danger, icon, text below, aria-invalid + aria-describedby.
- Event card: `bg-surface border border-border rounded-xl shadow-sm hover:shadow-md p-4`; 16:9 poster (category gradient fallback), category badge, title, organizer, date, location, quota meter. Whole card is a link.
- Badge: `rounded-full px-2.5 py-0.5 text-label`; neutral, primary, success, warning, danger, info, four categories. Always contains text.
- Alert: info, success, warning, danger; warning and danger use role="alert".
- Filter tab: pill, horizontally scrollable on mobile, shows count, aria-selected.
- Responsive table: table from 768px; below, each row becomes a card with data-label per cell.
- Dialog: max width 480px, radius xl, shadow-lg, scrim rgba(15,23,42,.5); title, one consequence sentence, "Kembali" + main action; destructive uses danger; focus trapped, Esc closes.
- Stepper: numbered, active aria-current="step", done shows check.
- Quota meter: role="progressbar"; full state uses warning-ink.
- Ticket: poster, attendee data, torn line, QR (display only), code.
- Checkbox and toggle: `min-h-[44px]` touch target; checked `bg-primary` with white mark; label always visible.
- Select and textarea: same as Input; textarea min height 96px; select shows a chevron icon.
- Dropzone: `border border-dashed border-border-strong rounded-lg bg-canvas p-6`; accepts PDF and images; max 5 MB per file; rejects with text. File row: name, size, status text, remove button.
- Builder form (P-13 step 3): question row with drag handle, label, type (Teks, Teks panjang, Pilihan, Centang), required toggle, delete.
- App navigation: sidebar 260px (`bg-surface border-r border-border`, active item `bg-primary-soft text-primary-ink`), rail 80px, bottom nav 56px with micro labels, header 64px.
- Toast: `bg-surface border border-border rounded-lg shadow-md` with status icon plus text; `role="status"`.
- Registrant status label: PENDING "Menunggu" (warning), REGISTERED "Terdaftar" without selection or "Diterima" with selection (success), REJECTED "Ditolak" (danger), CANCELLED "Dibatalkan" (neutral). Never show enum names.
- Event status label: Draf (neutral), Dibuka (success), Kuota Penuh (warning), Pendaftaran Ditutup (warning), Selesai (neutral), Dibatalkan (danger).
- Verification status label: Belum diajukan (neutral), Menunggu tinjauan (warning), Perlu dokumen tambahan (info), Ditolak (danger), Terverifikasi (success).
- Ticket code: `RT-` plus 12 uppercase hex characters, monospace 16px/600, letter spacing 0.05em.
- Empty / skeleton: icon, title, one sentence, optional button; skeleton mimics content shape.

## 7. Iconography & Imagery
lucide-react icons, 1.5-2px stroke, decorative icons aria-hidden. QR is display only. Posters 16:9; when no image, use category gradient (from to). No remote images in prototypes.

## 8. Motion
Minimal. Card hover lift (shadow-md), 150ms ease. Disabled under prefers-reduced-motion.

## 9. Accessibility
Text contrast 4.5:1 minimum (large 3:1). Focus ring `0 0 0 2px #FFFFFF, 0 0 0 4px #2563EB`. Touch target 44px. One h1 per page, ordered headings. Skip link on every page. Charts have title, description and a data table. Times shown with zone (WIB/WITA/WIT).

## 10. Do and Don't
- Do use primary for the single main action per area. Don't use it for decorative fills.
- Do pair every status color with text. Don't rely on color alone.
- Do use #64748B only on white or #F8FAFC. Don't place it on #E2E8F0.
- Do confirm irreversible actions in a dialog. Don't act on first click.
- Do keep Bahasa Indonesia copy. Don't invent figures or claims in production UI.
- Do show only one primary button at a time in the registration card. Don't stack two primary buttons.
- Do turn tables into cards below 768px. Don't allow horizontal page scroll.
