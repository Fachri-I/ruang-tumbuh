import type { Metadata } from "next";
import Link from "next/link";

/**
 * P-?? Kebijakan Privasi (D-26): halaman statis tanpa endpoint.
 * Ditulis dengan token UIUX dan microcopy Bahasa Indonesia.
 */
export const metadata: Metadata = {
  title: "Kebijakan Privasi",
  description:
    "Kebijakan Privasi Ruang Tumbuh mengatur pengumpulan, penggunaan, dan perlindungan data pribadi Anda sesuai UU PDP.",
  robots: { index: true, follow: true },
};

const EFFECTIVE_DATE = "5 November 2026";
const LAST_UPDATED = "5 November 2026";

export default function PrivacyPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-[var(--space-3)] focus:left-[var(--space-3)] focus:z-60 focus:rounded-[var(--radius-lg)] focus:bg-primary focus:px-[var(--space-4)] focus:py-[var(--space-2)] focus:text-body focus:font-semibold focus:text-on-primary"
      >
        Lewati ke konten utama
      </a>

      <header className="fixed inset-x-0 top-0 z-50 h-16 border-b border-border bg-surface shadow-sm">
        <div className="mx-auto flex h-full w-full max-w-[var(--content-max)] items-center justify-between px-[var(--gutter)]">
          <Link
            href="/"
            aria-label="Ruang Tumbuh - beranda"
            className="flex items-center gap-[var(--space-3)] rounded-[var(--radius-lg)] select-none"
          >
            <span
              aria-hidden="true"
              className="flex size-8 items-center justify-center rounded-lg bg-primary text-body font-extrabold text-on-primary shadow-sm"
            >
              R
            </span>
            <span className="text-h4 font-bold tracking-tight text-text">
              Ruang Tumbuh
            </span>
          </Link>
        </div>
      </header>

      <main id="main" className="flex-1 pt-16">
        <article className="mx-auto max-w-3xl px-[var(--gutter)] py-[var(--space-12)]">
          <header className="mb-[var(--space-8)]">
            <h1 className="text-h1 font-bold text-text mb-[var(--space-4)]">
              Kebijakan Privasi
            </h1>
            <p className="text-body text-text-muted">
              Berlaku sejak <time dateTime={EFFECTIVE_DATE}>{EFFECTIVE_DATE}</time>
              {LAST_UPDATED !== EFFECTIVE_DATE && (
                <>
                  , diperbarui
                  <time dateTime={LAST_UPDATED}>{LAST_UPDATED}</time>
                </>
              )}
            </p>
          </header>

          <nav className="mb-[var(--space-8)] p-[var(--space-4)] bg-canvas rounded-[var(--radius-lg)] border border-border" aria-label="Daftar isi">
            <h2 className="text-h4 font-semibold text-text mb-[var(--space-3)]">Daftar isi</h2>
            <ul className="space-y-[var(--space-2)] text-small">
              <li><a href="#pengendali" className="text-primary-ink hover:underline">1. Pengendali data</a></li>
              <li><a href="#data-yang-dikumpulkan" className="text-primary-ink hover:underline">2. Data yang kami kumpulkan</a></li>
              <li><a href="#tujuan-penggunaan" className="text-primary-ink hover:underline">3. Tujuan penggunaan data</a></li>
              <li><a href="#dasar-hukum" className="text-primary-ink hover:underline">4. Dasar hukum pemrosesan</a></li>
              <li><a href="#pembagian-data" className="text-primary-ink hover:underline">5. Pembagian data dengan pihak ketiga</a></li>
              <li><a href="#retensi" className="text-primary-ink hover:underline">6. Retensi dan penghapusan data</a></li>
              <li><a href="#hak-subjek" className="text-primary-ink hover:underline">7. Hak Anda sebagai subjek data</a></li>
              <li><a href="#keamanan" className="text-primary-ink hover:underline">8. Keamanan data</a></li>
              <li><a href="#cookie" className="text-primary-ink hover:underline">9. Cookie dan teknologi serupa</a></li>
              <li><a href="#perubahan" className="text-primary-ink hover:underline">10. Perubahan kebijakan ini</a></li>
              <li><a href="#kontak" className="text-primary-ink hover:underline">11. Hubungi kami</a></li>
            </ul>
          </nav>

          <section id="pengendali" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">1. Pengendali data</h2>
            <p className="text-body text-text-muted leading-relaxed">
              Ruang Tumbuh (selanjutnya disebut "kami", "kita", atau "platform") adalah pengendali data pribadi yang Anda berikan saat menggunakan platform ini. Kami berkomitmen melindungi privasi Anda sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Perlindungan Data Pribadi (UU PDP) serta peraturan terkait.
            </p>
            <p className="text-body text-text-muted leading-relaxed mt-[var(--space-3)]">
              Pertanyaan seputar privasi dapat dikirim ke: <a href="mailto:privasi@ruangtumbuh.id" className="text-primary-ink hover:underline">privasi@ruangtumbuh.id</a>.
            </p>
          </section>

          <section id="data-yang-dikumpulkan" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">2. Data yang kami kumpulkan</h2>
            <p className="text-body text-text-muted leading-relaxed mb-[var(--space-3)]">
              Kami mengumpulkan data yang Anda berikan secara langsung serta data yang dihasilkan secara otomatis saat Anda menggunakan platform:
            </p>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li><strong>Data akun:</strong> nama lengkap, alamat email, kata sandi (ter-hash), peran (mahasiswa/penyelenggara/admin). Bagi mahasiswa: NIM (opsional).</li>
              <li><strong>Data verifikasi penyelenggara:</strong> nama organisasi, email institusi, dokumen legalitas (AKTA, SK Rektor, dll.) — hanya untuk penyelenggara yang mendaftar.</li>
              <li><strong>Data acara:</strong> judul, deskripsi, kategori, jadwal, lokasi, kuota, poster, formulir pendaftaran dinamis, dan jawaban pendaftar.</li>
              <li><strong>Data pendaftaran:</strong> status pendaftaran, jawaban formulir, tiket (kode QR), catatan seleksi.</li>
              <li><strong>Data teknis:</strong> alamat IP, tipe peramban, sistem operasi, halaman rujuk, waktu akses, dan log keamanan (S-36).</li>
            </ul>
          </section>

          <section id="tujuan-penggunaan" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">3. Tujuan penggunaan data</h2>
            <p className="text-body text-text-muted leading-relaxed mb-[var(--space-3)]">
              Data diproses untuk tujuan berikut:
            </p>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li>Menyediakan dan mengoperasikan platform (autentikasi, otorisasi, manajemen acara, pendaftaran, tiket).</li>
              <li>Memverifikasi legalitas penyelenggara (F-06) sebelum mereka menerbitkan acara.</li>
              <li>Mengirim notifikasi transaksional: verifikasi email, pengingat acaranya, pembaruan status pendaftaran, e-ticket.</li>
              <li>Analitik platform (P-17): statistik pendaftaran harian, agregat per kategori, tanpa mengidentifikasi individu.</li>
              <li>Kepatuhan hukum: pencatatan log akses, retensi dokumen verifikasi (D-21), dan pemenuhan hak subjek data (D-26).</li>
              <li>Pencegahan penyalahgunaan: deteksi brute-force, pembatasan laju (rate limit), pemantauan aktivitas mencurigakan.</li>
            </ul>
          </section>

          <section id="dasar-hukum" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">4. Dasar hukum pemrosesan</h2>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li><strong>Kesepakatan (Pasal 20 ayat 1 UU PDP):</strong> pendaftaran akun, pengisian formulir acara, pengunggahan dokumen verifikasi.</li>
              <li><strong>Kepentingan sah (Pasal 20 ayat 1 UU PDP):</strong> analitik anonim, keamanan, pencegahan penipuan.</li>
              <li><strong>Kewajiban hukum (Pasal 20 ayat 1 UU PDP):</strong> retensi dokumen verifikasi, log keamanan.</li>
              <li><strong>Kepentingan vital (Pasal 20 ayat 1 UU PDP):</strong> perlindungan kehidupan pengguna dalam situasi darurat (jarang terjadi).</li>
            </ul>
          </section>

          <section id="pembagian-data" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">5. Pembagian data dengan pihak ketiga</h2>
            <p className="text-body text-text-muted leading-relaxed mb-[var(--space-3)]">
              Kami <strong>tidak menjual data pribadi</strong>. Data hanya dibagikan dalam kasus berikut:
            </p>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li><strong>Penyelenggara acara:</strong> nama, email, NIM (jika diisi), dan jawaban formulir pendaftar <strong>hanya untuk acara yang mereka kelola</strong>.</li>
              <li><strong>Super Admin:</strong> data verifikasi penyelenggara untuk keperluan tinjauan (P-15/P-16).</li>
              <li><strong>Penyedia layanan teknis:</strong> hosting (PostgreSQL, Redis, S3/MinIO), email transaksional (Mailpit/SMTP), CDN — semua memproses data atas nama kami dengan perjanjian pemrosesan data (DPA).</li>
              <li><strong>Otoritas hukum:</strong> apabila diwajibkan oleh pengadilan, regulator, atau proses hukum lain.</li>
            </ul>
          </section>

          <section id="retensi" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">6. Retensi dan penghapusan data</h2>
            <p className="text-body text-text-muted leading-relaxed mb-[var(--space-3)]">
              Kami menyimpan data hanya selama diperlukan untuk tujuan yang disebutkan di atas, sesuai kebijakan retensi (D-21, D-22):
            </p>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li><strong>Akun aktif:</strong> disimpan selama akun ada. Penghapusan akun (A-10, A-23) memicu penghapusan lunak — data dianonimisasi dalam 30 hari, kecuali yang wajib disimpan hukum.</li>
              <li><strong>Dokumen verifikasi penyelenggara:</strong> <code>REJECTED</code> 90 hari, <code>APPROVED</code> 12 bulan, organisasi terhapus 30 hari. Objek dihapus, baris tetap dengan <code>purged_at</code>.</li>
              <li><strong>Jawaban formulir dinamis:</strong> dikosongkan 365 hari setelah <code>event_date</code> (D-22).</li>
              <li><strong>Log keamanan & akses:</strong> 12 bulan (S-36).</li>
              <li><strong>Email transaksional:</strong> log pengiriman 90 hari.</li>
            </ul>
          </section>

          <section id="hak-subjek" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">7. Hak Anda sebagai subjek data (Pasal 5&ndash;14 UU PDP)</h2>
            <p className="text-body text-text-muted leading-relaxed mb-[var(--space-3)]">
              Anda berhak:
            </p>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li>Mengakses dan memperoleh salinan data pribadi Anda.</li>
              <li>Memperbaiki data yang tidak akurat atau tidak lengkap.</li>
              <li>Menghapus data (hak dilupakan) dengan pengecualian kewajiban retensi hukum.</li>
              <li>Membatasi pemrosesan data.</li>
              <li>Keberatan terhadap pemrosesan berbasis kepentingan sah.</li>
              <li>Portabilitas data dalam format terstruktur.</li>
              <li>Menarik kesepakatan kapan saja (tanpa memengaruhi keabsahan pemrosesan sebelumnya).</li>
            </ul>
            <p className="text-body text-text-muted leading-relaxed mt-[var(--space-3)]">
              Ajukan permintaan ke <a href="mailto:privasi@ruangtumbuh.id" className="text-primary-ink hover:underline">privasi@ruangtumbuh.id</a>. Kami akan menjawab dalam jangka waktu wajar sesuai UU PDP.
            </p>
          </section>

          <section id="keamanan" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">8. Keamanan data</h2>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li>Enkripsi transit (TLS 1.2+) dan istirahat (AES-256 pada database dan penyimpanan objek).</li>
              <li>Kata sandi di-hash dengan Argon2id (F-05).</li>
              <li>Token JWT di cookie <code>HttpOnly</code>, <code>Secure</code>, <code>SameSite=Lax</code> dengan dua rahasia terpisah (S-31, S-35).</li>
              <li>Pembatasan laju (rate limit) pada endpoint autentikasi dan sensitif.</li>
              <li>Header keamanan: CSP Report-Only, HSTS, <code>X-Frame-Options: DENY</code>, <code>Referrer-Policy</code>, <code>Permissions-Policy</code>.</li>
              <li>Presigned URL untuk unggah berkas dengan validasi tipe, ukuran, dan <code>magic bytes</code>.</li>
              <li>Sanitasi Markdown (XSS prevention) pada deskripsi acara.</li>
              <li>Pemantauan keamanan (S-36) dan rencana respons insiden.</li>
            </ul>
          </section>

          <section id="cookie" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">9. Cookie dan teknologi serupa</h2>
            <p className="text-body text-text-muted leading-relaxed mb-[var(--space-3)]">
              Platform menggunakan cookie berikut:
            </p>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li><code>rt_session</code> (host publik): sesi autentikasi mahasiswa/penyelenggara, masa berlaku 24 jam.</li>
              <li><code>rt_admin</code> (host admin): sesi Super Admin, masa berlaku 24 jam.</li>
              <li>Kedua cookie bersifat <code>HttpOnly</code>, <code>Secure</code>, <code>SameSite=Lax</code> dan tidak dapat diakses JavaScript.</li>
            </ul>
            <p className="text-body text-text-muted leading-relaxed mt-[var(--space-3)]">
              Tidak ada cookie pemasaran, analitik pihak ketiga, atau pelacaran lintas situs.
            </p>
          </section>

          <section id="perubahan" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">10. Perubahan kebijakan ini</h2>
            <p className="text-body text-text-muted leading-relaxed">
              Kami dapat memperbarui kebijakan ini sewaktu-waktu. Perubahan material akan diumumkan melalui platform dan/atau email setidaknya 30 hari sebelum berlaku. Terakhir diperbarui: <time dateTime={LAST_UPDATED}>{LAST_UPDATED}</time>.
            </p>
          </section>

          <section id="kontak" className="mb-[var(--space-10)]">
            <h2 className="text-h3 font-bold text-text mb-[var(--space-3)]">11. Hubungi kami</h2>
            <p className="text-body text-text-muted leading-relaxed">
              Pertanyaan, keluhan, atau permintaan hak subjek data:
            </p>
            <ul className="list-disc list-inside space-y-[var(--space-2)] text-body text-text-muted leading-relaxed">
              <li>Email: <a href="mailto:privasi@ruangtumbuh.id" className="text-primary-ink hover:underline">privasi@ruangtumbuh.id</a></li>
              <li>Subjek email: "Permintaan Privasi &ndash; [Nama Lengkap / Email Akun]"</li>
            </ul>
          </section>
        </article>
      </main>

      <footer className="mt-auto border-t border-border bg-surface">
        <div className="mx-auto flex w-full max-w-[var(--content-max)] flex-col items-center justify-between gap-[var(--space-4)] px-[var(--gutter)] py-[var(--space-8)] md:flex-row">
          <div className="flex items-center gap-[var(--space-3)]">
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-lg bg-primary text-small font-bold text-on-primary shadow-sm"
            >
              R
            </span>
            <span className="text-body font-bold text-text">Ruang Tumbuh</span>
          </div>
          <p className="text-small text-text-muted">
            © {new Date().getFullYear()} Ruang Tumbuh. Platform kegiatan kampus terpadu.
          </p>
        </div>
      </footer>
    </div>
  );
}