import path from "node:path";
import { fileURLToPath } from "node:url";
import * as dotenv from "dotenv";
import pg, { type Client as PgClient } from "pg";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../../../.env") });

const { Client } = pg;

const DEMO_ORGANIZER_EMAIL = "demo-organizer@ruangtumbuh.id";

function connectionString(): string {
  return (
    process.env.DATABASE_URL ||
    "postgres://postgres:postgres@localhost:5432/ruang_tumbuh"
  );
}

const events = [
  {
    title: "Coding Competition: Ruang Tumbuh Hackathon 2026 — Build for Impact",
    category: "WORKSHOP",
    location: "Online (Zoom + Discord) & Offline Final di Coworking Space GoWork, Pacific Place, Jakarta",
    description: `# Ruang Tumbuh Hackathon 2026 — Build for Impact

Hackathon terbuka untuk mahasiswa seluruh Indonesia untuk membangun solusi teknologi yang berdampak nyata bagi masyarakat. Tema tahun ini: **"Tech for Social Good: Membangun Solusi Nyata untuk Masyarakat"**.

## Timeline
| Tahap | Tanggal | Detail |
|-------|---------|--------|
| **Registrasi & Seleksi** | 1–15 Des 2026 | Form registrasi + proposal ide (max 500 kata) |
| **Pengumuman Lolos Seleksi** | 18 Des 2026 | 30 tim terpilih diumumkan via email & Discord |
| **Kickoff & Technical Briefing** | 20 Des 2026, 19:00 | Zoom: Aturan, tech stack, mentoring schedule |
| **Hacking Period** | 21–28 Des 2026 | 8 hari coding penuh, mentor available di Discord |
| **Mid-checkpoint** | 24 Des 2026, 19:00 | Progress review dengan mentor (wajib hadir) |
| **Final Submission** | 28 Des 2026, 23:59 | Deploy demo + video pitch 3 menit + repo GitHub |
| **Final Pitch & Judging** | 30 Des 2026, 10:00–16:00 | Offline di GoWork Pacific Place (15 tim finalis) |
| **Awarding Ceremony** | 30 Des 2026, 16:30 | Pengumuman pemenang & networking |

## Kategori Lomba
1. **Education & Learning** — Platform belajar, akses pendidikan, skill development
2. **Health & Wellness** — Mental health, telemedicine, fitness, nutrition
3. **Environment & Sustainability** — Waste management, carbon footprint, renewable energy
4. **Community & Social** — Volunteer platform, donation, disaster response, local business
5. **Open Innovation** — Bebas, selama solve real problem

## Tech Stack (Bebas)
- **Frontend**: React, Vue, Svelte, Next.js, Flutter, React Native, dll
- **Backend**: Node.js, Go, Python, Rust, Firebase, Supabase, Appwrite, dll
- **AI/ML**: TensorFlow, PyTorch, Hugging Face, OpenAI API, Gemini API, dll
- **Database**: PostgreSQL, MongoDB, Redis, SQLite, PlanetScale, dll
- **Deploy**: Vercel, Netlify, Railway, Render, Fly.io, AWS, GCP, Azure

## Prasyarat Tim
- **Maksimal 4 orang** per tim (minimal 2 orang)
- Semua anggota **mahasiswa aktif** (S1/D3/D4/S2) di perguruan tinggi Indonesia
- Minimal **1 orang** bisa coding (frontend/back end/mobile/AI)
- Bisa commit **minimal 20 jam** selama hacking period
- Siap hadir **offline di Jakarta** untuk final pitch (biaya transport & akomodasi ditanggung panitia untuk finalis luar Jabodetabek)

## Hadiah Total > Rp 100 Juta
| Peringkat | Hadiah |
|-----------|--------|
| **Juara 1** | Rp 30.000.000 + Incubation program 3 bulan + Akses investor network |
| **Juara 2** | Rp 20.000.000 + Mentoring dedicated 2 bulan + Cloud credits (AWS/GCP/Azure) |
| **Juara 3** | Rp 15.000.000 + Akses co-working space 6 bulan + Swag pack premium |
| **Best Social Impact** | Rp 10.000.000 + Featured di media partner + Pitch ke NGO partners |
| **Best Technical** | Rp 10.000.000 + GitHub Sponsors 1 tahun + Technical advisory |
| **Favorite Choice** | Rp 5.000.000 + Merch eksklusif + Community spotlight |

## Fasilitas Selama Hackathon
- **Mentor Pool**: 15+ mentor dari startup unicorn, big tech, VC, NGO
- **Workshop Harian**: System Design, Pitch Deck, Fundraising, AI Integration, DevOps
- **Tech Support**: Discord 24/7, dedicated channels per kategori
- **Resources**: Free tier credits (Vercel, Railway, Supabase, MongoDB Atlas, OpenAI, Anthropic, dll)
- **Meals & Snacks**: Provided untuk finalis offline (30 Dec)

## Proses Seleksi (Kritis!)
1. **Registrasi Online** — Isi form + upload proposal ide (PDF, max 2 halaman)
2. **Screening Otomatis** — Validasi kelengkapan tim, NIM, proposal format
3. **Evaluasi Proposal** — Tim juri nilai: *Problem relevance (30%), Solution feasibility (30%), Innovation (20%), Impact potential (20%)*
3. **Top 30 Tim** lolos ke hacking period

## Catatan Penting
- **IP Ownership**: Kode & ide tetap milik tim. Panitia hanya berhak dokumentasi & publisitas.
- **Code of Conduct**: Wajib patuhi *Contributor Covenant*. Pelanggaran = diskualifikasi.
- **Travel Grant**: Tersedia untuk 10 tim finalis luar Jabodetabek (transport + akomodasi 2 malam).`,
    posterKey: null,
    eventDate: "2026-12-30 10:00:00+07",
    registrationDeadline: "2026-12-15 23:59:00+07",
    maxQuota: 30,
    requiresSelection: true,
    dynamicFormSchema: JSON.stringify([
      { id: "team_name", type: "text", label: "Nama Tim", required: true, maxLength: 50 },
      { id: "category", type: "select", label: "Kategori Lomba", required: true, options: ["Education & Learning", "Health & Wellness", "Environment & Sustainability", "Community & Social", "Open Innovation"] },
      { id: "problem_statement", type: "textarea", label: "Masalah yang Ingin Diselesaikan (max 300 kata)", required: true, maxLength: 300 },
      { id: "solution_summary", type: "textarea", label: "Ringkasan Solusi & Tech Stack (max 500 kata)", required: true, maxLength: 500 },
      { id: "member_1_name", type: "text", label: "Anggota 1 - Nama Lengkap (Ketua Tim)", required: true },
      { id: "member_1_nim", type: "text", label: "Anggota 1 - NIM / Nomor Mahasiswa", required: true },
      { id: "member_1_email", type: "email", label: "Anggota 1 - Email Aktif", required: true },
      { id: "member_2_name", type: "text", label: "Anggota 2 - Nama Lengkap", required: true },
      { id: "member_2_nim", type: "text", label: "Anggota 2 - NIM / Nomor Mahasiswa", required: true },
      { id: "member_2_email", type: "email", label: "Anggota 2 - Email Aktif", required: true },
    ]),
  },
  {
    title: "Workshop Machine Learning untuk Pemula: Dari Teori ke Praktek",
    category: "WORKSHOP",
    location: "Lab Komputer A, Gedung Teknik Informatika, ITB",
    description: `# Workshop Machine Learning untuk Pemula

Ingin memulai perjalanan di dunia **Machine Learning** tapi bingung mulai dari mana? Workshop ini dirancang khusus untuk mahasiswa yang ingin memahami konsep ML secara *hands-on* tanpa prasyarat matematika lanjutan.

## Akan Dipelajari
- **Dasar-dasar ML**: Supervised vs Unsupervised Learning, Classification vs Regression
- **Tools Industri**: Python, Scikit-learn, Pandas, Jupyter Notebook
- **End-to-End Project**: Data cleaning → Feature engineering → Model training → Evaluation
- **Real-world Case Study**: Prediksi harga properti & klasifikasi sentimen ulasan produk

## Jadwal (2 Hari)
| Hari | Waktu | Materi |
|------|-------|--------|
| Sabtu | 09:00–12:00 | Teori & Setup Environment |
| Sabtu | 13:00–16:00 | Hands-on: Regresi Linear & Klasifikasi |
| Minggu | 09:00–12:00 | Model Evaluation & Hyperparameter Tuning |
| Minggu | 13:00–15:00 | Mini Project & Presentasi |

## Prasyarat
- Laptop sendiri (Windows/Mac/Linux)
- Python 3.10+ terinstall (panduan dikirim via email H-1)
- Akun GitHub & Google Colab (backup)

## Fasilitas
- Sertifikat digital (berlomba untuk top 3 project)
- Akses materi & recording 6 bulan
- Snack & lunch provided
- Mentoring via Discord grup khusus 2 minggu pasca workshop

**Kuota**: 30 peserta (small class untuk mentoring intensif)`,
    posterKey: null,
    eventDate: "2026-12-12 09:00:00+07",
    registrationDeadline: "2026-12-05 23:59:00+07",
    maxQuota: 30,
    requiresSelection: false,
    dynamicFormSchema: JSON.stringify([]),
  },
  {
    title: "Seminar Nasional: Karir di Era AI — Peluang & Tantangan Mahasiswa",
    category: "SEMINAR",
    location: "Auditorium Utama, Kampus UT, Jakarta",
    description: `# Seminar Nasional: Karir di Era AI

Perkembangan **Generative AI** (ChatGPT, Copilot, Midjourney) mengubah lanskap pekerjaan secara masif. Seminar ini menghadirkan *industry leaders* untuk membahas: bagaimana mahasiswa mempersiapkan diri di era di mana AI bukan lagi *buzzword* tapi *daily driver*.

## Pembicara
1. **Dr. Ir. Budi Santoso, M.T.** — CTO *Startup AI* (ex-Google, ex-Tokopedia)
   - *Topik*: "Skill yang Tidak Bisa Digantikan AI: Critical Thinking & Domain Expertise"
2. **Mbak Rina Wijaya** — Engineering Manager di *Traveloka*
   - *Topik*: "From Campus to Tech Lead: Building Portfolio yang Menarik Rekruter"
3. **Pak Andi Pratama** — Founder *AI Career Prep Platform*
   - *Topik*: "Memanfaatkan AI untuk Learning & Job Hunting: Prompt Engineering untuk Mahasiswa"

## Panel Discussion
- **Moderator**: Kak Lisa (HR Tech Recruiter, *Bukalapak*)
- **Topik**: "Recruitment 2025: Apa yang Dicari Perusahaan dari Fresh Graduate?"

## Doorprize Menarik
- 3x Voucher Kursus *Dicoding* / *Sanbercode* (senilai Rp 2.000.000)
- 5x Akses 1 tahun *GitHub Copilot* / *Cursor Pro*
- 10x Buku "Staff Engineer" & "Designing Data-Intensive Applications"
- Merchandise eksklusif (kaos, totebag, sticker pack)

## Khusus Mahasiswa
- **Gratis** untuk mahasiswa aktif (verifikasi NIM saat check-in)
- Sertifikat kehadiran (SKP/UKP sesuai kebijakan kampus)
- Networking session dengan pembicara & rekruter (16:30–17:30)

**Kuota**: 300 peserta (auditorium + live streaming)`,
    posterKey: null,
    eventDate: "2026-12-19 13:00:00+07",
    registrationDeadline: "2026-12-15 23:59:00+07",
    maxQuota: 300,
    requiresSelection: false,
    dynamicFormSchema: JSON.stringify([]),
  },
  {
    title: "Kepanitiaan: Festival Budaya & Kreativitas Mahasiswa (FESMA) 2027",
    category: "KEPANITIAAN",
    location: "Kampus Utama Universitas Indonesia, Depok",
    description: `# Rekrutmen Kepanitiaan FESMA 2027

**FESMA (Festival Budaya & Kreativitas Mahasiswa)** adalah acara tahunan terbesar di lingkungan UI yang menghadirkan lomba seni, bazar UMKM, talkshow inspiratif, dan konser malam puncak. Tahun 2027 mengusung tema **"Nusantara Berkarya: Merangkai Warna, Menyatukan Suara"**.

## Divisi & Posisi Tersedia

### 1. Divisi Acara & Lomba (8 orang)
- Koordinator Lomba Seni (1)
- Koordinator Lomba Akademik (1)
- Staf Teknis Lomba (6)
- *Tugas*: Desain lomba, juri, penilaian, rundown hari H

### 2. Divisi Sponsorship & Partnership (6 orang)
- Koordinator Sponsorship (1)
- Staf Proposal & Negosiasi (3)
- Staf Maintenance Sponsor (2)
- *Tugas*: Hunting sponsor, proposal deck, *deliverables* sponsor

### 3. Divisi Publikasi & Media (7 orang)
- Koordinator Sosmed & Konten (1)
- Content Writer (2)
- Graphic Designer (2)
- Videographer & Editor (2)
- *Tugas*: Branding, campaign Instagram/TikTok, aftermovie, dokumentasi

### 4. Divisi Logistik & Konsumsi (8 orang)
- Koordinator Logistik (1)
- Staf Venue & Perlengkapan (3)
- Staf Konsumsi & Accommodation (4)
- *Tugas*: Sewa venue, sound system, tenda, catering, transport crew

### 5. Divisi Keuangan (4 orang)
- Bendahara Umum (1)
- Staf Kas & Verifikasi (3)
- *Tugas*: Budgeting, *cash flow*, laporan pertanggungjawaban

### 6. Divisi Humas & Eksternal (5 orang)
- Koordinator Humas (1)
- Staf Undangan & Tamu Khusus (2)
- Staf Media Partner & Komunitas (2)
- *Tugas*: Undangan rektor/dekan, media partner, kolaborasi komunitas

## Timeline Kepanitiaan
| Tahap | Periode |
|-------|---------|
| Rekrutmen & Seleksi | Nov–Des 2026 |
| Onboarding & Team Building | Jan 2027 |
| Persiapan & Eksekusi | Feb–Mei 2027 |
| **Hari H FESMA 2027** | **3–5 Juni 2027** |
| Evaluasi & Penutupan | Jun 2027 |

## Benefit Kepanitiaan
- Sertifikat kepanitiaan resmi (SK Rektor)
- **SKP 120 poin** (setara 2 SKS aktivitas)
- *Letter of Recommendation* dari Ketua Pelaksana
- Akses gratis ke semua *workshop* & *talkshow* FESMA
- Merchandise crew eksklusif (hoodie, kaos, ID card)
- Jaringan alumni FESMA (angkatan 2015–2026)

## Proses Seleksi
1. **Registrasi online** (form + CV + portfolio untuk divisi kreatif)
2. **Tes tertulis** (logika, *case study* divisi) — 14 Des 2026
3. **Wawancara** (15–17 Des 2026, hybrid)
4. **Pengumuman** — 20 Des 2026

**Total kuota**: 38 orang (semua divisi)`,
    posterKey: null,
    eventDate: "2027-06-03 08:00:00+07",
    registrationDeadline: "2026-12-10 23:59:00+07",
    maxQuota: 38,
    requiresSelection: true,
    dynamicFormSchema: JSON.stringify([
      { id: "divisi_pilihan", type: "select", label: "Divisi Pilihan Utama", required: true, options: ["Acara & Lomba", "Sponsorship & Partnership", "Publikasi & Media", "Logistik & Konsumsi", "Keuangan", "Humas & Eksternal"] },
      { id: "divisi_cadangan", type: "select", label: "Divisi Cadangan", required: true, options: ["Acara & Lomba", "Sponsorship & Partnership", "Publikasi & Media", "Logistik & Konsumsi", "Keuangan", "Humas & Eksternal"] },
      { id: "motivasi", type: "textarea", label: "Motivasi Bergabung (max 300 kata)", required: true, maxLength: 300 },
      { id: "pengalaman", type: "textarea", label: "Pengalaman Organisasi/Kepanitiaan Sebelumnya (max 300 kata)", required: false, maxLength: 300 },
      { id: "komitmen_waktu", type: "radio", label: "Tingkat Komitmen Waktu", required: true, options: ["Penuh (bisa hadir semua rapat & hari H)", "Sebagian (ada keterbatasan jadwal kuliah/part-time)"] },
      { id: "portofolio_url", type: "text", label: "Link Portfolio / GitHub / Behance / Instagram Karya (khusus divisi Publikasi & Media)", required: false },
    ]),
  },
  {
    title: "Workshop Full-Stack Web Development: Bangun SaaS dari Nol hingga Deploy",
    category: "WORKSHOP",
    location: "Coworking Space GoWork, Pacific Place, Jakarta",
    description: `# Workshop Full-Stack Web Development: Build & Deploy SaaS

Ingin membangun **produk nyata** yang bisa dipakai orang lain? Workshop 3 hari ini mengajarkan *full development lifecycle* — dari *ideation* hingga *production deployment* menggunakan **modern stack** yang dipakai *startup* skala global.

## Tech Stack
| Layer | Tools |
|-------|-------|
| **Frontend** | Next.js 15 (App Router), TypeScript, Tailwind CSS, shadcn/ui |
| **Backend** | Next.js API Routes / tRPC, Prisma ORM |
| **Database** | PostgreSQL (Supabase / Neon) |
| **Auth** | NextAuth.js v5 (Credentials, OAuth GitHub/Google) |
| **Payments** | Midtrans / Stripe (sandbox) |
| **Deploy** | Vercel (frontend), Railway/Render (backend), Supabase (DB) |
| **Monitoring** | Sentry, Vercel Analytics |

## Curriculum (3 Hari × 8 Jam)

### Hari 1: Foundation & Backend
- Setup monorepo (Turborepo) + TypeScript strict config
- Database schema design dengan Prisma (User, Organization, Subscription, Usage)
- Auth system: Register, Login, Email Verification, Reset Password, OAuth
- API design: RESTful + tRPC, Zod validation, Error handling

### Hari 2: Frontend & Business Logic
- Next.js App Router: Layouts, Server Components, Client Components
- Dashboard dengan shadcn/ui: Tables, Forms, Charts (Recharts)
- Subscription flow: Plan selection → Midtrans/Stripe → Webhook → Unlock features
- Role-based access control (Admin, Member, Viewer)

### Hari 3: Polish & Production
- Testing: Unit (Vitest), E2E (Playwright), CI/CD (GitHub Actions)
- Deployment: Vercel + Railway + Supabase, Environment variables, Custom domain
- Observability: Sentry error tracking, Logging, Performance monitoring
- **Launch Day**: Deploy live, demo ke pembicara, Q&A scaling & monetization

## Output Akhir
Setiap peserta pulang dengan **SaaS boilerplate siap pakai** (repo GitHub private) yang sudah include:
- ✅ Auth system lengkap
- ✅ Multi-tenant organization support
- ✅ Billing & subscription module
- ✅ Admin dashboard
- ✅ CI/CD pipeline
- ✅ Documentation (README, ARCHITECTURE.md, API docs)

## Prasyarat
- Mahasiswa / fresh grad dengan basic **JavaScript/TypeScript & React**
- Sudah paham konsep *component, props, state, hooks*
- Laptop dengan Node.js 20+, Git, VS Code
- Akun GitHub, Vercel, Supabase (gratis, daftar H-1)

## Fasilitas
- Lunch & coffee break (3 hari)
- Akses mentor Discord 1 bulan pasca workshop
- Code review 2x oleh instruktur (minggu 1 & 2)
- Sertifikat + badge LinkedIn "Full-Stack SaaS Builder"

**Kuota**: 20 peserta (pair programming & code review intensif)`,
    posterKey: null,
    eventDate: "2027-01-09 09:00:00+07",
    registrationDeadline: "2027-01-02 23:59:00+07",
    maxQuota: 20,
    requiresSelection: false,
    dynamicFormSchema: JSON.stringify([]),
  },
  {
    title: "Seminar Teknologi: Quantum Computing — Dari Fisika ke Aplikasi Nyata",
    category: "SEMINAR",
    location: "Aula Barat, Fakultas MIPA, Universitas Gadjah Mada, Yogyakarta",
    description: `# Seminar: Quantum Computing — Beyond the Hype

**Quantum Computing** sering disebut *next big thing* setelah AI. Tapi apa sebenarnya *quantum advantage*? Kapan *quantum supremacy* benar-benar berguna untuk industri? Seminar ini mengundang pakar fisika & ilmu komputer untuk *demystify* quantum computing bagi mahasiswa STEM.

## Pembicara Utama

### **Prof. Dr. Ir. Hendra Gunawan, M.Sc.** — *Quantum Physics Researcher, BRIN*
- **Topik**: *"Qubit, Superposition, Entanglement: Fisika di Balik Komputasi Kuantum"*
- 15+ tahun riset *quantum optics* & *quantum information*
- Penulis 40+ publikasi internasional (PRL, PRA, Nature Physics)

### **Dr. Eng. Andika Putra** — *Quantum Software Engineer, IBM Quantum Network (ex-IBM Research Tokyo)*
- **Topik**: *"Dari Teori ke Kode: Programming Quantum Computer dengan Qiskit"*
- Kontributor *Qiskit Terra*, *Qiskit Runtime*
- Memimpin proyek *quantum chemistry simulation* untuk *drug discovery*

### **Mbak Dian Sastrowardoyo** — *Quantum Algorithm Researcher, *Q-CTRL* (Sydney)*
- **Topik**: *"Error Mitigation & NISQ Era: Apa yang Bisa Dilakukan Sekarang?"*
- PhD University of Sydney, *quantum control & error suppression*
- *Women in Quantum* ambassador

## Hands-on Session (Opsional, Batasi 50 Orang)
- **Waktu**: 15:30–17:00 (setelah seminar utama)
- **Materi**: Menjalankan *quantum circuit* pertama di **IBM Quantum Platform** (gratis cloud access)
- **Prasyarat**: Laptop, akun IBM Quantum (daftar gratis), basic Python
- **Output**: *Quantum circuit* untuk *Grover's search* & *VQE* sederhana

## Panel Discussion
- **Moderator**: Dr. Rizki Maulana (Dosen Fisika, UGM)
- **Topik**: *"Karir di Quantum: Academic vs Industry, Skill Apa yang Dibutuhkan?"*
- **Peserta**: 3 pembicara + 1 HR *Quantum Startup* (remote)

## Doorprize
- 2x **IBM Quantum Developer Certification** voucher (senilai $200)
- 3x Buku *"Quantum Computation and Quantum Information"* (Nielsen & Chuang) — *bible* quantum computing
- 5x Akses 6 bulan **Q-CTRL BOULDER OPAL** (quantum control software)
- Merch: Kaos "Schrödinger's Cat is Alive/Dead", pin qubit, sticker Bloch sphere

## Khusus Mahasiswa
- **Gratis** (verifikasi kartu mahasiswa/NIM)
- Sertifikat kehadiran (SKP 3 poin)
- Akses *recording* & slide pembicara
- Priority akses *hands-on session* (daftar terpisah di form registrasi)

**Kuota Utama**: 250 peserta (aula)
**Kuota Hands-on**: 50 peserta (lab komputer)`,
    posterKey: null,
    eventDate: "2027-01-23 09:00:00+07",
    registrationDeadline: "2027-01-16 23:59:00+07",
    maxQuota: 250,
    requiresSelection: false,
    dynamicFormSchema: JSON.stringify([]),
  },
];

async function seedDemoEvents(): Promise<void> {
  const client = new Client({ connectionString: connectionString() });

  try {
    await client.connect();

    // Get organizer ID
    const orgRes = await client.query(
      `SELECT id FROM organizations WHERE lower(email) = $1`,
      [DEMO_ORGANIZER_EMAIL]
    );

    if (orgRes.rows.length === 0) {
      throw new Error(`Organizer dengan email ${DEMO_ORGANIZER_EMAIL} tidak ditemukan. Jalankan seed-demo-organizer.ts dulu.`);
    }

    const organizerId = orgRes.rows[0].id;
    console.log(`[demo] Organizer ID: ${organizerId}`);

    // Get event IDs for this organizer to delete registrations first
    const eventIdsRes = await client.query(
      `SELECT id FROM events WHERE organizer_id = $1`,
      [organizerId]
    );
    const eventIds = eventIdsRes.rows.map((r) => r.id);

    if (eventIds.length > 0) {
      // Delete registrations referencing these events
      await client.query(
        `DELETE FROM event_registrations WHERE event_id = ANY($1)`,
        [eventIds]
      );
      console.log(`[demo] Existing registrations dihapus untuk ${eventIds.length} event.`);
    }

    // Hard delete existing events for this organizer (bypass chk_draft_delete)
    await client.query(
      `DELETE FROM events WHERE organizer_id = $1`,
      [organizerId]
    );
    console.log(`[demo] Existing events dihapus untuk organisasi ini.`);

    await client.query("BEGIN");

    for (const evt of events) {
      const result = await client.query<{ id: string }>(
        `
        INSERT INTO events (
          organizer_id, title, category, location, description,
          poster_key, event_date, registration_deadline,
          max_quota, current_registered, requires_selection,
          dynamic_form_schema, status, published_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'PUBLISHED', now())
        RETURNING id
        `,
        [
          organizerId,
          evt.title,
          evt.category,
          evt.location,
          evt.description,
          evt.posterKey,
          evt.eventDate,
          evt.registrationDeadline,
          evt.maxQuota,
          0, // current_registered
          evt.requiresSelection,
          evt.dynamicFormSchema,
        ]
      );

      const eventId = result.rows[0].id;
      console.log(`[demo] Created event: ${evt.title} (${eventId})`);
    }

    await client.query("COMMIT");

    console.log("==================================================");
    console.log(" 5 DEMO EVENTS BERHASIL DIBUAT");
    console.log("==================================================");
    events.forEach((evt, i) => {
      console.log(`  ${i + 1}. [${evt.category}] ${evt.title}`);
      console.log(`     📍 ${evt.location}`);
      console.log(`     📅 ${new Date(evt.eventDate).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" })}`);
      console.log(`     ⏰ Deadline: ${new Date(evt.registrationDeadline).toLocaleDateString("id-ID")}`);
      console.log(`     👥 Kuota: ${evt.maxQuota} ${evt.requiresSelection ? "(seleksi)" : ""}`);
      console.log("");
    });
    console.log("Akses di: http://localhost:3001/events");
    console.log("Login organizer: demo-organizer@ruangtumbuh.id / DemoOrganizer123!");

  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("[demo] Gagal membuat demo events:", error);
    throw error;
  } finally {
    await client.end().catch(() => {});
  }
}

seedDemoEvents();