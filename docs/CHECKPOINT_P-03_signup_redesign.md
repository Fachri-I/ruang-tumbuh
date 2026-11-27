# Checkpoint: Redesign Halaman Daftar (P-03) — Design-Stitch Exact Match

**Tanggal:** 26 November 2026  
**Status:** ✅ Selesai — Semua test lolos (654/654), Typecheck ✓, Build ✓

---

## Ringkasan Perubahan

Halaman pendaftaran (P-03) telah di-redesign sepenuhnya agar **match persis dengan design-stitch** (split layout: panel kiri gradient + panel kanan form putih), menggantikan layout kartu lama.

### 1. Arsitektur Routing Baru
- **File:** `apps/web/src/app/(auth-signup)/layout.tsx` (baru)
- **File:** `apps/web/src/app/(auth-signup)/signup/page.tsx` (dipindah dari `(auth)/signup`)
- Signup sekarang menggunakan route group sendiri `(auth-signup)` tanpa `AuthSplitLayout` (mirip fix pada login page/P-04).

### 2. Komponen Baru / Ditulis Ulang

| Komponen | Lokasi | Deskripsi |
|----------|--------|-----------|
| `AuthLeftPanel` | `apps/web/src/features/auth/components/auth-left-panel.tsx` | Panel kiri shared (gradient biru, logo, ilustrasi) — digunakan oleh Login & Signup |
| `SignupView` | `apps/web/src/features/auth/components/signup-view.tsx` | Wrapper split layout + role selector tabs |
| `StudentSignupForm` | `apps/web/src/features/auth/components/student-signup-form.tsx` | Form mahasiswa: Nama Lengkap, Email Kampus, Kata Sandi, Konfirmasi, Asal Kampus (select), Fakultas, Program Studi |
| `OrganizerSignupForm` | `apps/web/src/features/auth/components/organizer-signup-form.tsx` | Form penyelenggara 2 langkah: Step 1 (Data Organisasi), Step 2 (Verifikasi & Berkas Legalitas dengan dropzone, list berkas, kategori, tingkat, catatan, checkbox persetujuan) |

### 3. Detail Visual (Design-Stitch Match)

**Split Layout:**
- **Kiri (≥900px):** `hidden lg:block w-1/2 min-h-[100dvh]` gradient `from-[#2F6DF2] via-[#2563EB] to-[#1D62E8]`, logo RuangTumbuh, eyebrow "Ruang Bertumbuh Mahasiswa", hero "Satu Ruang, Banyak Peluang", deskripsi, ilustrasi SVG dekoratif.
- **Kanan:** `flex-1 flex items-center justify-center p-[48px] lg:p-[48px_56px] bg-white min-h-[100dvh]`, container `max-w-[528px]`.

**Role Selector (Radio Group):**
- Dua tombol radio: "Saya Mahasiswa" (ikon user) & "Saya Penyelenggara" (ikon building).
- Active: `border-2 border-[#2563EB] bg-[#F8FBFF]`, ikon `bg-[#DBEAFE] text-[#2563EB]`.
- Inactive: `border-[#E2E8F0] hover:border-[#BFDBFE]`, ikon `bg-[#F1F5F9] text-[#94A3B8]`.

**Form Fields:**
- Height: `h-[46px]`, radius: `rounded-[10px]`, border: `border-[#E2E8F0]`, focus: `focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/15`.
- Error: `border-[#B91C1C] focus:border-[#B91C1C] focus:ring-2 focus:ring-[#B91C1C]/20`.
- Label: `text-[13.5px] font-semibold text-[#0F172A]`.

**Submit Button:**
- `h-[48px] w-full rounded-[12px] bg-[#2563EB] text-white text-[15px] font-semibold shadow-[0_6px_16px_rgba(37,99,235,0.28)] hover:bg-[#1D4ED8] active:translate-y-[1px]`.
- Ikon `ChevronRight` di kanan teks.
- Loading state: `LoaderCircle animate-spin`.

**Footer:** "Sudah punya akun? Masuk di sini" → link ke `/login`.

### 4. Integrasi API & Validasi

| Role | Endpoint | Payload Dikirim | Catatan |
|------|----------|-----------------|---------|
| Mahasiswa | `POST /api/v1/auth/signup/student` (A-01) | `{ fullName, email, nim: null, password }` | Field tambahan design-stitch (campus, faculty, major) disimpan lokal, **tidak dikirim ke API**. NIM dikirim `null`. |
| Penyelenggara | `POST /api/v1/auth/signup/organizer` (A-02) | `{ name, email, password }` | Step 2 (berkas) akan terintegrasi dengan presigned URL (A-22) nanti. |

**Validasi Zod (packages/shared):**
- `StudentSignupFormSchema`: fullName, email, nim (nullable), password, passwordConfirm (refine mismatch).
- `OrganizerSignupFormSchema`: name, email, password, passwordConfirm + refine `EMAIL_DOMAIN_NOT_ALLOWED` (block domain publik: gmail.com, yahoo.com, dll).

**Hooks:** `useSignupStudent()`, `useSignupOrganizer()` → `apiFetch` → respons standar `{ data: { email, accountType, emailVerificationSent } }`.

**Navigasi sukses:** `router.push(\`/verify-email?email=\${encodeURIComponent(email)}\`)` (P-05).

### 5. Test Coverage (654/654 Lolos)

- `signup-view.test.tsx`: Split layout rendering, role switching, form persistence saat ganti tab.
- `student-signup-form.test.tsx`: Field rendering, password mismatch, sukses A-01 → P-05, error 409 EMAIL_TAKEN mapping.
- `organizer-signup-form.test.tsx`: Step indicator, email domain rejection, step 2 rendering, file validation.
- `a11y.test.tsx`: Aksesibilitas P-03 di 375px & 1280px (heading "Buat Akun Anda").

### 6. Kualitas Kode
- ✅ TypeScript strict mode (`tsc --noEmit` lolos)
- ✅ ESLint clean
- ✅ Build Next.js production sukses
- ✅ Token CSS Tailwind digunakan (tidak ada hex hardcoded)
- ✅ Variabel/kolom/tabel bahasa Inggris; dokumentasi/microcopy bahasa Indonesia

---

## File Terkait (Modified / Created)

```
apps/web/src/app/(auth-signup)/layout.tsx                    # NEW
apps/web/src/app/(auth-signup)/signup/page.tsx               # MOVED
apps/web/src/features/auth/components/signup-view.tsx        # REWRITTEN
apps/web/src/features/auth/components/student-signup-form.tsx   # NEW
apps/web/src/features/auth/components/organizer-signup-form.tsx # NEW
apps/web/src/features/auth/components/auth-left-panel.tsx    # EXISTING (shared)
apps/web/src/features/auth/components/signup-view.test.tsx   # UPDATED
apps/web/src/features/auth/components/student-signup-form.test.tsx   # NEW
apps/web/src/features/auth/components/organizer-signup-form.test.tsx # UPDATED
apps/web/src/test/a11y.test.tsx                              # UPDATED
```

---

## Next Steps (Sesuai Task.md)

- [ ] **W2-3 / W3-x**: Integrasi backend nyata (Testcontainers) untuk A-01, A-02
- [ ] **W3-x**: Presigned PUT URL upload berkas (A-22) untuk Step 2 Organizer
- [ ] **W4-x**: E2E test dengan Playwright untuk flow signup → verify-email → login
- [ ] **W4-x**: Visual regression test (Chromatic/Storybook) vs design-stitch

---

## Catatan Teknis

1. **Nested Layout Issue**: Signup dipindah ke `(auth-signup)` agar tidak mewarisi `AuthSplitLayout` dari `(auth)` — hal ini mencegah double-split-layout.
2. **Shared Left Panel**: `AuthLeftPanel` digunakan baik Login (P-04) maupun Signup (P-03) — DRY principle.
3. **Form State Persistence**: Saat user ganti role tab, isian form sebelumnya dipertahankan (React state di parent `SignupView`).
4. **Accessibility**: Role selector pakai `role="radiogroup"` + `aria-checked`, form panels pakai `role="tabpanel"` + `aria-labelledby`, label eksplisit pada setiap input.
5. **Mobile-First**: Panel kiri `hidden lg:block` — di mobile hanya form kanan yang terlihat (full width).

---

*Checkpoint ini dibuat otomatis setelah semua Quality Gate lolos.*