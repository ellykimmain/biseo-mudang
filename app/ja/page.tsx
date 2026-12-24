import type { Metadata, Viewport } from "next";
import KiriApp from "@/components/ja/KiriApp";
import "./kiri.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://biseo-mudang.vercel.app";
const TITLE = "キリ｜四柱とタロット";
const DESCRIPTION = "流れてくる四柱推命が当たらない人へ。命式を正しく出して、今の一手だけ読む。";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "キリ",
  keywords: ["キリ", "四柱とタロット", "四柱推命", "命式", "タロット占い", "2027年運勢", "占い"],
  alternates: { canonical: "/ja" },
  openGraph: {
    type: "website",
    url: "/ja",
    siteName: TITLE,
    locale: "ja_JP",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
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

/** キリ｜四柱とタロット — 日本語版。韓国版(`/`)とはレイアウトも配色も別。 */
export default function KiriPage() {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+JP:wght@400;500;600&family=Noto+Serif+JP:wght@500;600&display=swap"
      />
      <script
        dangerouslySetInnerHTML={{
          __html: `try{document.documentElement.lang="ja";document.documentElement.classList.add("kiri-html")}catch(e){}`,
        }}
      />
      <KiriApp />
    </>
  );
}
