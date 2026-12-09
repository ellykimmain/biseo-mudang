/**
 * GA4 (gtag.js) — 비서무당 웹 스트림
 * 측정 ID는 NEXT_PUBLIC_GA_ID로 덮어쓸 수 있고, 없으면 기본값을 쓴다.
 */
export const GA_ID = process.env.NEXT_PUBLIC_GA_ID || "G-QYC2785TTZ";

type GtagParams = Record<string, string | number | boolean | undefined>;

type GtagWindow = Window & {
  gtag?: (...args: unknown[]) => void;
  dataLayer?: unknown[];
};

/** 커스텀 이벤트 전송. 스크립트가 아직 없으면 dataLayer에 넣어 두고 로드 후 함께 전송된다. */
export function trackEvent(name: string, params?: GtagParams) {
  if (typeof window === "undefined") return;
  const w = window as GtagWindow;
  if (typeof w.gtag === "function") {
    w.gtag("event", name, params ?? {});
    return;
  }
  w.dataLayer = w.dataLayer || [];
  w.dataLayer.push({ event: name, ...(params ?? {}) });
}
