import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "DevPulse — Geliştirici Odaklı Kişisel Gelişim ve Proje Takip Platformu",
  description:
    "Günlük çalışma rutinlerinizi, yazılım projelerinizi, algoritma pratiklerinizi ve odak oturumlarınızı tek merkezden yönetin.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr" className="dark">
      <body className="min-h-screen bg-[#09090b] text-zinc-100 font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
      </body>
    </html>
  );
}
