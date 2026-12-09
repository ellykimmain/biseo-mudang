/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // tesseract.js 는 워커 스크립트를 런타임에 찾으므로 번들에 넣지 않고 node_modules 그대로 쓴다.
  serverExternalPackages: ["tesseract.js", "tesseract.js-core"],
  // 명함 OCR 언어 데이터(kor·eng)를 서버 함수에 함께 담는다.
  outputFileTracingIncludes: {
    "/api/ocr/card": ["./public/tessdata/**"],
  },
};

export default nextConfig;
