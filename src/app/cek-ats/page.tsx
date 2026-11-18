import type { Metadata } from "next";
import { AtsCheckerWorkspace } from "@/components/ats";
import { SiteHeader } from "@/components/ui";

export const metadata: Metadata = {
  title: "Cek Skor ATS CV Gratis",
  description:
    "Uji kesiapan CV Anda terhadap sistem ATS dan deskripsi lowongan kerja. Mendukung draf AksaraCV, tempel teks, serta unggah PDF/DOCX 100% privat di browser.",
};

export default function CekAtsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-8">
        <SiteHeader activePath="/cek-ats" />
      </div>
      <AtsCheckerWorkspace />
    </main>
  );
}
