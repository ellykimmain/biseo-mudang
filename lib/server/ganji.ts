/* 만세력(사주) 계산 — 천간·지지·60갑자·월건·시주.
 *
 * 월건은 12절(節) 표(JIEQI_DOY)로 나눈다. 절입 시각은 날짜 단위로 반올림되어
 * 절입 당일 출생은 하루 어긋날 수 있다(그 외 날짜는 정확).
 * 일진은 율리우스일 기반 산식으로 계산하며, sxtwl(만세력 라이브러리)과
 * 1930–2035년 전 날짜를 대조해 검증했다.
 */

import "server-only";

import { dayOfYear } from "../date";
import { JIEQI_DOY, JIEQI_START_YEAR, JIEQI_END_YEAR } from "./jieqi-table";

export const GAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;
export const ZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"] as const;

export const GAN_KR = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"] as const;
export const ZHI_KR = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"] as const;

export const GAN_ELEMENT = ["목", "목", "화", "화", "토", "토", "금", "금", "수", "수"] as const;
export const ZHI_ELEMENT = ["수", "토", "목", "목", "토", "화", "화", "토", "금", "금", "토", "수"] as const;

export const ELEMENT_ORDER = ["목", "화", "토", "금", "수"] as const;
export type Element = (typeof ELEMENT_ORDER)[number];

export const ZHI_ANIMAL = [
  "쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지",
] as const;

/** 상생(生): A가 B를 살린다 */
export const SAENG: Record<Element, Element> = {
  목: "화",
  화: "토",
  토: "금",
  금: "수",
  수: "목",
};

/** 상극(剋): A가 B를 누른다 */
export const GEUK: Record<Element, Element> = {
  목: "토",
  토: "수",
  수: "화",
  화: "금",
  금: "목",
};

/** 지지 충(冲) */
export const ZHI_CHUNG: Record<number, number> = {
  0: 6, 6: 0, 1: 7, 7: 1, 2: 8, 8: 2, 3: 9, 9: 3, 4: 10, 10: 4, 5: 11, 11: 5,
};

/** 지지 육합(六合) */
export const ZHI_YUKHAP: Record<number, number> = {
  0: 1, 1: 0, 2: 11, 11: 2, 3: 10, 10: 3, 4: 9, 9: 4, 5: 8, 8: 5, 6: 7, 7: 6,
};

/** 삼합(三合) 국 */
export const ZHI_SAMHAP: number[][] = [
  [8, 0, 4], // 신·자·진 수국
  [11, 3, 7], // 해·묘·미 목국
  [2, 6, 10], // 인·오·술 화국
  [5, 9, 1], // 사·유·축 금국
];

export interface Pillars {
  year: string;
  month: string;
  day: string;
  hour: string | null;
  dayMaster: string;
  /** 일간의 오행 */
  dayMasterElement: Element;
  /** 사주 기준 연도(입춘 기준) */
  cycleYear: number;
  /** 1=인월 … 12=축월 */
  monthNumber: number;
}

const GAN_INDEX: Record<string, number> = Object.fromEntries(GAN.map((g, i) => [g, i]));
const ZHI_INDEX: Record<string, number> = Object.fromEntries(ZHI.map((z, i) => [z, i]));

export function ganIndexOf(pillar: string): number {
  return GAN_INDEX[pillar[0]] ?? 0;
}

export function zhiIndexOf(pillar: string): number {
  return ZHI_INDEX[pillar[1]] ?? 0;
}

export function pillarOf(index: number): string {
  const i = ((index % 60) + 60) % 60;
  return `${GAN[i % 10]}${ZHI[i % 12]}`;
}

/** 율리우스일 (그레고리력) */
export function julianDayNumber(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
}

/** 그날의 60갑자 index (0=甲子). sxtwl 대조 검증 완료. */
export function dayCycleIndex(y: number, m: number, d: number): number {
  return ((julianDayNumber(y, m, d) + 49) % 60 + 60) % 60;
}

export function dayPillar(y: number, m: number, d: number): string {
  return pillarOf(dayCycleIndex(y, m, d));
}

function jieqiTable(y: number): number[] | null {
  if (y < JIEQI_START_YEAR || y > JIEQI_END_YEAR) return null;
  return JIEQI_DOY[y] ?? null;
}

/** 12절 기준 월건. { monthNumber(1=인…12=축), cycleYear } */
export function monthInfo(y: number, m: number, d: number): { monthNumber: number; cycleYear: number } {
  const table = jieqiTable(y);

  if (!table) {
    return monthNumberFallback(y, m, d);
  }

  const doy = dayOfYear(y, m, d);

  if (doy < table[0]) {
    // 小寒 이전 = 전년도 子월
    return { monthNumber: 11, cycleYear: y - 1 };
  }
  if (doy < table[1]) {
    // 小寒 ~ 立春 = 丑월
    return { monthNumber: 12, cycleYear: y - 1 };
  }

  let k = 1;
  for (let i = 1; i < table.length; i += 1) {
    if (doy >= table[i]) k = i;
  }
  // k=1(立春)→寅월 … k=11(大雪)→子월
  return { monthNumber: k, cycleYear: y };
}

function monthNumberFallback(y: number, m: number, d: number): { monthNumber: number; cycleYear: number } {
  const approx: Record<number, number> = {
    1: d >= 6 ? 12 : 11,
    2: d >= 4 ? 1 : 12,
    3: d >= 6 ? 2 : 1,
    4: d >= 5 ? 3 : 2,
    5: d >= 6 ? 4 : 3,
    6: d >= 6 ? 5 : 4,
    7: d >= 7 ? 6 : 5,
    8: d >= 8 ? 7 : 6,
    9: d >= 8 ? 8 : 7,
    10: d >= 8 ? 9 : 8,
    11: d >= 7 ? 10 : 9,
    12: d >= 7 ? 11 : 10,
  };
  const monthNumber = approx[m] ?? 1;
  // 1월(소한 이전)·2월 입춘 이전은 전년도 주기
  const cycleYear = m === 1 || (m === 2 && monthNumber === 12) ? y - 1 : y;
  return { monthNumber, cycleYear };
}

export function yearPillar(cycleYear: number): string {
  return pillarOf(cycleYear - 4);
}

export function monthPillar(cycleYear: number, monthNumber: number): string {
  const yearStem = ((cycleYear - 4) % 10 + 10) % 10;
  const tigerStem = ((yearStem % 5) * 2 + 2) % 10; // 甲·己년 丙寅 …
  const stem = (tigerStem + monthNumber - 1) % 10;
  const branch = (monthNumber + 1) % 12; // 寅=2
  return `${GAN[stem]}${ZHI[branch]}`;
}

/** 시간(HH:MM) → 시지 index. 23:00–00:59 = 子(0) */
export function hourBranchIndex(hour: number): number {
  if (hour === 23 || hour === 0) return 0;
  return Math.floor((hour + 1) / 2) % 12;
}

export function hourPillar(dayStem: number, branchIndex: number): string {
  const startStem = (dayStem % 5) * 2; // 甲·己일 甲子시
  return `${GAN[(startStem + branchIndex) % 10]}${ZHI[branchIndex]}`;
}

export function buildPillars(
  y: number,
  m: number,
  d: number,
  birthTime: string | null,
): Pillars {
  const { monthNumber, cycleYear } = monthInfo(y, m, d);
  const day = dayPillar(y, m, d);
  const dayStem = ganIndexOf(day);
  let hour: string | null = null;

  if (birthTime) {
    const [h] = birthTime.split(":").map(Number);
    if (Number.isFinite(h)) {
      hour = hourPillar(dayStem, hourBranchIndex(h));
    }
  }

  return {
    year: yearPillar(cycleYear),
    month: monthPillar(cycleYear, monthNumber),
    day,
    hour,
    dayMaster: GAN[dayStem],
    dayMasterElement: GAN_ELEMENT[dayStem] as Element,
    cycleYear,
    monthNumber,
  };
}

export function pillarKr(pillar: string): string {
  return `${GAN_KR[ganIndexOf(pillar)]}${ZHI_KR[zhiIndexOf(pillar)]}`;
}

export function pillarReading(pillar: string): string {
  const stem = GAN[ganIndexOf(pillar)];
  const branch = ZHI[zhiIndexOf(pillar)];
  return `${stem}${branch}(${GAN_KR[ganIndexOf(pillar)]}${ZHI_KR[zhiIndexOf(pillar)]}·${ZHI_ANIMAL[zhiIndexOf(pillar)]})`;
}

export function zhiRelation(a: number, b: number): "chung" | "yukhap" | "samhap" | "same" | "none" {
  if (a === b) return "same";
  if (ZHI_CHUNG[a] === b) return "chung";
  if (ZHI_YUKHAP[a] === b) return "yukhap";
  if (ZHI_SAMHAP.some((group) => group.includes(a) && group.includes(b))) return "samhap";
  return "none";
}

export function relationLabel(rel: ReturnType<typeof zhiRelation>): string {
  switch (rel) {
    case "chung":
      return "충(정면 충돌)";
    case "yukhap":
      return "육합(묶여 합을 이룸)";
    case "samhap":
      return "삼합(같은 국으로 모임)";
    case "same":
      return "같은 기운이 겹침";
    default:
      return "직접적인 충·합 없음";
  }
}

export const HOUR_RANGES: { branch: number; label: string; start: number; end: number }[] = [
  { branch: 0, label: "자시", start: 23, end: 1 },
  { branch: 1, label: "축시", start: 1, end: 3 },
  { branch: 2, label: "인시", start: 3, end: 5 },
  { branch: 3, label: "묘시", start: 5, end: 7 },
  { branch: 4, label: "진시", start: 7, end: 9 },
  { branch: 5, label: "사시", start: 9, end: 11 },
  { branch: 6, label: "오시", start: 11, end: 13 },
  { branch: 7, label: "미시", start: 13, end: 15 },
  { branch: 8, label: "신시", start: 15, end: 17 },
  { branch: 9, label: "유시", start: 17, end: 19 },
  { branch: 10, label: "술시", start: 19, end: 21 },
  { branch: 11, label: "해시", start: 21, end: 23 },
];

export function hourLabel(branch: number): string {
  const found = HOUR_RANGES.find((h) => h.branch === branch);
  if (!found) return "";
  const end = found.end === 1 ? 1 : found.end;
  return `${String(found.start).padStart(2, "0")}:00–${String(end).padStart(2, "0")}:00`;
}
