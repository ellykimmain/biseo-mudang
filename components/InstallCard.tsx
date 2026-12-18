"use client";

import { useEffect, useState } from "react";
import { useInstall } from "@/components/InstallProvider";
import { Sheet } from "@/components/ui";
import { trackEvent } from "@/lib/gtag";
import { collectBackup, copyText, encodeRecoveryCode } from "@/lib/backup";
import { toast } from "@/lib/toast";

/** 홈 화면에 앱처럼 설치 — Android/Chrome은 1탭, iOS는 공유 시트 안내(+저장소 분리 경고). */
export function InstallCard({
  variant = "row",
  onDismiss,
}: {
  variant?: "ribbon" | "row";
  onDismiss?: () => void;
}) {
  const { canInstall, isStandalone, isIOS, promptInstall } = useInstall();
  const [guideOpen, setGuideOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isStandalone) return;
    if (canInstall || isIOS) {
      trackEvent("install_prompt_view", { platform: canInstall ? "chromium" : "ios" });
    }
  }, [canInstall, isIOS, isStandalone]);

  if (isStandalone) {
    if (variant === "ribbon") return null;
    return (
      <div className="flex items-center gap-2 px-5 py-4">
        <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-green/10 text-green">✓</span>
        <span className="text-[13.5px] font-medium text-[#4C5056]">홈 화면 앱으로 열려 있어요</span>
      </div>
    );
  }

  const start = async () => {
    if (isIOS || !canInstall) {
      setGuideOpen(true);
      return;
    }
    setBusy(true);
    const result = await promptInstall();
    setBusy(false);
    if (result === "accepted") {
      toast("홈 화면에 추가했어요");
      onDismiss?.();
    }
  };

  const copyCode = async () => {
    setBusy(true);
    try {
      const code = await encodeRecoveryCode(await collectBackup(false));
      const ok = await copyText(code);
      toast(ok ? "복구 코드를 복사했어요. 설치 후 붙여 넣으면 됩니다" : "복사하지 못했어요. 설정에서 백업 파일로 옮겨 주세요", ok ? "info" : "error");
    } catch {
      toast("백업 코드를 만들지 못했어요", "error");
    } finally {
      setBusy(false);
    }
  };

  const button = (
    <button
      onClick={() => void start()}
      disabled={busy}
      className="press shrink-0 rounded-full bg-green px-4 py-2.5 text-[13px] font-bold leading-none text-white"
    >
      {variant === "ribbon" ? "📲 앱처럼 설치" : "📲 홈 화면에 앱처럼 설치"}
    </button>
  );

  return (
    <>
      {variant === "ribbon" ? (
        <div className="animate-ribbon-in mt-4 flex items-center justify-between gap-3 rounded-[20px] bg-green-soft/70 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[13px] font-bold leading-snug text-[#2F4A3E]">홈 화면에 두고 쓰시겠어요?</p>
            <p className="mt-0.5 truncate text-[11.5px] text-[#5F6F66]">주소창 없이 1초에 열립니다</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {button}
            {onDismiss ? (
              <button
                onClick={onDismiss}
                aria-label="설치 안내 닫기"
                className="grid h-7 w-7 place-items-center rounded-full text-[#8A9691]"
              >
                ✕
              </button>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold text-ink">홈 화면에 앱처럼 설치</p>
            <p className="mt-0.5 text-[12px] leading-snug text-muted">주소창 없이 열리고, 저장도 더 안전해집니다</p>
          </div>
          {button}
        </div>
      )}

      <Sheet
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title={isIOS ? "아이폰에 추가하는 방법" : "홈 화면에 추가하는 방법"}
        subtitle={isIOS ? "Safari 하단의 공유 버튼을 눌러 주세요." : "브라우저 메뉴에서 '앱 설치'를 골라 주세요."}
      >
        <div className="space-y-4 pb-2">
          <ol className="space-y-2.5">
            {(isIOS
              ? [
                  "Safari로 이 화면을 연 상태에서, 아래쪽 가운데 공유 버튼(⬆️ 네모)을 누릅니다.",
                  "목록에서 '홈 화면에 추가'를 고릅니다.",
                  "오른쪽 위 '추가'를 누르면 홈 화면에 비서무당이 생깁니다.",
                ]
              : [
                  "오른쪽 위 브라우저 메뉴(⋮)를 엽니다.",
                  "'앱 설치' 또는 '홈 화면에 추가'를 고릅니다.",
                  "이름을 확인하고 '설치'를 누릅니다.",
                ]
            ).map((step, index) => (
              <li key={step} className="flex gap-3 rounded-[16px] bg-canvas px-4 py-3">
                <span className="num grid h-6 w-6 shrink-0 place-items-center rounded-full bg-green text-[12px] font-bold text-white">
                  {index + 1}
                </span>
                <span className="text-[13.5px] leading-[1.55] text-[#3D4147]">{step}</span>
              </li>
            ))}
          </ol>

          {isIOS ? (
            <div className="rounded-[16px] bg-amber-soft px-4 py-3.5">
              <p className="text-[12.5px] font-bold text-[#8A5E00]">설치 전에 백업 코드를 복사해 두세요</p>
              <p className="mt-1 text-[12px] leading-[1.6] text-[#7A5A12]">
                아이폰은 홈 화면 앱의 저장 공간이 Safari와 따로 생깁니다. 지금 명식을 설치본에서 다시 입력하지
                않으려면 복구 코드를 복사해 두고, 설치 후 설정 → 내 데이터 백업에서 붙여 넣으세요.
                <br />
                Safari 탭으로만 쓰면 7일 뒤 저장이 지워질 수 있어, 홈 화면 앱이 더 안전합니다.
              </p>
              <button
                onClick={() => void copyCode()}
                disabled={busy}
                className="press mt-2.5 w-full rounded-full bg-[#8A5E00] py-3 text-[13px] font-bold text-white"
              >
                복구 코드 복사
              </button>
            </div>
          ) : null}

          <p className="text-[11.5px] leading-relaxed text-faint">
            설치는 무료이고, 로그인도 필요 없습니다. 데이터는 계속 이 기기에만 저장됩니다.
          </p>
        </div>
      </Sheet>
    </>
  );
}
