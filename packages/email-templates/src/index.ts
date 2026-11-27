export const EMAIL_TEMPLATE_NAMES = [
  "verify-email",
  "reset-password",
  "password-changed",
  "verification-approved",
  "verification-rejected",
  "verification-need-more-docs",
  "registration-confirmed",
  "registration-submitted",
  "registration-accepted",
  "registration-rejected",
  "registration-cancelled",
  "event-cancelled",
] as const;

export type EmailTemplateName = (typeof EMAIL_TEMPLATE_NAMES)[number];

export interface EmailRenderResult {
  subject: string;
  html: string;
  text: string;
}

export interface EmailTemplateData {
  /** Basis URL frontend publik, tanpa garis miring di akhir. */
  webUrl: string;
  fullName: string;
  /** Token mentah hanya untuk template yang memuat tautan token. */
  token?: string;
  /** Judul acara untuk template pendaftaran. */
  eventTitle?: string;
  /** Tanggal acara dalam ISO 8601 UTC. */
  eventDate?: string;
  /** Lokasi acara untuk template pendaftaran. */
  eventLocation?: string;
  /** Tautan absolut ke halaman pendaftaran/tiket (P-09). */
  registrationUrl?: string;
  /** Catatan penyelenggara saat menolak pendaftaran (teks polos, di-escape). */
  decisionNote?: string;
  /** Alasan pembatalan acara dari penyelenggara (teks polos, di-escape). */
  cancellationReason?: string;
  /** Catatan admin pada hasil verifikasi organisasi (teks polos, di-escape). */
  adminNotes?: string;
}

const BRAND = {
  primary: "#2563EB",
  text: "#0F172A",
  muted: "#475569",
  subtle: "#64748B",
  canvas: "#F8FAFC",
  surface: "#FFFFFF",
  border: "#E2E8F0",
  font: "'Plus Jakarta Sans', Arial, Helvetica, sans-serif",
} as const;

const MAX_LINK_LENGTH = 2_000;

/**
 * Teks dinamis (nama akun, catatan admin, alasan pembatalan) selalu di-escape
 * agar tidak menjadi HTML (BACKEND 8.2, S-15).
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function baseUrl(webUrl: string): string {
  return webUrl.replace(/\/+$/, "");
}

function tokenLink(webUrl: string, path: string, token: string): string {
  const link = `${baseUrl(webUrl)}${path}?token=${encodeURIComponent(token)}`;
  if (link.length > MAX_LINK_LENGTH) {
    throw new Error("Tautan email melebihi batas panjang yang diizinkan.");
  }
  return link;
}

interface LayoutInput {
  title: string;
  intro: string;
  body?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footnote?: string;
}

function layout(input: LayoutInput): string {
  const cta = input.ctaLabel && input.ctaUrl
    ? `<tr><td style="padding:8px 0 24px;">
         <a href="${escapeHtml(input.ctaUrl)}" style="display:inline-block;background:${BRAND.primary};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;line-height:20px;padding:12px 20px;border-radius:8px;">${escapeHtml(input.ctaLabel)}</a>
       </td></tr>`
    : "";

  const body = input.body
    ? `<tr><td style="padding:0 0 16px;color:${BRAND.muted};font-size:14px;line-height:22px;">${input.body}</td></tr>`
    : "";

  const footnote = input.footnote
    ? `<tr><td style="padding:8px 0 0;color:${BRAND.subtle};font-size:12px;line-height:18px;">${input.footnote}</td></tr>`
    : "";

  return `<!doctype html>
<html lang="id">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(input.title)}</title>
  </head>
  <body style="margin:0;padding:0;background:${BRAND.canvas};font-family:${BRAND.font};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${BRAND.canvas};padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${BRAND.surface};border:1px solid ${BRAND.border};border-radius:12px;padding:32px;">
            <tr>
              <td style="padding:0 0 8px;color:${BRAND.primary};font-size:13px;font-weight:700;letter-spacing:0.02em;text-transform:uppercase;">Ruang Tumbuh</td>
            </tr>
            <tr>
              <td style="padding:0 0 16px;color:${BRAND.text};font-size:22px;line-height:30px;font-weight:700;">${escapeHtml(input.title)}</td>
            </tr>
            <tr>
              <td style="padding:0 0 16px;color:${BRAND.muted};font-size:14px;line-height:22px;">${escapeHtml(input.intro)}</td>
            </tr>
            ${body}
            ${cta}
            ${footnote}
            <tr>
              <td style="padding:24px 0 0;border-top:1px solid ${BRAND.border};color:${BRAND.subtle};font-size:12px;line-height:18px;">
                Email ini dikirim otomatis oleh Ruang Tumbuh. Jangan balas email ini.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function renderVerifyEmail(data: EmailTemplateData): EmailRenderResult {
  const token = requireToken(data);
  const link = tokenLink(data.webUrl, "/verify-email", token);
  const name = escapeHtml(data.fullName);

  return {
    subject: "Verifikasi email Ruang Tumbuh",
    html: layout({
      title: "Verifikasi email kamu",
      intro: `Halo ${data.fullName}, terima kasih sudah mendaftar di Ruang Tumbuh.`,
      body: `Klik tombol di bawah untuk memverifikasi alamat email <strong>${name}</strong>. Tautan berlaku selama 24 jam dan hanya dapat dipakai satu kali.`,
      ctaLabel: "Verifikasi email",
      ctaUrl: link,
      footnote:
        "Abaikan email ini bila kamu tidak membuat akun Ruang Tumbuh. Tidak ada perubahan pada akun tanpa persetujuanmu.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Terima kasih sudah mendaftar di Ruang Tumbuh.",
      "Buka tautan berikut untuk memverifikasi email kamu (berlaku 24 jam, sekali pakai):",
      link,
      "",
      "Abaikan email ini bila kamu tidak membuat akun Ruang Tumbuh.",
    ].join("\n"),
  };
}

function renderResetPassword(data: EmailTemplateData): EmailRenderResult {
  const token = requireToken(data);
  const link = tokenLink(data.webUrl, "/reset-password", token);

  return {
    subject: "Reset kata sandi Ruang Tumbuh",
    html: layout({
      title: "Reset kata sandi",
      intro: `Halo ${data.fullName}, kami menerima permintaan untuk mengatur ulang kata sandi akunmu.`,
      body: "Klik tombol di bawah untuk membuat kata sandi baru. Tautan berlaku selama 1 jam dan hanya dapat dipakai satu kali.",
      ctaLabel: "Buat kata sandi baru",
      ctaUrl: link,
      footnote:
        "Bila kamu tidak meminta reset kata sandi, abaikan email ini. Kata sandi lama tetap berlaku sampai tautan di atas dipakai.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Kami menerima permintaan untuk mengatur ulang kata sandi akunmu.",
      "Buka tautan berikut untuk membuat kata sandi baru (berlaku 1 jam, sekali pakai):",
      link,
      "",
      "Bila kamu tidak meminta reset kata sandi, abaikan email ini.",
    ].join("\n"),
  };
}

function renderPasswordChanged(data: EmailTemplateData): EmailRenderResult {
  return {
    subject: "Kata sandi Ruang Tumbuh diubah",
    html: layout({
      title: "Kata sandi berhasil diubah",
      intro: `Halo ${data.fullName}, kata sandi akun Ruang Tumbuh kamu baru saja diubah.`,
      body: "Semua sesi lain yang masih aktif telah diakhiri. Masuk kembali dengan kata sandi baru untuk melanjutkan.",
      footnote:
        "Bila kamu tidak mengubah kata sandi, segera hubungi tim Ruang Tumbuh dan reset kata sandi dari halaman lupa kata sandi.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Kata sandi akun Ruang Tumbuh kamu baru saja diubah.",
      "Semua sesi lain yang masih aktif telah diakhiri.",
      "",
      "Bila kamu tidak mengubah kata sandi, segera hubungi tim Ruang Tumbuh.",
    ].join("\n"),
  };
}

function adminNotesBlock(notes: string | null): string {
  return notes
    ? `<br /><br /><strong>Catatan admin:</strong><br />${escapeHtml(notes)}`
    : "";
}

function requireAdminNotes(data: EmailTemplateData): string {
  const notes = data.adminNotes?.trim();
  if (!notes) {
    throw new Error("Catatan admin wajib diisi untuk template ini.");
  }
  return notes;
}

function renderVerificationApproved(
  data: EmailTemplateData,
): EmailRenderResult {
  const link = `${baseUrl(data.webUrl)}/organizer/dashboard`;
  const notes = data.adminNotes?.trim() ? data.adminNotes : null;

  return {
    subject: "Verifikasi organisasi disetujui",
    html: layout({
      title: "Organisasi kamu sudah terverifikasi",
      intro: `Halo ${data.fullName}, pengajuan verifikasi organisasi kamu telah disetujui admin Ruang Tumbuh.`,
      body: [
        "Akses penuh ke dasbor penyelenggara sudah aktif. Kamu dapat membuat dan menerbitkan acara sekarang.",
        adminNotesBlock(notes),
      ].join(""),
      ctaLabel: "Buka dasbor penyelenggara",
      ctaUrl: link,
      footnote:
        "Simpan email ini sebagai bukti verifikasi. Bila ada pertanyaan, hubungi tim Ruang Tumbuh.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Pengajuan verifikasi organisasi kamu telah disetujui admin Ruang Tumbuh.",
      "Akses penuh ke dasbor penyelenggara sudah aktif.",
      ...(notes ? ["", "Catatan admin:", notes] : []),
      "",
      "Buka dasbor penyelenggara:",
      link,
    ].join("\n"),
  };
}

function renderVerificationRejected(
  data: EmailTemplateData,
): EmailRenderResult {
  const link = `${baseUrl(data.webUrl)}/organizer/verification`;
  const notes = requireAdminNotes(data);

  return {
    subject: "Pengajuan verifikasi organisasi ditolak",
    html: layout({
      title: "Pengajuan verifikasi belum disetujui",
      intro: `Halo ${data.fullName}, admin Ruang Tumbuh belum dapat menyetujui pengajuan verifikasi organisasi kamu.`,
      body: `Catatan admin:${adminNotesBlock(notes)}`,
      ctaLabel: "Lihat status verifikasi",
      ctaUrl: link,
      footnote:
        "Bila kamu yakin data sudah benar, hubungi tim Ruang Tumbuh untuk peninjauan lebih lanjut.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Admin Ruang Tumbuh belum dapat menyetujui pengajuan verifikasi organisasi kamu.",
      "",
      "Catatan admin:",
      notes,
      "",
      "Lihat status verifikasi:",
      link,
    ].join("\n"),
  };
}

function renderVerificationNeedMoreDocs(
  data: EmailTemplateData,
): EmailRenderResult {
  const link = `${baseUrl(data.webUrl)}/organizer/verification`;
  const notes = requireAdminNotes(data);

  return {
    subject: "Berkas verifikasi organisasi perlu dilengkapi",
    html: layout({
      title: "Dokumen tambahan diperlukan",
      intro: `Halo ${data.fullName}, admin Ruang Tumbuh membutuhkan berkas tambahan untuk menyelesaikan verifikasi organisasi kamu.`,
      body: `Catatan admin:${adminNotesBlock(notes)}`,
      ctaLabel: "Lengkapi berkas verifikasi",
      ctaUrl: link,
      footnote:
        "Unggah berkas tambahan dari halaman verifikasi. Pengajuan baru akan ditinjau kembali oleh admin.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Admin Ruang Tumbuh membutuhkan berkas tambahan untuk menyelesaikan verifikasi organisasi kamu.",
      "",
      "Catatan admin:",
      notes,
      "",
      "Lengkapi berkas verifikasi:",
      link,
    ].join("\n"),
  };
}

function requireToken(data: EmailTemplateData): string {
  if (!data.token || data.token.length === 0) {
    throw new Error("Token wajib diisi untuk template yang memuat tautan.");
  }
  return data.token;
}

interface EventSummary {
  title: string;
  when: string | null;
  where: string | null;
}

/**
 * Tanggal acara ditampilkan dalam WIB agar konsisten dengan microcopy
 * antarmuka (DESIGN_PLAN 3.8.1).
 */
function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return `${new Intl.DateTimeFormat("id-ID", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date)} WIB`;
}

function requireEvent(data: EmailTemplateData): EventSummary {
  if (!data.eventTitle) {
    throw new Error("Judul acara wajib diisi untuk template pendaftaran.");
  }

  return {
    title: data.eventTitle,
    when: data.eventDate ? formatEventDate(data.eventDate) : null,
    where: data.eventLocation ?? null,
  };
}

function requireRegistrationUrl(data: EmailTemplateData): string {
  if (!data.registrationUrl) {
    throw new Error("Tautan pendaftaran wajib diisi untuk template pendaftaran.");
  }
  return data.registrationUrl;
}

function eventDetailsHtml(event: EventSummary): string {
  return [
    `<strong>${escapeHtml(event.title)}</strong>`,
    ...(event.when ? [escapeHtml(event.when)] : []),
    ...(event.where ? [escapeHtml(event.where)] : []),
  ].join("<br />");
}

function eventDetailsText(event: EventSummary): string[] {
  return [
    event.title,
    ...(event.when ? [event.when] : []),
    ...(event.where ? [event.where] : []),
  ];
}

function renderRegistrationConfirmed(
  data: EmailTemplateData,
): EmailRenderResult {
  const event = requireEvent(data);
  const link = requireRegistrationUrl(data);

  return {
    subject: `Pendaftaran ${event.title} berhasil`,
    html: layout({
      title: "Pendaftaran berhasil",
      intro: `Halo ${data.fullName}, pendaftaranmu pada acara berikut sudah tercatat.`,
      body: eventDetailsHtml(event),
      ctaLabel: "Lihat tiket",
      ctaUrl: link,
      footnote:
        "Tunjukkan tiket dengan QR saat acara berlangsung. Tiket tidak berlaku bila acara dibatalkan penyelenggara.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Pendaftaranmu pada acara berikut sudah tercatat.",
      ...eventDetailsText(event),
      "",
      "Buka tautan berikut untuk melihat tiketmu:",
      link,
      "",
      "Tunjukkan tiket dengan QR saat acara berlangsung.",
    ].join("\n"),
  };
}

function renderRegistrationSubmitted(
  data: EmailTemplateData,
): EmailRenderResult {
  const event = requireEvent(data);
  const link = requireRegistrationUrl(data);

  return {
    subject: `Pendaftaran ${event.title} diterima`,
    html: layout({
      title: "Pendaftaran diterima sistem",
      intro: `Halo ${data.fullName}, pendaftaranmu sudah diterima dan sedang menunggu seleksi penyelenggara.`,
      body: eventDetailsHtml(event),
      ctaLabel: "Lihat pendaftaran",
      ctaUrl: link,
      footnote:
        "Kamu akan menerima email lain setelah penyelenggara memutuskan hasil seleksi.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Pendaftaranmu sudah diterima dan sedang menunggu seleksi penyelenggara.",
      ...eventDetailsText(event),
      "",
      "Buka tautan berikut untuk melihat status pendaftaranmu:",
      link,
      "",
      "Kamu akan menerima email lain setelah penyelenggara memutuskan hasil seleksi.",
    ].join("\n"),
  };
}

function renderRegistrationCancelled(
  data: EmailTemplateData,
): EmailRenderResult {
  const event = requireEvent(data);
  const link = requireRegistrationUrl(data);

  return {
    subject: `Pendaftaran ${event.title} dibatalkan`,
    html: layout({
      title: "Pendaftaran dibatalkan",
      intro: `Halo ${data.fullName}, pendaftaranmu pada acara berikut telah dibatalkan.`,
      body: eventDetailsHtml(event),
      ctaLabel: "Lihat riwayat pendaftaran",
      ctaUrl: link,
      footnote:
        "Bila kamu ingin ikut lagi, daftar ulang selama pendaftaran masih dibuka dan kuota tersedia.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Pendaftaranmu pada acara berikut telah dibatalkan.",
      ...eventDetailsText(event),
      "",
      "Buka tautan berikut untuk melihat riwayat pendaftaranmu:",
      link,
      "",
      "Bila kamu ingin ikut lagi, daftar ulang selama pendaftaran masih dibuka dan kuota tersedia.",
    ].join("\n"),
  };
}

function renderRegistrationAccepted(
  data: EmailTemplateData,
): EmailRenderResult {
  const event = requireEvent(data);
  const link = requireRegistrationUrl(data);

  return {
    subject: `Selamat, kamu diterima di ${event.title}`,
    html: layout({
      title: "Pendaftaran kamu diterima",
      intro: `Halo ${data.fullName}, penyelenggara telah menerima pendaftaranmu pada acara berikut.`,
      body: eventDetailsHtml(event),
      ctaLabel: "Lihat tiket",
      ctaUrl: link,
      footnote:
        "Tunjukkan tiket dengan QR saat acara berlangsung. Tiket tidak berlaku bila acara dibatalkan penyelenggara.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Penyelenggara telah menerima pendaftaranmu pada acara berikut.",
      ...eventDetailsText(event),
      "",
      "Buka tautan berikut untuk melihat tiketmu:",
      link,
      "",
      "Tunjukkan tiket dengan QR saat acara berlangsung.",
    ].join("\n"),
  };
}

function renderRegistrationRejected(
  data: EmailTemplateData,
): EmailRenderResult {
  const event = requireEvent(data);
  const link = requireRegistrationUrl(data);
  const note = data.decisionNote?.trim() ? data.decisionNote : null;

  return {
    subject: `Hasil seleksi ${event.title}`,
    html: layout({
      title: "Pendaftaran belum diterima",
      intro: `Halo ${data.fullName}, penyelenggara belum menerima pendaftaranmu pada acara berikut.`,
      body: [
        eventDetailsHtml(event),
        ...(note
          ? [`<br /><br /><strong>Catatan penyelenggara:</strong><br />${escapeHtml(note)}`]
          : []),
      ].join(""),
      ctaLabel: "Lihat riwayat pendaftaran",
      ctaUrl: link,
      footnote:
        "Keputusan ini bersifat final. Kamu tetap dapat mendaftar pada acara lain yang tersedia.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Penyelenggara belum menerima pendaftaranmu pada acara berikut.",
      ...eventDetailsText(event),
      ...(note ? ["", "Catatan penyelenggara:", note] : []),
      "",
      "Buka tautan berikut untuk melihat riwayat pendaftaranmu:",
      link,
      "",
      "Keputusan ini bersifat final. Kamu tetap dapat mendaftar pada acara lain yang tersedia.",
    ].join("\n"),
  };
}

function renderEventCancelled(
  data: EmailTemplateData,
): EmailRenderResult {
  const event = requireEvent(data);
  const link = requireRegistrationUrl(data);
  const reason = data.cancellationReason?.trim()
    ? data.cancellationReason
    : null;

  return {
    subject: `Acara ${event.title} dibatalkan`,
    html: layout({
      title: "Acara dibatalkan penyelenggara",
      intro: `Halo ${data.fullName}, acara berikut telah dibatalkan oleh penyelenggara.`,
      body: [
        eventDetailsHtml(event),
        ...(reason
          ? [`<br /><br /><strong>Alasan pembatalan:</strong><br />${escapeHtml(reason)}`]
          : []),
      ].join(""),
      ctaLabel: "Lihat riwayat pendaftaran",
      ctaUrl: link,
      footnote:
        "Pendaftaranmu tidak perlu dibatalkan manual. Kamu tetap dapat mendaftar pada acara lain yang tersedia.",
    }),
    text: [
      `Halo ${data.fullName},`,
      "",
      "Acara berikut telah dibatalkan oleh penyelenggara.",
      ...eventDetailsText(event),
      ...(reason ? ["", "Alasan pembatalan:", reason] : []),
      "",
      "Buka tautan berikut untuk melihat riwayat pendaftaranmu:",
      link,
      "",
      "Pendaftaranmu tidak perlu dibatalkan manual.",
    ].join("\n"),
  };
}

const RENDERERS: Partial<
  Record<EmailTemplateName, (data: EmailTemplateData) => EmailRenderResult>
> = {
  "verify-email": renderVerifyEmail,
  "reset-password": renderResetPassword,
  "password-changed": renderPasswordChanged,
  "verification-approved": renderVerificationApproved,
  "verification-rejected": renderVerificationRejected,
  "verification-need-more-docs": renderVerificationNeedMoreDocs,
  "registration-confirmed": renderRegistrationConfirmed,
  "registration-submitted": renderRegistrationSubmitted,
  "registration-accepted": renderRegistrationAccepted,
  "registration-rejected": renderRegistrationRejected,
  "registration-cancelled": renderRegistrationCancelled,
  "event-cancelled": renderEventCancelled,
};

/**
 * Merender template email transaksional. Template yang belum diimplementasikan
 * melempar galat agar tidak diam-diam mengirim email kosong.
 */
export function renderEmail(
  name: EmailTemplateName,
  data: EmailTemplateData,
): EmailRenderResult {
  const renderer = RENDERERS[name];
  if (!renderer) {
    throw new Error(`Template email belum diimplementasikan: ${name}`);
  }
  return renderer(data);
}
