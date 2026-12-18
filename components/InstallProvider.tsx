"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { trackEvent } from "@/lib/gtag";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface InstallState {
  /** Chrome·Edge·삼성 인터넷에서 1탭 설치 창을 띄울 수 있는 상태 */
  canInstall: boolean;
  /** 이미 홈 화면 앱으로 열려 있는지 */
  isStandalone: boolean;
  isIOS: boolean;
  /** 설치 창 호출 — 결과(accepted/dismissed/unavailable)를 돌려준다 */
  promptInstall: () => Promise<"accepted" | "dismissed" | "unavailable">;
}

const INITIAL: InstallState = {
  canInstall: false,
  isStandalone: false,
  isIOS: false,
  promptInstall: async () => "unavailable",
};

const InstallContext = createContext<InstallState>(INITIAL);

function detectIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const iOS = /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && "ontouchend" in document);
  return iOS && !/CriOS|FxiOS|EdgiOS/.test(ua);
}

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const byMedia = window.matchMedia("(display-mode: standalone)").matches;
  const bySafari = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return byMedia || bySafari;
}

/** beforeinstallprompt 를 붙잡아 두고, 원할 때 1탭 설치 창을 띄운다.
 *  서비스 워커 등록도 여기서 한 번만 한다.
 */
export function InstallProvider({ children }: { children: React.ReactNode }) {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    setIsStandalone(detectStandalone());
    setIsIOS(detectIOS());

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setPromptEvent(null);
      setIsStandalone(true);
      trackEvent("app_installed", { via: "browser_prompt" });
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    const media = window.matchMedia("(display-mode: standalone)");
    const onMedia = () => setIsStandalone(detectStandalone());
    media.addEventListener("change", onMedia);

    // 홈 화면 앱으로 열렸다면 한 번 기록해 둔다(설치 후 첫 실행).
    if (detectStandalone()) {
      try {
        if (!sessionStorage.getItem("bm.installed.logged")) {
          sessionStorage.setItem("bm.installed.logged", "1");
          trackEvent("app_installed", { via: "standalone_launch" });
        }
      } catch {
        // 저장소를 못 쓰면 계측만 건너뛴다
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      media.removeEventListener("change", onMedia);
    };
  }, []);

  useEffect(() => {
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // 등록 실패는 조용히 넘어간다 — 오프라인만 안 될 뿐 앱은 그대로 돈다
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  const promptInstall = useCallback(async () => {
    if (!promptEvent) return "unavailable" as const;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      setPromptEvent(null);
      if (choice.outcome === "accepted") {
        trackEvent("install_accept", { method: "browser_prompt" });
        return "accepted" as const;
      }
      return "dismissed" as const;
    } catch {
      return "unavailable" as const;
    }
  }, [promptEvent]);

  const value = useMemo<InstallState>(
    () => ({ canInstall: Boolean(promptEvent), isStandalone, isIOS, promptInstall }),
    [promptEvent, isStandalone, isIOS, promptInstall],
  );

  return <InstallContext.Provider value={value}>{children}</InstallContext.Provider>;
}

export function useInstall(): InstallState {
  return useContext(InstallContext);
}
