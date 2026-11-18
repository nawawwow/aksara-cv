import type { Metadata } from "next";
import { SiteHeader } from "@/components/ui";
import { TemplateShowcase } from "@/components/preview";

export const metadata: Metadata = {
  title: "Galeri Template CV ATS & Gaya Harvard",
  description:
    "Pilih template CV ATS kolom tunggal gaya Harvard atau Modern ATS berbahasa Indonesia dan Inggris. Gratis tanpa watermark untuk ekspor PDF dan DOCX.",
};

export default function TemplateAtsPage() {
  return (
    <main className="mx-auto min-h-screen max-w-[1200px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-8">
        <SiteHeader activePath="/template-ats" />
      </div>
      <TemplateShowcase />
    </main>
  );
}
