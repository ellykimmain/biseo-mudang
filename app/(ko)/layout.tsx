import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { GoogleAnalytics } from "@/components/GoogleAnalytics";
import "../fonts.css";
import "../globals.css";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://biseo-mudang.vercel.app";
const TITLE = "비서무당 · 판단을 정리하는 비서";
const DESCRIPTION =
  "생년월일 한 칸이면 오늘의 판단, 미팅·계약에 좋은 시간, 이번 주 택일까지. 로그인 없이 이 기기에만 저장하는 비즈니스 비서.";
const OG_TITLE = "오늘의 판단, 생년월일 한 칸이면 됩니다";
const OG_DESCRIPTION =
  "사주·베딕·수비학·타로 4체계를 교차해 오늘의 판단과 미팅·계약에 좋은 시간대를 정리합니다. 로그인 없음 · 기기에만 저장.";
const GOOGLE_SITE_VERIFICATION = "gsuswrGxjHzm9tZimDRWrHbsXD5ndV3qA4qGnl0xljA";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "비서무당",
  keywords: ["비서무당", "택일", "오늘의 운세", "손없는날", "미팅 시간", "계약 택일", "사주", "비즈니스 비서"],
  alternates: {
    canonical: "/",
    languages: {
      "ko-KR": "/",
      "ja-JP": "/ja",
      "x-default": "/",
    },
  },
  verification: { google: GOOGLE_SITE_VERIFICATION },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "비서무당",
    locale: "ko_KR",
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "비서무당 — 오늘의 판단을 정리하는 비서",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: OG_TITLE,
    description: OG_DESCRIPTION,
    images: ["/og.png"],
  },
  robots: { index: true, follow: true },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "비서무당",
  },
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
  themeColor: "#F6F7F9",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

/**
 * 첫 페인트 전에 저장된 명식이 있는지 표시한다.
 * 재방문자는 온보딩 화면을 한 프레임도 보지 않고 Today로 넘어간다(html[data-profile="1"]).
 */
const PROFILE_PROBE = `try{if(window.localStorage.getItem("biseo-mudang.profile.v1")){document.documentElement.dataset.profile="1"}}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="font-sans antialiased">
        <script suppressHydrationWarning dangerouslySetInnerHTML={{ __html: PROFILE_PROBE }} />
        {children}
        <Analytics />
        <GoogleAnalytics />
      </body>
    </html>
  );
}
