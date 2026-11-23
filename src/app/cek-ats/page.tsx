import { redirect } from "next/navigation";

/**
 * Legacy /cek-ats standalone page redirects cleanly into the unified editor's ATS sidebar drawer.
 */
export default function CekAtsRedirectPage() {
  redirect("/");
}
