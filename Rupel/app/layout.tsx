import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Rûpel",
    template: "%s · Rûpel",
  },
  description:
    "Rûpel — tora civakî ya bi kurdî. Post biweşîne, hevalên xwe bişopîne û bi Kurmancî û Soranî biaxive.",
  applicationName: "Rûpel",
  openGraph: {
    title: "Rûpel",
    description: "Tora civakî ya bi kurdî — Kurmancî û Soranî.",
    siteName: "Rûpel",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#f59e0b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ku" suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
