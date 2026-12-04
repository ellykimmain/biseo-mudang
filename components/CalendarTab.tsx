"use client";

import { useEffect, useState } from "react";
import type { CalendarMonth, DailyFortune, Profile } from "@/lib/types";
import { requestDaily, requestMonth } from "@/lib/api-client";
import { industryOf } from "@/lib/industries";
import { dateKey, longDateLabel, parseDateKey, shiftMonth, todayKey } from "@/lib/date";
import { Icon, StatusDot, StatusPill } from "@/components/ui";

const WEEK_HEAD = ["일", "월", "화", "수", "목", "금", "토"];
const STATUS_HEX: Record<string, string> = { good: "#2F6B4F", hold: "#8A7A55", avoid: "#8C3A32" };

export function CalendarTab({
  profile,
  slots,
  onToggleSlot,
}: {
  profile: Profile;
  slots: Record<string, boolean>;
  onToggleSlot: (key: string) => void;
}) {
  const today = todayKey();
  const initial = parseDateKey(today) ?? { y: 2026, m: 12, d: 2 };
  const [cursor, setCursor] = useState({ y: initial.y, m: initial.m });
  const [selected, setSelected] = useState(today);
  const [month, setMonth] = useState<CalendarMonth | null>(null);
  const [detail, setDetail] = useState<DailyFortune | null>(null);
  const [loadingMonth, setLoadingMonth] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const industry = industryOf(profile.industry);

  useEffect(() => {
    let alive = true;
    setLoadingMonth(true);
    requestMonth(profile, cursor.y, cursor.m)
      .then((data) => {
        if (alive) setMonth(data);
      })
      .catch(() => {
        if (alive) setMonth(null);
      })
      .finally(() => {
        if (alive) setLoadingMonth(false);
      });
    return () => {
      alive = false;
    };
  }, [profile, cursor.y, cursor.m]);

  useEffect(() => {
    let alive = true;
    setLoadingDetail(true);
    setDetail(null);
    requestDaily(profile, selected, false)
      .then((data) => {
        if (alive) setDetail(data);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingDetail(false);
      });
    return () => {
      alive = false;
    };
  }, [profile, selected]);

  const cells: (number | null)[] = month
    ? [...Array.from({ length: month.firstWeekday }, () => null), ...month.days.map((d) => d.day)]
    : [...Array.from({ length: 2 }, () => null), ...Array.from({ length: 31 }, (_, i) => i + 1)];
  while (cells.length % 7 !== 0) cells.push(null);

  const selectedDay = month?.days.find((d) => d.date === selected) ?? null;
  const dayStatus = detail?.status ?? selectedDay?.status ?? "hold";

  const move = (delta: number) => {
    const next = shiftMonth(cursor.y, cursor.m, delta);
    setCursor(next);
    const p = parseDateKey(selected);
    if (p && (p.y !== next.y || p.m !== next.m)) {
      setSelected(dateKey(next.y, next.m, 1));
    }
  };

  return (
    <div className="animate-fade-in px-5 pb-24 pt-1">
      <div className="mt-3 flex items-end justify-between">
        <div>
          <p className="text-[12.5px] font-medium uppercase tracking-[0.14em] text-ink/35">택일 캘린더</p>
          <h1 className="mt-1.5 text-[28px] font-semibold leading-none tracking-[-0.035em] text-ink">
            {cursor.m}월
          </h1>
        </div>
        <div className="flex items-center gap-2.5 pb-0.5">
          <span className="text-[13px] text-ink/45">{cursor.y}년</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => move(-1)}
              aria-label="이전 달"
              className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink/50"
            >
              <Icon name="back" size={14} />
            </button>
            <button
              onClick={() => move(1)}
              aria-label="다음 달"
              className="grid h-9 w-9 place-items-center rounded-full border border-line text-ink/50"
            >
              <Icon name="chevron" size={14} />
            </button>
          </div>
        </div>
      </div>

      <section className="mt-3.5 rounded-2xl border border-line bg-white px-2 pb-2.5 pt-2 shadow-card">
        <div className="grid grid-cols-7">
          {WEEK_HEAD.map((w, i) => (
            <span key={w} className={`py-1.5 text-center text-[12px] font-medium ${i === 0 ? "text-avoid/55" : "text-ink/35"}`}>
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, idx) => {
            if (day === null) return <span key={`e-${idx}`} className="h-[46px]" />;
            const key = dateKey(cursor.y, cursor.m, day);
            const item = month?.days.find((d) => d.day === day);
            const st = item?.status ?? "hold";
            const isSel = key === selected;
            const isToday = key === today;
            return (
              <button
                key={key}
                onClick={() => setSelected(key)}
                aria-label={`${longDateLabel(key)} · ${st}`}
                aria-pressed={isSel}
                className={`relative mx-auto flex h-[46px] w-full max-w-[48px] flex-col items-center justify-center rounded-[12px] transition-colors ${
                  isSel ? "bg-ink" : isToday ? "bg-paper" : "hover:bg-paper"
                }`}
              >
                <span
                  className={`num text-[14px] leading-none ${
                    isSel ? "font-semibold text-paper" : isToday ? "font-semibold text-ink" : "font-medium text-ink/70"
                  }`}
                >
                  {day}
                </span>
                <span
                  className="mt-[5px] block h-[5px] w-[5px] rounded-full"
                  style={{
                    backgroundColor: isSel ? "#E9DFC9" : STATUS_HEX[st],
                    opacity: loadingMonth ? 0.2 : st === "hold" ? 0.55 : 1,
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="mt-1.5 flex items-center justify-center gap-4 border-t border-line/60 pt-2.5">
          {(["good", "hold", "avoid"] as const).map((st) => (
            <span key={st} className="flex items-center gap-1.5 text-[12px] text-ink/45">
              <StatusDot status={st} size={4} />
              {st === "good" ? "권장" : st === "hold" ? "보류" : "회피"}
            </span>
          ))}
          <span className="text-[11.5px] text-ink/30">
            {month ? `권장 ${month.goodCount} · 회피 ${month.avoidCount}` : ""}
          </span>
        </div>
      </section>

      <section className="mt-2.5 rounded-2xl border border-line bg-white shadow-card">
        <div className="flex items-center justify-between px-4 pb-2.5 pt-3.5">
          <h2 className="text-[17px] font-semibold tracking-[-0.02em] text-ink">{longDateLabel(selected)}</h2>
          <StatusPill status={dayStatus} />
        </div>

        {detail ? (
          <>
            <div className="space-y-2 px-4 pb-3">
              <div className="grid grid-cols-[40px_1fr] items-start gap-2.5">
                <span className="pt-[4px] text-[12px] font-medium tracking-[0.08em] text-ink/35">판정</span>
                <p className="text-[15.5px] font-semibold leading-snug tracking-[-0.01em] text-ink">{detail.judge}</p>
              </div>
              <div className="grid grid-cols-[40px_1fr] items-start gap-2.5">
                <span className="pt-[2px] text-[12px] font-medium tracking-[0.08em] text-ink/35">이유</span>
                <p className="text-[13.5px] leading-[1.55] text-ink/55">{detail.reason}</p>
              </div>
              <div className="grid grid-cols-[40px_1fr] items-start gap-2.5">
                <span className="pt-[2px] text-[12px] font-medium tracking-[0.08em] text-ink/35">행동</span>
                <p className="text-[13.5px] leading-[1.55] text-ink/70">{detail.action}</p>
              </div>
              <div className="rounded-lg bg-paper/70 px-3 py-2">
                <p className="num text-[11.5px] leading-relaxed text-ink/40">{detail.agreeLine}</p>
              </div>
            </div>

            <div className="border-t border-line/70 px-4 py-3">
              <div className="flex items-baseline justify-between">
                <p className="text-[12px] font-semibold tracking-[0.1em] text-ink/40">캘린더 후보</p>
                <span className="text-[12px] text-ink/35">3개 슬롯</span>
              </div>
              <div className="mt-2 space-y-1.5">
                {detail.slots.map((slot, i) => {
                  const key = `${selected}-${i}`;
                  const on = !!slots[key];
                  return (
                    <button
                      key={key}
                      onClick={() => onToggleSlot(key)}
                      aria-pressed={on}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-colors ${
                        on ? "border-bronze/45 bg-bronze-soft/55" : "border-line bg-white hover:bg-paper/70"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <StatusDot status={slot.recommended ? "good" : "avoid"} size={5} />
                        <span className={`num shrink-0 text-[13.5px] ${on ? "text-ink/70" : "text-ink/50"}`}>{slot.time}</span>
                        <span className="h-2.5 w-px bg-line" />
                        <span className={`truncate text-[13.5px] font-medium ${on ? "text-ink" : "text-ink/70"}`}>{slot.label}</span>
                      </span>
                      {on ? (
                        <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-bronze">
                          <Icon name="check" size={11} strokeWidth={2.2} />
                          후보 등록됨
                        </span>
                      ) : (
                        <span className="flex shrink-0 items-center gap-1 text-[12px] text-ink/35">
                          <Icon name="plus" size={10} />
                          등록
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {detail.status === "avoid" ? (
                <p className="mt-2 text-[12px] leading-relaxed text-avoid/70">
                  이 날은 등록을 권하지 않습니다. 다음 권장일로 미루십시오.
                </p>
              ) : null}
            </div>

            <p className="border-t border-line/60 px-4 py-2 text-[11.5px] leading-relaxed text-ink/35">
              {detail.pillarText} — {detail.transitText}
            </p>
          </>
        ) : (
          <div className="px-4 pb-4">
            <div className="space-y-2">
              <div className="h-4 w-4/5 animate-pulse rounded bg-ink/10" />
              <div className="h-3 w-full animate-pulse rounded bg-ink/5" />
              <div className="h-3 w-2/3 animate-pulse rounded bg-ink/5" />
            </div>
            {loadingDetail ? null : (
              <p className="mt-2 text-[13px] text-ink/40">이 날짜의 판단을 계산하지 못했습니다.</p>
            )}
          </div>
        )}
      </section>

      {month?.bestDay ? (
        <p className="mt-3 px-1 text-[12.5px] text-ink/40">
          이번 달 최고 권장일은 {Number(month.bestDay.date.slice(5, 7))}월 {month.bestDay.day}일({month.bestDay.weekday}) ·{" "}
          {month.bestDay.score}점 — {month.bestDay.label}
        </p>
      ) : null}
      <p className="mt-2 px-1 text-[11.5px] leading-relaxed text-ink/30">
        {industry.label} 기준. 3색은 사주·베딕·수비학·타로를 합산한 결과입니다.
      </p>
    </div>
  );
}
