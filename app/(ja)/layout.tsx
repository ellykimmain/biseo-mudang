import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import "../fonts.css";
import "../globals.css";
import "./ja/kiri.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://biseo-mudang.vercel.app";
const TITLE = "キリ｜四柱とタロット";
const DESCRIPTION = "流れてくる四柱推命が当たらない人へ。命式を正しく出して、今の一手だけ読む。";
const GOOGLE_SITE_VERIFICATION = "gsuswrGxjHzm9tZimDRWrHbsXD5ndV3qA4qGnl0xljA";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "キリ",
  keywords: ["キリ", "四柱とタロット", "四柱推命", "命式", "タロット占い", "2027年運勢", "占い"],
  alternates: {
    canonical: "/ja",
    languages: {
      "ko-KR": "/",
      "ja-JP": "/ja",
      "x-default": "/",
    },
  },
  verification: { google: GOOGLE_SITE_VERIFICATION },
  openGraph: {
    type: "website",
    url: "/ja",
    siteName: TITLE,
    locale: "ja_JP",
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: "/ja/og-kiri.png",
        width: 1200,
        height: 630,
        alt: "キリ｜四柱とタロット",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/ja/og-kiri.png"],
  },
  robots: { index: true, follow: true },
  manifest: "/kiri-manifest.json",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "キリ" },
  formatDetection: { telephone: false, address: false, email: false },
  icons: {
    icon: [
      { url: "/icon.png", sizes: "512x512", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#0B0F1A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

/** キリ｜四柱とタロット — 日本語版のルートレイアウト。韓国版(`/`)とは配色もフォントも別なので html ごと分ける。 */
export default function JaRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja" className="kiri-html">
      <body className="font-sans antialiased">
        {children}
        <Analytics />
        <GoogleAnalytics />
      </body>
    </html>
  );
}
