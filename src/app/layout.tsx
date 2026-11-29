import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SSCASN Explorer — Pencari Formasi CASN 2026",
  description:
    "Cari, saring, dan ekspor seluruh formasi CPNS & PPPK SSCASN BKN berdasarkan jurusan, instansi, jabatan, lokasi, gaji, dan usia.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full flex flex-col font-sans">{children}</body>
    </html>
  );
}
