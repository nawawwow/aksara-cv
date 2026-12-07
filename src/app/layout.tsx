import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { JetBrains_Mono, Plus_Jakarta_Sans, Source_Serif_4 } from "next/font/google";
import "@/styles/globals.css";

const sourceSerif4 = Source_Serif_4({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-source-serif-4",
  display: "swap",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  manifest: "/site.webmanifest",
  title: {
    default: "AksaraCV — Editor CV Harvard ATS Gratis Tanpa Paywall",
    template: "%s | AksaraCV",
  },
  description:
    "Tulis sekali, lolos ATS, tanpa paywall. Editor CV Harvard A4 bergaya Google Docs dilengkapi Wawancara AI bersuara, impor PDF/DOCX, skor ATS deterministik di browser, serta unduh PDF & DOCX gratis tanpa watermark.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: appUrl,
    siteName: "AksaraCV",
    title: "AksaraCV — Editor CV Harvard ATS Gratis Tanpa Paywall",
    description:
      "Tulis sekali, lolos ATS, tanpa paywall. Editor CV Harvard bergaya Google Docs dengan Wawancara AI, impor PDF/DOCX, skor ATS live & unduh PDF/DOCX gratis.",
  },
  twitter: {
    card: "summary_large_image",
    title: "AksaraCV — Editor CV Harvard ATS Gratis Tanpa Paywall",
    description:
      "Editor CV Harvard A4 bergaya Google Docs dengan Wawancara AI, impor PDF/DOCX, skor ATS di browser & ekspor PDF/DOCX gratis tanpa watermark.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Vercel Edge serves /_vercel/insights/* and /_vercel/speed-insights/* only on Vercel deployments;
  // skipping them in CI/self-hosted builds prevents 404 MIME console errors during `next start`.
  const enableVercelTelemetry = process.env.VERCEL === "1";

  return (
    <html
      lang="id"
      className={`${sourceSerif4.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen bg-surface-subtle font-sans text-on-surface antialiased print:bg-white">
        {children}
        {enableVercelTelemetry ? (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        ) : null}
      </body>
    </html>
  );
}
