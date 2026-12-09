"use client";

import { useEffect, useState } from "react";
import type { CalendarMonth, DailyFortune, Profile } from "@/lib/types";
import { requestDaily, requestMonth } from "@/lib/api-client";
import { INDUSTRIES } from "@/lib/industries";
import { dateKey, longDateLabel, parseDateKey, shiftMonth, todayKey } from "@/lib/date";
import { STATUS_HEX, STATUS_LABEL } from "@/lib/status";
import { resolveMascotMood } from "@/lib/mascot";
import { Card, Icon, Label, Pill, StatusPill } from "@/components/ui";
import { Mascot } from "@/components/Mascot";
import { trackEvent } from "@/lib/gtag";

const WEEK_HEAD = ["일", "월", "화", "수", "목", "금", "토"];

const STANCE_KR: Record<string, string> = { good: "순", hold: "중립", avoid: "역" };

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
  const industry = INDUSTRIES[profile.industry] ?? INDUSTRIES.office;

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
    requestDaily(profile, selected, { interpret: false })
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
  // 선택한 날짜의 마스코트 — 주말·공휴일·기념일이 점수보다 먼저다.
  const mood = resolveMascotMood(selected, detail?.score ?? selectedDay?.score ?? null);

  const move = (delta: number) => {
    const next = shiftMonth(cursor.y, cursor.m, delta);
    setCursor(next);
    const p = parseDateKey(selected);
    if (p && (p.y !== next.y || p.m !== next.m)) {
      setSelected(dateKey(next.y, next.m, 1));
    }
  };

  return (
    <div className="animate-fade-in px-5 pb-28 pt-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[13.5px] font-medium text-muted">3색 달력 · {cursor.y}년</p>
          <h2 className="mt-1 text-[30px] font-bold leading-none tracking-[-0.05em] text-ink">{cursor.m}월</h2>
        </div>
        <div className="flex items-center gap-2 pb-0.5">
          <button
            onClick={() => move(-1)}
            aria-label="이전 달"
            className="grid h-10 w-10 place-items-center rounded-full bg-card text-[#6E7278] shadow-card"
          >
            <Icon name="back" size={16} />
          </button>
          <button
            onClick={() => move(1)}
            aria-label="다음 달"
            className="grid h-10 w-10 place-items-center rounded-full bg-card text-[#6E7278] shadow-card"
          >
            <Icon name="chevron" size={16} />
          </button>
        </div>
      </div>

      <Card className="mt-5 px-3 pb-3 pt-4">
        <div className="grid grid-cols-7">
          {WEEK_HEAD.map((w, i) => (
            <span
              key={w}
              className={`pb-2 text-center text-[12px] font-semibold ${i === 0 ? "text-red/55" : "text-faint"}`}
            >
              {w}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, idx) => {
            if (day === null) return <span key={`e-${idx}`} className="h-[50px]" />;
            const key = dateKey(cursor.y, cursor.m, day);
            const item = month?.days.find((d) => d.day === day);
            const st = item?.status ?? "hold";
            const isSel = key === selected;
            const isToday = key === today;
            return (
              <button
                key={key}
                onClick={() => {
                  setSelected(key);
                  trackEvent("calendar_date_select", { date: key, status: st });
                }}
                aria-label={`${longDateLabel(key)} · ${STATUS_LABEL[st]}`}
                aria-pressed={isSel}
                className="flex h-[50px] w-full flex-col items-center justify-center"
              >
                <span
                  className={`num grid h-[34px] w-[34px] place-items-center rounded-full text-[14px] leading-none transition-colors ${
                    isSel
                      ? "bg-green font-bold text-white"
                      : isToday
                        ? "bg-green-soft font-bold text-green"
                        : "font-medium text-[#3D4147]"
                  }`}
                >
                  {day}
                </span>
                <span
                  className="mt-[3px] block h-[5px] w-[5px] rounded-full"
                  style={{
                    backgroundColor: isSel ? "#FFFFFF" : STATUS_HEX[st],
                    opacity: loadingMonth ? 0.18 : st === "hold" ? 0.45 : 1,
                  }}
                />
              </button>
            );
          })}
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 border-t border-line pt-3">
          {(["good", "hold", "avoid"] as const).map((st) => (
            <span key={st} className="flex items-center gap-1.5 text-[12px] font-medium text-muted">
              <span className="h-[6px] w-[6px] rounded-full" style={{ backgroundColor: STATUS_HEX[st] }} />
              {STATUS_LABEL[st]}
            </span>
          ))}
          <span className="num text-[11.5px] text-faint">
            {month ? `권장 ${month.goodCount} · 회피 ${month.avoidCount}` : ""}
          </span>
        </div>
      </Card>

      <Card className="mt-4 px-6 pb-6 pt-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="min-w-0 text-[19px] font-bold tracking-[-0.03em] text-ink">{longDateLabel(selected)}</h3>
          <div className="flex shrink-0 items-center gap-1">
            <Mascot size={68} mood={mood} className="-my-1" />
            <StatusPill
              status={dayStatus}
              label={dayStatus === "good" ? "권장일" : dayStatus === "avoid" ? "회피일" : "보류"}
            />
          </div>
        </div>

        {detail ? (
          <>
            <p className="mt-4 text-[17px] font-bold leading-[1.45] tracking-[-0.025em] text-ink">{detail.judge}</p>
            <p className="mt-2 text-[13.5px] leading-[1.6] text-muted">{detail.reason}</p>
            <p className="mt-2 text-[14px] leading-[1.65] text-[#3D4147]">{detail.action}</p>

            <div className="mt-5 h-px w-full bg-line" />
            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <Label>4체계 교차 검증</Label>
                <span className="num text-[12px] font-medium text-faint">{detail.agree}/4 일치</span>
              </div>
              <ul className="mt-3 space-y-3">
                {detail.systems.map((system) => (
                  <li key={system.label}>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-[6px] w-[6px] shrink-0 rounded-full"
                        style={{ backgroundColor: STATUS_HEX[system.stance] }}
                      />
                      <span className="text-[13.5px] font-semibold text-ink">{system.label}</span>
                      <span className="ml-auto text-[11.5px] font-medium text-faint">
                        {STANCE_KR[system.stance] ?? system.stance}
                      </span>
                    </div>
                    <p className="mt-1 pl-3.5 text-[13px] leading-[1.5] text-[#4C5056]">{system.line}</p>
                    <p className="num mt-0.5 pl-3.5 text-[11.5px] leading-relaxed text-faint">{system.datum}</p>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-5 h-px w-full bg-line" />
            <div className="mt-4">
              <div className="flex items-baseline justify-between">
                <Label>캘린더 후보</Label>
                <span className="text-[11.5px] text-faint">3개 슬롯</span>
              </div>
              <div className="mt-3 space-y-2">
                {detail.slots.map((slot, i) => {
                  const key = `${selected}-${i}`;
                  const on = !!slots[key];
                  return (
                    <button
                      key={key}
                      onClick={() => onToggleSlot(key)}
                      aria-pressed={on}
                      className={`flex w-full items-center justify-between gap-2 rounded-[16px] px-4 py-3.5 text-left transition-colors ${
                        on ? "bg-green-soft" : "bg-canvas"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-[6px] w-[6px] shrink-0 rounded-full"
                          style={{ backgroundColor: slot.recommended ? "#00704A" : "#D14343" }}
                        />
                        <span className="num shrink-0 text-[13.5px] font-semibold text-[#3D4147]">
                          {slot.time.replace(/\s*[–-]\s*/g, " ~ ")}
                        </span>
                        <span className={`truncate text-[13.5px] font-medium ${on ? "text-green" : "text-muted"}`}>
                          {slot.label}
                        </span>
                      </span>
                      {on ? (
                        <span className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-green">
                          <Icon name="check" size={11} strokeWidth={2.6} />
                          등록됨
                        </span>
                      ) : (
                        <span className="flex shrink-0 items-center gap-1 text-[12px] font-medium text-faint">
                          <Icon name="plus" size={10} strokeWidth={2.2} />
                          등록
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {detail.status === "avoid" ? (
                <p className="mt-3 text-[12.5px] leading-relaxed text-red/80">
                  이 날은 등록을 조금 미루시는 편이 좋겠습니다. 다음 권장일을 살펴보시면 어떨까요?
                </p>
              ) : null}
            </div>

            <p className="num mt-4 text-[11.5px] leading-relaxed text-faint">
              {detail.pillarText} — {detail.transitText}
            </p>
          </>
        ) : (
          <div className="mt-5 space-y-2.5">
            <div className="h-4 w-4/5 animate-pulse rounded bg-[#E9EBEE]" />
            <div className="h-3 w-full animate-pulse rounded bg-[#EDEFF2]" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-[#EDEFF2]" />
            {loadingDetail ? null : <p className="pt-1 text-[13px] text-muted">이 날짜의 판단을 계산하지 못했습니다.</p>}
          </div>
        )}
      </Card>

      {month?.bestDay ? (
        <div className="mt-4 flex items-center gap-2 px-1">
          <Pill tone="green" className="px-2.5 py-1.5 text-[11.5px]">
            이달 최고
          </Pill>
          <p className="text-[12.5px] text-muted">
            {Number(month.bestDay.date.slice(5, 7))}월 {month.bestDay.day}일({month.bestDay.weekday}) ·{" "}
            <span className="num">{month.bestDay.score}점</span> — {month.bestDay.label}
          </p>
        </div>
      ) : null}
      <p className="mt-3 px-1 text-[11.5px] leading-relaxed text-faint">
        {industry.label} 기준. 3색은 사주·베딕·수비학·타로를 합쳐 본 결과입니다.
      </p>
    </div>
  );
}
