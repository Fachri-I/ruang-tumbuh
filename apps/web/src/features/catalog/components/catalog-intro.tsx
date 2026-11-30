/**
 * Kepala halaman P-01. Dirender Server Component agar teks utama sudah ada
 * pada HTML statis (FCP) dan tidak bergantung pada sesi.
 */
export function CatalogIntro() {
  return (
    <section className="flex flex-col items-center text-center">
      <p className="text-label font-bold tracking-wider text-primary-ink uppercase">
        Katalog kegiatan
      </p>
      <h1 className="mt-[var(--space-2)] text-h1 font-bold tracking-tight text-text">
        Temukan kegiatan kampus
      </h1>
      <p className="mt-[var(--space-2)] max-w-2xl text-body leading-relaxed text-text-muted mx-auto">
        Lihat kegiatan terbaru dari organisasi kampus dan daftar dalam beberapa
        klik.
      </p>
    </section>
  );
}
