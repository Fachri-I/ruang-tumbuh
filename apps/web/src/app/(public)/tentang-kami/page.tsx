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
        {/* Hero / Header Section dengan animasi fade halus */}
        <header className="flex flex-col items-center text-center max-w-3xl mx-auto animate-hero-fade">
          <span className="text-xs uppercase tracking-wider text-primary-ink font-bold mb-2">
            Tentang Ruang Tumbuh
          </span>
          <h1 className="font-h1 text-h1 text-text font-bold mb-4 tracking-tight">
            Mendorong kolaborasi dan pertumbuhan mahasiswa kampus
          </h1>
          <p className="font-body text-body text-text-muted leading-relaxed max-w-2xl">
            Ruang Tumbuh adalah platform terintegrasi yang menghubungkan mahasiswa dengan beragam kegiatan pengembangan diri, seminar keilmuan, workshop keterampilan, dan kepanitiaan organisasi secara transparan dan mudah diakses.
          </p>
        </header>

        {/* Tiga Pilar Nilai Utama */}
        <section className="flex flex-col gap-10 mt-16 md:mt-20">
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

          {/* Grid 3 Pilar dengan staggered entrance & hover lift */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Pilar 1 */}
            <article
              className="animate-card-enter group bg-surface border border-border rounded-2xl p-8 shadow-sm hover:border-border-strong hover:shadow-md hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between cursor-pointer"
              style={{ "--stagger": 0 } as React.CSSProperties}
            >
              <div>
                <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-[#DBEAFE] transition-all duration-300 ease-out shadow-xs">
                  <span className="material-symbols-outlined text-primary-ink text-[24px]">explore</span>
                </div>
                <h3 className="font-h4 text-h4 text-text font-bold mb-2 group-hover:text-primary-ink transition-colors">
                  Akses Terbuka
                </h3>
                <p className="font-body text-body text-text-muted leading-relaxed">
                  Memudahkan mahasiswa menemukan agenda kegiatan terverifikasi tanpa hambatan informasi antar fakultas.
                </p>
              </div>
              <div className="mt-10 pt-4 border-t border-border flex items-center gap-2 text-primary-ink font-label text-label font-semibold">
                <span>Inklusivitas Kampus</span>
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1.5 transition-transform duration-200">arrow_forward</span>
              </div>
            </article>

            {/* Pilar 2 */}
            <article
              className="animate-card-enter group bg-surface border border-border rounded-2xl p-8 shadow-sm hover:border-border-strong hover:shadow-md hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between cursor-pointer"
              style={{ "--stagger": 1 } as React.CSSProperties}
            >
              <div>
                <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-[#DBEAFE] transition-all duration-300 ease-out shadow-xs">
                  <span className="material-symbols-outlined text-primary-ink text-[24px]">verified_user</span>
                </div>
                <h3 className="font-h4 text-h4 text-text font-bold mb-2 group-hover:text-primary-ink transition-colors">
                  Penyelenggara Terverifikasi
                </h3>
                <p className="font-body text-body text-text-muted leading-relaxed">
                  Seluruh organisasi dan kepanitiaan melewati proses kurasi untuk memastikan keaslian kegiatan.
                </p>
              </div>
              <div className="mt-10 pt-4 border-t border-border flex items-center gap-2 text-primary-ink font-label text-label font-semibold">
                <span>Standar Validasi Ketat</span>
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1.5 transition-transform duration-200">arrow_forward</span>
              </div>
            </article>

            {/* Pilar 3 */}
            <article
              className="animate-card-enter group bg-surface border border-border rounded-2xl p-8 shadow-sm hover:border-border-strong hover:shadow-md hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between cursor-pointer"
              style={{ "--stagger": 2 } as React.CSSProperties}
            >
              <div>
                <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-[#DBEAFE] transition-all duration-300 ease-out shadow-xs">
                  <span className="material-symbols-outlined text-primary-ink text-[24px]">confirmation_number</span>
                </div>
                <h3 className="font-h4 text-h4 text-text font-bold mb-2 group-hover:text-primary-ink transition-colors">
                  Registrasi Cepat & E-ticket
                </h3>
                <p className="font-body text-body text-text-muted leading-relaxed">
                  Pendaftaran satu klik, kuota transparan terisi waktu-nyata, dan tiket digital resmi berbasis kode unik.
                </p>
              </div>
              <div className="mt-10 pt-4 border-t border-border flex items-center gap-2 text-primary-ink font-label text-label font-semibold">
                <span>Otomasi Tanpa Kertas</span>
                <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1.5 transition-transform duration-200">arrow_forward</span>
              </div>
            </article>
          </div>
        </section>

        {/* Peran Platform / Dua Sisi Kolaborasi */}
        <section className="flex flex-col gap-10 mt-16 md:mt-20">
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
            <div
              className="animate-card-enter group bg-surface border border-border rounded-2xl p-8 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
              style={{ "--stagger": 3 } as React.CSSProperties}
            >
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-primary-container group-hover:h-2 transition-all duration-300" />
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-11 h-11 rounded-xl bg-cat-seminar-bg flex items-center justify-center text-cat-seminar-ink group-hover:scale-105 transition-transform duration-300">
                    <span className="material-symbols-outlined text-[24px]">school</span>
                  </div>
                  <div>
                    <h3 className="font-h3 text-h3 text-text font-bold">Untuk Mahasiswa</h3>
                    <span className="font-small text-small text-text-muted">Akselerasi portofolio & jejaring</span>
                  </div>
                </div>
                <p className="font-body text-body text-text-muted mb-8 leading-relaxed">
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
              <div className="mt-12 pt-6 border-t border-border flex items-center justify-between">
                <span className="font-small text-small text-text-muted">Fitur akun gratis selamanya</span>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 font-body text-body font-semibold text-primary-ink group-hover:underline"
                >
                  <span>Cari Kegiatan Sekarang</span>
                  <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform duration-200">chevron_right</span>
                </Link>
              </div>
            </div>

            {/* Kolom 2: Untuk Penyelenggara Acara */}
            <div
              className="animate-card-enter group bg-surface border border-border rounded-2xl p-8 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
              style={{ "--stagger": 4 } as React.CSSProperties}
            >
              <div className="absolute top-0 left-0 right-0 h-1.5 bg-cat-kepanitiaan-from group-hover:h-2 transition-all duration-300" />
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="w-11 h-11 rounded-xl bg-cat-kepanitiaan-bg flex items-center justify-center text-cat-kepanitiaan-ink group-hover:scale-105 transition-transform duration-300">
                    <span className="material-symbols-outlined text-[24px]">groups</span>
                  </div>
                  <div>
                    <h3 className="font-h3 text-h3 text-text font-bold">Untuk Penyelenggara Acara</h3>
                    <span className="font-small text-small text-text-muted">Manajemen kepanitiaan terpusat</span>
                  </div>
                </div>
                <p className="font-body text-body text-text-muted mb-8 leading-relaxed">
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
              <div className="mt-12 pt-6 border-t border-border flex items-center justify-between">
                <span className="font-small text-small text-text-muted">Dashboard analitik panitia</span>
                <Link
                  href="/"
                  className="inline-flex items-center gap-1 font-body text-body font-semibold text-primary-ink group-hover:underline"
                >
                  <span>Panduan Panitia</span>
                  <span className="material-symbols-outlined text-[16px] group-hover:translate-x-1 transition-transform duration-200">chevron_right</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Call to Action Banner */}
        <section
          className="animate-card-enter group bg-gradient-to-br from-primary-soft to-surface border border-info-border rounded-2xl p-8 md:p-12 text-center relative overflow-hidden shadow-sm hover:shadow-md transition-all duration-300 mt-16 md:mt-20"
          style={{ "--stagger": 5 } as React.CSSProperties}
        >
          <div className="max-w-2xl mx-auto flex flex-col items-center relative z-10">
            <div className="w-14 h-14 rounded-full bg-surface border border-info-border flex items-center justify-center mb-6 shadow-xs group-hover:scale-110 group-hover:rotate-6 transition-all duration-300 ease-out">
              <span className="material-symbols-outlined text-primary-ink text-[28px]">rocket_launch</span>
            </div>
            <h2 className="font-h2 text-h2 text-text font-bold mb-2">
              Siap mengembangkan potensimu di kampus?
            </h2>
            <p className="font-body text-body text-text-muted mb-8 max-w-lg">
              Temukan kegiatan yang sesuai dengan minat dan target kariermu sekarang.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full sm:w-auto">
              <Link
                href="/"
                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-8 rounded-xl bg-primary-container text-on-primary font-body text-body font-semibold hover:bg-primary-hover shadow-sm active:scale-95 transition-all duration-200"
              >
                Jelajahi Katalog Acara
              </Link>
              <Link
                href="/signup"
                className="w-full sm:w-auto inline-flex items-center justify-center min-h-[44px] px-8 rounded-xl bg-surface text-text border border-border-strong font-body text-body font-semibold hover:bg-canvas shadow-xs active:scale-95 transition-all duration-200"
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
