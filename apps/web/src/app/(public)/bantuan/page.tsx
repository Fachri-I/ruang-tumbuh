"use client";

import { useState } from "react";
import { ChevronDown, Mail } from "lucide-react";
import { PublicHeader } from "@/components/layout/public-header";

interface FAQItem {
  id: string;
  category: "tiket" | "akun" | "penyelenggara";
  question: string;
  answer: string;
}

const faqItems: FAQItem[] = [
  {
    id: "1",
    category: "tiket",
    question: "Bagaimana cara mendaftar kegiatan kampus di Ruang Tumbuh?",
    answer: "Pilih acara yang diminati dari menu Katalog Acara, buka halaman detail kegiatan, lalu klik tombol 'Daftar Sekarang'. Jika Anda belum masuk, Anda akan diarahkan untuk masuk terlebih dahulu. Setelah berhasil, pendaftaran Anda akan langsung tercatat pada menu 'Pendaftaran Saya'.",
  },
  {
    id: "2",
    category: "tiket",
    question: "Kapan e-ticket kegiatan saya diterbitkan?",
    answer: "Untuk kegiatan tanpa seleksi, e-ticket otomatis terbit segera setelah pendaftaran berhasil. Untuk kegiatan dengan tahapan seleksi panitia, tiket akan tersedia setelah status Anda diperbarui menjadi 'Diterima'.",
  },
  {
    id: "3",
    category: "tiket",
    question: "Apakah saya bisa membatalkan pendaftaran yang sudah diajukan?",
    answer: "Ya, Anda dapat membatalkan pendaftaran selama status kegiatan masih dalam tahap 'Menunggu' atau sebelum batas waktu yang ditentukan panitia melalui tombol 'Batalkan' di halaman Pendaftaran Saya.",
  },
  {
    id: "4",
    category: "tiket",
    question: "Bagaimana jika kuota kegiatan yang ingin saya ikuti sudah penuh?",
    answer: "Jika kuota tertera penuh, pendaftaran untuk acara tersebut otomatis ditutup oleh sistem. Pantau berkala jika ada peserta lain yang membatalkan pendaftaran atau jika panelia membuka kuota tambahan.",
  },
  {
    id: "5",
    category: "penyelenggara",
    question: "Bagaimana cara organisasi kampus mendaftar sebagai penyelenggara?",
    answer: "Organisasi atau BEM dapat memilih opsi pendaftaran penyelenggara dan melengkapi berkas verifikasi identitas organisasi. Tim verifikator admin kampus akan memeriksa permohonan dalam waktu 1-2 hari kerja.",
  },
  {
    id: "6",
    category: "akun",
    question: "Bagaimana jika lupa kata sandi akun Ruang Tumbuh saya?",
    answer: "Gunakan fitur 'Lupa Kata Sandi' pada menu Masuk. Tautan pengaturan ulang akan dikirimkan ke alamat surel institusi kampus atau email pribadi yang terdaftar pada akun Anda.",
  },
];

const categories = [
  { id: "all", label: "Semua Topik" },
  { id: "tiket", label: "Pendaftaran & Tiket" },
  { id: "akun", label: "Akun & Keamanan" },
  { id: "penyelenggara", label: "Penyelenggara Acara" },
] as const;

export default function BantuanPage() {
  const [activeCategory, setActiveCategory] = useState<typeof categories[number]["id"]>("all");
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set(["1"]));

  const filteredItems = faqItems.filter(
    (item) => activeCategory === "all" || item.category === activeCategory,
  );

  const toggleItem = (id: string) => {
    setExpandedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div className="flex min-h-[100dvh] flex-col bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-[var(--space-3)] focus:left-[var(--space-3)] focus:z-60 focus:rounded-[var(--radius-lg)] focus:bg-primary focus:px-[var(--space-4)] focus:py-[var(--space-2)] focus:text-body focus:font-semibold focus:text-on-primary"
      >
        Lewati ke konten utama
      </a>

      <PublicHeader />

      <div className="flex-1 pt-16">
        <main id="main" className="w-full max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 pt-4 pb-8 w-full">
          <div className="flex flex-col w-full">
            {/* Page Header */}
            <header className="flex flex-col items-center text-center max-w-2xl mx-auto mb-8">
              <h1 className="font-h1 text-h1 text-text tracking-tight mb-2">
                Pertanyaan yang Sering Diajukan (FAQ)
              </h1>
              <p className="font-body text-body text-text-muted leading-relaxed">
                Temukan jawaban cepat seputar pendaftaran acara, penggunaan tiket digital, dan akun Ruang Tumbuh.
              </p>
            </header>

            {/* Category Tabs */}
            <nav aria-label="Kategori Bantuan" className="w-full mb-16">
              <div className="flex items-center justify-start md:justify-center gap-2 overflow-x-auto pb-2 scrollbar-none">
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    className={`faq-tab-btn whitespace-nowrap px-6 py-2 rounded-full font-h4 text-body font-semibold transition-all duration-200 ${
                      activeCategory === cat.id
                        ? "bg-primary-container text-on-primary shadow-sm"
                        : "bg-surface text-text-muted hover:text-text hover:bg-surface-container shadow-sm"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </nav>

            {/* FAQ List (Accordion) */}
            <section aria-label="Daftar Pertanyaan" className="flex flex-col gap-4 max-w-3xl mx-auto mb-20 w-full">
              {filteredItems.map((item) => (
                <article
                  key={item.id}
                  className="faq-item group bg-surface rounded-xl p-8 shadow-sm transition-all duration-200 hover:shadow-md"
                  data-category={item.category}
                >
                  <button
                    aria-expanded={expandedItems.has(item.id)}
                    className="faq-toggle w-full flex items-center justify-between text-left gap-4 focus:outline-none"
                    type="button"
                    onClick={() => toggleItem(item.id)}
                  >
                    <span className="font-h4 text-h4 text-text font-semibold group-hover:text-primary-ink transition-colors">
                      {item.question}
                    </span>
                    <span
                      className={`faq-icon flex-shrink-0 w-8 h-8 rounded-full bg-canvas flex items-center justify-center text-text-muted transition-transform duration-200 ${
                        expandedItems.has(item.id) ? "rotate-180" : ""
                      }`}
                    >
                      <ChevronDown className="text-[20px]" />
                    </span>
                  </button>
                  <div
                    className={`faq-content overflow-hidden transition-all duration-200 pt-4 ${
                      expandedItems.has(item.id) ? "" : "hidden"
                    }`}
                  >
                    <p className="font-body text-body text-text-muted leading-relaxed">
                      {item.answer}
                    </p>
                  </div>
                </article>
              ))}
            </section>

            {/* Contact Support */}
            <aside className="max-w-3xl mx-auto w-full bg-surface rounded-xl p-8 shadow-sm">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-8">
                <div className="flex items-start sm:items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center flex-shrink-0">
                    <span className="material-symbols-outlined text-primary-ink text-[24px]">help</span>
                  </div>
                  <div>
                    <h2 className="font-h4 text-h4 text-text font-semibold mb-1">
                      Masih butuh bantuan lain?
                    </h2>
                    <p className="font-body text-body text-text-muted">
                      Tim dukungan kampus siap membantu jika Anda mengalami kendala teknis atau pertanyaan khusus.
                    </p>
                  </div>
                </div>
                <a
                  href="mailto:support@ruangtumbuh.ac.id"
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap h-11 px-8 rounded-lg bg-surface text-text hover:bg-canvas font-body text-body font-semibold shadow-sm transition-all duration-200 focus:outline-none"
                >
                  <Mail className="text-[18px] text-text-muted" />
                  Hubungi Dukungan Kampus
                </a>
              </div>
            </aside>
          </div>
        </main>
      </div>

      <footer className="w-full bg-surface border-t border-border mt-auto">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 py-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 rounded-lg bg-[#2563EB] flex items-center justify-center text-sm font-bold text-white shadow-sm">
              R
            </div>
            <span className="text-base font-bold text-text">Ruang Tumbuh</span>
          </div>
          <p className="text-xs md:text-sm text-text-muted">© 2025 Ruang Tumbuh. Platform Kolaborasi & Pengembangan Diri.</p>
        </div>
      </footer>
    </div>
  );
}