import Link from "next/link";
import { AtsBadge, DossierCard, SiteHeader, buttonClassName } from "@/components/ui";
import { SAMPLE_CV_DRAFTS } from "@/lib/cv-fixtures";

const VALUE_PILLARS = [
  {
    title: "Tanpa Paywall Saat Unduh",
    badge: "Rp0 Selamanya",
    description:
      "Tidak ada jebakan langganan setelah Anda lelah mengisi CV 45 menit. Pratinjau A4 dan unduh PDF maupun DOCX sepenuhnya gratis tanpa watermark.",
  },
  {
    title: "100% Terbaca Parser ATS",
    badge: "Kolom Tunggal",
    description:
      "Ekspor PDF menghasilkan teks vektor asli dan DOCX bebas kotak teks mengambang, sehingga sistem HR seperti Workday, Greenhouse, dan Talenta membaca data Anda secara utuh.",
  },
  {
    title: "AI & Diagnostik Bahasa Indonesia",
    badge: "id-ID Native",
    description:
      "Dilengkapi pemeriksa skor ATS deterministik, chip kata kerja aktif Indonesia, dan asisten AI untuk mengubah catatan kerja mentah menjadi pencapaian terukur.",
  },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[1200px] flex-col justify-between px-4 py-8 sm:px-6 lg:px-8">
      <SiteHeader activePath="/" />

      <div className="my-10 space-y-14">
        <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-6 lg:col-span-7">
            <AtsBadge variant="pass">100% GRATIS · TANPA PAYWALL · ATS-READY</AtsBadge>
            <h1 className="font-serif text-[42px] leading-[1.1] tracking-[-0.02em] text-primary sm:text-[48px]">
              Tulis CV berstandar Harvard, lolos sistem ATS tanpa jebakan bayar saat unduh.
            </h1>
            <p className="max-w-2xl text-base leading-[1.6] text-secondary">
              AksaraCV dirancang khusus untuk pencari kerja Indonesia. Sunting CV dari HP atau
              desktop, pantau skor kecocokan kata kunci secara real-time, lalu ekspor PDF dan DOCX
              bersih tanpa watermark.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/buat-cv" className={buttonClassName("primary", "px-6")}>
                Mulai Buat CV Sekarang
              </Link>
              <Link href="/cek-ats" className={buttonClassName("secondary", "px-6")}>
                Uji CV Anda dengan Job Desc
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <DossierCard
              title="Ringkasan Kesiapan ATS"
              action={<AtsBadge variant="pass">ATS 94/100</AtsBadge>}
            >
              <ul className="space-y-3 text-sm leading-relaxed text-secondary">
                <li>• Tata letak kolom tunggal tanpa tabel atau kotak teks mengambang</li>
                <li>• Data tersimpan lokal di browser Anda (IndexedDB, tanpa login wajib)</li>
                <li>• Mendukung label bagian CV Bahasa Indonesia &amp; Bahasa Inggris</li>
                <li>• Ekspor PDF vektor &amp; DOCX resmi bebas watermark</li>
              </ul>
            </DossierCard>
          </div>
        </section>

        <section aria-label="Keunggulan AksaraCV" className="grid gap-6 md:grid-cols-3">
          {VALUE_PILLARS.map((pillar) => (
            <DossierCard
              key={pillar.title}
              title={pillar.title}
              action={<AtsBadge variant="neutral">{pillar.badge}</AtsBadge>}
            >
              <p className="text-sm leading-relaxed text-secondary">{pillar.description}</p>
            </DossierCard>
          ))}
        </section>

        <section
          aria-label="Contoh Template Siap Pakai"
          className="rounded-md border border-outline bg-surface-subtle p-6 sm:p-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-outline pb-5">
            <div className="space-y-1">
              <h2 className="text-2xl font-semibold tracking-[-0.01em] text-primary">
                Mulai dari Contoh CV Indonesia Terstruktur
              </h2>
              <p className="text-sm text-secondary">
                Pilih contoh profil sesuai jalur karier Anda, lalu sesuaikan langsung di editor.
              </p>
            </div>
            <Link href="/template-ats" className={buttonClassName("secondary")}>
              Lihat Semua Template ATS
            </Link>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {SAMPLE_CV_DRAFTS.map((sample) => (
              <DossierCard
                key={sample.id}
                title={sample.draftTitle.replace(/^Contoh —\s*/, "")}
                description={sample.headline}
                action={
                  <AtsBadge variant="neutral">
                    {sample.templateId === "harvard" ? "Harvard" : "Modern ATS"}
                  </AtsBadge>
                }
              >
                <div className="space-y-4">
                  <p className="line-clamp-3 text-sm text-secondary">{sample.summary}</p>
                  <Link
                    href={`/buat-cv?template=${sample.templateId}&sample=${sample.id}`}
                    className={buttonClassName("primary", "w-full")}
                  >
                    Pakai Contoh Ini
                  </Link>
                </div>
              </DossierCard>
            ))}
          </div>
        </section>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-outline pt-6 text-sm text-secondary">
        <span>AksaraCV · Studio CV ATS Berbahasa Indonesia · Lisensi GNU AGPLv3</span>
        <div className="flex flex-wrap gap-4">
          <Link href="/template-ats" className="underline underline-offset-4 hover:text-primary">
            Template ATS
          </Link>
          <Link href="/cek-ats" className="underline underline-offset-4 hover:text-primary">
            Cek Skor ATS
          </Link>
          <Link href="/buat-cv" className="underline underline-offset-4 hover:text-primary">
            Editor CV
          </Link>
        </div>
      </footer>
    </main>
  );
}
