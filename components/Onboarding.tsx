"use client";

import { useEffect, useRef, useState } from "react";
import type { DatePreview, Profile } from "@/lib/types";
import { DEFAULT_INDUSTRY, checkBirthDigits, formatBirthDigits } from "@/lib/birth";
import { STATUS_WORD } from "@/lib/status";
import { trackEvent } from "@/lib/gtag";
import { useCountUp } from "@/lib/motion";
import { Mascot } from "@/components/Mascot";
import { Icon, Pill } from "@/components/ui";
import { RestoreSheet } from "@/components/RestoreSheet";

/** 첫 화면 — 입력 0개로 오늘의 '날짜 기운'을 먼저 보여 주고, 생년월일 한 칸으로 결과로 넘어간다.
 *
 * SSR에서 이 화면이 그대로 첫 페인트가 된다(신규 방문자에게 "명식을 읽는 중…"을 보이지 않는다).
 * 직군·이름은 결과 화면으로 옮겼다. 여기서는 생년월일 8자리만 받는다.
 */
export function Onboarding({
  preview,
  onDone,
  onSample,
  onRestored,
}: {
  preview: DatePreview;
  onDone: (profile: Profile) => void | Promise<void>;
  onSample: () => void;
  onRestored: () => Promise<void> | void;
}) {
  const [value, setValue] = useState("");
  const [timeOpen, setTimeOpen] = useState(false);
  const [birthTime, setBirthTime] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [restoreOpen, setRestoreOpen] = useState(false);
  const startedRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const check = checkBirthDigits(value);
  const score = useCountUp(preview.score, 400);

  useEffect(() => {
    trackEvent("onboarding_view", { step: "preview", status: preview.status });
  }, [preview.status]);

  const submit = async () => {
    if (!check.ok || !check.date || submitting) return;
    setSubmitting(true);
    trackEvent("birth_complete", { entry: "first_run", has_birth_time: timeOpen && Boolean(birthTime) });
    trackEvent("birth_submit", {
      entry: "first_run",
      industry: DEFAULT_INDUSTRY,
      has_birth_time: timeOpen && Boolean(birthTime),
    });
    try {
      await onDone({
        name: "",
        birthDate: check.date,
        birthTime: timeOpen && birthTime ? birthTime : null,
        industry: DEFAULT_INDUSTRY,
        birthCity: "서울",
        createdAt: new Date().toISOString(),
      });
    } catch {
      // 저장에 실패해도 입력을 잃지 않는다 — App이 토스트로 이유를 알린다.
      setSubmitting(false);
    }
  };

  return (
    <div className="firstrun relative mx-auto flex min-h-screen w-full max-w-[440px] flex-col bg-canvas">
      <header className="flex items-center justify-between gap-2 px-5 pb-1 pt-4">
        <div className="flex items-center gap-2">
          <Mascot size={30} variant="compact" priority />
          <h1 className="text-[20px] font-bold tracking-[-0.045em] text-ink">비서무당</h1>
        </div>
        <span className="flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-1.5 text-[10.5px] font-semibold leading-none text-[#7B7F85] ring-1 ring-inset ring-black/[0.04]">
          <span className="h-1.5 w-1.5 rounded-full bg-green" />
          로그인 없음 · 기기에만 저장
        </span>
      </header>

      <main className="flex-1 px-5 pt-3">
        {/* 오늘 날짜 · 일진 */}
        <p className="rise text-[13.5px] font-medium text-muted">
          {preview.dateLabel}
          {preview.dayLabel ? <span className="text-[#C9CCD1]"> · </span> : null}
          {preview.dayLabel}
        </p>

        <section className="mt-1 flex items-start justify-between">
          <div className="min-w-0 flex-1 pt-1">
            <div className="rise flex items-end" style={{ animationDelay: "40ms" }}>
              <span className="num text-[56px] font-bold leading-[0.84] tracking-[-0.055em] text-ink">{score}</span>
              <span className="mb-[6px] ml-1 text-[18px] font-bold tracking-[-0.02em] text-ink">점</span>
              <span className="mb-[9px] ml-2 text-[11.5px] font-medium text-faint">날짜 기운</span>
            </div>
            <div className="rise mt-3" style={{ animationDelay: "90ms" }}>
              <Pill
                tone={preview.status === "good" ? "green" : preview.status === "avoid" ? "red" : "neutral"}
                className="px-3 py-1.5 text-[12px]"
              >
                오늘 흐름 {STATUS_WORD[preview.status]}
              </Pill>
            </div>
          </div>
          <Mascot size={132} className="-mr-2 -mt-3" priority />
        </section>

        <h2 className="rise mt-5 text-[25px] font-bold leading-[1.3] tracking-[-0.045em] text-ink" style={{ animationDelay: "140ms" }}>
          {preview.headline}
        </h2>
        <p className="rise mt-2.5 text-[14px] leading-[1.55] text-muted" style={{ animationDelay: "190ms" }}>
          {preview.line}
        </p>

        {/* 시간대 미리보기 */}
        <div className="rise mt-5 rounded-[22px] bg-card px-5 py-4 shadow-card" style={{ animationDelay: "240ms" }}>
          <div className="flex items-center gap-2.5">
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-green" />
            <span className="num shrink-0 text-[14.5px] font-bold tracking-[-0.01em] text-ink">{preview.bestTime}</span>
            <span className="min-w-0 truncate text-[13.5px] font-semibold text-[#2F4A3E]">{preview.bestLabel}</span>
          </div>
          <div className="mt-2 flex items-center gap-2.5">
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-amber" />
            <span className="num shrink-0 text-[14.5px] font-semibold tracking-[-0.01em] text-[#5A5E64]">{preview.avoidTime}</span>
            <span className="min-w-0 truncate text-[13px] text-muted">{preview.avoidLabel}은 이때 비워 두기</span>
          </div>
          <p className="mt-3 border-t border-line pt-2.5 text-[11.5px] leading-relaxed text-faint">
            날짜 기준 · 내 생일을 넣으면 달라져요
          </p>
        </div>

        <p className="rise mt-3 px-1 text-[11px] leading-[1.6] text-[#B5B8BD]" style={{ animationDelay: "265ms" }}>
          {preview.evidence}
        </p>

        <div className="rise mt-3 flex flex-wrap gap-1.5" style={{ animationDelay: "250ms" }}>
          {["4체계 교차", "미팅·계약 시간", "이번 주 택일"].map((label) => (
            <span
              key={label}
              className="rounded-full bg-white/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#7B7F85] ring-1 ring-inset ring-black/[0.03]"
            >
              {label}
            </span>
          ))}
        </div>

        {/* 생년월일 한 칸 */}
        <div className="rise mt-4" style={{ animationDelay: "290ms" }}>
          <label className="block rounded-[22px] bg-card px-5 pb-4 pt-3.5 shadow-card">
            <span className="block text-[12px] font-semibold text-faint">생년월일 8자리</span>
            <input
              ref={inputRef}
              value={value}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="bday"
              enterKeyHint="go"
              aria-label="생년월일 8자리"
              placeholder="19900315"
              maxLength={10}
              onChange={(e) => {
                if (!startedRef.current && e.target.value.replace(/\D/g, "").length > 0) {
                  startedRef.current = true;
                  trackEvent("birth_start", { entry: "first_run" });
                }
                setValue(formatBirthDigits(e.target.value));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") void submit();
              }}
              className="num mt-1 w-full bg-transparent text-[21px] font-semibold tracking-[0.03em] text-ink outline-none placeholder:text-[#D3D6DA]"
            />
            <p
              className={`mt-1 min-h-[17px] text-[12px] leading-snug ${
                check.ok ? "text-green" : check.full ? "text-red" : "text-faint"
              }`}
              aria-live="polite"
            >
              {check.ok ? check.label : check.full ? check.error : "예: 19900315 — 여덟 자리만 넣으면 됩니다"}
            </p>
          </label>

          <button
            onClick={() => {
              setTimeOpen((prev) => !prev);
              if (!timeOpen) window.setTimeout(() => inputRef.current?.blur(), 0);
            }}
            className="mt-2.5 ml-1 flex items-center gap-1 text-[12px] font-medium text-[#8A8E94]"
          >
            출생시간까지 넣기 (선택)
            <Icon name="chevron" size={11} strokeWidth={2.2} className={timeOpen ? "-rotate-90" : "rotate-90"} />
          </button>
          {timeOpen ? (
            <label className="mt-2 block rounded-[18px] bg-card px-5 py-3 shadow-card">
              <span className="text-[11.5px] font-medium text-faint">태어난 시간 · 모르면 비워 두세요 (삼주로 계산)</span>
              <input
                type="time"
                value={birthTime}
                onChange={(e) => setBirthTime(e.target.value)}
                className="mt-1 w-full bg-transparent text-[16px] text-ink outline-none"
              />
            </label>
          ) : null}
        </div>
      </main>

      <div className="mt-auto px-5 pb-3 pt-4">
        <button
          onClick={() => void submit()}
          disabled={!check.ok || submitting}
          className={`press flex w-full items-center justify-center gap-1.5 rounded-full py-[17px] text-[16px] font-bold transition-colors ${
            check.ok
              ? "bg-green text-white shadow-[0_16px_34px_-18px_rgba(0,112,74,0.85)] backdrop-blur"
              : "bg-[#E7E9EC] text-[#A9ADB3]"
          }`}
        >
          {submitting ? "계산 중…" : "내 판단 보기"}
          {check.ok && !submitting ? <Icon name="arrow" size={15} strokeWidth={2.4} /> : null}
        </button>
        <button
          onClick={() => {
            trackEvent("sample_click", { entry: "first_run" });
            onSample();
          }}
          className="mt-2.5 flex w-full items-center justify-center gap-1 py-1.5 text-[13px] font-semibold text-[#5F6F66]"
        >
          먼저 샘플로 체험해 보기
          <Icon name="chevron" size={11} strokeWidth={2.4} />
        </button>
        <button
          onClick={() => {
            trackEvent("restore_open", { entry: "first_run" });
            setRestoreOpen(true);
          }}
          className="mt-0.5 w-full py-1 text-center text-[12px] font-medium text-[#9CA0A6] underline-offset-2 hover:underline"
        >
          이미 백업해 두셨나요? 복구 코드로 이어받기
        </button>
        <p className="mt-1 text-center text-[11px] leading-relaxed text-faint">
          무료 · 판단은 참고 자료일 뿐, 결정은 언제나 본인 몫입니다.
        </p>
        <p className="mt-1 text-center text-[11px] leading-relaxed">
          <a href="/ja" hrefLang="ja" lang="ja" className="text-[#8A8E94] underline-offset-2 hover:underline">
            日本語版 キリ（四柱とタロット）
          </a>
        </p>
      </div>

      <RestoreSheet open={restoreOpen} onClose={() => setRestoreOpen(false)} onApplied={onRestored} />
    </div>
  );
}
