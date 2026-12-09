"use client";

import { useEffect, useMemo, useState } from "react";
import { getRepository, profileSignature } from "@/lib/repository";
import type { DailyFortune, Profile } from "@/lib/types";
import { requestDaily } from "@/lib/api-client";
import { INDUSTRIES } from "@/lib/industries";
import { parseDateKey, todayKey, weekdayLabel } from "@/lib/date";
import { dayPillar, pillarKr } from "@/lib/ganji";
import { STATUS_WORD } from "@/lib/status";
import { holidayName, isWeekend, resolveMascotMood } from "@/lib/mascot";
import { Card, Pill } from "@/components/ui";
import { Mascot } from "@/components/Mascot";
import { trackEvent } from "@/lib/gtag";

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

export function TodayTab({ profile, onOpenPeople }: { profile: Profile; onOpenPeople: () => void }) {
  const today = todayKey();
  const industry = INDUSTRIES[profile.industry] ?? INDUSTRIES.office;
  const [daily, setDaily] = useState<DailyFortune | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const repo = useMemo(() => getRepository(), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);

    (async () => {
      try {
        const signature = profileSignature(profile);
        const cached = await repo.getCachedDaily(today, signature);
        const fortune = cached ?? (await requestDaily(profile, today));
        if (!alive) return;
        setDaily(fortune);
        if (!cached) await repo.setCachedDaily(today, signature, fortune);
      } catch {
        if (alive) setError("계산하지 못했습니다. 생년월일을 한 번 확인해 주시겠습니까?");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [profile, today, repo]);

  const dateParts = parseDateKey(today);
  const dateLabel = dateParts
    ? `${dateParts.m}월 ${dateParts.d}일 ${weekdayLabel(dateParts.y, dateParts.m, dateParts.d)}요일`
    : "오늘";
  const dayLabel = dateParts ? `${pillarKr(dayPillar(dateParts.y, dateParts.m, dateParts.d))}일` : "";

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

  return (
    <div className="animate-fade-in px-5 pb-32 pt-2">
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
                {daily?.score ?? "—"}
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
        <div className="mt-6 rounded-[22px] bg-red-soft px-5 py-4 text-[13.5px] leading-relaxed text-red">
          {error}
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
          <h2 className="mt-7 text-[24px] font-bold leading-[1.32] tracking-[-0.04em] text-ink">
            {headlineA}
            {headlineB ? (
              <>
                <br />
                {headlineB}
              </>
            ) : null}
          </h2>
          <p className="mt-3 text-[15px] leading-[1.55] tracking-[-0.01em] text-muted">{daily.oneLiner}</p>
        </>
      ) : null}

      {/* 오늘 베스트 액션 */}
      {daily && bestSlot ? (
        <Card className="mt-9 px-6 pb-6 pt-6">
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
                <span className="min-w-0 truncate text-[13.5px] text-muted">이 시간엔 {avoidSlot.label} 쪽이 좋겠습니다</span>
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
        className="mt-4 flex w-full items-center justify-between gap-3 rounded-[26px] bg-night px-6 py-5 text-left active:opacity-90"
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

      <p className="mt-6 px-2 text-center text-[11.5px] leading-[1.7] text-faint">
        {evidenceText ? `${evidenceText} · ` : ""}
        판단은 참고 자료일 뿐, 결정은 언제나 본인 몫입니다.
      </p>
    </div>
  );
}
