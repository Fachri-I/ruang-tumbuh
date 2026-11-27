import { describe, expect, it } from "vitest";
import { escapeHtml, renderEmail } from "../index.js";

const BASE = {
  webUrl: "https://ruangtumbuh.id/",
  fullName: "Nabila Rahma",
};

describe("renderEmail", () => {
  it("menyusun tautan verifikasi dan masa berlaku 24 jam", () => {
    const result = renderEmail("verify-email", {
      ...BASE,
      token: "abc_def-123",
    });

    expect(result.subject).toContain("Verifikasi");
    expect(result.html).toContain(
      "https://ruangtumbuh.id/verify-email?token=abc_def-123",
    );
    expect(result.text).toContain(
      "https://ruangtumbuh.id/verify-email?token=abc_def-123",
    );
    expect(result.text).toContain("24 jam");
  });

  it("menyusun tautan reset kata sandi dan masa berlaku 1 jam", () => {
    const result = renderEmail("reset-password", {
      ...BASE,
      token: "reset-token",
    });

    expect(result.html).toContain(
      "https://ruangtumbuh.id/reset-password?token=reset-token",
    );
    expect(result.text).toContain("1 jam");
  });

  it("email perubahan kata sandi tidak memuat token atau tautan token", () => {
    const result = renderEmail("password-changed", BASE);

    expect(result.subject).toContain("diubah");
    expect(result.html).not.toContain("token=");
    expect(result.text).not.toContain("token=");
  });

  it("meng-escape nama akun agar tidak menjadi HTML", () => {
    const result = renderEmail("verify-email", {
      ...BASE,
      fullName: '<script>alert("x")</script>',
      token: "t",
    });

    expect(result.html).not.toContain("<script>");
    expect(result.html).toContain("&lt;script&gt;");
  });

  it("email verifikasi disetujui mengarah ke dasbor penyelenggara", () => {
    const result = renderEmail("verification-approved", BASE);

    expect(result.subject).toContain("disetujui");
    expect(result.html).toContain(
      "https://ruangtumbuh.id/organizer/dashboard",
    );
    expect(result.text).toContain("dasbor penyelenggara");
  });

  it("email verifikasi ditolak memuat catatan admin yang di-escape", () => {
    const result = renderEmail("verification-rejected", {
      ...BASE,
      adminNotes: '<b>Dokumen</b> tidak terbaca.',
    });

    expect(result.subject).toContain("ditolak");
    expect(result.text).toContain("Catatan admin:");
    expect(result.text).toContain("<b>Dokumen</b> tidak terbaca.");
    expect(result.html).toContain(
      "&lt;b&gt;Dokumen&lt;/b&gt; tidak terbaca.",
    );
    expect(result.html).toContain(
      "https://ruangtumbuh.id/organizer/verification",
    );
  });

  it("email perlu dokumen tambahan memuat catatan dan tautan verifikasi", () => {
    const result = renderEmail("verification-need-more-docs", {
      ...BASE,
      adminNotes: "Mohon unggah SK kepengurusan tahun 2026.",
    });

    expect(result.subject).toContain("dilengkapi");
    expect(result.text).toContain("Mohon unggah SK kepengurusan tahun 2026.");
    expect(result.html).toContain(
      "https://ruangtumbuh.id/organizer/verification",
    );
  });

  it("menolak email verifikasi ditolak/perlu dokumen tanpa catatan admin", () => {
    expect(() =>
      renderEmail("verification-rejected", BASE),
    ).toThrow(/Catatan admin/);
    expect(() =>
      renderEmail("verification-need-more-docs", { ...BASE, adminNotes: "  " }),
    ).toThrow(/Catatan admin/);
  });

  it("email pendaftaran berhasil memuat ringkasan acara dan tautan tiket", () => {
    const result = renderEmail("registration-confirmed", {
      ...BASE,
      eventTitle: "Seminar Karier",
      eventDate: "2026-11-15T03:00:00.000Z",
      eventLocation: "Aula Kampus 3",
      registrationUrl:
        "https://ruangtumbuh.id/student/registrations/abc",
    });

    expect(result.subject).toContain("Seminar Karier");
    expect(result.html).toContain("Seminar Karier");
    expect(result.html).toContain("Aula Kampus 3");
    expect(result.html).toContain(
      "https://ruangtumbuh.id/student/registrations/abc",
    );
    expect(result.text).toContain("15 November 2026");
    expect(result.text).toContain("10.00 WIB");
  });

  it("email pendaftaran seleksi menyebut menunggu seleksi", () => {
    const result = renderEmail("registration-submitted", {
      ...BASE,
      eventTitle: "Kepanitiaan",
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
    });

    expect(result.text).toContain("menunggu seleksi");
    expect(result.html).not.toContain("tiket dengan QR");
  });

  it("email pembatalan menyebut pembatalan dan tautan riwayat", () => {
    const result = renderEmail("registration-cancelled", {
      ...BASE,
      eventTitle: "Workshop",
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
    });

    expect(result.subject).toContain("dibatalkan");
    expect(result.text).toContain("telah dibatalkan");
    expect(result.text).toContain(
      "https://ruangtumbuh.id/student/registrations/abc",
    );
  });

  it("email pembatalan acara memuat alasan yang di-escape dan tautan riwayat", () => {
    const result = renderEmail("event-cancelled", {
      ...BASE,
      eventTitle: "Seminar Karier",
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
      cancellationReason: "<b>Pembicara</b> berhalangan hadir.",
    });

    expect(result.subject).toContain("Seminar Karier");
    expect(result.subject).toContain("dibatalkan");
    expect(result.text).toContain("Alasan pembatalan:");
    expect(result.text).toContain("<b>Pembicara</b> berhalangan hadir.");
    expect(result.html).toContain(
      "&lt;b&gt;Pembicara&lt;/b&gt; berhalangan hadir.",
    );
    expect(result.html).not.toContain("<b>Pembicara</b>");
    expect(result.html).toContain(
      "https://ruangtumbuh.id/student/registrations/abc",
    );
  });

  it("email pembatalan acara tanpa alasan tidak menampilkan bagian alasan", () => {
    const result = renderEmail("event-cancelled", {
      ...BASE,
      eventTitle: "Seminar Karier",
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
      cancellationReason: "   ",
    });

    expect(result.text).not.toContain("Alasan pembatalan:");
    expect(result.html).not.toContain("Alasan pembatalan:");
  });

  it("email penerimaan menyebut diterima dan tautan tiket", () => {
    const result = renderEmail("registration-accepted", {
      ...BASE,
      eventTitle: "Seminar Karier",
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
    });

    expect(result.subject).toContain("diterima");
    expect(result.text).toContain("menerima pendaftaranmu");
    expect(result.text).toContain("tiket");
    expect(result.html).toContain(
      "https://ruangtumbuh.id/student/registrations/abc",
    );
  });

  it("email penolakan memuat catatan penyelenggara yang di-escape", () => {
    const result = renderEmail("registration-rejected", {
      ...BASE,
      eventTitle: "Kepanitiaan",
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
      decisionNote: '<b>Kuota</b> prioritas.',
    });

    expect(result.subject).toContain("Hasil seleksi");
    expect(result.text).toContain("Catatan penyelenggara:");
    expect(result.text).toContain("<b>Kuota</b> prioritas.");
    expect(result.html).toContain("&lt;b&gt;Kuota&lt;/b&gt; prioritas.");
    expect(result.html).not.toContain("<b>Kuota</b>");
  });

  it("email penolakan tanpa catatan tidak menampilkan bagian catatan", () => {
    const result = renderEmail("registration-rejected", {
      ...BASE,
      eventTitle: "Kepanitiaan",
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
      decisionNote: "   ",
    });

    expect(result.text).not.toContain("Catatan penyelenggara:");
    expect(result.html).not.toContain("Catatan penyelenggara:");
  });

  it("meng-escape judul acara pada email pendaftaran", () => {
    const result = renderEmail("registration-confirmed", {
      ...BASE,
      eventTitle: '<script>alert("x")</script>',
      registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
    });

    expect(result.html).not.toContain("<script>");
    expect(result.html).toContain("&lt;script&gt;");
  });

  it("menolak email pendaftaran tanpa judul acara", () => {
    expect(() =>
      renderEmail("registration-confirmed", {
        ...BASE,
        registrationUrl: "https://ruangtumbuh.id/student/registrations/abc",
      }),
    ).toThrow(/Judul acara/);
  });

  it("menolak token kosong pada template bertautan", () => {
    expect(() => renderEmail("verify-email", BASE)).toThrow(/Token wajib/);
  });
});

describe("escapeHtml", () => {
  it("meng-escape lima karakter berbahaya", () => {
    expect(escapeHtml(`&<>"'`)).toBe("&amp;&lt;&gt;&quot;&#39;");
  });
});
