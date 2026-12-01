import { DEFAULT_CV_LOCALE, type CvDocument } from "./cv-schema";

/**
 * Creates a ready-to-fill guided Pure Harvard CV draft with pre-scaffolded empty blocks
 * so users can immediately click and type on the A4 sheet like Google Docs.
 */
export function createEmptyCvDraft(overrides: Partial<CvDocument> = {}): CvDocument {
  const now = new Date().toISOString();
  const seed = overrides.id ?? `draft-${Date.now()}`;
  return {
    id: seed,
    draftTitle: "CV Harvard Baru",
    updatedAt: now,
    cvLocale: DEFAULT_CV_LOCALE,
    hiddenSections: [],
    fullName: "",
    headline: "",
    contact: {
      email: "",
      phone: "",
      location: "",
      linkedin: "",
      portfolio: "",
    },
    summary: "",
    experiences: [
      {
        id: `${seed}-exp-1`,
        role: "",
        company: "",
        location: "",
        period: "",
        highlights: ["", ""],
      },
    ],
    projects: [
      {
        id: `${seed}-proj-1`,
        name: "",
        role: "",
        context: "",
        period: "",
        highlights: ["", ""],
      },
    ],
    educations: [
      {
        id: `${seed}-edu-1`,
        institution: "",
        degree: "",
        fieldOfStudy: "",
        location: "",
        period: "",
        gpa: "",
        highlights: [""],
      },
    ],
    organizations: [
      {
        id: `${seed}-org-1`,
        role: "",
        organization: "",
        location: "",
        period: "",
        highlights: [""],
      },
    ],
    skills: [],
    certifications: [""],
    ...overrides,
    templateId: "harvard",
  };
}

/**
 * Realistic Indonesian Pure Harvard sample drafts for one-click loading in the document toolbar.
 */
export const SAMPLE_CV_DRAFTS: CvDocument[] = [
  {
    id: "sample-software-engineer",
    draftTitle: "Contoh — Software Engineer",
    updatedAt: "2026-11-23T09:00:00.000Z",
    templateId: "harvard",
    cvLocale: "id",
    hiddenSections: [],
    fullName: "Raka Pratama",
    headline: "Full-Stack Software Engineer · React, TypeScript & Node.js",
    contact: {
      email: "raka.pratama@example.id",
      phone: "+62 812 8899 1020",
      location: "Jakarta Selatan, Indonesia",
      linkedin: "https://linkedin.com/in/rakapratama",
      portfolio: "https://rakapratama.dev",
    },
    summary:
      "Software Engineer dengan pengalaman 3 tahun membangun aplikasi web Next.js dan TypeScript berskala produksi. Berfokus pada performa Core Web Vitals, aksesibilitas WCAG 2.2 AA, serta arsitektur backend yang andal.",
    experiences: [
      {
        id: "exp-se-1",
        role: "Frontend Engineer",
        company: "PT Karya Digital Nusantara",
        location: "Jakarta",
        period: "Jan 2024 – Sekarang",
        highlights: [
          "Memangkas waktu muat halaman checkout sebesar 38% melalui code-splitting Next.js dan optimasi aset gambar.",
          "Mengembangkan sistem komponen UI standar WCAG 2.2 AA yang digunakan lintas 4 tim produk.",
          "Meningkatkan cakupan pengujian otomatis dari 42% menjadi 86% menggunakan Vitest dan Playwright.",
        ],
      },
      {
        id: "exp-se-2",
        role: "Junior Web Developer",
        company: "Studio Niaga Cipta",
        location: "Bandung",
        period: "Jul 2022 – Des 2023",
        highlights: [
          "Membangun dasbor analitik penjualan real-time untuk 150+ mitra UMKM menggunakan React dan REST API.",
          "Mengurangi bug produksi sebesar 27% setelah menerapkan validasi skema Zod pada seluruh formulir transaksi.",
        ],
      },
    ],
    projects: [
      {
        id: "proj-se-1",
        name: "KasirKilat — Aplikasi POS Web Offline-First",
        role: "Full-Stack Engineer",
        context: "Proyek Pribadi",
        period: "2025 – Sekarang",
        highlights: [
          "Merancang kasir berbasis IndexedDB dan Next.js yang tetap beroperasi tanpa internet dengan sinkronisasi otomatis.",
          "Memproses 1.200+ simulasi transaksi harian di bawah 50ms dengan laporan ekspor CSV otomatis.",
        ],
      },
    ],
    educations: [
      {
        id: "edu-se-1",
        institution: "Institut Teknologi Bandung",
        degree: "S1",
        fieldOfStudy: "Teknik Informatika",
        location: "Bandung",
        period: "2018 – 2022",
        gpa: "3.74/4.00",
        highlights: ["Asisten Praktikum Pemrograman Web dan Basis Data"],
      },
    ],
    organizations: [
      {
        id: "org-se-1",
        role: "Ketua Divisi Riset & Pengembangan",
        organization: "Himpunan Mahasiswa Informatika",
        location: "Bandung",
        period: "2020 – 2021",
        highlights: [
          "Mengkoordinasikan 14 mentor dalam pelatihan dasar TypeScript untuk 180 mahasiswa baru.",
        ],
      },
    ],
    skills: [
      "TypeScript",
      "Next.js",
      "React",
      "Node.js",
      "Tailwind CSS",
      "PostgreSQL",
      "Playwright",
      "Vitest",
    ],
    certifications: [
      "AWS Certified Cloud Practitioner — Amazon Web Services (2024)",
      "Google UX Design Professional Certificate — Coursera (2023)",
    ],
  },
  {
    id: "sample-fresh-graduate",
    draftTitle: "Contoh — Fresh Graduate Manajemen",
    updatedAt: "2026-11-23T09:00:00.000Z",
    templateId: "harvard",
    cvLocale: "id",
    hiddenSections: [],
    fullName: "Nadia Kusuma",
    headline: "Lulusan Manajemen Bisnis · Analisis Operasional & Riset Pasar",
    contact: {
      email: "nadia.kusuma@example.id",
      phone: "+62 813 4455 6677",
      location: "Yogyakarta, Indonesia",
      linkedin: "https://linkedin.com/in/nadiakusuma",
      portfolio: "",
    },
    summary:
      "Lulusan baru S1 Manajemen (IPK 3.82/4.00) dengan pengalaman magang di bidang riset pasar dan analisis operasional ritel. Terbiasa menyusun laporan kinerja berbasis data menggunakan Excel dan SQL dasar.",
    experiences: [
      {
        id: "exp-fg-1",
        role: "Business Operations Intern",
        company: "PT Sentosa Retail Indonesia",
        location: "Jakarta",
        period: "Feb 2025 – Jul 2025",
        highlights: [
          "Menganalisis data penjualan 32 cabang menggunakan Pivot Table Excel dan mengidentifikasi 5 kategori produk paling menguntungkan.",
          "Menyusun SOP pelaporan stok mingguan yang mempercepat proses rekapitulasi tim sebesar 30%.",
        ],
      },
    ],
    projects: [
      {
        id: "proj-fg-1",
        name: "Riset Retensi Pelanggan UMKM Kuliner Yogyakarta",
        role: "Peneliti Utama",
        context: "Tugas Akhir",
        period: "Okt 2024 – Jan 2025",
        highlights: [
          "Menyurvei 240 responden pelanggan dan merumuskan strategi paket bundling yang meningkatkan proyeksi repeat order 18%.",
        ],
      },
    ],
    educations: [
      {
        id: "edu-fg-1",
        institution: "Universitas Gadjah Mada",
        degree: "S1",
        fieldOfStudy: "Manajemen",
        location: "Yogyakarta",
        period: "2021 – 2025",
        gpa: "3.82/4.00",
        highlights: ["Penerima Beasiswa Prestasi Akademik 2023–2024"],
      },
    ],
    organizations: [
      {
        id: "org-fg-1",
        role: "Bendahara Umum",
        organization: "BEM Fakultas Ekonomika dan Bisnis",
        location: "Yogyakarta",
        period: "2023 – 2024",
        highlights: [
          "Mengelola anggaran tahunan sebesar Rp145 juta untuk 12 program kerja dengan laporan audit bebas temuan.",
        ],
      },
    ],
    skills: [
      "Microsoft Excel (Pivot & VLOOKUP)",
      "Analisis Operasional",
      "Riset Pasar",
      "SQL Dasar",
      "Google Workspace",
      "Penyusunan SOP",
    ],
    certifications: ["BNSP Certified Junior Business Analyst (2025)"],
  },
  {
    id: "sample-admin-operasional",
    draftTitle: "Contoh — Admin Operasional & Logistik",
    updatedAt: "2026-11-23T09:00:00.000Z",
    templateId: "harvard",
    cvLocale: "id",
    hiddenSections: ["projects", "organizations"],
    fullName: "Bagas Wicaksono",
    headline: "Staf Administrasi Operasional & Manajemen Inventaris",
    contact: {
      email: "bagas.wicaksono@example.id",
      phone: "+62 857 2211 9080",
      location: "Surabaya, Indonesia",
      linkedin: "",
      portfolio: "",
    },
    summary:
      "Staf Administrasi Operasional berpengalaman 4 tahun mengelola rekonsiliasi inventaris gudang, pemrosesan invoice harian, serta koordinasi pengiriman lintas vendor dengan tingkat akurasi data 99%.",
    experiences: [
      {
        id: "exp-ao-1",
        role: "Admin Operasional & Gudang",
        company: "PT Logistik Prima Timur",
        location: "Surabaya",
        period: "Mar 2023 – Sekarang",
        highlights: [
          "Mengelola rekonsiliasi stok harian dan 120+ invoice per minggu menggunakan Microsoft Excel dengan tingkat akurasi 99%.",
          "Mengurangi keterlambatan dokumen surat jalan sebesar 25% melalui penjadwalan ulang alur serah terima kurir.",
        ],
      },
    ],
    projects: [],
    educations: [
      {
        id: "edu-ao-1",
        institution: "Universitas Airlangga",
        degree: "D3",
        fieldOfStudy: "Administrasi Perkantoran",
        location: "Surabaya",
        period: "2018 – 2021",
        gpa: "3.61/4.00",
        highlights: [],
      },
    ],
    organizations: [],
    skills: [
      "Rekonsiliasi Stok",
      "Microsoft Excel",
      "SAP Inventory",
      "Pengelolaan Invoice",
      "Koordinasi Vendor",
    ],
    certifications: ["Sertifikat Administrasi Logistik Dasar (2022)"],
  },
];

/**
 * Finds a starter sample CV by its ID.
 */
export function getSampleCvById(id: string): CvDocument | undefined {
  return SAMPLE_CV_DRAFTS.find((sample) => sample.id === id);
}
