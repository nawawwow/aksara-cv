import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-[1200px] flex-col justify-between px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-outline pb-6">
        <Link href="/" className="text-xl font-bold tracking-tight text-primary">
          AksaraCV
        </Link>
        <nav aria-label="Navigasi utama" className="flex flex-wrap items-center gap-3">
          <Link
            href="/template-ats"
            className="inline-flex min-h-[44px] items-center rounded-sm border border-outline bg-surface px-4 text-[13px] font-semibold tracking-[0.02em] text-primary transition-colors hover:bg-surface-subtle"
          >
            Template ATS
          </Link>
          <Link
            href="/cek-ats"
            className="inline-flex min-h-[44px] items-center rounded-sm border border-outline bg-surface px-4 text-[13px] font-semibold tracking-[0.02em] text-primary transition-colors hover:bg-surface-subtle"
          >
            Cek Skor ATS
          </Link>
          <Link
            href="/buat-cv"
            className="inline-flex min-h-[44px] items-center rounded-sm bg-tertiary px-4 text-[13px] font-semibold tracking-[0.02em] text-on-tertiary transition-colors hover:bg-primary"
          >
            Buat CV Gratis
          </Link>
        </nav>
      </header>

      <section className="my-12 grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-6 lg:col-span-7">
          <span className="tabular-metric inline-flex items-center rounded-full bg-tertiary px-3 py-1 font-mono text-[13px] font-medium tracking-[0.04em] text-on-tertiary">
            100% GRATIS · TANPA PAYWALL · ATS-READY
          </span>
          <h1 className="font-serif text-[48px] leading-[1.1] tracking-[-0.02em] text-primary">
            Tulis CV berstandar Harvard, lolos sistem ATS tanpa jebakan bayar saat unduh.
          </h1>
          <p className="max-w-2xl text-base leading-[1.6] text-secondary">
            AksaraCV dirancang khusus untuk pencari kerja Indonesia. Sunting CV dari HP atau
            desktop, pantau skor kecocokan kata kunci secara real-time, lalu ekspor PDF dan DOCX
            bersih tanpa watermark.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <Link
              href="/buat-cv"
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm bg-tertiary px-6 text-[13px] font-semibold tracking-[0.02em] text-on-tertiary transition-colors hover:bg-primary"
            >
              Mulai Buat CV Sekarang
            </Link>
            <Link
              href="/cek-ats"
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-outline bg-surface px-6 text-[13px] font-semibold tracking-[0.02em] text-primary transition-colors hover:bg-surface-subtle"
            >
              Uji CV Anda dengan Job Desc
            </Link>
          </div>
        </div>

        <aside className="rounded-md border border-outline bg-surface p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-outline pb-4">
            <span className="text-sm font-semibold text-primary">Ringkasan Kesiapan ATS</span>
            <span className="tabular-metric rounded-full bg-tertiary px-3 py-1 font-mono text-[13px] font-medium text-on-tertiary">
              ATS 94/100
            </span>
          </div>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-secondary">
            <li>• Tata letak kolom tunggal tanpa tabel atau kotak teks mengambang</li>
            <li>• Data tersimpan lokal di browser Anda (tanpa login wajib)</li>
            <li>• Mendukung label bagian CV Bahasa Indonesia &amp; Bahasa Inggris</li>
            <li>• Ekspor PDF vektor &amp; DOCX resmi bebas watermark</li>
          </ul>
        </aside>
      </section>

      <footer className="border-t border-outline pt-6 text-sm text-secondary">
        AksaraCV · Studio CV ATS Berbahasa Indonesia · Lisensi GNU AGPLv3
      </footer>
    </main>
  );
}
