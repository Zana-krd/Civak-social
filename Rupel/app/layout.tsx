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
  metadataBase: new URL("https://rupel.app"),
  title: "Rûpel — tora civakî ya kurdî",
  description: "Rûpel — tora civakî ya kurdî · تۆڕی کۆمەڵایەتیی کوردی",
  applicationName: "Rûpel",
  alternates: { canonical: "/" },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon.png", sizes: "256x256", type: "image/png" },
    ],
    apple: "/apple-icon.png",
  },
  appleWebApp: { capable: true, title: "Rûpel", statusBarStyle: "default" },
  openGraph: {
    type: "website",
    url: "https://rupel.app",
    title: "Rûpel — tora civakî ya kurdî",
    siteName: "Rûpel",
    description: "Tora civakî ya kurdî · تۆڕی کۆمەڵایەتیی کوردی",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "Rûpel" }],
  },
  twitter: { card: "summary", title: "Rûpel", description: "Tora civakî ya kurdî · تۆڕی کۆمەڵایەتیی کوردی", images: ["/icons/icon-512.png"] },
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
