import { CvEditorWorkspace } from "@/components/editor";

interface HomePageProps {
  searchParams: Promise<{ sample?: string }>;
}

/**
 * Root route opens directly into the Google Docs-style Pure Harvard CV inline editor.
 */
export default async function HomePage({ searchParams }: HomePageProps) {
  const params = await searchParams;
  return <CvEditorWorkspace initialSampleId={params.sample} />;
}
