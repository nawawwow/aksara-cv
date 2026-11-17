import type { Metadata } from "next";
import { Instrument_Serif, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import "@/styles/globals.css";

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-instrument-serif",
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
    default: "AksaraCV — Pembuat CV ATS Bahasa Indonesia Gratis Tanpa Paywall",
    template: "%s | AksaraCV",
  },
  description:
    "Buat CV ATS standar Harvard dan Modern ATS dalam Bahasa Indonesia secara gratis. Pratinjau A4 real-time, skor ATS deterministik, bantuan AI, dan unduh PDF/DOCX tanpa watermark.",
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: appUrl,
    siteName: "AksaraCV",
    title: "AksaraCV — Pembuat CV ATS Bahasa Indonesia Gratis Tanpa Paywall",
    description:
      "Platform pembuat CV ATS berbahasa Indonesia dengan ekspor PDF dan DOCX gratis tanpa watermark.",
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
      className={`${instrumentSerif.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen bg-neutral font-sans text-on-surface antialiased">
        {children}
      </body>
    </html>
  );
}
