/* 비서무당 판단 엔진 — 사주 × 베딕 × 수비학 × 타로 4체계 교차 검증.
 *
 * 모든 값은 실제 계산에서 나온다. 같은 사람·같은 날이면 항상 같은 결과가 나오고,
 * AI 해석이 붙어도 이 계산값을 벗어나지 않는다.
 */

import "server-only";

import { addDays, dateKey, daysInMonth, longDateLabel, parseDateKey, todayKey, weekdayLabel, weekdayOf } from "../date";
import {
  GAN_ELEMENT,
  HOUR_RANGES,
  Pillars,
  SAENG,
  GEUK,
  ZHI_ANIMAL,
  ZHI_ELEMENT,
  buildPillars,
  ganIndexOf,
  hourLabel,
  pillarKr,
  relationLabel,
  zhiIndexOf,
  zhiRelation,
} from "./ganji";
import { ServerIndustry, labelsOf, pickCopy, serverIndustry, statusCopyOf } from "./industry-copy";
import {
  DASHA_LORD_KR,
  DashaPeriod,
  NatalVedic,
  TransitVedic,
  dashaBias,
  dashaLabel,
  moonHouseFromNatal,
  moonTransitBias,
  natalVedic,
  tithiBias,
  transitVedic,
  vimshottari,
} from "./vedic";
import { PersonalNumbers, lifePathNumber, nameNumber, numberBias, numberMeaning, pairScore, personalNumbers } from "./numerology";
import { monthDayNumbers, parseMonthDay, seasonBias, seasonOf, sunSignBias, sunSignOf } from "./zodiac";
import { DrawnCard, cardLabel, drawCard } from "./tarot";
import type {
  CalendarDay,
  CalendarMonth,
  Compatibility,
  DailyFortune,
  FortuneSlot,
  IndustryKey,
  PersonRecord,
  Profile,
  Status,
  Stance,
  SystemReading,
} from "../types";

export interface EngineProfile {
  name: string;
  birthDate: string;
  birthTime: string | null;
  industry: IndustryKey;
}

export function toEngineProfile(profile: Profile): EngineProfile {
  return {
    // 이름은 이제 선택 입력 — 비워 두면 이름 수비학만 빼고 계산한다.
    name: profile.name?.trim() || "나",
    birthDate: profile.birthDate,
    birthTime: profile.birthTime,
    industry: profile.industry,
  };
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function stanceOf(bias: number): Stance {
  if (bias > 0.18) return "good";
  if (bias < -0.18) return "avoid";
  return "hold";
}

function gradeOf(score: number): string {
  if (score >= 88) return "A+";
  if (score >= 80) return "A";
  if (score >= 72) return "B+";
  if (score >= 64) return "B";
  if (score >= 56) return "C+";
  if (score >= 48) return "C";
  return "D";
}

function seedOf(profile: EngineProfile): string {
  return `${profile.birthDate}|${profile.birthTime ?? "unknown"}|${profile.name}`;
}

/* ── 오행 관계 ─────────────────────────────────── */

function elementRelation(between: string, me: string): { bias: number; text: string } {
  const other = between as keyof typeof SAENG;
  const mine = me as keyof typeof SAENG;
  if (other === mine) return { bias: 0.25, text: `같은 ${me} 기운이 겹쳐 힘이 실리는 날입니다` };
  if (SAENG[other] === mine) return { bias: 0.6, text: `${other} 기운이 ${me} 기운을 살려, 등을 밀어 주는 날입니다` };
  if (SAENG[mine] === other) return { bias: -0.1, text: `${me} 기운이 조금 새어 나갑니다. 무리하지 않으시는 편이 좋겠습니다` };
  if (GEUK[other] === mine) return { bias: -0.7, text: `${other} 기운이 ${me} 기운을 누르는 자리입니다. 평소보다 힘이 드실 수 있습니다` };
  return { bias: 0.2, text: `${me} 기운이 ${other} 기운을 눌러 주는 자리입니다. 흐름을 내 쪽으로 잡아 보시면 좋겠습니다` };
}

const ELEMENT_KR: Record<string, string> = { 목: "나무", 화: "불", 토: "흙", 금: "쇠", 수: "물" };

/* ── 하루 계산 ─────────────────────────────────── */

export interface DailyContext {
  profile: EngineProfile;
  date: string;
  weekday: string;
  /** 토·일요일이면 true — 평일 업무 어휘 대신 주말 카피로 분기한다. */
  isWeekend: boolean;
  startPillars: Pillars;
  todayPillars: Pillars;
  natalVedic: NatalVedic | null;
  transit: TransitVedic | null;
  dasha: DashaPeriod | null;
  numbers: PersonalNumbers | null;
  card: DrawnCard;
  systems: SystemReading[];
  score: number;
  status: Status;
  grade: string;
  agree: number;
  agreeLine: string;
  slots: FortuneSlot[];
  evidence: string;
  relations: {
    dayRelation: ReturnType<typeof zhiRelation>;
    monthRelation: ReturnType<typeof zhiRelation>;
    seunRelation: ReturnType<typeof zhiRelation>;
    element: { bias: number; text: string };
    moonHouse: number;
  };
}

export function computeDailyContext(profile: EngineProfile, dateStr: string): DailyContext | null {
  const p = parseDateKey(profile.birthDate);
  const t = parseDateKey(dateStr);
  if (!p || !t) return null;

  const startPillars = buildPillars(p.y, p.m, p.d, profile.birthTime);
  const todayPillars = buildPillars(t.y, t.m, t.d, null);

  const nv = natalVedic(profile.birthDate, profile.birthTime);
  const transit = transitVedic(dateStr);
  const dasha = nv ? vimshottari(nv.birthMs, nv.moonSidereal, Date.UTC(t.y, t.m - 1, t.d, 3)) : null;
  const numbers = personalNumbers(profile.birthDate, dateStr);
  const card = drawCard(`${seedOf(profile)}|${dateStr}`);

  /* 사주 */
  const dayBranch = zhiIndexOf(todayPillars.day);
  const natalDayBranch = zhiIndexOf(startPillars.day);
  const natalMonthBranch = zhiIndexOf(startPillars.month);
  const dayRelation = zhiRelation(dayBranch, natalDayBranch);
  const monthRelation = zhiRelation(zhiIndexOf(todayPillars.month), natalDayBranch);
  const seunRelation = zhiRelation(zhiIndexOf(todayPillars.year), natalDayBranch);

  const element = elementRelation(
    GAN_ELEMENT[ganIndexOf(todayPillars.day)],
    startPillars.dayMasterElement,
  );

  const relationBias: Record<string, number> = {
    chung: -0.85,
    yukhap: 0.7,
    samhap: 0.45,
    same: 0.35,
    none: 0,
  };

  const rawSaju =
    element.bias +
    relationBias[dayRelation] * 1.0 +
    relationBias[monthRelation] * 0.35 +
    relationBias[seunRelation] * 0.45;

  const sajuBias = clamp(rawSaju / 1.9, -1, 1);

  const hourBranch = HOUR_RANGES.find((h) => h.branch === dayBranch);
  const dayOfWeek = weekdayOf(t.y, t.m, t.d);
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const sajuDatum = `일진 ${todayPillars.day} · 일지 ${startPillars.day[1]}(${ZHI_ANIMAL[natalDayBranch]})와 ${relationLabel(dayRelation)}`;
  const sajuLine = `${element.text}. ${hourBranch ? `오늘은 ${hourBranch.label} 무렵(${hourLabel(dayBranch)})의 기운이 가장 곧습니다.` : ""}`;

  /* 베딕 */
  let vedicBias = 0;
  let vedicDatum = "베딕 계산 불가";
  let vedicLine = "";
  let moonHouse = 0;

  if (nv && transit) {
    moonHouse = moonHouseFromNatal(nv.moonSignIndex, transit.moonSignIndex);
    const mb = moonTransitBias(moonHouse);
    const tb = tithiBias(transit.tithi);
    const db = dashaBias(dasha);
    vedicBias = clamp(mb * 0.45 + tb * 0.25 + db * 0.3, -1, 1);
    vedicDatum = `달 ${transit.moonSign} ${moonHouse}하우스 · ${transit.nakshatra} · 티티 ${transit.tithiName} · ${dashaLabel(dasha)}`;
    vedicLine =
      moonHouse === 8
        ? `달이 natal 달에서 8번째 자리(찬드라슈타마)를 지납니다. 서명이나 확정은 오늘보다 내일이 편해 보입니다.`
        : mb > 0
          ? `달의 이동이 순합니다(${moonHouse}하우스). 미뤄 둔 연락을 꺼내 보시면 어떨까요?`
          : `달의 자리가 무겁습니다(${moonHouse}하우스). 새 약속보다 확인이 먼저인 듯합니다.`;
  }

  /* 수비학 */
  const numBias = numbers ? numberBias(numbers.personalDay) : 0;
  const numMeaning = numbers ? numberMeaning(numbers.personalDay) : null;
  const numDatum = numbers
    ? `개인일수 ${numbers.personalDay} (${numMeaning?.title}) · 올해의 수 ${numbers.personalYear} · 운명수 ${numbers.lifePath}`
    : "수비학 계산 불가";
  const numLine = numMeaning?.business ?? "";

  /* 타로 */
  const tarotDatum = `${cardLabel(card)} · ${card.arcana.keyword}`;
  const tarotLine = card.reading;

  const systems: SystemReading[] = [
    {
      key: "saju",
      label: "사주 · 만세력",
      datum: sajuDatum,
      line: sajuLine.trim(),
      stance: stanceOf(sajuBias),
      bias: sajuBias,
    },
    {
      key: "vedic",
      label: "베딕 점성술",
      datum: vedicDatum,
      line: vedicLine,
      stance: stanceOf(vedicBias),
      bias: vedicBias,
    },
    {
      key: "numerology",
      label: "수비학",
      datum: numDatum,
      line: numLine,
      stance: stanceOf(numBias),
      bias: numBias,
    },
    {
      key: "tarot",
      label: "타로",
      datum: tarotDatum,
      line: tarotLine,
      stance: stanceOf(card.bias),
      bias: card.bias,
    },
  ];

  const weighted =
    sajuBias * 0.38 + vedicBias * 0.27 + numBias * 0.15 + card.bias * 0.2;
  const score = Math.round(clamp(50 + 45 * weighted, 8, 96));
  const status: Status = score >= 63 ? "good" : score <= 50 ? "avoid" : "hold";
  const agree = systems.filter((s) => s.stance === status).length;

  const agreeLine =
    status === "good"
      ? agree >= 3
        ? `${agree}개 체계가 같은 곳을 가리킵니다. 오늘은 마음 놓고 움직이셔도 좋겠어요.`
        : agree === 2
          ? `두 체계가 같은 곳을 가리킵니다. 오늘은 편히 움직이셔도 좋겠습니다.`
          : `등을 밀어 주는 체계는 아직 적습니다. 한 걸음씩 확인하며 가시면 좋겠습니다.`
      : status === "avoid"
        ? `${agree}개 체계가 조심하자는 쪽입니다. 오늘은 한 걸음 물러서 계시면 어떨까요?`
        : agree === 0
          ? "체계들이 아직 뚜렷한 쪽을 가리키지 않습니다. 오늘은 흐름을 지켜보시면 좋겠습니다."
          : `${agree}개 체계가 잠시 지켜보자는 쪽입니다. 오늘은 서두르지 않으셔도 괜찮겠습니다.`;

  const industry = serverIndustry(profile.industry);
  const slots = pickSlots(industry, startPillars.dayMasterElement, dayBranch, status, isWeekend);

  const evidence = numbers
    ? `${sajuDatum} · 개인일수 ${numbers.personalDay}(${numberMeaning(numbers.personalDay).title})`
    : sajuDatum;

  return {
    profile,
    date: dateStr,
    weekday: weekdayLabel(t.y, t.m, t.d),
    isWeekend,
    startPillars,
    todayPillars,
    natalVedic: nv,
    transit,
    dasha,
    numbers,
    card,
    systems,
    score,
    status,
    grade: gradeOf(score),
    agree,
    agreeLine,
    slots,
    evidence,
    relations: {
      dayRelation,
      monthRelation,
      seunRelation,
      element,
      moonHouse,
    },
  };
}

/* ── 택일 시간 슬롯 ─────────────────────────────── */

function pickSlots(
  industry: ServerIndustry,
  dayMasterElement: string,
  todayBranch: number,
  status: Status,
  weekend: boolean,
): FortuneSlot[] {
  // 업무 시간대(07:00–19:00, 진시~유시)만 후보로 둔다.
  const scores = HOUR_RANGES.filter((h) => h.branch >= 4 && h.branch <= 9).map((hour) => {
    let value = 0;
    const relation = zhiRelation(hour.branch, todayBranch);
    if (relation === "yukhap") value += 2.2;
    else if (relation === "samhap") value += 1.2;
    else if (relation === "same") value += 0.8;
    else if (relation === "chung") value -= 2.2;

    const element = elementRelation(ZHI_ELEMENT[hour.branch], dayMasterElement);
    value += element.bias * 1.6;

    return { hour, value, relation };
  });

  const ranked = [...scores].sort((a, b) => b.value - a.value);
  const best = ranked[0];
  const second = ranked[1];
  const worst = ranked[ranked.length - 1];

  const format = (hour: (typeof HOUR_RANGES)[number]) => {
    const start = hour.start === 23 ? 23 : hour.start + 1;
    const end = start + 1;
    return `${String(start).padStart(2, "0")}:00–${String(end).padStart(2, "0")}:30`;
  };

  const basis = (hour: (typeof HOUR_RANGES)[number], relation: string) => {
    const rel =
      relation === "yukhap"
        ? "오늘 일진과 육합"
        : relation === "samhap"
          ? "오늘 일진과 삼합"
          : relation === "chung"
            ? "오늘 일진과 충"
            : relation === "same"
              ? "오늘 일진과 같은 기운"
              : "무난한 시간";
    return `${hour.label} ${hourLabel(hour.branch)} · ${rel}`;
  };

  const labels = labelsOf(industry, status, weekend);
  // 피해야 하는 날에도 덜 무거운 두 시간대는 조용한 일로 채우라고 안내한다.
  // 같은 라벨이 한 화면에 두 번 나오지 않도록, 그 날은 hold 라벨을 쓴다.
  const soft = status === "avoid" ? labelsOf(industry, "hold", weekend) : labels;
  const worstLabel = labelsOf(industry, "avoid", weekend)[0];

  const slots: FortuneSlot[] = [
    { time: format(best.hour), label: soft[0], recommended: true, basis: basis(best.hour, best.relation) },
    { time: format(second.hour), label: soft[1], recommended: true, basis: basis(second.hour, second.relation) },
    { time: format(worst.hour), label: worstLabel, recommended: false, basis: basis(worst.hour, worst.relation) },
  ];

  return slots.sort((a, b) => a.time.localeCompare(b.time));
}

/* ── 규칙 기반 문장 ─────────────────────────────── */

/* 한 줄 요약 - 업종·상태마다 두 문장을 두고 날짜로 갈라 쓴다.
 * 오늘 그 일을 하고 있다고 단정하지 않고, “~하실 일이 있다면” 식으로 조건을 먼저 둔다. */
const ONE_LINERS: Record<IndustryKey, Record<Status, string[]>> = {
  office: {
    good: [
      "결론부터 짧게 말씀하시면 좋겠습니다. 오늘은 준비한 이야기가 잘 먹히는 날입니다.",
      "미뤄 둔 연락 하나를 오늘 꺼내 보시면 좋겠습니다. 흐름이 편한 날입니다.",
    ],
    hold: [
      "잠깐 중간에 숨을 고르셔도 괜찮습니다. 오늘은 숫자와 일정만 다져 두시면 충분합니다.",
      "서두르면 오히려 다시 할 일이 생기는 날입니다. 하나씩 가시면 좋겠습니다.",
    ],
    avoid: [
      "말이 먼저 나가면 되돌리기 어려운 날입니다. 오늘은 듣는 쪽에 마음을 쓰시면 좋겠습니다.",
      "확인되지 않은 일은 다음 날로 넘기셔도 됩니다. 오늘은 조용히 지나가셔도 괜찮습니다.",
    ],
  },
  ceo: {
    good: [
      "미뤄 둔 이야기를 꺼내 보시면 좋겠습니다. 오늘은 흐름이 편한 날입니다.",
      "서명하실 일이 있다면 오늘 안에 정리해 두시면 좋겠어요. 답장은 서두르지 않으셔도 됩니다.",
    ],
    hold: [
      "잠깐 중간에 숨을 고르셔도 괜찮습니다. 급한 일이 아니면 내일 보셔도 늦지 않습니다.",
      "확인할 것만 확인하고, 나머지는 내일로 넘기셔도 좋겠습니다.",
    ],
    avoid: [
      "말이 앞서면 되돌리기 어려운 날입니다. 오늘은 조용히 지나가셔도 괜찮겠습니다.",
      "오늘은 일을 벌이기보다, 하던 일을 마무리하는 쪽이 편해 보입니다.",
    ],
  },
  owner: {
    good: [
      "손님이나 거래처와의 대화가 잘 풀리는 날입니다. 오늘 나눈 이야기가 다음에 힘이 됩니다.",
      "발주나 정산을 미뤄 두셨다면, 오늘 정리해 두시면 좋겠습니다.",
    ],
    hold: [
      "잠깐 중간에 휴식이 필요한 하루입니다. 몸이 먼저 지치면 장사도 흔들립니다.",
      "장부는 내일 봐도 늦지 않습니다. 오늘은 손님 대하는 데 마음을 쓰시면 좋겠습니다.",
    ],
    avoid: [
      "가게 일이 꼬이기 쉬운 날입니다. 오늘은 조용히, 하던 대로 하시면 좋겠습니다.",
      "현금이 오가는 일은 잠시 미루시는 편이 안전해 보입니다.",
    ],
  },
  doctor: {
    good: [
      "오늘 나눈 설명이 오래 남는 날입니다. 조금 더 천천히 말씀하셔도 좋겠습니다.",
      "미뤄 둔 인력이나 장비 이야기를 꺼내 보시면 좋겠습니다. 오늘은 흐름이 순합니다.",
    ],
    hold: [
      "잠깐 중간에 휴식이 필요한 하루입니다. 원장님도 쉬어 가셔야 합니다.",
      "오늘은 서류와 인력표만 정리해 두시고, 큰 결정은 내일로 넘기셔도 됩니다.",
    ],
    avoid: [
      "오늘 나간 말이 오래 남기 쉬운 날입니다. 공지는 내일로 미루셔도 됩니다.",
      "무리한 일정은 오히려 진료를 흔들 수 있습니다. 오늘은 조용히 지나가셔도 괜찮겠습니다.",
    ],
  },
  freelancer: {
    good: [
      "미뤄 둔 작업 하나를 꺼내 보시면 좋겠습니다. 오늘은 손이 잘 붙는 날입니다.",
      "상대와 이야기하실 일이 있다면, 먼저 물어보시는 편이 좋겠습니다. 대화가 잘 풀리는 날입니다.",
    ],
    hold: [
      "한 시간만 집중해도 충분한 날입니다. 나머지 시간은 편히 쓰셔도 좋겠습니다.",
      "하던 일의 흐름을 한 번 정리해 보시면 좋겠습니다. 새 일은 내일 보셔도 늦지 않습니다.",
    ],
    avoid: [
      "오늘 잡은 약속은 뒤에서 조여 오기 쉽습니다. 하던 일을 마무리하는 데 마음을 쓰시면 좋겠습니다.",
      "말이 앞서면 신뢰가 조금씩 깎이는 날입니다. 답장은 한 번 더 읽고 보내시면 좋겠습니다.",
    ],
  },
};

const WEEKEND_ONE_LINERS: Record<IndustryKey, Record<Status, string[]>> = {
  office: {
    good: [
      "오늘은 커피 한 잔의 여유가 필요합니다. 다음 주를 미리 그려 보시면 좋겠어요.",
      "미뤄 둔 연락 하나를 꺼내 보시면 좋겠습니다. 주말의 조용한 시간이 도움이 됩니다.",
    ],
    hold: [
      "잠깐 중간에 휴식이 필요한 하루입니다. 쉬는 날까지 일을 벌이면 다음 주가 무거워집니다.",
      "밀린 자료는 월요일 봐도 늦지 않습니다. 오늘은 마음을 놓으셔도 좋겠습니다.",
    ],
    avoid: [
      "주말에 일을 벌이면 다음 주 첫날이 유난히 바빠지기 쉽습니다.",
      "오늘은 휴식이나 가벼운 산책으로 채우셔도 충분합니다.",
    ],
  },
  ceo: {
    good: [
      "마음이 놓이는 하루입니다. 다만 일이 잘 풀릴수록 뒤를 한 번 살피시면 좋겠습니다.",
      "오늘은 큰 결정 대신, 미뤄 둔 사람에게 연락해 보시면 좋겠습니다.",
    ],
    hold: [
      "쉬는 날 내린 큰 결정은 뒤에 흔들리기 쉽습니다. 오늘은 마음만 정리해 두시면 충분합니다.",
      "잠깐 중간에 휴식이 필요한 하루입니다. 일은 월요일에 다시 보셔도 늦지 않습니다.",
    ],
    avoid: [
      "몸과 마음이 쉬어야 다음 주 판단도 맑아집니다.",
      "오늘 정한 큰일은 확인할 사람이 적습니다. 급하지 않다면 월요일에 다시 보시면 됩니다.",
    ],
  },
  owner: {
    good: [
      "한 주 손님의 흐름을 돌아보기 좋은 날입니다. 무리한 확장은 다음 주에 보셔도 됩니다.",
      "오늘 나눈 인사가 다음 주 손님으로 이어지기도 합니다.",
    ],
    hold: [
      "잠깐 중간에 휴식이 필요한 하루입니다. 쉬는 날까지 장부를 붙잡으면 다음 주가 더 무거워집니다.",
      "발주와 결제는 월요일 봐도 늦지 않습니다. 오늘은 손님 대하는 데만 마음을 쓰시면 됩니다.",
    ],
    avoid: [
      "주말 결제는 확인이 늦어지기 쉽습니다. 오늘은 미뤄 두시는 편이 안전합니다.",
      "무리한 확장은 다음 주에 다시 보시면 됩니다. 오늘은 몸을 쉬게 하시면 좋겠습니다.",
    ],
  },
  doctor: {
    good: [
      "한 주의 환자 흐름을 돌아보기 좋은 날입니다. 다음 주 일정을 가늠해 보시면 좋겠습니다.",
      "오늘 나눈 이야기가 오래 남습니다. 가까운 사람과 시간을 보내 보셔도 좋겠습니다.",
    ],
    hold: [
      "잠깐 중간에 휴식이 필요한 하루입니다. 쉬는 날의 여유가 다음 주 진료를 부드럽게 만듭니다.",
      "밀린 서류는 월요일 봐도 늦지 않습니다. 오늘은 마음을 놓으셔도 좋겠습니다.",
    ],
    avoid: [
      "주말에 정한 큰일은 확인할 사람이 적습니다. 공지는 평일에 다시 보셔도 늦지 않습니다.",
      "오늘은 충전에 마음을 쓰시면 됩니다. 진료 생각은 잠시 내려 두셔도 좋겠습니다.",
    ],
  },
  freelancer: {
    good: [
      "한 주 작업을 되돌아보기 좋은 시간입니다. 미뤄 둔 파일부터 정리해 보셔도 좋겠습니다.",
      "미뤄 둔 연락 하나를 꺼내 보시면 좋겠습니다. 주말의 조용한 시간이 도움이 됩니다.",
    ],
    hold: [
      "잠깐 중간에 휴식이 필요한 하루입니다. 쉬는 날까지 붙잡으면 다음 주 집중이 흐려집니다.",
      "다음 주 일은 월요일 봐도 늦지 않습니다. 오늘은 머리를 비워 두셔도 좋겠습니다.",
    ],
    avoid: [
      "주말에 잡은 일정은 다음 주 납기를 조이기 쉽습니다.",
      "문의 답장은 월요일에 천천히 하셔도 늦지 않습니다. 오늘은 몸을 쉬게 하시면 좋겠습니다.",
    ],
  },
};

function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

export interface RulesCopy {
  oneLiner: string;
  judge: string;
  reason: string;
  action: string;
}

export function rulesCopy(ctx: DailyContext): RulesCopy {
  const industry = serverIndustry(ctx.profile.industry);
  const copy = statusCopyOf(industry, ctx.status, ctx.isWeekend);
  // 날짜(일)의 홀짝으로 문장을 갈라 쓴다 — 하루씩 번갈아 나와 같은 문장이 이틀 연속 반복되지 않는다.
  const variant = Number(ctx.date.slice(8, 10)) % 2;
  const picked = pickCopy(copy, variant);
  const slot = ctx.slots.find((s) => s.recommended)?.time ?? "10:00–11:30";
  const avoidSlot = ctx.slots.find((s) => !s.recommended)?.time ?? "16:00–17:30";
  const values = { slot, avoidSlot, evidence: ctx.evidence };
  const liners = ctx.isWeekend ? WEEKEND_ONE_LINERS : ONE_LINERS;
  const lineSet = liners[ctx.profile.industry]?.[ctx.status] ?? liners.office[ctx.status];

  return {
    oneLiner: fill(lineSet[variant % lineSet.length] ?? lineSet[0], values),
    judge: picked.judge,
    reason: fill(picked.reason, values),
    action: fill(picked.action, values),
  };
}

export function toDailyFortune(ctx: DailyContext, override?: Partial<RulesCopy>, source: "ai" | "rules" = "rules"): DailyFortune {
  const rules = rulesCopy(ctx);
  return {
    date: ctx.date,
    weekday: ctx.weekday,
    status: ctx.status,
    score: ctx.score,
    grade: ctx.grade,
    oneLiner: override?.oneLiner?.trim() || rules.oneLiner,
    judge: override?.judge?.trim() || rules.judge,
    reason: override?.reason?.trim() || rules.reason,
    action: override?.action?.trim() || rules.action,
    systems: ctx.systems,
    agree: ctx.agree,
    agreeLine: ctx.agreeLine,
    slots: ctx.slots,
    industry: ctx.profile.industry,
    dayLabel: `${pillarKr(ctx.todayPillars.day)}일`,
    source,
    generatedAt: new Date().toISOString(),
    pillarText: pillarSummary(ctx),
    transitText: transitSummary(ctx),
  };
}

function pillarSummary(ctx: DailyContext): string {
  const p = ctx.startPillars;
  const parts = [`년 ${p.year}`, `월 ${p.month}`, `일 ${p.day}`];
  parts.push(p.hour ? `시 ${p.hour}` : "시 모름(삼주)");
  const who = ctx.profile.name && ctx.profile.name !== "나" ? `${ctx.profile.name} · ` : "";
  return `${who}${parts.join(" · ")}`;
}

function transitSummary(ctx: DailyContext): string {
  const items = [`일진 ${ctx.todayPillars.day}`, `월건 ${ctx.todayPillars.month}`];
  if (ctx.transit) items.push(`달 ${ctx.transit.moonSign} ${ctx.transit.nakshatra}`, `티티 ${ctx.transit.tithiName}`);
  if (ctx.numbers) items.push(`개인일수 ${ctx.numbers.personalDay}`);
  items.push(`카드 ${cardLabel(ctx.card)}`);
  return items.join(" · ");
}

export function computeDaily(profile: EngineProfile, dateStr: string): DailyFortune | null {
  const ctx = computeDailyContext(profile, dateStr);
  if (!ctx) return null;
  return toDailyFortune(ctx);
}

/* ── 월간 캘린더 ────────────────────────────────── */

export function computeMonth(profile: EngineProfile, year: number, month: number): CalendarMonth | null {
  const p = parseDateKey(profile.birthDate);
  if (!p) return null;
  const total = daysInMonth(year, month);
  const industry = serverIndustry(profile.industry);
  const days: CalendarDay[] = [];

  for (let day = 1; day <= total; day += 1) {
    const key = dateKey(year, month, day);
    const ctx = computeDailyContext(profile, key);
    if (!ctx) continue;
    const label = labelsOf(industry, ctx.status, ctx.isWeekend)[day % 3];

    const transit = ctx.transit;
    const note =
      ctx.status === "good"
        ? `일진 ${ctx.todayPillars.day} · 달 ${ctx.relations.moonHouse}H · 개인일수 ${ctx.numbers?.personalDay ?? "-"}`
        : ctx.status === "hold"
          ? `일진 ${ctx.todayPillars.day} · ${ctx.systems[1].stance === "hold" ? "달이 지켜보는 중" : "확인하며 가는 날"} · 개인일수 ${ctx.numbers?.personalDay ?? "-"}`
          : `일진 ${ctx.todayPillars.day} · ${transit ? `달 ${transit.nakshatra}` : "달의 자리가 무거움"} · ${ctx.systems[3].datum.split(" · ")[0]}`;

    days.push({
      date: key,
      day,
      weekday: weekdayLabel(year, month, day),
      status: ctx.status,
      score: ctx.score,
      label,
      note,
    });
  }

  const goodCount = days.filter((d) => d.status === "good").length;
  const avoidCount = days.filter((d) => d.status === "avoid").length;
  const bestDay = days.reduce<CalendarDay | null>(
    (best, d) => (!best || d.score > best.score ? d : best),
    null,
  );

  return {
    year,
    month,
    days,
    firstWeekday: new Date(Date.UTC(year, month - 1, 1)).getUTCDay(),
    goodCount,
    avoidCount,
    bestDay,
  };
}

/* ── 인물 궁합 ──────────────────────────────────── */

/** 일지 관계를 문장으로 — "…없음입니다" 같은 어색한 말이 나오지 않도록 따로 둔다. */
function branchLine(relation: ReturnType<typeof zhiRelation>): string {
  switch (relation) {
    case "chung":
      return "일지로는 서로 부딪히는 자리입니다.";
    case "yukhap":
      return "일지로는 서로 묶여 합을 이루는 자리입니다.";
    case "samhap":
      return "일지로는 같은 흐름으로 모이는 자리입니다.";
    case "same":
      return "일지로는 같은 기운이 겹칩니다.";
    default:
      return "일지로는 맞부딪히는 자리가 없습니다.";
  }
}

function approachFor(seed: "chung" | "yukhap" | "press" | "neutral", relation: PersonRecord["relation"]): { approach: string[]; friction: string[] } {
  const base = {
    chung: {
      approach: ["안건은 하루 전에 서면으로 보내 두기", "결정은 다음 날로 나눠 두기", "숫자와 근거를 먼저 꺼내기"],
      friction: ["그 자리에서 결정을 재촉하기", "감정이 실린 지적", "말로만 남는 약속"],
    },
    yukhap: {
      approach: ["조건을 먼저 열어 보이기", "짧게 자주 확인하기", "함께 얻을 이득을 먼저 말하기"],
      friction: ["오래 붙잡아 두기", "답을 재촉하기", "혼자 정해 통보하기"],
    },
    press: {
      approach: ["상대의 몫을 인정해 주기", "보고 형식으로 맞추기", "작은 일부터 맡겨 보기"],
      friction: ["정면으로 반박하기", "권한을 넘보는 제안", "결론을 앞질러 말하기"],
    },
    neutral: {
      approach: ["결론부터 짧게 말하기", "조건은 문서로 남기기", "다음 단계를 그 자리에서 정하기"],
      friction: ["긴 배경 설명", "결정 미루기", "늦은 시간대 일정"],
    },
  }[seed];

  const byRelation: Record<PersonRecord["relation"], string[]> = {
    상사: ["보고는 결론·근거·요청 순서로", "재량 범위를 먼저 확인하기"],
    직원: ["권한 범위를 분명히 말하기", "다음 주 목표를 함께 정하기"],
    거래처: ["업무 범위를 문서로 합의하기", "일정은 여유 있게 제시하기"],
    동료: ["정보를 먼저 나누기", "공을 나누어 말하기"],
    투자자: ["지표를 한 장으로 요약하기", "어려운 지표도 그대로 밝히기"],
  };

  const extra = byRelation[relation] ?? [];
  return {
    approach: [...extra, ...base.approach].slice(0, 3),
    friction: base.friction,
  };
}

export function computeCompatibility(me: EngineProfile, person: PersonRecord, baseDate = todayKey()): Compatibility {
  const birth = person.birthDate ? parseDateKey(person.birthDate) : null;
  const myBirth = parseDateKey(me.birthDate);
  // 연도를 모르고 월·일만 아는 상대 — 사주 대신 별자리·계절로 보정한다.
  const monthDay = !birth && person.birthMonthDay ? parseMonthDay(person.birthMonthDay) : null;
  const systems: SystemReading[] = [];
  let score = 58;
  let approachSeed: "chung" | "yukhap" | "press" | "neutral" = "neutral";
  let basis: Compatibility["basis"] = "name-only";

  const myLife = myBirth ? lifePathNumber(me.birthDate) : 0;
  const myName = nameNumber(me.name);
  const theirName = nameNumber(person.name);

  if (birth && myBirth) {
    basis = "birth";
    const my = buildPillars(myBirth.y, myBirth.m, myBirth.d, me.birthTime);
    const their = buildPillars(birth.y, birth.m, birth.d, person.birthTime);

    const rel = elementRelation(GAN_ELEMENT[ganIndexOf(their.day)], my.dayMasterElement);
    const branchRel = zhiRelation(zhiIndexOf(their.day), zhiIndexOf(my.day));
    const branchBias = { chung: -0.85, yukhap: 0.8, samhap: 0.5, same: 0.3, none: 0 }[branchRel];
    if (branchRel === "chung") approachSeed = "chung";
    else if (branchRel === "yukhap") approachSeed = "yukhap";
    else if (rel.bias < 0) approachSeed = "press";

    const sajuBias = clamp(rel.bias * 0.55 + branchBias * 0.45, -1, 1);
    systems.push({
      key: "saju",
      label: "사주 궁합",
      datum: `두 사람 일간 ${my.dayMaster}(${ELEMENT_KR[my.dayMasterElement]}) · ${their.dayMaster}(${ELEMENT_KR[their.dayMasterElement]}) / 일지 ${my.day[1]}·${their.day[1]} ${relationLabel(branchRel)}`,
      line: `${rel.text}. ${branchLine(branchRel)}`,
      stance: stanceOf(sajuBias),
      bias: sajuBias,
    });

    const myV = natalVedic(me.birthDate, me.birthTime);
    const theirV = natalVedic(person.birthDate as string, person.birthTime);
    if (myV && theirV) {
      const house = moonHouseFromNatal(myV.moonSignIndex, theirV.moonSignIndex);
      const vibe = [1, 3, 5, 7, 9, 10, 11].includes(house) ? 0.8 : [4, 6, 8, 12].includes(house) ? -0.7 : 0.1;
      systems.push({
        key: "vedic",
        label: "베딕 달",
        datum: `내 달 ${myV.moonSign} · 상대 달 ${theirV.moonSign} (${house}하우스) / 상대 나크샤트라 ${theirV.nakshatra}`,
        line:
          vibe > 0
            ? "달의 자리가 서로를 밀어 줍니다. 먼저 다가가시는 편이 좋겠습니다."
            : "달의 자리가 부딪힙니다. 거리와 속도를 한 번 조절해 보시면 어떨까요?",
        stance: stanceOf(vibe),
        bias: vibe,
      });
    }

    const theirLife = lifePathNumber(person.birthDate as string);
    const numPair = pairScore(myLife, theirLife);
    const numBias = (numPair - 60) / 40;
    systems.push({
      key: "numerology",
      label: "수비학",
      datum: `운명수 ${myLife} · ${theirLife} — 궁합 ${numPair}점`,
      line: numberMeaning(theirLife).business,
      stance: stanceOf(numBias),
      bias: numBias,
    });

    score = Math.round(
      clamp(
        50 + 45 * (sajuBias * 0.45 + (systems[1]?.bias ?? 0) * 0.3 + numBias * 0.25),
        10,
        96,
      ),
    );
  } else if (monthDay && myBirth) {
    // 월·일만 아는 상대 — 태양궁·계절·생일 수비학·타로로 본다.
    // 해를 몰라도 흔들리지 않는 값만 쓴다.
    basis = "month-day";
    const myPillars = buildPillars(myBirth.y, myBirth.m, myBirth.d, me.birthTime);
    const mySign = sunSignOf(myBirth.m, myBirth.d);
    const theirSign = sunSignOf(monthDay.m, monthDay.d);
    const theirSeason = seasonOf(monthDay.m);
    const signPair = sunSignBias(mySign, theirSign);
    const season = seasonBias(theirSeason, myPillars.dayMasterElement);
    const zodiacBias = clamp(signPair.bias * 0.7 + season.bias * 0.3, -1, 1);

    systems.push({
      key: "zodiac",
      label: "별자리 · 계절",
      datum: `상대 태양궁 ${theirSign.kr}(${theirSign.element}) · ${monthDay.m}월생(${theirSeason.label}·${theirSeason.element}) / 내 태양궁 ${mySign.kr}(${mySign.element})`,
      line: `${signPair.text}. ${season.text}.`,
      stance: stanceOf(zodiacBias),
      bias: zodiacBias,
    });

    if (signPair.bias < -0.3) approachSeed = "chung";
    else if (signPair.bias > 0.4) approachSeed = "yukhap";
    else if (zodiacBias < 0) approachSeed = "press";

    const mdNumbers = monthDayNumbers(monthDay.m, monthDay.d);
    const theirPair = pairScore(myLife || myName.number, mdNumbers.monthDay);
    const mdBias = clamp((theirPair - 60) / 40, -1, 1);
    systems.push({
      key: "numerology",
      label: "생일 수비학",
      datum: `상대 생일수 ${mdNumbers.monthDay} (${monthDay.m}월 ${monthDay.d}일 · 일수 ${mdNumbers.day}) — 내 운명수 ${myLife || myName.number}와 궁합 ${theirPair}점`,
      line: `${numberMeaning(mdNumbers.monthDay).title}의 수입니다. ${numberMeaning(mdNumbers.monthDay).business}`,
      stance: stanceOf(mdBias),
      bias: mdBias,
    });

    const card = drawCard(`${person.name}|${person.birthMonthDay}|${me.birthDate}`);
    systems.push({
      key: "tarot",
      label: "관계 타로",
      datum: `${cardLabel(card)} · ${card.arcana.keyword}`,
      line: card.reading,
      stance: stanceOf(card.bias),
      bias: card.bias,
    });

    score = Math.round(clamp(52 + 40 * (zodiacBias * 0.45 + mdBias * 0.3 + card.bias * 0.25), 18, 94));
  } else {
    // 생년월일 미상 — 성명 획수 수비학 + 회사명 + 타로
    basis = "name-only";
    const namePair = pairScore(myLife || myName.number, theirName.number);
    const nameBias = (namePair - 60) / 40;
    systems.push({
      key: "numerology",
      label: "성명 수비학",
      datum: `${person.name} 총 ${theirName.total}획 → ${theirName.number}수 / 내 운명수 ${myLife}`,
      line:
        nameBias >= 0
          ? `${numberMeaning(theirName.number).title}의 수입니다. ${numberMeaning(theirName.number).business}`
          : `${numberMeaning(theirName.number).title}의 수라 결이 다릅니다. 서두르지 마시고 속도를 맞추는 것부터 시작하시면 좋겠습니다.`,
      stance: stanceOf(nameBias * 0.8),
      bias: nameBias * 0.8,
    });

    if (person.org) {
      const orgNum = nameNumber(person.org.replace(/(주식회사|\(주\)|㈜|\s)/g, ""));
      const orgPair = pairScore(myLife || myName.number, orgNum.number);
      const orgBias = (orgPair - 60) / 40;
      systems.push({
        key: "numerology",
        label: "회사명 수비학",
        datum: `${person.org} 총 ${orgNum.total}획 → ${orgNum.number}수 — 궁합 ${orgPair}점`,
        line:
          orgBias >= 0
            ? "회사 이름의 결이 잘 맞습니다. 회사를 앞세워 접근하시면 조금 더 수월하겠습니다."
            : "회사 이름의 결이 조금 어긋납니다. 개인 자격으로 접근해 보시는 편이 나아 보입니다.",
        stance: stanceOf(orgBias * 0.7),
        bias: orgBias * 0.7,
      });
    }

    const card = drawCard(`${person.name}|${person.org}|${me.birthDate}`);
    systems.push({
      key: "tarot",
      label: "관계 타로",
      datum: `${cardLabel(card)} · ${card.arcana.keyword}`,
      line: card.reading,
      stance: stanceOf(card.bias),
      bias: card.bias,
    });

    const biases = systems.map((s) => s.bias);
    const avg = biases.reduce((a, b) => a + b, 0) / Math.max(1, biases.length);
    score = Math.round(clamp(52 + 40 * avg, 15, 94));
  }

  // 타로 한 장은 두 경우 모두 붙인다(관계의 결).
  if (basis === "birth") {
    const card = drawCard(`${person.name}|${person.org}|${me.birthDate}`);
    systems.push({
      key: "tarot",
      label: "관계 타로",
      datum: `${cardLabel(card)} · ${card.arcana.keyword}`,
      line: card.reading,
      stance: stanceOf(card.bias),
      bias: card.bias,
    });
    score = Math.round(clamp(score + card.bias * 4, 10, 96));
    if (card.bias < -0.5) approachSeed = "chung";
  }

  const tone: Compatibility["tone"] = score >= 72 ? "a" : score >= 55 ? "b" : "c";
  const { approach, friction } = approachFor(approachSeed, person.relation);

  // 다음 10일 중 미팅 적기
  const timing = bestMeetingWindow(me, person, baseDate);

  const nextMeetingLabel = person.nextMeeting
    ? `${longDateLabel(person.nextMeeting)}`
    : "일정 없음";

  const summary =
    basis === "birth"
      ? `${person.name} — ${score}점. 사주·베딕·수비학·타로 네 체계를 겹쳐 본 결과입니다.`
      : basis === "month-day"
        ? `${person.name} — ${score}점. 생일(월·일)로 별자리·계절을, 이름으로 수비학·타로를 봤습니다.`
        : `${person.name} — 생년월일 없이 이름·회사명·타로로 본 결과입니다(${score}점). 날짜를 알면 더 정확해집니다.`;

  const note =
    basis === "birth"
      ? `${systems[0].line} 만나실 자리는 ${timing}이 좋겠습니다.`
      : basis === "month-day"
        ? `${systems[0].line} 해를 알면 사주까지 더해 볼 수 있으니, 명함 뒷면이나 대화에서 한 번 확인해 보시면 어떨까요? 만나실 자리는 ${timing}이 좋겠습니다.`
        : `이름 ${theirName.total}획과 회사 이름, 관계 카드가 가리키는 자리입니다. 회사·직책·메모를 채우면 조언이 조금 더 좁혀집니다.`;

  return {
    personId: person.id,
    score,
    grade: gradeOf(score),
    tone,
    summary,
    timing,
    nextMeetingLabel,
    approach,
    friction,
    note,
    systems,
    basis,
    source: "rules",
    generatedAt: new Date().toISOString(),
  };
}

function bestMeetingWindow(me: EngineProfile, person: PersonRecord, baseDate: string): string {
  const theirBranch = person.birthDate && parseDateKey(person.birthDate)
    ? zhiIndexOf(buildPillars(parseDateKey(person.birthDate)!.y, parseDateKey(person.birthDate)!.m, parseDateKey(person.birthDate)!.d, person.birthTime).day)
    : null;

  let best: { date: string; ctx: DailyContext; value: number } | null = null;

  for (let i = 1; i <= 10; i += 1) {
    const key = addDays(baseDate, i);
    const p = parseDateKey(key);
    if (!p) continue;
    if ([0].includes(new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay())) continue; // 일요일 제외
    const ctx = computeDailyContext(me, key);
    if (!ctx) continue;
    let value = ctx.score;
    if (theirBranch !== null) {
      const rel = zhiRelation(zhiIndexOf(ctx.todayPillars.day), theirBranch);
      if (rel === "yukhap") value += 8;
      if (rel === "samhap") value += 4;
      if (rel === "chung") value -= 10;
    }
    if (!best || value > best.value) best = { date: key, ctx, value };
  }

  if (!best) return "다음 주에 다시 한번 살펴보시면 좋겠습니다.";
  const slot = best.ctx.slots.find((s) => s.recommended)?.time ?? "10:00–11:30";
  const p = parseDateKey(best.date)!;
  return `${p.m}월 ${p.d}일(${weekdayLabel(p.y, p.m, p.d)}) ${slot}, 30분 남짓`;
}

/* ── AI 프롬프트용 자료 ─────────────────────────── */

export function dailyPromptPayload(ctx: DailyContext) {
  const industry = serverIndustry(ctx.profile.industry);
  return {
    date: ctx.date,
    weekday: ctx.weekday,
    isWeekend: ctx.isWeekend,
    industryLabel: industry.label,
    industryField: industry.field,
    focus: industry.focus,
    profileName: ctx.profile.name,
    pillars: {
      year: ctx.startPillars.year,
      month: ctx.startPillars.month,
      day: ctx.startPillars.day,
      hour: ctx.startPillars.hour ?? "모름(삼주 분석)",
      dayMaster: ctx.startPillars.dayMaster,
      dayMasterElement: ctx.startPillars.dayMasterElement,
    },
    today: {
      year: ctx.todayPillars.year,
      month: ctx.todayPillars.month,
      day: ctx.todayPillars.day,
    },
    elementProfile: elementProfileText(ctx.startPillars),
    vedic: ctx.transit
      ? {
          moonSign: ctx.transit.moonSign,
          nakshatra: ctx.transit.nakshatra,
          pada: ctx.transit.pada,
          tithi: ctx.transit.tithiName,
          house: ctx.relations.moonHouse,
          dasha: dashaLabel(ctx.dasha),
        }
      : null,
    numerology: ctx.numbers
      ? {
          lifePath: ctx.numbers.lifePath,
          personalYear: ctx.numbers.personalYear,
          personalMonth: ctx.numbers.personalMonth,
          personalDay: ctx.numbers.personalDay,
          meaning: numberMeaning(ctx.numbers.personalDay).title,
        }
      : null,
    tarot: {
      card: cardLabel(ctx.card),
      keyword: ctx.card.arcana.keyword,
      reading: ctx.card.reading,
    },
    computed: {
      status: ctx.status,
      score: ctx.score,
      grade: ctx.grade,
      agree: ctx.agree,
      systems: ctx.systems.map((s) => ({ label: s.label, datum: s.datum, stance: s.stance })),
      slots: ctx.slots,
    },
  };
}

export function elementProfileText(pillars: Pillars): string {
  const counts: Record<string, number> = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
  const list = [pillars.year, pillars.month, pillars.day, ...(pillars.hour ? [pillars.hour] : [])];
  for (const p of list) {
    counts[GAN_ELEMENT[ganIndexOf(p)]] += 1;
    counts[ZHI_ELEMENT[zhiIndexOf(p)]] += 1;
  }
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const excess = Object.entries(counts).filter(([, c]) => c >= 3).map(([e]) => e);
  const missing = Object.entries(counts).filter(([, c]) => c === 0).map(([e]) => e);
  const head = Object.entries(counts).map(([e, c]) => `${e} ${c}`).join(" · ");
  const note = `${excess.length ? `${excess.join("·")} 과다` : ""}${excess.length && missing.length ? " / " : ""}${missing.length ? `${missing.join("·")} 결핍` : ""}`;
  return `${total}자 기준 ${head}${note ? ` → ${note}` : " → 고른 분포"}`;
}
