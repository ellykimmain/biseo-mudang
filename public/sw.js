/* 비서무당 서비스 워커 — 앱 셸·정적 자산만 캐시한다.
 *
 * 원칙
 *  - GET 정적 자산은 stale-while-revalidate(먼저 보여 주고 뒤에서 갱신).
 *  - 화면 이동(navigate)은 네트워크 우선, 끊기면 마지막 앱 셸로 연다.
 *  - POST·/api/* 는 절대 캐시하지 않는다(판단 계산은 항상 서버에서 새로).
 *  - 다른 출처(GA4·Vercel Analytics)는 건드리지 않는다.
 */

const VERSION = "bm-v1-2026-12-18";
const SHELL_CACHE = `${VERSION}-shell`;
const RUNTIME_CACHE = `${VERSION}-runtime`;

const SHELL = [
  "/",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/mascot/mood-default.webp",
  "/og.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      await Promise.allSettled(SHELL.map((url) => cache.add(url)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/fonts/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.startsWith("/mascot/") ||
    /\.(?:woff2|png|webp|jpg|jpeg|svg|css|js|json)$/.test(url.pathname)
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return; // POST /api/* 는 손대지 않는다

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return; // GA4·Vercel Analytics 등 외부 요청
  if (url.pathname.startsWith("/api/")) return; // 판단·명함 OCR 은 항상 네트워크

  // 화면 이동 — 네트워크 우선, 실패하면 마지막 앱 셸
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          const cache = await caches.open(SHELL_CACHE);
          cache.put("/", fresh.clone()).catch(() => {});
          return fresh;
        } catch {
          const cached = await caches.match("/");
          if (cached) return cached;
          return new Response("오프라인입니다. 연결되면 다시 열어 주세요.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      })(),
    );
    return;
  }

  if (!isStaticAsset(url)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(RUNTIME_CACHE);
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
          return response;
        })
        .catch(() => undefined);

      if (cached) return cached;
      const fresh = await network;
      return fresh || new Response("", { status: 504, statusText: "offline" });
    })(),
  );
});
