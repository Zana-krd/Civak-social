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
  title: "Rûpel",
  description: "Rûpel — tora civakî ya kurdî · تۆڕی کۆمەڵایەتیی کوردی",
  applicationName: "Rûpel",
  appleWebApp: { capable: true, title: "Rûpel", statusBarStyle: "default" },
  openGraph: { title: "Rûpel", siteName: "Rûpel", description: "Tora civakî ya kurdî" },
};

export const viewport: Viewport = {
  themeColor: "#FBBF24",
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
