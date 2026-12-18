/* 첫 화면 미리보기 — 생일을 받기 전에, '날짜'만으로 계산한다.
 *
 * 개인 명식이 없으므로 사주는 그날의 일진·월건, 수비학은 날짜수(universal day),
 * 타로는 날짜 시드로만 뽑는다. 그래서 화면에는 늘 "날짜 기준 · 내 생일을 넣으면
 * 달라져요"라고 밝힌다. 지어낸 샘플이 아니라 실제 계산값이다.
 */

import "server-only";

import { parseDateKey, weekdayLabel } from "../date";
import type { DatePreview, Status } from "../types";
import {
  GAN_ELEMENT,
  GEUK,
  HOUR_RANGES,
  SAENG,
  ZHI_ELEMENT,
  buildPillars,
  ganIndexOf,
  pillarKr,
  zhiIndexOf,
  zhiRelation,
} from "./ganji";
import { numberBias, reduceNumber } from "./numerology";
import { cardLabel, drawCard } from "./tarot";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** 오행 관계 — between 이 me 를 돕는지 누르는지 (-1 ~ 1) */
function elementBias(between: string, me: string): number {
  const other = between as keyof typeof SAENG;
  const mine = me as keyof typeof SAENG;
  if (other === mine) return 0.28;
  if (SAENG[other] === mine) return 0.6;
  if (SAENG[mine] === other) return -0.12;
  if (GEUK[other] === mine) return -0.68;
  return 0.2;
}

const RELATION_BIAS: Record<string, number> = {
  chung: -0.85,
  yukhap: 0.7,
  samhap: 0.45,
  same: 0.35,
  none: 0,
};

const LABEL_BY_STATUS: Record<Status, { best: string; avoid: string }> = {
  good: { best: "미팅·계약 정리", avoid: "새 약속 잡기" },
  hold: { best: "확인·정리", avoid: "확답·서명" },
  avoid: { best: "조용한 마무리", avoid: "확답·서명" },
};

const COPY: Record<Status, { headline: string[]; line: string[] }> = {
  good: {
    headline: ["미뤄 둔 이야기를 꺼내기 좋은 날", "확답을 받아 두기 좋은 날"],
    line: [
      "일진의 기운이 등을 밀어 주는 날입니다. 정리해 둘 이야기가 있다면 꺼내 보셔도 좋겠습니다.",
      "흐름이 편한 날입니다. 미팅이나 정산처럼 미뤄 둔 일을 하나 처리해 보시면 좋겠습니다.",
    ],
  },
  hold: {
    headline: ["확인하고 정리하기 좋은 날", "서두르기보다 다져 두는 날"],
    line: [
      "큰 결정보다 확인이 어울리는 날입니다. 숫자와 일정을 다져 두시면 충분합니다.",
      "새로 벌이기보다 하던 일을 정리하기 좋은 날입니다. 서두르지 않으셔도 괜찮습니다.",
    ],
  },
  avoid: {
    headline: ["확답을 서두르지 않는 날", "새 일을 벌이기보다 마무리하는 날"],
    line: [
      "말이 먼저 나가면 되돌리기 어려운 날입니다. 확정은 하루 미뤄 두셔도 좋겠습니다.",
      "오늘은 확인되지 않은 일을 넘겨 두셔도 됩니다. 조용히 지나가기에 괜찮은 날입니다.",
    ],
  },
};

/** 업무 시간대(진시~유시) 중 오늘 일진과 가장 맞는 때 / 피할 때 */
function pickWindows(dayBranch: number, dayElement: string) {
  const scores = HOUR_RANGES.filter((hour) => hour.branch >= 4 && hour.branch <= 9).map((hour) => {
    const relation = zhiRelation(hour.branch, dayBranch);
    let value = RELATION_BIAS[relation] * 2;
    value += elementBias(ZHI_ELEMENT[hour.branch], dayElement) * 1.4;
    return { hour, value };
  });

  const ranked = [...scores].sort((a, b) => b.value - a.value);
  const format = (hour: (typeof HOUR_RANGES)[number]) => {
    const start = hour.start === 23 ? 23 : hour.start + 1;
    return `${String(start).padStart(2, "0")}:00–${String(start + 1).padStart(2, "0")}:30`;
  };

  return {
    bestTime: format(ranked[0].hour),
    avoidTime: format(ranked[ranked.length - 1].hour),
  };
}

export function buildDatePreview(dateStr: string): DatePreview {
  const p = parseDateKey(dateStr);
  if (!p) {
    return {
      date: dateStr,
      dateLabel: dateStr,
      dayLabel: "",
      monthLabel: "",
      weekday: "",
      isWeekend: false,
      status: "hold",
      score: 50,
      headline: "오늘의 흐름을 살펴보는 날",
      line: "날짜를 읽지 못했습니다. 생년월일을 넣으면 내 명식으로 계산합니다.",
      bestTime: "10:00–11:30",
      bestLabel: "확인·정리",
      avoidTime: "16:00–17:30",
      avoidLabel: "확답·서명",
      evidence: "",
      cardLabel: "",
      dayNumber: 0,
    };
  }

  const pillars = buildPillars(p.y, p.m, p.d, null);
  const dayBranch = zhiIndexOf(pillars.day);
  const monthBranch = zhiIndexOf(pillars.month);
  const dayElement = GAN_ELEMENT[ganIndexOf(pillars.day)];
  const monthElement = GAN_ELEMENT[ganIndexOf(pillars.month)];

  // 사주 — 그날의 월건이 일진을 돕는지, 월지와 일지가 어떤 관계인지
  const sajuBias = clamp(
    elementBias(monthElement, dayElement) * 0.7 + RELATION_BIAS[zhiRelation(monthBranch, dayBranch)] * 0.6,
    -1,
    1,
  );

  // 수비학 — 날짜수(universal day). 개인일수가 아니라 날짜 자체의 수다.
  const dayNumber = reduceNumber(p.y + p.m + p.d);
  const numBias = numberBias(dayNumber);

  // 타로 — 날짜 시드 한 장(같은 날이면 누구에게나 같은 카드)
  const card = drawCard(`date|${dateStr}`);

  const weighted = sajuBias * 0.45 + numBias * 0.2 + card.bias * 0.3;
  const score = Math.round(clamp(50 + 45 * weighted, 8, 96));
  const status: Status = score >= 63 ? "good" : score <= 50 ? "avoid" : "hold";
  const variant = p.d % 2;
  const copy = COPY[status];
  const labels = LABEL_BY_STATUS[status];
  const { bestTime, avoidTime } = pickWindows(dayBranch, dayElement);
  const weekday = weekdayLabel(p.y, p.m, p.d);

  return {
    date: dateStr,
    dateLabel: `${p.m}월 ${p.d}일 ${weekday}요일`,
    dayLabel: `${pillarKr(pillars.day)}일`,
    monthLabel: `${pillarKr(pillars.month)}월`,
    weekday,
    isWeekend: weekday === "토" || weekday === "일",
    status,
    score,
    headline: copy.headline[variant % copy.headline.length],
    line: copy.line[variant % copy.line.length],
    bestTime,
    bestLabel: labels.best,
    avoidTime,
    avoidLabel: labels.avoid,
    // 첫 화면은 한글 음만 쓴다 — 한자 글리프를 부르면 폰트 조각이 더 내려받는다.
    evidence: `일진 ${pillarKr(pillars.day)} · 월건 ${pillarKr(pillars.month)} · 날짜수 ${dayNumber} · 카드 ${cardLabel(card)}`,
    cardLabel: cardLabel(card),
    dayNumber,
  };
}
