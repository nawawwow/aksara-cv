import type { Metadata } from "next";
import { CvEditorWorkspace } from "@/components/editor";
import { SiteHeader } from "@/components/ui";
import { templateIdSchema, type TemplateId } from "@/lib/cv-schema";

export const metadata: Metadata = {
  title: "Buat CV ATS Gratis",
  description:
    "Editor CV split-pane real-time dengan template Harvard & Modern ATS, skor ATS otomatis, bantuan AI Bahasa Indonesia, serta unduh PDF dan DOCX gratis.",
};

interface BuatCvPageProps {
  searchParams: Promise<{ template?: string; sample?: string }>;
}

export default async function BuatCvPage({ searchParams }: BuatCvPageProps) {
  const params = await searchParams;
  const parsedTemplate = templateIdSchema.safeParse(params.template);
  const initialTemplate: TemplateId | undefined = parsedTemplate.success
    ? parsedTemplate.data
    : undefined;

  return (
    <main className="mx-auto min-h-screen max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 print:p-0">
      <div className="mb-6">
        <SiteHeader activePath="/buat-cv" />
      </div>
      <CvEditorWorkspace initialTemplate={initialTemplate} initialSampleId={params.sample} />
    </main>
  );
}
