"use client";

import { useMemo, useState } from "react";
import { ChevronDown, HelpCircle, Mail } from "lucide-react";
import { cn } from "@/lib/utils";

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
    answer: "Jika kuota tertera penuh, pendaftaran untuk acara tersebut otomatis ditutup oleh sistem. Pantau berkala jika ada peserta lain yang membatalkan pendaftaran atau jika panitia membuka kuota tambahan.",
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

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: faqItems.length };
    for (const item of faqItems) {
      counts[item.category] = (counts[item.category] ?? 0) + 1;
    }
    return counts;
  }, []);

  const filteredItems = useMemo(() => {
    return faqItems.filter(
      (item) => activeCategory === "all" || item.category === activeCategory,
    );
  }, [activeCategory]);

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
    <main id="main" className="w-full max-w-[1200px] mx-auto px-4 md:px-6 lg:px-8 py-8 w-full">
      <div className="flex flex-col w-full">
        {/* Page Header dengan animasi fade halus */}
        <header className="flex flex-col items-center text-center max-w-2xl mx-auto mb-10 animate-hero-fade">
          <span className="text-xs uppercase tracking-wider text-primary-ink font-bold mb-2">
            Pusat Bantuan
          </span>
          <h1 className="font-h1 text-h1 text-text tracking-tight mb-3">
            Pertanyaan yang Sering Diajukan (FAQ)
          </h1>
          <p className="font-body text-body text-text-muted leading-relaxed">
            Temukan jawaban cepat seputar pendaftaran acara, penggunaan tiket digital, dan akun Ruang Tumbuh.
          </p>
        </header>

        {/* Category Tabs (Pills Navigation persis Katalog) */}
        <nav aria-label="Kategori Bantuan" className="w-full mb-10">
          <div className="flex items-center justify-start md:justify-center gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {categories.map((cat) => {
              const isActive = activeCategory === cat.id;
              const count = categoryCounts[cat.id] ?? 0;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  aria-selected={isActive}
                  className={cn(
                    "min-h-[40px] px-4 py-2 rounded-full font-semibold text-sm whitespace-nowrap transition-all duration-200 active:scale-95 cursor-pointer flex items-center justify-center gap-2 shrink-0",
                    isActive
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "bg-surface border border-border text-text-muted hover:bg-[#EFF6FF] hover:text-[#1D4ED8] hover:border-[#BFDBFE]"
                  )}
                >
                  <span>{cat.label}</span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "px-1.5 py-0.5 text-xs rounded-full transition-opacity duration-200 font-medium",
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-[#475569]"
                    )}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* FAQ List (Accordion dengan Staggered Entrance Animation) */}
        <section
          key={activeCategory}
          aria-label="Daftar Pertanyaan"
          className="flex flex-col gap-4 max-w-3xl mx-auto mb-16 w-full"
        >
          {filteredItems.map((item, index) => {
            const isExpanded = expandedItems.has(item.id);
            return (
              <article
                key={item.id}
                className="animate-card-enter group bg-surface border border-border rounded-2xl p-6 sm:p-7 shadow-sm transition-all duration-300 hover:shadow-md hover:border-[#CBD5E1]"
                style={{ "--stagger": Math.min(index, 6) } as React.CSSProperties}
              >
                <button
                  aria-expanded={isExpanded}
                  className="w-full flex items-center justify-between text-left gap-4 focus:outline-none cursor-pointer"
                  type="button"
                  onClick={() => toggleItem(item.id)}
                >
                  <span className="font-h4 text-h4 text-text font-bold group-hover:text-primary-ink transition-colors duration-200">
                    {item.question}
                  </span>
                  <span
                    className={cn(
                      "flex-shrink-0 w-8 h-8 rounded-full bg-primary-soft flex items-center justify-center text-primary-ink transition-transform duration-300 ease-out",
                      isExpanded ? "rotate-180 bg-[#DBEAFE]" : "group-hover:scale-105"
                    )}
                  >
                    <ChevronDown className="w-5 h-5" />
                  </span>
                </button>
                <div
                  className={cn(
                    "grid transition-all duration-300 ease-out",
                    isExpanded ? "grid-rows-[1fr] opacity-100 pt-4" : "grid-rows-[0fr] opacity-0"
                  )}
                >
                  <div className="overflow-hidden">
                    <p className="font-body text-body text-text-muted leading-relaxed border-t border-border/60 pt-4">
                      {item.answer}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        {/* Contact Support Card dengan Motion Lift & Interactive Button */}
        <aside
          className="animate-card-enter group max-w-3xl mx-auto w-full bg-gradient-to-br from-surface to-primary-soft/40 border border-border rounded-2xl p-6 sm:p-8 shadow-sm hover:shadow-md transition-all duration-300"
          style={{ "--stagger": 4 } as React.CSSProperties}
        >
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-primary-soft flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300 ease-out shadow-xs text-primary-ink">
                <HelpCircle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-h4 text-h4 text-text font-bold mb-1">
                  Masih butuh bantuan lain?
                </h2>
                <p className="font-body text-body text-text-muted">
                  Tim dukungan kampus siap membantu jika Anda mengalami kendala teknis atau pertanyaan khusus.
                </p>
              </div>
            </div>
            <a
              href="mailto:support@ruangtumbuh.ac.id"
              className="inline-flex items-center justify-center gap-2 whitespace-nowrap min-h-[44px] px-6 rounded-xl bg-surface border border-border-strong text-text hover:border-[#2563EB] hover:text-[#2563EB] hover:bg-canvas font-body text-body font-semibold shadow-xs transition-all duration-200 active:scale-95 focus:outline-none"
            >
              <Mail className="w-4 h-4 text-text-muted group-hover:text-primary-ink transition-colors" />
              Hubungi Dukungan
            </a>
          </div>
        </aside>
      </div>
    </main>
  );
}
