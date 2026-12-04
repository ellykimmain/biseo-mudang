"use client";

import { useEffect, useMemo, useState } from "react";
import { getRepository, profileSignature } from "@/lib/repository";
import type { CalendarDay, DailyFortune, PersonRecord, Profile } from "@/lib/types";
import { requestDaily, requestMonth } from "@/lib/api-client";
import { industryOf } from "@/lib/industries";
import { diffDays, parseDateKey, todayKey, WEEKDAYS, weekdayLabel } from "@/lib/date";
import { GradeBadge, Icon, StatusDot, StatusPill } from "@/components/ui";
import { Mascot } from "@/components/Mascot";
import { STATUS_LABEL } from "@/lib/status";

export function TodayTab({
  profile,
  people,
  onOpenPeople,
}: {
  profile: Profile;
  people: PersonRecord[];
  onOpenPeople: () => void;
}) {
  const today = todayKey();
  const industry = industryOf(profile.industry);
  const [daily, setDaily] = useState<DailyFortune | null>(null);
  const [upcoming, setUpcoming] = useState<CalendarDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const repo = useMemo(() => getRepository(), []);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    const p = parseDateKey(today);

    (async () => {
      try {
        const signature = profileSignature(profile);
        const cached = tick === 0 ? await repo.getCachedDaily(today, signature) : null;
        const [fortune, month] = await Promise.all([
          cached ?? requestDaily(profile, today),
          p ? requestMonth(profile, p.y, p.m) : Promise.resolve(null),
        ]);
        if (!alive) return;
        setDaily(fortune);
        if (!cached) await repo.setCachedDaily(today, signature, fortune);
        if (month) {
          const next = month.days
            .filter((d) => d.date > today && d.status === "good" && d.weekday !== "일")
            .slice(0, 3);
          setUpcoming(next);
        }
      } catch {
        if (alive) setError("계산하지 못했습니다. 생년월일을 확인하십시오.");
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [profile, today, tick, repo]);

  const nextMeeting = useMemo(() => {
    const dated = people
      .filter((p) => p.nextMeeting)
      .sort((a, b) => (a.nextMeeting! < b.nextMeeting! ? -1 : 1));
    return dated[0] ?? people[0] ?? null;
  }, [people]);

  const dateParts = parseDateKey(today);
  const scoreValue = daily?.score ?? 0;

  return (
    <div className="animate-fade-in px-5 pb-24 pt-1">
      <div className="mt-2 flex items-start justify-between gap-2">
        <div className="min-w-0 pt-1.5">
          <p className="text-[12.5px] font-medium uppercase tracking-[0.14em] text-ink/35">
            {dateParts ? `${dateParts.y}년 ${dateParts.m}월 · ${weekdayLabel(dateParts.y, dateParts.m, dateParts.d)}요일` : ""}
          </p>
          <h1 className="mt-2 text-[32px] font-semibold leading-none tracking-[-0.04em] text-ink">
            {dateParts ? `${dateParts.m}월 ${dateParts.d}일` : "오늘"}
          </h1>
          <p className="mt-2.5 text-[13.5px] text-ink/45">
            {profile.name} · {industry.chip}
          </p>
        </div>
        <Mascot size={96} priority className="-mr-1 -mt-2" />
      </div>

      {error ? (
        <div className="mt-4 rounded-2xl border border-avoid/30 bg-avoid/5 px-4 py-3.5 text-[14px] text-avoid">
          {error}
        </div>
      ) : null}

      {/* 한 줄 운세 */}
      <section className="mt-4 rounded-2xl bg-ink px-5 py-5 text-paper shadow-lift">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-medium tracking-[0.16em] text-paper/45">오늘의 비즈니스 한 줄</p>
          {daily ? (
            <span className="rounded-full border border-bronze/40 px-2 py-0.5 text-[11.5px] text-bronze">
              {daily.source === "ai" ? "AI 해석" : "4체계 계산"}
            </span>
          ) : null}
        </div>
        {loading ? (
          <div className="mt-4 space-y-2">
            <div className="h-4 w-11/12 animate-pulse rounded bg-white/10" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-white/10" />
          </div>
        ) : daily ? (
          <p className="mt-3 text-[18.5px] font-semibold leading-[1.55] tracking-[-0.02em] text-paper">
            {daily.oneLiner}
          </p>
        ) : null}
        <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-3">
          {daily ? (
            <>
              <GradeBadge grade={daily.grade} tone={daily.status === "good" ? "a" : daily.status === "avoid" ? "c" : "b"} size="lg" variant="onDark" label="등급" />
              <div className="min-w-0">
                <p className="text-[12.5px] tracking-[0.12em] text-paper/40">의사결정 지수</p>
                <p className="num mt-1 text-[23px] font-semibold leading-none text-paper">
                  {scoreValue}
                  <span className="ml-1 text-[13.5px] font-normal text-paper/40">/ 100</span>
                </p>
                <p className="mt-1.5 text-[13px] leading-relaxed text-paper/55">{daily.agreeLine}</p>
              </div>
              <span className="ml-auto flex shrink-0 items-center gap-1.5 self-start whitespace-nowrap text-[13px] font-medium text-paper/70">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{
                    backgroundColor:
                      daily.status === "good" ? "#7FB79A" : daily.status === "avoid" ? "#D08A80" : "#D9C39A",
                  }}
                />
                {STATUS_LABEL[daily.status]}
              </span>
            </>
          ) : (
            <div className="h-14 w-full animate-pulse rounded bg-white/5" />
          )}
        </div>
      </section>

      {/* 판정 · 이유 · 행동 */}
      <section className="mt-3 rounded-2xl border border-line bg-white px-5 py-5 shadow-card">
        <div className="flex items-center justify-between">
          <p className="text-[12.5px] font-semibold tracking-[0.14em] text-ink/40">오늘의 판단</p>
          {daily ? <StatusPill status={daily.status} /> : null}
        </div>
        {daily ? (
          <div className="mt-3.5 space-y-3">
            <div className="grid grid-cols-[42px_1fr] items-start gap-2">
              <span className="pt-[6px] text-[12px] font-medium tracking-[0.08em] text-ink/35">판정</span>
              <p className="text-[17px] font-semibold leading-snug tracking-[-0.015em] text-ink">{daily.judge}</p>
            </div>
            <div className="grid grid-cols-[42px_1fr] items-start gap-2">
              <span className="pt-[4px] text-[12px] font-medium tracking-[0.08em] text-ink/35">이유</span>
              <p className="text-[14px] leading-[1.7] text-ink/70">{daily.reason}</p>
            </div>
            <div className="mt-1 border-l-[2px] border-bronze/60 bg-paper/70 py-2.5 pl-3 pr-2.5">
              <p className="text-[11.5px] font-medium tracking-[0.12em] text-bronze/90">행동</p>
              <p className="mt-1 text-[14px] leading-[1.65] text-ink/80">{daily.action}</p>
            </div>
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            <div className="h-4 w-4/5 animate-pulse rounded bg-ink/10" />
            <div className="h-3 w-full animate-pulse rounded bg-ink/5" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-ink/5" />
          </div>
        )}
      </section>

      {/* 4체계 교차 검증 */}
      <section className="mt-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-ink">4체계 교차 검증</h2>
          <span className="text-[12.5px] text-ink/35">사주 · 베딕 · 수비학 · 타로</span>
        </div>
        <div className="mt-3 space-y-2.5">
          {loading
            ? [0, 1, 2, 3].map((i) => (
                <div key={i} className="h-[74px] animate-pulse rounded-xl border border-line bg-white/60" />
              ))
            : daily?.systems.map((system) => (
                <div key={system.label} className="rounded-xl border border-line bg-white px-4 py-3.5 shadow-card">
                  <div className="flex items-center gap-2">
                    <StatusDot status={system.stance} size={6} />
                    <span className="text-[14px] font-semibold tracking-[0.02em] text-ink/75">{system.label}</span>
                    <span className="ml-auto text-[12px] text-ink/30">{system.stance === "good" ? "순" : system.stance === "avoid" ? "역" : "중립"}</span>
                  </div>
                  <p className="num mt-1.5 text-[12.5px] leading-relaxed text-ink/45">{system.datum}</p>
                  <p className="mt-1.5 text-[14px] leading-[1.65] text-ink/75">{system.line}</p>
                </div>
              ))}
        </div>
      </section>

      {/* 오늘의 시간 */}
      <section className="mt-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-ink">오늘의 시간</h2>
          <span className="text-[12.5px] text-ink/35">일진·명식으로 계산</span>
        </div>
        <div className="mt-3 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
          {daily?.slots.map((slot, i) => (
            <div
              key={`${slot.time}-${i}`}
              className={`flex items-center gap-3 px-4 py-3.5 ${i > 0 ? "border-t border-line/60" : ""}`}
            >
              <span className="num w-[104px] shrink-0 text-[14px] text-ink/65">{slot.time}</span>
              <span className="min-w-0 flex-1">
                <span className={`block text-[14.5px] font-medium ${slot.recommended ? "text-ink" : "text-ink/45"}`}>
                  {slot.label}
                </span>
                <span className="mt-1 block truncate text-[12.5px] text-ink/35">{slot.basis}</span>
              </span>
              <StatusDot status={slot.recommended ? "good" : "avoid"} size={6} />
            </div>
          ))}
        </div>
      </section>

      {/* 이번 주 택일 */}
      <section className="mt-4">
        <div className="flex items-baseline justify-between">
          <h2 className="text-[15.5px] font-semibold tracking-[-0.01em] text-ink">이번 달 남은 택일</h2>
          <span className="text-[12.5px] text-ink/35">권장일 3곳</span>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {upcoming.length ? (
            upcoming.map((day) => (
              <div key={day.date} className="rounded-xl border border-line bg-white px-3 py-3 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="num text-[12px] font-medium text-ink/45">
                    {Number(day.date.slice(5, 7))}/{Number(day.date.slice(8, 10))} ({day.weekday})
                  </span>
                  <StatusDot status={day.status} size={5} />
                </div>
                <p className="mt-2 text-[14.5px] font-semibold leading-[1.35] tracking-[-0.01em] text-ink">{day.label}</p>
                <p className="num mt-1.5 text-[12.5px] text-ink/40">{day.score}점</p>
              </div>
            ))
          ) : (
            <p className="col-span-3 rounded-xl border border-dashed border-line px-4 py-3.5 text-[13.5px] leading-relaxed text-ink/40">
              이번 달 남은 권장일이 없습니다. 캘린더에서 다음 달을 보십시오.
            </p>
          )}
        </div>
      </section>

      {/* 다음 미팅 */}
      <section className="mt-4 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-line/70 bg-paper/60 px-4 py-2.5">
          <span className="text-[12px] font-semibold tracking-[0.12em] text-ink/45">다음 미팅 · 5분 브리핑</span>
          <span className="text-[12.5px] font-medium text-bronze">
            {nextMeeting?.nextMeeting
              ? diffDays(today, nextMeeting.nextMeeting) >= 0
                ? `${diffDays(today, nextMeeting.nextMeeting)}일 전`
                : `${Math.abs(diffDays(today, nextMeeting.nextMeeting))}일 지남`
              : "일정 없음"}
          </span>
        </div>
        {nextMeeting ? (
          <button onClick={onOpenPeople} className="w-full px-4 py-4 text-left">
            <div className="flex items-center gap-2">
              <span className="num text-[15.5px] font-semibold tracking-tight text-ink">
                {nextMeeting.nextMeeting ? `${Number(nextMeeting.nextMeeting.slice(5, 7))}/${Number(nextMeeting.nextMeeting.slice(8, 10))}` : "미정"}
              </span>
              <span className="h-3 w-px bg-line" />
              <span className="text-[15px] font-medium text-ink">{nextMeeting.name}</span>
              <span className="ml-auto rounded-full bg-paper px-1.5 py-0.5 text-[11.5px] text-ink/45">{nextMeeting.relation}</span>
            </div>
            <p className="mt-2 text-[14px] leading-[1.65] text-ink/65">
              {nextMeeting.org || "소속 미입력"} · {industry.meetingNote}
            </p>
            <span className="mt-3 flex w-full items-center justify-between border-t border-line/60 pt-3 text-[13.5px] font-medium text-ink/50">
              브리핑 1장 보기
              <Icon name="chevron" size={12} className="text-ink/25" />
            </span>
          </button>
        ) : (
          <div className="px-4 py-5">
            <p className="text-[14px] leading-[1.7] text-ink/55">
              인물을 추가하면 미팅 전 먹히는 접근과 피할 마찰을 계산해 둡니다.
            </p>
            <button
              onClick={onOpenPeople}
              className="mt-3 rounded-lg border border-line px-3.5 py-2 text-[13.5px] font-medium text-ink/65"
            >
              인물 추가
            </button>
          </div>
        )}
      </section>

      <div className="mt-4 flex items-center justify-between rounded-xl border border-line/70 bg-paper/50 px-3 py-2">
        <p className="num text-[11.5px] leading-relaxed text-ink/35">
          {daily?.pillarText ?? "명식 계산 중"}
          <br />
          {daily?.transitText ?? ""}
        </p>
        <button
          onClick={() => {
            setDaily(null);
            setTick((n) => n + 1);
          }}
          className="ml-2 flex shrink-0 items-center gap-1 rounded-full border border-line bg-white px-2.5 py-1.5 text-[12px] text-ink/50"
        >
          <Icon name="today" size={11} />
          다시
        </button>
      </div>
      <p className="mt-2 px-1 text-center text-[11.5px] leading-relaxed text-ink/30">
        사주는 절기표 기준 삼주·사주, 베딕은 라히리 아얀암사 근사값으로 계산합니다. 판단은 참고 자료입니다.
      </p>
    </div>
  );
}

export function weekdayShort(dateStr: string): string {
  const p = parseDateKey(dateStr);
  if (!p) return "";
  return WEEKDAYS[new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay()];
}
