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
import { ServerIndustry, labelsOf, serverIndustry, statusCopyOf } from "./industry-copy";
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
    name: profile.name,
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
  if (other === mine) return { bias: 0.25, text: `같은 ${me} 기운이 겹쳐 힘이 실립니다` };
  if (SAENG[other] === mine) return { bias: 0.6, text: `${other} 기운이 ${me} 기운을 살려 밀어줍니다` };
  if (SAENG[mine] === other) return { bias: -0.1, text: `${me} 기운이 새어 나가 체력이 분산됩니다` };
  if (GEUK[other] === mine) return { bias: -0.7, text: `${other} 기운이 ${me} 기운을 눌러 압박이 들어옵니다` };
  return { bias: 0.2, text: `${me} 기운이 ${other} 기운을 눌러 통제하는 자리입니다` };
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
  const sajuLine = `${element.text}. ${hourBranch ? `${hourBranch.label}(${hourLabel(dayBranch)}) 기운이 오늘의 중심입니다.` : ""}`;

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
        ? `달이 natal 달에서 8번째 자리(찬드라슈타마)를 지납니다. 확정과 서명은 오늘 피하시는 편이 좋겠습니다.`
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
      ? `${agree}개 체계가 같은 곳을 가리킵니다. 결과가 좋을 듯합니다.`
      : status === "avoid"
        ? `${agree}개 체계가 조심하라고 말합니다. 오늘은 한 걸음 물러서 계시면 어떨까요?`
        : `${agree}개 체계가 잠시 지켜보자는 쪽입니다. 조금만 더 두고 보시면 어떨까요?`;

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

  const slots: FortuneSlot[] = [
    { time: format(best.hour), label: labels[0], recommended: true, basis: basis(best.hour, best.relation) },
    { time: format(second.hour), label: labels[1], recommended: true, basis: basis(second.hour, second.relation) },
    { time: format(worst.hour), label: labelsOf(industry, "avoid", weekend)[0], recommended: false, basis: basis(worst.hour, worst.relation) },
  ];

  return slots.sort((a, b) => a.time.localeCompare(b.time));
}

/* ── 규칙 기반 문장 ─────────────────────────────── */

const ONE_LINERS: Record<IndustryKey, Record<Status, string>> = {
  office: {
    good: "보고는 한 가지로 좁혀, 서면으로 남겨 두시면 좋겠습니다.",
    hold: "확답은 내일로 미루시고, 오늘은 숫자만 다져 두시면 어떨까요?",
    avoid: "말이 먼저 나가면 되돌리기 어려우니, 오늘은 조용히 지나가시는 편이 좋겠습니다.",
  },
  ceo: {
    good: "오늘은 서면이 힘을 갖는 날입니다. 구두 약속은 남기지 않으시는 편이 좋겠습니다.",
    hold: "조항을 한 번 더 보시고, 서명은 하루 뒤로 두시는 편이 어떨까요?",
    avoid: "오늘의 약속은 뒤에서 어긋나기 쉬우니, 지출과 서명은 잠시 내려 두시면 좋겠습니다.",
  },
  owner: {
    good: "어떤 계약이든 만남이든 서면이 중요한 날입니다.",
    hold: "채용은 조금 미루시고, 조건표를 먼저 만들어 두시면 어떨까요?",
    avoid: "현금 흐름이 얇은 날입니다. 계약금은 하루만 더 두고 보시면 좋겠습니다.",
  },
  doctor: {
    good: "장비든 인력이든, 오늘은 조건을 서면으로 남기기 좋은 날입니다.",
    hold: "진료 방식은 잠시 두시고, 인력표부터 정리해 보시면 어떨까요?",
    avoid: "공지는 서두르지 않으시는 편이 좋겠습니다. 문의가 먼저 흔들릴 수 있습니다.",
  },
  freelancer: {
    good: "견적은 오늘 보내 두시면 좋겠습니다. 늦으면 자리가 좁아질 수 있습니다.",
    hold: "업무 범위부터 맞춰 두시고, 단가는 다음 연락에 꺼내시면 어떨까요?",
    avoid: "새 일은 잠시 미루시고, 기존 납기를 먼저 지키시는 편이 좋겠습니다.",
  },
};

const WEEKEND_ONE_LINERS: Record<IndustryKey, Record<Status, string>> = {
  office: {
    good: "오늘은 커피 한 잔의 여유가 필요합니다. 다음 주 일정을 미리 그려 보시면 어떨까요?",
    hold: "주말이지만 다음 주 일정을 미리 가늠해 보기 좋은 날입니다.",
    avoid: "오늘 같은 주말에는 무리하게 일을 벌이기보다 한 템포 쉬어가시는 편이 나을 듯합니다.",
  },
  ceo: {
    good: "결과가 좋을 듯합니다. 다만 일이 잘 풀릴수록 뒤를 한 번 살피시면 좋겠습니다.",
    hold: "주말에는 결정보다 생각을 가다듬는 편이, 조금 더 여유로울 듯합니다.",
    avoid: "오늘은 큰 결정을 잠시 내려 두시고, 가까운 사람과의 시간으로 채우시면 어떨까요?",
  },
  owner: {
    good: "주말 매장은 한 주 손님을 돌아보기 좋은 날입니다. 무리한 확장은 다음 주에 보셔도 됩니다.",
    hold: "가까운 사람과의 만남에서도, 말보다 약속을 남기는 편이 좋겠습니다.",
    avoid: "오늘은 결제와 발주를 잠시 내려 두시고, 몸을 쉬게 하시는 편이 나을 듯합니다.",
  },
  doctor: {
    good: "다음 주 진료 일정을 미리 가늠해 보기 좋은 날입니다. 오늘은 조금 느긋하셔도 됩니다.",
    hold: "쉬는 날의 여유가 다음 주 진료를 부드럽게 만듭니다. 오늘은 한 템포 쉬어가시면 어떨까요?",
    avoid: "개원·이전 이야기는 다음 주에 다시 꺼내 보시면 좋겠습니다. 오늘은 충전에 마음을 쓰시면 됩니다.",
  },
  freelancer: {
    good: "밀린 정리를 가볍게 해 두시면 다음 주가 한결 수월해집니다.",
    hold: "주말이지만 다음 주 납기를 미리 가늠해 보기 좋은 날입니다.",
    avoid: "오늘은 작업을 잠시 내려 두시고, 산책이나 휴식으로 채우시면 어떨까요?",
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
  const slot = ctx.slots.find((s) => s.recommended)?.time ?? "10:00–11:30";
  const avoidSlot = ctx.slots.find((s) => !s.recommended)?.time ?? "16:00–17:30";
  const values = { slot, avoidSlot, evidence: ctx.evidence };
  const liners = ctx.isWeekend ? WEEKEND_ONE_LINERS : ONE_LINERS;

  return {
    oneLiner: fill(liners[ctx.profile.industry]?.[ctx.status] ?? liners.office[ctx.status], values),
    judge: copy.judge,
    reason: fill(copy.reason, values),
    action: fill(copy.action, values),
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
  return `${ctx.profile.name} · ${parts.join(" · ")}`;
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
          ? `일진 ${ctx.todayPillars.day} · ${ctx.systems[1].stance === "hold" ? "달 이동 중립" : "확인 필요"} · 개인일수 ${ctx.numbers?.personalDay ?? "-"}`
          : `일진 ${ctx.todayPillars.day} · ${transit ? `달 ${transit.nakshatra}` : "달 위치 불리"} · ${ctx.systems[3].datum.split(" · ")[0]}`;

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

function approachFor(seed: "chung" | "yukhap" | "press" | "neutral", relation: PersonRecord["relation"]): { approach: string[]; friction: string[] } {
  const base = {
    chung: {
      approach: ["안건을 하루 전 서면으로 보내기", "결정은 다음 날로 나누기", "숫자와 근거를 먼저 제시하기"],
      friction: ["즉석에서 결정을 요구하기", "감정적인 지적", "말로만 약속하기"],
    },
    yukhap: {
      approach: ["먼저 조건을 열어 주기", "짧게 자주 확인하기", "함께 얻을 이득을 먼저 말하기"],
      friction: ["오래 붙잡아 두기", "답을 재촉하기", "혼자 결정해 통보하기"],
    },
    press: {
      approach: ["상대의 통제 범위를 인정하기", "보고 형식으로 맞추기", "작은 것부터 맡기기"],
      friction: ["정면으로 반박하기", "권한을 넘보는 제안", "결론을 앞질러 말하기"],
    },
    neutral: {
      approach: ["결론부터 짧게 말하기", "조건을 문서로 남기기", "다음 단계를 그 자리에서 정하기"],
      friction: ["긴 배경 설명", "결정 미루기", "늦은 시간대 일정"],
    },
  }[seed];

  const byRelation: Record<PersonRecord["relation"], string[]> = {
    상사: ["보고는 결론·근거·요청 순서로", "재량 범위를 먼저 확인"],
    직원: ["권한 범위를 분명히 말하기", "다음 주 목표를 함께 정하기"],
    거래처: ["업무 범위를 문서로 합의", "일정은 여유 있게 제시"],
    동료: ["정보를 먼저 공유하기", "공을 나누어 말하기"],
    투자자: ["지표를 한 장으로 요약", "실패 지표도 그대로 공개"],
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
      line: `${rel.text}. 일지로는 ${relationLabel(branchRel)}입니다.`,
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
            ? "달의 자리가 서로를 밀어줍니다. 먼저 다가가는 쪽이 이득입니다."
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
          : `${numberMeaning(theirName.number).title}의 수라 결이 다릅니다. 속도를 맞추는 것이 먼저입니다.`,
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
            ? "회사명의 수가 나와 맞습니다. 조직을 통해 접근하는 편이 낫습니다."
            : "회사명의 수가 나와 어긋납니다. 개인 자격으로 접근해 보시는 편이 나아 보입니다.",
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
      ? `${person.name} — ${score}점. 사주·베딕·수비학·타로 네 체계로 본 결과입니다.`
      : basis === "month-day"
        ? `${person.name} — ${score}점. 생일(월·일)로 별자리·계절을, 이름으로 수비학·타로를 봤습니다.`
        : `${person.name} — 생년월일 없이 이름·회사명·타로로 본 결과입니다(${score}점). 날짜를 알면 정확도가 올라갑니다.`;

  const note =
    basis === "birth"
      ? `${systems[0].line} ${systems[0].datum.split("/")[1]?.trim() ?? ""} 미팅은 ${timing}.`
      : basis === "month-day"
        ? `${systems[0].line} 해를 알면 사주까지 더해 볼 수 있으니, 명함 뒷면이나 대화에서 한 번 확인해 보시면 어떨까요? 미팅은 ${timing}.`
        : `이름 ${theirName.total}획의 수와 회사명, 관계 카드가 가리키는 결입니다. 회사·직책·메모를 채우면 접근법이 더 좁혀집니다.`;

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

  if (!best) return "다음 주에 다시 계산해 보시면 좋겠습니다.";
  const slot = best.ctx.slots.find((s) => s.recommended)?.time ?? "10:00–11:30";
  const p = parseDateKey(best.date)!;
  return `${p.m}월 ${p.d}일(${weekdayLabel(p.y, p.m, p.d)}) ${slot}, 30분 이내`;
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
