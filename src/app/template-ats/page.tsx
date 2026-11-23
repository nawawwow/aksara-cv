import { redirect } from "next/navigation";

/**
 * Legacy multi-template gallery redirects cleanly to the Pure Harvard editor at root.
 */
export default function TemplateAtsPage() {
  redirect("/");
}
