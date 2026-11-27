# Stitch Prompts v2: Ruang Tumbuh

> **Cara pakai:** 1) Semua item `[x]` sudah Anda kerjakan dari prompt lama; jangan diulang. 2) Kerjakan item `[ ]` dari atas ke bawah: Bagian A (perbaikan layar yang sudah ada), B (state baru), C (dialog), D (halaman yang belum ada), E (mobile), F (perhalusan), G (menunggu keputusan Fase 5). 3) Untuk Bagian A, F dan sebagian B: buka layar yang sudah ada di Stitch lalu tempel prompt (semua diawali "Keep everything else unchanged"). 4) Bagian C, D, E: buat layar baru dengan prompt penuh. 5) Hex harus identik dengan `DESIGN.md` v2. Centang item setelah selesai.
>
> **Aturan konten:** teks UI Bahasa Indonesia; prompt bahasa Inggris. Teks bertanda `(sample copy)` hanyalah contoh data.

## Ringkasan progres

- [x] 0 Global Prompt (v1)
- [x] P-01 sampai P-20 dan halaman sistem (21 layar v1, desktop)
- [x] 8 Refinement Prompts v1
- [ ] A. Perbaikan layar yang sudah ada (10 item, A0 sampai A9)
- [ ] B. State yang belum ada (B0 tab penyelenggara P-03, lalu B1 sampai B10)
- [ ] C. Dialog (6 item)
- [ ] D. Layar yang belum ada (P-13 langkah 2 sampai 4, 500, maintenance)
- [ ] E. Varian mobile 375px (10 layar)
- [ ] F. Refinement v2 (6 item)
- [ ] G. Menunggu keputusan D-21 sampai D-26 (3 item, jangan dikerjakan dulu)

---

## Sudah dikerjakan (v1, jangan diulang)

- [x] **0. Global Prompt v1**
- [x] **P-01** Katalog
- [x] **P-02** Detail acara (lihat A1 untuk perbaikan)
- [x] **P-03** Daftar akun
- [x] **P-04** Login
- [x] **P-05** Verifikasi email (lihat A2)
- [x] **P-06** Lupa kata sandi
- [x] **P-07** Reset kata sandi
- [x] **P-08** Pendaftaran saya
- [x] **P-09** E-ticket (lihat A3)
- [x] **P-10** Profil mahasiswa (lihat A4)
- [x] **P-11** Status verifikasi (lihat A5)
- [x] **P-12** Acara saya (lihat A6)
- [x] **P-13** Buat acara, langkah 1 (langkah 2 sampai 4 di D)
- [x] **P-14** Pendaftar acara (lihat A7)
- [x] **P-15** Antrean verifikasi
- [x] **P-16** Review verifikasi
- [x] **P-17** Dasbor analitik
- [x] **P-18** Login admin
- [x] **P-19** Dasbor penyelenggara
- [x] **P-20** Profil penyelenggara
- [x] **S** Halaman sistem 404 dan 403
- [x] **Refinement v1** (8 prompt: kontras subtle, tombol 44px, poster gradien, hapus konten tambahan, empty state, mobile, dialog batalkan, focus ring)

---

## A. Perbaikan layar yang sudah ada

Sumber masalah: audit terhadap UIUX v1.1. Tempel pada layar yang bersangkutan.

### A0. Global patch (tempel sekali, lalu layar baru mengikuti)
- [x] **A0 Global patch**

```
Update the global design system for all following screens. Add: tablet 768-1023px uses an 80px icon rail navigation (icon only, label as tooltip); mobile below 768px uses a bottom tab bar with 2-5 items; header height 64px. Disabled controls use background #E2E8F0 with text #64748B and are exempt from contrast rules. Checkbox and toggle: 44px touch target, checked state #2563EB with white mark. Dropzone: dashed 1px #CBD5E1 border, 12px radius, #F8FAFC fill. Dialog: 16px radius, white, shadow 0 20px 25px -5px rgba(15,23,42,.10), scrim rgba(15,23,42,.5), max width 480px. Toast: white surface, 1px #E2E8F0 border, status icon plus text, bottom center on mobile. Registrant status labels: PENDING shown "Menunggu"; REGISTERED shown "Terdaftar" (event without selection) or "Diterima" (event with selection); REJECTED shown "Ditolak"; CANCELLED shown "Dibatalkan". Never show raw enum names in the UI.
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A1. P-02 Detail acara: tombol pendaftaran
- [x] **A1** (masalah: dua tombol primer dalam satu kartu; tombol 1-klik "Daftar sekarang" tidak ada)

```
Keep everything else unchanged. On the "Pendaftaran" card, show only ONE primary button at a time. For this event (with selection) the button is "Ajukan pendaftaran". Remove "Masuk untuk mendaftar" from this card. Add a second small variant frame labeled "Tanpa seleksi" showing a single primary button "Daftar sekarang". Add a third small variant frame labeled "Belum login" showing a single primary button "Masuk untuk mendaftar" and the line "Masuk dengan akun mahasiswa untuk mendaftar." (sample copy). Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A2. P-05 Verifikasi email: hitung mundur
- [x] **A2**

```
Keep everything else unchanged. On the disabled resend button, change the label from "Kirim ulang (00:45)" to "Kirim ulang dalam 00:45". When the timer ends, the same button becomes enabled with label "Kirim ulang". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A3. P-09 E-ticket: format kode
- [x] **A3** (kode tiket harus `RT-` + 12 karakter heksadesimal huruf besar)

```
Keep everything else unchanged. Change the ticket code from "RT-8F3K2" to "RT-8F3A2B91C4D7" in monospace 16px/600 with letter spacing 0.05em. Keep the QR placeholder and the dashed tear line. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A4. P-10 Profil mahasiswa: alert dan pill bertentangan
- [x] **A4**

```
Keep everything else unchanged. Remove the warning alert about unverified email. The email field shows the "Terverifikasi" success pill only. Add a second small variant frame labeled "Email belum terverifikasi" that shows the warning alert "Email Anda belum terverifikasi." with the ghost button "Kirim ulang tautan" and a neutral pill "Belum terverifikasi" next to the email, instead of the success pill. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A5. P-11 Status verifikasi: pill mentah dan form unggah saat PENDING
- [x] **A5**

```
Keep everything else unchanged. Replace the pill "PENDING" with the warning pill "Menunggu tinjauan". In this PENDING state remove the dropzone and the file-too-large alert; instead show a read-only list of submitted files (name, size, "Terkirim") under the status card. Move the dropzone and the danger alert "proposal.pdf melebihi 5 MB. Kompres berkas atau pilih berkas lain." into a separate variant frame labeled "Belum mengunggah". Sidebar items for organizers: Dasbor, Acara Saya, Verifikasi, Profil, with "Verifikasi" active. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A6. P-12 Acara saya: tab dan aksi baris
- [x] **A6**

```
Keep everything else unchanged. Change the tabs to: Semua, Draf, Dibuka, Selesai, Dibatalkan. Status pills use these labels only: Draf, Dibuka, Kuota Penuh, Pendaftaran Ditutup, Selesai, Dibatalkan. Row actions: Draf row shows "Edit" and "Hapus" (danger outline); Dibuka row shows "Edit", "Pendaftar" and "Batalkan" (danger outline); Selesai row shows "Pendaftar" only. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A7. P-14 Pendaftar acara: peringatan kuota
- [ ] **A7** (peringatan "Kuota sudah penuh" bertentangan dengan contoh 72 / 100)

```
Keep everything else unchanged. Remove the danger alert "Kuota sudah penuh" from this screen (quota is 72 / 100). Create a variant frame labeled "Kuota penuh" with quota 100 / 100 showing a warning alert (not danger) "Kuota sudah penuh. Pendaftar menunggu tidak dapat diterima." and the "Terima" buttons disabled. Show the status pill as "Menunggu" for pending rows, and "Diterima" for accepted rows in this selection event. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A8. P-08 Pendaftaran saya: label tab dan aksi
- [x] **A8**

```
Keep everything else unchanged. Rename the third tab from "Terdaftar" to "Terdaftar / Diterima". Status pill on a card reads "Terdaftar" for no-selection events and "Diterima" for selection events. Add action "Daftar lagi" (secondary) on cancelled cards; rejected cards still show no action. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### A9. P-18 dan sidebar admin: konsistensi navigasi
- [x] **A9**

```
Keep everything else unchanged. On the admin screens (P-15, P-16, P-17) the sidebar has exactly two items: "Analitik" and "Antrean Verifikasi", plus a user block with "Keluar" at the bottom. The header shows the info pill "Host admin". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


---

## B. State yang belum ada
Tempel pada layar asal (Keep everything else unchanged), kecuali dinyatakan lain.

### B0. P-03 Daftar akun: tab "Saya penyelenggara" (terlewat di v1)
- [x] **B0a Tab penyelenggara**
```
Keep everything else unchanged. On "Daftar akun", create the variant with the tab "Saya penyelenggara" active (same page, same split layout, same brand panel). Form fields, top to bottom: Nama organisasi, Email resmi instansi (helper "Gunakan email dengan domain resmi instansi kampus." (sample copy)), Kata sandi with criteria hint, Konfirmasi kata sandi. Below the fields an info alert "Setelah verifikasi email, Anda perlu mengunggah dokumen organisasi untuk ditinjau admin." Primary button "Daftar", link "Sudah punya akun? Masuk". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```
- [x] **B0b State error dan mengirim (kedua tab)**
```
Keep everything else unchanged. On "Daftar akun" add three small variants: (1) organizer tab, Email resmi instansi error "Domain email tidak valid untuk penyelenggara."; (2) either tab, Konfirmasi kata sandi error "Konfirmasi tidak cocok"; (3) submitting: primary button shows spinner with label "Mengirim..." and is disabled. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```

### B1. P-02 state tambahan
- [x] **B1 Kuota penuh, ditutup, dibatalkan, sudah terdaftar**

```
Keep everything else unchanged. On "Detail acara", add four small variant frames of the "Pendaftaran" card: (1) "Kuota penuh": text "Semua kursi sudah terisi.", disabled button "Kuota penuh". (2) "Pendaftaran ditutup": text "Pendaftaran sudah ditutup.", disabled button "Pendaftaran ditutup". (3) "Acara dibatalkan": danger alert "Acara dibatalkan" with the organizer's reason (sample copy), no button. (4) "Sudah terdaftar": success pill "Terdaftar" and button "Lihat tiket". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B2. P-02 email belum terverifikasi dan form tambahan
- [ ] **B2**
*belum butuh*
```
Keep everything else unchanged. On "Detail acara", add two variant frames of the "Pendaftaran" card: (1) "Email belum terverifikasi": warning alert "Verifikasi email Anda untuk mendaftar." and ghost button "Verifikasi email". (2) "Dengan form tambahan": two fields "Alasan mengikuti" (textarea) and "Ukuran kaos" (select) (sample copy) above the primary button "Daftar sekarang". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B3. P-05 state berhasil, kedaluwarsa, terlalu sering
- [x] **B3**

```
Keep everything else unchanged. On "Verifikasi email", add three variant frames: (1) "Berhasil": success alert "Email terverifikasi." with primary "Masuk". (2) "Tautan tidak valid": danger alert "Tautan tidak valid atau sudah kedaluwarsa." with primary "Kirim tautan baru". (3) "Terlalu sering": warning alert "Terlalu banyak permintaan. Coba lagi nanti." with the resend button disabled. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B4. P-08 state kosong dan banner
- [ ] **B4**
*hanya menambahkan cancelled by organiz*
```
Keep everything else unchanged. On "Pendaftaran saya", add three variants: (1) empty list: icon, title "Belum ada pendaftaran", sentence, primary "Lihat katalog". (2) empty filter: icon, title "Tidak ada pendaftaran di tab ini". (3) page top banner warning "Email Anda belum terverifikasi." with ghost button "Kirim ulang tautan". Also add a card variant for an event cancelled by the organizer showing the pill "Acara dibatalkan" and the reason (sample copy). Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```

	
### B5. P-09 tiket belum tersedia
- [x] **B5**

```
Keep everything else unchanged. On "E-ticket", add a variant frame "Belum tersedia" for a pending registration: info alert "Tiket tersedia setelah pendaftaran Anda diterima." with a secondary button "Kembali ke pendaftaran saya", and no QR. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B6. P-11 empat state lain
- [ ] **B6**

```
Keep everything else unchanged. On "Status verifikasi", add four variant frames of the main status card: (1) "Belum mengunggah": multi-file dropzone, primary "Kirim dokumen". (2) "Perlu dokumen tambahan": info pill "Perlu dokumen tambahan", h3 "Admin meminta dokumen tambahan", admin note (sample copy), dropzone, primary "Kirim ulang dokumen". (3) "Ditolak": danger pill "Ditolak", admin reason (sample copy), no upload. (4) "Terverifikasi": success pill "Terverifikasi", primary "Buat acara". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B7. P-14 selesai: tanpa seleksi, kosong, ekspor
- [ ] **B7**

```
Keep everything else unchanged. On "Pendaftar acara", add three variants: (1) event without selection: no "Terima" or "Tolak" buttons, status pill "Terdaftar". (2) empty table: icon, title "Belum ada pendaftar". (3) export in progress: toast "Ekspor sedang disiapkan." with spinner. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B8. P-12 dan P-19 kosong
- [ ] **B8**

```
Keep everything else unchanged. Add empty-state variants: on "Acara saya" the icon, title "Belum ada acara", sentence and primary "Buat acara"; on "Dasbor penyelenggara" the same title and button replacing the "Acara terbaru" list. Also on the "Acara saya" and "Dasbor penyelenggara" screens for an unverified organizer, show the warning alert "Akun Anda belum terverifikasi." with primary "Lihat status verifikasi". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B9. P-15 dan P-16 state
- [ ] **B9**

```
Keep everything else unchanged. On "Antrean verifikasi" add an empty state per tab (icon, one line "Tidak ada pengajuan." (sample copy)). On "Review verifikasi" add a variant where "Setujui" is enabled after every file is marked valid, and a variant where the textarea error is shown after clicking "Tolak" with an empty note. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


### B10. P-17 kosong dan gagal muat
- [ ] **B10**

```
Keep everything else unchanged. On "Dasbor analitik" add two variants: (1) no data: chart area shows icon and "Belum ada data untuk periode ini." (2) load failure: danger alert "Gagal memuat data." with secondary "Coba lagi". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


---

## C. Dialog (layar baru, kerangka sama dengan Refinement v1 nomor 7)

Setiap dialog: lebar 480px, judul, satu kalimat konsekuensi, tombol "Kembali" di kiri dan aksi utama di kanan. Tempel masing-masing sebagai frame baru di atas layar asalnya.

- [ ] **C1 Batalkan pendaftaran (status Menunggu)**

```
Screen: Dialog on "Pendaftaran saya". Dialog "Batalkan pendaftaran?" with sentence "Pendaftaran Anda akan dibatalkan dan kuota dilepas." (sample copy). Buttons: "Kembali" (secondary), "Ya, batalkan" (danger). Dimmed page behind.
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **C2 Batalkan pendaftaran (status Terdaftar)**

```
Screen: Dialog on "Pendaftaran saya". Dialog "Batalkan pendaftaran?" with sentence "Tiket Anda akan tidak berlaku." (sample copy). Buttons: "Kembali" (secondary), "Ya, batalkan" (danger). Dimmed page behind.
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **C3 Terima dan Tolak pendaftar**

```
Screen: Two dialogs on "Pendaftar acara", side by side. Dialog 1 "Terima pendaftar?" with sentence "Kuota terpakai: 73 / 100." (sample copy) and buttons "Kembali", "Terima" (primary). Dialog 2 "Tolak pendaftar?" with a textarea "Catatan (opsional)", sentence "Penolakan bersifat final." and buttons "Kembali", "Tolak" (danger).
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **C4 Batalkan acara dan Hapus draf**

```
Screen: Two dialogs on "Acara saya", side by side. Dialog 1 "Batalkan acara?" with textarea "Alasan pembatalan" (required), sentence "Semua pendaftar akan diberi tahu." (sample copy), buttons "Kembali", "Batalkan acara" (danger). Dialog 2 "Hapus draf?" with sentence "Draf tidak dapat dikembalikan." and buttons "Kembali", "Hapus" (danger).
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **C5 Keluar**

```
Screen: Dialog on "Profil mahasiswa". Dialog "Keluar dari akun?" with buttons "Kembali" (secondary) and "Keluar" (danger). Dimmed page behind.
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **C6 Lihat jawaban**

```
Screen: Dialog on "Pendaftar acara". Dialog "Jawaban pendaftar" listing two question and answer pairs (sample copy): "Alasan mengikuti" and "Ukuran kaos". One button "Tutup" (secondary).
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


---

## D. Layar yang belum ada

- [ ] **D1 P-13 langkah 2: Jadwal dan kuota**

```
Screen: Buat acara, langkah 2 "Jadwal dan kuota". Purpose: Set schedule and capacity.
Layout: sidebar, stepper (step 2 active, step 1 done), form card.
Sections, top to bottom:
1. h1 "Buat acara" and stepper: Informasi, Jadwal dan kuota, Form pendaftaran, Tinjau dan terbitkan.
2. Fields: Waktu mulai, Waktu selesai, Zona waktu (WIB, WITA, WIT), Batas pendaftaran, Kuota.
3. Toggle "Butuh seleksi?" with helper "Kuota terpakai saat diterima. Pilihan terkunci setelah acara terbit."
4. Buttons: "Kembali", "Simpan draf" (secondary), "Lanjut" (primary).
Error variant: Waktu selesai "Waktu selesai harus setelah waktu mulai.".
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **D2 P-13 langkah 3: Form pendaftaran**

```
Screen: Buat acara, langkah 3 "Form pendaftaran". Purpose: Build the optional extra registration form.
Layout: sidebar, stepper (step 3 active), form builder card.
Sections, top to bottom:
1. Intro "Tambahkan pertanyaan untuk pendaftar (opsional)."
2. Question list rows (sample copy): "Alasan mengikuti" Teks panjang, wajib; "Ukuran kaos" Pilihan, opsional; each with drag handle, edit and delete icons.
3. Secondary button "Tambah pertanyaan" opening a row with fields Label, Tipe (Teks, Teks panjang, Pilihan, Centang), Wajib toggle.
4. Buttons: "Kembali", "Simpan draf", "Lanjut".
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **D3 P-13 langkah 4: Tinjau dan terbitkan**

```
Screen: Buat acara, langkah 4 "Tinjau dan terbitkan". Purpose: Review before publishing.
Layout: sidebar, stepper (step 4 active), summary card.
Sections, top to bottom:
1. Summary rows (sample copy): Judul, Kategori, Jadwal, Lokasi, Kuota, Seleksi "Ya", Pertanyaan tambahan "2".
2. Each row has a ghost link "Ubah".
3. Info alert "Pilihan seleksi dan kuota awal terkunci setelah acara terbit."
4. Buttons: "Kembali", "Simpan draf" (secondary), "Terbitkan" (primary).
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **D4 Halaman 500**

```
Screen: Halaman 500. Purpose: Server error page.
Layout: public header, centered block.
Sections, top to bottom: icon, h1 "Terjadi kesalahan", one sentence "Kami sedang memperbaikinya. Coba lagi sebentar lagi." (sample copy), primary button "Muat ulang", ghost link "Kembali ke katalog".
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **D5 Halaman maintenance**

```
Screen: Halaman maintenance. Purpose: Scheduled maintenance page.
Layout: centered block on canvas, no navigation.
Sections, top to bottom: icon, h1 "Sedang dalam perawatan", one sentence "Ruang Tumbuh akan kembali sebentar lagi." (sample copy).
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


---

## E. Varian mobile 375px

Tempel tiap prompt pada layar desktop yang bersangkutan. Pola umum: kolom bertumpuk, tabel menjadi kartu dengan label per sel, sidebar menjadi bottom tab bar, tombol utama 44px penuh lebar.

- [ ] **E1 P-01 Katalog**

```
Keep everything else unchanged. Create the 375px variant of Katalog: single column cards, header with logo and a menu icon, pagination buttons full width. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E2 P-02 Detail acara**

```
Keep everything else unchanged. Create the 375px variant of Detail acara: poster on top, content stacked, registration card below the content, plus a sticky bottom bar with the primary button. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E3 P-03 sampai P-07 (auth)**

```
Keep everything else unchanged. Create the 375px variants of the auth screens: hide the brand panel, form full width with 16px margins, primary button full width. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E4 P-08 Pendaftaran saya**

```
Keep everything else unchanged. Create the 375px variant of Pendaftaran saya: horizontally scrollable pill tabs with counts, one card per registration, bottom tab bar with Pendaftaran Saya, Katalog, Profil. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E5 P-09 E-ticket**

```
Keep everything else unchanged. Create the 375px variant of E-ticket: ticket card full width with 16px margins, bottom tab bar. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E6 P-11 Status verifikasi**

```
Keep everything else unchanged. Create the 375px variant of Status verifikasi: stacked cards, bottom tab bar with Dasbor, Acara Saya, Verifikasi, Profil. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E7 P-12 Acara saya**

```
Keep everything else unchanged. Create the 375px variant of Acara saya: each table row becomes a card with a label per cell and actions at the bottom; primary "Buat acara" in the header. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E8 P-13 Buat acara**

```
Keep everything else unchanged. Create the 375px variant of Buat acara: compact stepper showing "Langkah 1 dari 4", form fields full width, sticky bottom action bar with "Simpan draf" and "Lanjut". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E9 P-14 Pendaftar acara**

```
Keep everything else unchanged. Create the 375px variant of Pendaftar acara: summary cards in a 2-column grid, rows as cards with label per cell, actions "Lihat jawaban", "Terima", "Tolak" at the bottom of each card. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **E10 P-15 sampai P-17 (admin)**

```
Keep everything else unchanged. Create the 375px variants of the admin screens: tables become cards, decision card at the bottom of P-16, chart full width with the data table below. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


---

## F. Refinement v2 (tempel bila hasil menyimpang)

- [ ] **F1 Kontras dan warna status**

```
Keep everything else unchanged. Make every status pill use the exact status triplets: success #047857 on #ECFDF5 with border #A7F3D0, warning #B45309 on #FFFBEB with border #FDE68A, danger #B91C1C on #FEF2F2 with border #FECACA, info #0369A1 on #F0F9FF with border #BAE6FD. Each pill contains text. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **F2 Satu tombol primer per area**

```
Keep everything else unchanged. Ensure each card or area has at most one solid #2563EB button. Demote any additional primary buttons to secondary (white, 1px #CBD5E1 border). Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **F3 Tombol dinonaktifkan**

```
Keep everything else unchanged. Style every disabled button with background #E2E8F0 and text #64748B, no shadow, cursor not-allowed. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **F4 Nama navigasi sidebar**

```
Keep everything else unchanged. Use these sidebar items only. Student: Pendaftaran Saya, Katalog, Profil. Organizer: Dasbor, Acara Saya, Verifikasi, Profil. Admin: Analitik, Antrean Verifikasi. Active item uses #EFF6FF background with #1D4ED8 text. Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **F5 Label kuota**

```
Keep everything else unchanged. Show quota as a progress bar with the text "72 / 100 terisi" next to it. When full, use #B45309 for the bar and the text "Kuota penuh". Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **F6 Zona waktu**

```
Keep everything else unchanged. Show every event time with its time zone label, for example "Sabtu, 14 Des 2026, 09.00 WIB" (sample copy). Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


---

## G. Menunggu keputusan D-21 sampai D-26 (jangan dikerjakan sebelum disetujui)

Status keputusan Fase 5 masih berupa default. Kerjakan hanya setelah D-21 sampai D-26 disetujui.

- [ ] **G1 Halaman Kebijakan Privasi (D-26)**

```
Screen: Kebijakan Privasi. Purpose: Public privacy policy page.
Layout: public header, single column max 720px, footer link.
Sections, top to bottom: h1 "Kebijakan Privasi", "Terakhir diperbarui" date (sample copy), six h2 sections with placeholder paragraphs (sample copy): Data yang kami kumpulkan, Tujuan penggunaan, Penyimpanan dan penghapusan, Hak Anda, Keamanan, Kontak.
Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **G2 Peringatan data sensitif di builder P-13 (S-27, D-22)**

```
Keep everything else unchanged. On the P-13 step 3 form builder, add a warning alert above the question list: "Jangan meminta data sensitif seperti nomor identitas, data kesehatan, atau kata sandi." (sample copy, final wording pending D-22). Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```


- [ ] **G3 Berkas verifikasi yang sudah dihapus di P-16 (D-21)**

```
Keep everything else unchanged. On the P-16 file rows, add a variant for a purged file: neutral pill "Berkas dihapus", disabled "Pratinjau", text "Berkas dihapus sesuai kebijakan retensi." (sample copy, final wording pending D-21). Use ONLY the content listed above. Do not add, invent, or infer any extra sections, copy, badges, statistics, partner logos, testimonials, pricing, or claims. If a detail is not specified, omit it.
```

