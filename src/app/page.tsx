import Link from "next/link";
import { AtsBadge, DossierCard, SiteHeader, buttonClassName } from "@/components/ui";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[1200px] flex-col justify-between px-4 py-8 sm:px-6 lg:px-8">
      <SiteHeader activePath="/" />

      <section className="my-12 grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-6 lg:col-span-7">
          <AtsBadge variant="pass">100% GRATIS · TANPA PAYWALL · ATS-READY</AtsBadge>
          <h1 className="font-serif text-[48px] leading-[1.1] tracking-[-0.02em] text-primary">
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
              <li>• Data tersimpan lokal di browser Anda (tanpa login wajib)</li>
              <li>• Mendukung label bagian CV Bahasa Indonesia &amp; Bahasa Inggris</li>
              <li>• Ekspor PDF vektor &amp; DOCX resmi bebas watermark</li>
            </ul>
          </DossierCard>
        </div>
      </section>

      <footer className="border-t border-outline pt-6 text-sm text-secondary">
        AksaraCV · Studio CV ATS Berbahasa Indonesia · Lisensi GNU AGPLv3
      </footer>
    </main>
  );
}
