import { redirect } from "next/navigation";

interface BuatCvPageProps {
  searchParams: Promise<{ sample?: string }>;
}

/**
 * Preserves legacy /buat-cv bookmarks by redirecting cleanly to the root inline Harvard editor.
 */
export default async function BuatCvPage({ searchParams }: BuatCvPageProps) {
  const params = await searchParams;
  if (params.sample) {
    redirect(`/?sample=${encodeURIComponent(params.sample)}`);
  }
  redirect("/");
}
