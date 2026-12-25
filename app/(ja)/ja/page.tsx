import KiriApp from "@/components/ja/KiriApp";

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
      <KiriApp />
    </>
  );
}
