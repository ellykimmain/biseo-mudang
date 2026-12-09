/* 마스코트 표정 결정 — 날짜(공휴일·기념일)와 그날 점수를 함께 본다.
 *
 * 우선순위
 *   1) 12월 24·25일            → 크리스마스 트리 세모
 *   2) 12월 22일(동지)         → 팥죽 먹는 세모
 *   3) 토·일요일, 법정공휴일    → 이불 덮고 누운 세모
 *   4) 그 외 평일              → 점수 4단계
 *        score ≤ 20            → 녹아내린 세모
 *        21 ≤ score ≤ 50       → 시무룩한 세모
 *        51 ≤ score < 90       → 차분한 기본 세모
 *        score ≥ 90            → 통통 튀며 신난 세모
 */
import { parseDateKey, weekdayOf } from "./date";

export type MascotMood = "christmas" | "dongji" | "weekend" | "melting" | "low" | "default" | "happy";

export const MASCOT_IMAGE: Record<MascotMood, string> = {
  christmas: "/mascot/mood-christmas.webp",
  dongji: "/mascot/mood-dongji.webp",
  weekend: "/mascot/mood-weekend.webp",
  melting: "/mascot/mood-melting.webp",
  low: "/mascot/mood-low.webp",
  default: "/mascot/mood-default.webp",
  happy: "/mascot/mood-happy.webp",
};

/** 이미지 아래에 작게 붙는 한 줄 (스크린리더·보조 설명용) */
export const MASCOT_MOOD_LABEL: Record<MascotMood, string> = {
  christmas: "크리스마스 트리로 변신한 세모",
  dongji: "동지 팥죽을 호호 불며 먹는 세모",
  weekend: "이불 덮고 누워 쉬는 세모",
  melting: "바닥에 녹아내린 세모",
  low: "시무룩한 세모",
  default: "차분한 세모",
  happy: "신나서 통통 튀는 세모",
};

/**
 * 대한민국 법정공휴일 (관공서의 공휴일에 관한 규정 · 2026년 개정 반영)
 * 2026년부터 노동절(5/1)·제헌절(7/17)이 공휴일로 추가되었고,
 * 설날·추석 연휴, 부처님오신날, 국경일, 어린이날, 성탄절은 주말과 겹치면 대체공휴일이 붙는다.
 * 신정(1/1)·현충일(6/6)은 대체공휴일이 없다.
 */
const HOLIDAYS: Record<string, string> = {
  // 2026
  "2026-01-01": "신정",
  "2026-02-16": "설날 연휴",
  "2026-02-17": "설날",
  "2026-02-18": "설날 연휴",
  "2026-03-01": "삼일절",
  "2026-03-02": "대체공휴일",
  "2026-05-01": "노동절",
  "2026-05-05": "어린이날",
  "2026-05-24": "부처님오신날",
  "2026-05-25": "대체공휴일",
  "2026-06-03": "지방선거일",
  "2026-06-06": "현충일",
  "2026-07-17": "제헌절",
  "2026-08-15": "광복절",
  "2026-08-17": "대체공휴일",
  "2026-09-24": "추석 연휴",
  "2026-09-25": "추석",
  "2026-09-26": "추석 연휴",
  "2026-10-03": "개천절",
  "2026-10-05": "대체공휴일",
  "2026-10-09": "한글날",
  "2026-12-25": "성탄절",
  // 2027
  "2027-01-01": "신정",
  "2027-02-06": "설날 연휴",
  "2027-02-07": "설날",
  "2027-02-08": "설날 연휴",
  "2027-02-09": "대체공휴일",
  "2027-03-01": "삼일절",
  "2027-05-01": "노동절",
  "2027-05-03": "대체공휴일",
  "2027-05-05": "어린이날",
  "2027-05-13": "부처님오신날",
  "2027-06-06": "현충일",
  "2027-07-17": "제헌절",
  "2027-07-19": "대체공휴일",
  "2027-08-15": "광복절",
  "2027-08-16": "대체공휴일",
  "2027-09-14": "추석 연휴",
  "2027-09-15": "추석",
  "2027-09-16": "추석 연휴",
  "2027-10-03": "개천절",
  "2027-10-04": "대체공휴일",
  "2027-10-09": "한글날",
  "2027-10-11": "대체공휴일",
  "2027-12-25": "성탄절",
  "2027-12-27": "대체공휴일",
};

/** 동지 — 팥죽 먹는 날 (2026·2027은 요청대로 고정) */
const DONGJI: Record<string, string> = {
  "2026-12-22": "동지",
  "2027-12-22": "동지",
};

export function holidayName(key: string): string | null {
  return HOLIDAYS[key] ?? null;
}

export function isWeekend(key: string): boolean {
  const p = parseDateKey(key);
  if (!p) return false;
  const w = weekdayOf(p.y, p.m, p.d);
  return w === 0 || w === 6;
}

export function scoreMood(score: number | null | undefined): MascotMood {
  if (score === null || score === undefined || !Number.isFinite(score)) return "default";
  if (score <= 20) return "melting";
  if (score <= 50) return "low";
  if (score < 90) return "default";
  return "happy";
}

/** 날짜 우선 규칙(크리스마스 → 동지 → 주말·공휴일) 다음에 점수 규칙. */
export function resolveMascotMood(dateKeyValue: string, score?: number | null): MascotMood {
  const p = parseDateKey(dateKeyValue);
  if (p) {
    if (p.m === 12 && (p.d === 24 || p.d === 25)) return "christmas";
    if (DONGJI[dateKeyValue]) return "dongji";
    if (isWeekend(dateKeyValue) || holidayName(dateKeyValue)) return "weekend";
  }
  return scoreMood(score);
}
