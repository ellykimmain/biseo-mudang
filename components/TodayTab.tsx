"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { getRepository, profileSignature } from "@/lib/repository";
import type { DailyFortune, Profile } from "@/lib/types";
import { ApiError, requestDaily } from "@/lib/api-client";
import { INDUSTRIES, INDUSTRY_ORDER } from "@/lib/industries";
import { parseDateKey, todayKey, weekdayLabel } from "@/lib/date";
import { STATUS_WORD } from "@/lib/status";
import { holidayName, isWeekend, resolveMascotMood } from "@/lib/mascot";
import { Card, Icon, Pill } from "@/components/ui";
import { Mascot } from "@/components/Mascot";
import { InstallCard } from "@/components/InstallCard";
import { trackEvent } from "@/lib/gtag";
import { useCountUp } from "@/lib/motion";
import type { IndustryKey } from "@/lib/types";

/** 슬롯 시간 문자열(14:00–16:30)을 화면용(14:00 ~ 16:30)으로 */
function prettyTime(time: string): string {
  return time.replace(/\s*[–-]\s*/g, " ~ ");
}

/** 행동 문장 앞에 붙은 시간대("14:00–16:30에", "…사이에")를 걷어낸다. AI 문장도 같은 규칙으로 처리. */
function stripSlotTime(text: string): string {
  const matched = text.match(/^\s*\d{1,2}:\d{2}\s*(?:[~∼]|[–—-])\s*\d{1,2}:\d{2}\s*(?:사이에|에는|까지|부터|에)?\s*/);
  if (!matched) return text;
  return text.slice(matched[0].length).trim();
}

/** 판정 문장을 쉼표 기준 두 줄로 나눠 히어로 헤드라인으로 쓴다. */
function splitJudge(judge: string): [string, string] {
  const idx = judge.indexOf(",");
  if (idx > 0 && idx < judge.length - 1) {
    return [judge.slice(0, idx + 1).trim(), judge.slice(idx + 1).trim()];
  }
  return [judge.trim(), ""];
}

const RIBBON_KEY = "biseo-mudang.install.ribbon.v1";

interface LoadError {
  kind: "timeout" | "network" | "http" | "offline";
  message: string;
  status: number;
}

export function TodayTab({
  profile,
  onOpenPeople,
  onOpenMode,
  onOpenBackup,
  onOpenSettings,
  onSaveName,
  sample,
}: {
  profile: Profile;
  onOpenPeople: () => void;
  onOpenMode: () => void;
  onOpenBackup: () => void;
  onOpenSettings: () => void;
  onSaveName: (name: string) => void;
  sample?: { onExit: () => void };
}) {
  const today = todayKey();
  const industry = INDUSTRIES[profile.industry] ?? INDUSTRIES.office;
  const [daily, setDaily] = useState<DailyFortune | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LoadError | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [ribbonOpen, setRibbonOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(profile.name);
  const repo = useMemo(() => getRepository(), []);

  const score = useCountUp(daily?.score ?? 0, 400);

  useEffect(() => setNameDraft(profile.name), [profile.name]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    (async () => {
      const signature = profileSignature(profile);
      try {
        const cached = await repo.getCachedDaily(today, signature);
        if (cached) {
          if (!alive) return;
          setDaily(cached);
          setLoading(false);
          return;
        }
        const fortune = await requestDaily(profile, today);
        if (!alive) return;
        setDaily(fortune);
        setLoading(false);
        await repo.setCachedDaily(today, signature, fortune);
      } catch (caught) {
        if (!alive) return;
        const offline = typeof navigator !== "undefined" && navigator.onLine === false;
        const api = caught instanceof ApiError ? caught : null;
        setError({
          kind: offline ? "offline" : api?.kind === "timeout" ? "timeout" : api?.kind === "network" ? "network" : "http",
          message: api?.message ?? "판단을 계산하지 못했어요",
          status: api?.status ?? 0,
        });
        setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [profile, today, repo, attempt]);

  useEffect(() => {
    if (!daily) return;
    trackEvent("result_view", {
      score: daily.score,
      status: daily.status,
      industry: daily.industry,
      sample: Boolean(sample),
      source: daily.source,
    });
  }, [daily, sample]);

  useEffect(() => {
    try {
      setRibbonOpen(window.localStorage.getItem(RIBBON_KEY) !== "1");
    } catch {
      setRibbonOpen(false);
    }
  }, []);

  const closeRibbon = useCallback(() => {
    setRibbonOpen(false);
    try {
      window.localStorage.setItem(RIBBON_KEY, "1");
    } catch {
      // 저장을 못 하면 이번 방문에서만 닫는다
    }
  }, []);

  const dateParts = parseDateKey(today);
  const dateLabel = dateParts
    ? `${dateParts.m}월 ${dateParts.d}일 ${weekdayLabel(dateParts.y, dateParts.m, dateParts.d)}요일`
    : "오늘";
  // 일진(예: 정사일)은 서버가 계산해 내려준다 — 브라우저에는 만세력 표가 없다.
  const dayLabel = daily?.dayLabel ?? "";

  const bestSlot = daily?.slots.find((slot) => slot.recommended) ?? null;
  const avoidSlot = daily?.slots.find((slot) => !slot.recommended) ?? null;
  const [headlineA, headlineB] = daily ? splitJudge(daily.judge) : ["", ""];
  const actionText = daily ? stripSlotTime(daily.action) : "";
  const reasonText = daily ? (daily.reason.includes(" — ") ? daily.reason.split(" — ").slice(-1)[0] : daily.reason) : "";
  const evidenceText = daily?.reason.includes(" — ") ? daily.reason.split(" — ")[0] : "";

  // 마스코트 표정 — 크리스마스 · 동지 · 주말/공휴일이 점수보다 먼저다.
  const mood = resolveMascotMood(today, daily?.score ?? null);
  const moodNote =
    mood === "christmas"
      ? "크리스마스 · 트리로 변신"
      : mood === "dongji"
        ? "동지 · 팥죽 한 그릇"
        : mood === "weekend"
          ? `${holidayName(today) ?? (isWeekend(today) ? "주말" : "")} · 이불 속에서`
          : null;

  const errorCopy =
    error?.kind === "timeout"
      ? "응답이 늦어지고 있어요"
      : error?.kind === "network"
        ? "연결이 잠시 끊겼어요"
        : error?.kind === "offline"
          ? "오프라인이라 새로 계산할 수 없어요"
          : "생년월일을 한 번 확인해 주세요";

  return (
    <div className="animate-fade-in px-5 pb-32 pt-2">
      {sample ? (
        <div className="animate-ribbon-in mb-3 flex items-center justify-between gap-2 rounded-[16px] bg-[#EFEFF6] px-3.5 py-2.5">
          <p className="min-w-0 truncate text-[12px] font-semibold text-[#5B5B78]">
            샘플 명식으로 보고 있어요 · 대표 · 1985-03-15
          </p>
          <button
            onClick={() => {
              trackEvent("sample_click", { entry: "sample_badge", action: "exit" });
              sample.onExit();
            }}
            className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-bold text-[#4A4A66]"
          >
            내 생일 넣기
          </button>
        </div>
      ) : null}

      {/* 히어로 — 카드 없이 배경 위에 직접 */}
      <section className="flex items-start justify-between gap-0">
        <div className="min-w-0 flex-1 pt-1">
          <p className="text-[14px] font-medium text-muted">
            {dateLabel}
            {dayLabel ? <span className="text-[#C9CCD1]"> · </span> : null}
            {dayLabel}
          </p>

          {loading ? (
            <div className="mt-4 h-[58px] w-[140px] animate-pulse rounded-2xl bg-[#E9EBEE]" />
          ) : (
            <div className="mt-3 flex items-end">
              <span className="num text-[62px] font-bold leading-[0.82] tracking-[-0.055em] text-ink">
                {daily ? score : "—"}
              </span>
              <span className="mb-[7px] ml-1.5 text-[21px] font-bold tracking-[-0.02em] text-ink">점</span>
            </div>
          )}

          {loading ? (
            <div className="mt-5 h-[37px] w-[152px] animate-pulse rounded-full bg-[#E9EBEE]" />
          ) : daily ? (
            <div className="mt-5">
              <Pill tone={daily.status === "good" ? "green" : daily.status === "avoid" ? "red" : "neutral"}>
                오늘 {industry.fortune} {STATUS_WORD[daily.status]}
              </Pill>
            </div>
          ) : null}

          {moodNote ? <p className="mt-2 text-[12px] font-medium text-faint">{moodNote}</p> : null}
        </div>

        <Mascot size={150} mood={mood} priority interactive className="-mr-3 -mt-2" />
      </section>

      {error ? (
        <div className="mt-6 rounded-[22px] bg-red-soft px-5 py-4">
          <p className="text-[13.5px] font-semibold leading-relaxed text-red">{errorCopy}</p>
          <p className="mt-1 text-[12px] leading-relaxed text-red/70">
            {error.kind === "http" && error.status === 400
              ? `${error.message} · 설정에서 생년월일을 고칠 수 있습니다`
              : error.kind === "offline"
                ? "연결되면 다시 계산합니다. 저장된 판단이 있으면 그대로 보여 드려요."
                : "잠시 뒤 다시 시도해 주세요. 계속되면 연결 상태를 확인해 주세요."}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={() => setAttempt((n) => n + 1)}
              className="press rounded-full bg-red px-4 py-2 text-[12.5px] font-bold text-white"
            >
              다시 시도
            </button>
            {error.kind === "http" && error.status === 400 ? (
              <button
                onClick={onOpenSettings}
                className="press rounded-full bg-white px-4 py-2 text-[12.5px] font-bold text-red"
              >
                내 명식 확인
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="mt-8 space-y-2.5">
          <div className="h-[27px] w-[86%] animate-pulse rounded-lg bg-[#E9EBEE]" />
          <div className="h-[27px] w-[62%] animate-pulse rounded-lg bg-[#E9EBEE]" />
          <div className="h-[18px] w-[74%] animate-pulse rounded-md bg-[#EDEFF2]" />
        </div>
      ) : daily ? (
        <>
          <h2 className="rise mt-7 text-[24px] font-bold leading-[1.32] tracking-[-0.04em] text-ink">
            {headlineA}
            {headlineB ? (
              <>
                <br />
                {headlineB}
              </>
            ) : null}
          </h2>
          <p className="rise mt-3 text-[15px] leading-[1.55] tracking-[-0.01em] text-muted" style={{ animationDelay: "60ms" }}>
            {daily.oneLiner}
          </p>
        </>
      ) : null}

      {/* 설치 1회 띠 */}
      {!loading && ribbonOpen ? <InstallCard variant="ribbon" onDismiss={closeRibbon} /> : null}

      {/* 오늘 베스트 액션 */}
      {daily && bestSlot ? (
        <Card className="press mt-6 px-6 pb-6 pt-6">
          <Pill tone="greenSolid" className="px-3 py-[7px] text-[12.5px]">
            오늘 베스트 액션
          </Pill>

          <p className="num mt-4 text-[28px] font-bold leading-none tracking-[-0.035em] text-ink">
            {prettyTime(bestSlot.time)}
          </p>
          <p className="mt-2.5 text-[17px] font-bold leading-[1.45] tracking-[-0.025em] text-ink">
            {actionText || daily.action}
          </p>
          {reasonText ? (
            <p className="mt-2 text-[14px] leading-[1.55] text-muted">{reasonText}</p>
          ) : null}

          {avoidSlot ? (
            <>
              <div className="mt-5 h-px w-full bg-line" />
              <div className="mt-4 flex items-center gap-2.5">
                <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-amber" />
                <span className="num shrink-0 text-[14px] font-semibold tracking-[-0.01em] text-[#5A5E64]">
                  {prettyTime(avoidSlot.time)}
                </span>
                <span className="min-w-0 text-[13px] leading-snug text-muted">이 시간은 {avoidSlot.label}에 어울립니다</span>
              </div>
            </>
          ) : null}
        </Card>
      ) : loading ? (
        <Card className="mt-9 px-6 py-6">
          <div className="h-[26px] w-[112px] animate-pulse rounded-full bg-[#EDEFF2]" />
          <div className="mt-5 h-[30px] w-[62%] animate-pulse rounded-lg bg-[#E9EBEE]" />
          <div className="mt-3 h-[22px] w-[88%] animate-pulse rounded-md bg-[#EDEFF2]" />
          <div className="mt-2 h-[18px] w-[70%] animate-pulse rounded-md bg-[#EDEFF2]" />
        </Card>
      ) : null}

      {/* 블랙 배너 — 궁합 */}
      <button
        onClick={() => {
          trackEvent("share_or_cta_click", { target: "compat_banner" });
          onOpenPeople();
        }}
        className="press mt-4 flex w-full items-center justify-between gap-3 rounded-[26px] bg-night px-6 py-5 text-left active:opacity-90"
      >
        <span className="min-w-0">
          <span className="block text-[12.5px] font-medium leading-snug text-white/45">
            오늘 만날 사람, 생일 몰라도 바로 확인
          </span>
          <span className="mt-1.5 block text-[17px] font-bold leading-snug tracking-[-0.03em] text-white">
            거래처 · 팀원 궁합 물어보기
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-green px-5 py-3 text-[14px] font-bold leading-none text-white">
          보기
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4.5 12h14M13 6.5l5.5 5.5-5.5 5.5" />
          </svg>
        </span>
      </button>

      {/* 직군 · 이름 — 결과 뒤에 1탭으로 */}
      <Card className="mt-4 px-5 py-4">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-semibold tracking-[0.02em] text-faint">내 자리 언어</p>
          <button onClick={onOpenMode} className="flex items-center gap-0.5 text-[12px] font-semibold text-green">
            바꾸기
            <Icon name="chevron" size={10} strokeWidth={2.4} />
          </button>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {INDUSTRY_ORDER.map((key: IndustryKey) => {
            const on = key === profile.industry;
            return (
              <button
                key={key}
                onClick={() => {
                  if (!on) onOpenMode();
                }}
                aria-pressed={on}
                className={`rounded-full px-3 py-1.5 text-[12px] font-semibold leading-none transition-colors ${
                  on ? "bg-green text-white" : "bg-[#F1F2F4] text-[#6B6F76]"
                }`}
              >
                {INDUSTRIES[key].chip}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
          <span className="shrink-0 text-[12px] font-semibold text-faint">부르는 이름</span>
          <input
            value={nameDraft}
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => {
              const next = nameDraft.trim();
              if (next !== profile.name) onSaveName(next);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
            placeholder="선택 · 비우면 이름 수비학만 빼고 계산"
            maxLength={20}
            className="min-w-0 flex-1 bg-transparent text-right text-[13px] font-medium text-ink outline-none placeholder:text-[#C0C3C8]"
          />
        </div>
      </Card>

      {/* 백업 얇은 안내 */}
      <button
        onClick={onOpenBackup}
        className="press mt-3 flex w-full items-center justify-between gap-2 rounded-[18px] bg-white/60 px-4 py-3 text-left"
      >
        <span className="min-w-0 truncate text-[12px] font-medium text-[#7B7F85]">
          로그인 없이 이 기기에만 저장돼요 · 백업해 두기
        </span>
        <span className="flex shrink-0 items-center gap-0.5 text-[12px] font-bold text-green">
          백업
          <Icon name="chevron" size={10} strokeWidth={2.4} />
        </span>
      </button>

      <p className="mt-5 px-2 text-center text-[11.5px] leading-[1.7] text-faint">
        {evidenceText ? `${evidenceText} · ` : ""}
        판단은 참고 자료일 뿐, 결정은 언제나 본인 몫입니다.
      </p>
    </div>
  );
}
