import type { Metadata } from "next";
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
  weight: ["400", "500", "600", "700"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "AksaraCV — Editor CV Harvard ATS Gratis Tanpa Paywall",
    template: "%s | AksaraCV",
  },
  description:
    "Tulis CV Harvard ATS langsung di atas lembaran A4 seperti Google Docs. Dilengkapi blok isian siap ketik, skor ATS deterministik, bantuan AI Bahasa Indonesia, serta ekspor PDF & DOCX gratis tanpa watermark.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: appUrl,
    siteName: "AksaraCV",
    title: "AksaraCV — Editor CV Harvard ATS Gratis Tanpa Paywall",
    description:
      "Editor CV Harvard ATS bergaya Google Docs berbahasa Indonesia dengan ekspor PDF dan DOCX gratis tanpa watermark.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${sourceSerif4.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen bg-surface-subtle font-sans text-on-surface antialiased print:bg-white">
        {children}
      </body>
    </html>
  );
}
