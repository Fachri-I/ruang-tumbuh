import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Tentang Kami",
  description: "Mendorong kolaborasi dan pertumbuhan mahasiswa kampus melalui platform terintegrasi kegiatan pengembangan diri.",
};

export default function TentangKamiPage() {
  return (
    <main id="main" className="w-full max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 py-8 w-full">
      <div className="flex flex-col w-full">
        {/* Hero / Header Section */}
        <header className="flex flex-col items-center text-center max-w-3xl mx-auto">
          <h1 className="font-h1 text-h1 text-text font-bold mb-6 tracking-tight">
            Mendorong kolaborasi dan pertumbuhan mahasiswa kampus
          </h1>
          <p className="font-body text-body text-text-muted leading-relaxed max-w-2xl">
            Ruang Tumbuh adalah platform terintegrasi yang menghubungkan mahasiswa dengan beragam kegiatan pengembangan diri, seminar keilmuan, workshop keterampilan, dan kepanitiaan organisasi secara transparan dan mudah diakses.
          </p>
        </header>

        {/* Tiga Pilar Nilai Utama */}
        <section className="flex flex-col gap-10 mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
            <div>
              <span className="font-label text-label uppercase tracking-wider text-text-subtle font-bold">
                Fondasi Ekosistem
              </span>
              <h2 className="font-h2 text-h2 text-text font-bold mt-1">
                Tiga Pilar Nilai Utama
              </h2>
            </div>
            <p className="font-body text-body text-text-muted max-w-md self-end md:self-center">
              Prinsip desain dan tata kelola kegiatan yang mengutamakan reliabilitas data serta kejelasan akses untuk semua sivitas.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Pilar 1 */}
            <article className="bg-surface border border-border rounded-[16px] p-8 shadow-sm hover:border-border-strong hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center mb-6">
                  <span className="material-symbols-outlined text-primary-ink text-[24px]">explore</span>
                </div>
                <h3 className="font-h4 text-h4 text-text font-bold mb-2">Akses Terbuka</h3>
                <p className="font-body text-body text-text-muted leading-relaxed">
                  Memudahkan mahasiswa menemukan agenda kegiatan terverifikasi tanpa hambatan informasi antar fakultas.
                </p>
              </div>
              <div className="mt-10 pt-4 border-t border-border flex items-center gap-2 text-primary-ink font-label text-label font-semibold">
                <span>Inklusivitas Kampus</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </div>
            </article>

            {/* Pilar 2 */}
            <article className="bg-surface border border-border rounded-[16px] p-8 shadow-sm hover:border-border-strong hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center mb-6">
                  <span className="material-symbols-outlined text-primary-ink text-[24px]">verified_user</span>
                </div>
                <h3 className="font-h4 text-h4 text-text font-bold mb-2">Penyelenggara Terverifikasi</h3>
                <p className="font-body text-body text-text-muted leading-relaxed">
                  Seluruh organisasi dan kepanitiaan melewati proses kurasi untuk memastikan keaslian kegiatan.
                </p>
              </div>
              <div className="mt-10 pt-4 border-t border-border flex items-center gap-2 text-primary-ink font-label text-label font-semibold">
                <span>Standar Validasi Ketat</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </div>
            </article>

            {/* Pilar 3 */}
            <article className="bg-surface border border-border rounded-[16px] p-8 shadow-sm hover:border-border-strong hover:shadow-md transition-all flex flex-col justify-between">
              <div>
                <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center mb-6">
                  <span className="material-symbols-outlined text-primary-ink text-[24px]">confirmation_number</span>
                </div>
                <h3 className="font-h4 text-h4 text-text font-bold mb-2">Registrasi Cepat & E-ticket</h3>
                <p className="font-body text-body text-text-muted leading-relaxed">
                  Pendaftaran satu klik, kuota transparan terisi waktu-nyata, dan tiket digital resmi berbasis kode unik.
                </p>
              </div>
              <div className="mt-10 pt-4 border-t border-border flex items-center gap-2 text-primary-ink font-label text-label font-semibold">
                <span>Otomasi Tanpa Kertas</span>
                <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
              </div>
            </article>
          </div>
        </section>

        {/* Peran Platform / Untuk Siapa Ruang Tumbuh */}
        <section className="flex flex-col gap-10 mt-20">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-2">
            <div>
              <span className="font-label text-label uppercase tracking-wider text-text-subtle font-bold">
                Sasaran Ekosistem
              </span>
              <h2 className="font-h2 text-h2 text-text font-bold mt-1">
                Dua Sisi Kolaborasi yang Saling Memberdayakan
              </h2>
            </div>
            <p className="font-body text-body text-text-muted max-w-md self-end md:self-center">
              Prinsip desain dan tata kelola kegiatan yang mengutamakan reliabilitas data serta kejelasan akses untuk semua sivitas.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Kolom 1: Untuk Mahasiswa */}
            <div className="bg-surface border border-border rounded-xl p-8 shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-primary-container" />
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-cat-seminar-bg flex items-center justify-center text-cat-seminar-ink">
                    <span className="material-symbols-outlined text-[22px]">school</span>
                  </div>
                  <div>
                    <h3 className="font-h3 text-h3 text-text font-bold">Untuk Mahasiswa</h3>
                    <span className="font-small text-small text-text-muted">Akselerasi portofolio & jejaring</span>
                  </div>
                </div>
                <p className="font-body text-body text-text-muted mb-8">
                  Fokus pada pencapaian akademik dan non-akademik tanpa harus repot mencari info acara dari berbagai kanal chat yang tercecer.
                </p>
                <ul className="flex flex-col gap-4">
                  <li className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-full bg-success-bg border border-success-border flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-success-ink text-[14px]">check</span>
                    </div>
                    <span className="font-body text-body text-text">Eksplorasi seminar dan workshop bersertifikat</span>
                  </li>
                  <li className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-full bg-success-bg border border-success-border flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-success-ink text-[14px]">check</span>
                    </div>
                    <span className="font-body text-body text-text">Pantau status pendaftaran secara langsung</span>
                  </li>
                  <li className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-full bg-success-bg border border-success-border flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-success-ink text-[14px]">check</span>
                    </div>
                    <span className="font-body text-body text-text">Simpan dan bawa e-ticket praktis dari perangkat mobile</span>
                  </li>
                </ul>
              </div>
              <div className="mt-16 pt-6 border-t border-border flex items-center justify-between">
                <span className="font-small text-small text-text-muted">Fitur akun gratis selamanya</span>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 font-body text-body font-semibold text-primary-ink hover:underline"
                >
                  Cari Kegiatan Sekarang <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </Link>
              </div>
            </div>

            {/* Kolom 2: Untuk Penyelenggara Acara */}
            <div className="bg-surface border border-border rounded-xl p-8 shadow-sm flex flex-col justify-between relative overflow-hidden">
              <div className="absolute top-0 left-0 right-0 h-1 bg-cat-kepanitiaan-from" />
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-10 h-10 rounded-lg bg-cat-kepanitiaan-bg flex items-center justify-center text-cat-kepanitiaan-ink">
                    <span className="material-symbols-outlined text-[22px]">groups</span>
                  </div>
                  <div>
                    <h3 className="font-h3 text-h3 text-text font-bold">Untuk Penyelenggara Acara</h3>
                    <span className="font-small text-small text-text-muted">Manajemen kepanitiaan terpusat</span>
                  </div>
                </div>
                <p className="font-body text-body text-text-muted mb-8">
                  Hadirkan acara yang tertib, terpantau, dan profesional dengan sistem automasi pendaftaran serta presensi digital langsung di lapangan.
                </p>
                <ul className="flex flex-col gap-4">
                  <li className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-full bg-success-bg border border-success-border flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-success-ink text-[14px]">check</span>
                    </div>
                    <span className="font-body text-body text-text">Kelola kuota dan pendaftar dengan seleksi fleksibel</span>
                  </li>
                  <li className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-full bg-success-bg border border-success-border flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-success-ink text-[14px]">check</span>
                    </div>
                    <span className="font-body text-body text-text">Validasi kehadiran peserta cepat dengan kode tiket</span>
                  </li>
                  <li className="flex items-start gap-4">
                    <div className="w-5 h-5 rounded-full bg-success-bg border border-success-border flex items-center justify-center shrink-0 mt-0.5">
                      <span className="material-symbols-outlined text-success-ink text-[14px]">check</span>
                    </div>
                    <span className="font-body text-body text-text">Publikasi agenda ke ribuan mahasiswa lintas jurusan</span>
                  </li>
                </ul>
              </div>
              <div className="mt-16 pt-6 border-t border-border flex items-center justify-between">
                <span className="font-small text-small text-text-muted">Dashboard analitik panitia</span>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 font-body text-body font-semibold text-primary-ink hover:underline"
                >
                  Panduan Panitia <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Call to Action Banner */}
        <section className="bg-primary-soft border border-info-border rounded-xl p-8 md:p-12 text-center relative overflow-hidden shadow-sm mt-20">
          <div className="max-w-2xl mx-auto flex flex-col items-center">
            <div className="w-12 h-12 rounded-full bg-surface border border-info-border flex items-center justify-center mb-6 shadow-sm">
              <span className="material-symbols-outlined text-primary-ink text-[24px]">rocket_launch</span>
            </div>
            <h2 className="font-h2 text-h2 text-text font-bold mb-2">
              Siap mengembangkan potensimu di kampus?
            </h2>
            <p className="font-body text-body text-text-muted mb-8">
              Temukan kegiatan yang sesuai dengan minat dan target kariermu sekarang.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
              <Link
                href="/"
                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-8 rounded-lg bg-primary-container text-on-primary font-body text-body font-semibold hover:bg-primary-hover shadow-sm transition-colors"
              >
                Jelajahi Katalog Acara
              </Link>
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-8 rounded-lg bg-surface text-text border border-border-strong font-body text-body font-semibold hover:bg-canvas transition-colors"
              >
                Daftar Akun
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}