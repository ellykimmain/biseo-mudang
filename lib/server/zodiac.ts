/* 별자리 · 계절 — 생년월일 없이 '월·일'만 아는 상대를 위한 보정 계산.
 *
 * 태어난 해를 모르면 사주 네 기둥을 세울 수 없다. 그래서 월·일만으로도
 * 읽히는 두 가지를 쓴다. 하나는 태양궁(별자리)과 그 원소, 다른 하나는
 * 태어난 계절의 오행이다. 둘 다 월·일만으로 정해지므로 연도를 몰라도 흔들리지 않는다.
 */

import "server-only";

import type { Element } from "./ganji";
import { GEUK, SAENG } from "./ganji";
import { reduceNumber } from "./numerology";

export type ZodiacElement = "불" | "흙" | "공기" | "물";

export interface SunSign {
  key: string;
  kr: string;
  en: string;
  element: ZodiacElement;
  /** 해당 별자리가 시작하는 (월, 일) */
  start: [number, number];
}

/** 황도 12궁 — 시작일이 이른 순서대로 두고, 12/22 시작 염소자리만 맨 앞에 둔다. */
export const SUN_SIGNS: SunSign[] = [
  { key: "capricorn", kr: "염소자리", en: "Capricorn", element: "흙", start: [12, 22] },
  { key: "aquarius", kr: "물병자리", en: "Aquarius", element: "공기", start: [1, 20] },
  { key: "pisces", kr: "물고기자리", en: "Pisces", element: "물", start: [2, 19] },
  { key: "aries", kr: "양자리", en: "Aries", element: "불", start: [3, 21] },
  { key: "taurus", kr: "황소자리", en: "Taurus", element: "흙", start: [4, 20] },
  { key: "gemini", kr: "쌍둥이자리", en: "Gemini", element: "공기", start: [5, 21] },
  { key: "cancer", kr: "게자리", en: "Cancer", element: "물", start: [6, 21] },
  { key: "leo", kr: "사자자리", en: "Leo", element: "불", start: [7, 23] },
  { key: "virgo", kr: "처녀자리", en: "Virgo", element: "흙", start: [8, 23] },
  { key: "libra", kr: "천칭자리", en: "Libra", element: "공기", start: [9, 23] },
  { key: "scorpio", kr: "전갈자리", en: "Scorpio", element: "물", start: [10, 23] },
  { key: "sagittarius", kr: "사수자리", en: "Sagittarius", element: "불", start: [11, 22] },
];

/** "MM-DD" 또는 "M-D" 를 월·일로 읽는다. */
export function parseMonthDay(value: string): { m: number; d: number } | null {
  const match = /^(\d{1,2})[-./](\d{1,2})$/.exec(value.trim());
  if (!match) return null;
  const m = Number(match[1]);
  const d = Number(match[2]);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  // 2월 30일 같은 값은 3월로 넘어가 버리므로 미리 막는다.
  const dt = new Date(Date.UTC(2000, m - 1, d));
  if (dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return { m, d };
}

export function monthDayKey(m: number, d: number): string {
  return `${m < 10 ? `0${m}` : m}-${d < 10 ? `0${d}` : d}`;
}

export function monthDayLabel(value: string): string {
  const p = parseMonthDay(value);
  return p ? `${p.m}월 ${p.d}일` : value;
}

export function sunSignOf(m: number, d: number): SunSign {
  const md = m * 100 + d;
  // 염소자리(12/22~1/19)를 먼저 처리한다.
  if (md >= 1222 || md <= 119) return SUN_SIGNS[0];
  let found = SUN_SIGNS[1];
  for (const sign of SUN_SIGNS.slice(1)) {
    if (md >= sign.start[0] * 100 + sign.start[1]) found = sign;
  }
  return found;
}

export interface SeasonInfo {
  key: "spring" | "summer" | "autumn" | "winter";
  label: string;
  element: Element;
}

export function seasonOf(m: number): SeasonInfo {
  if (m >= 3 && m <= 5) return { key: "spring", label: "봄", element: "목" };
  if (m >= 6 && m <= 8) return { key: "summer", label: "여름", element: "화" };
  if (m >= 9 && m <= 11) return { key: "autumn", label: "가을", element: "금" };
  return { key: "winter", label: "겨울", element: "수" };
}

/* ── 두 태양궁의 결 ─────────────────────────────── */

function pairKey(a: ZodiacElement, b: ZodiacElement): string {
  return [a, b].sort().join("·");
}

const SIGN_PAIR: Record<string, { bias: number; text: string }> = {
  "불·불": { bias: 0.36, text: "같은 불의 결이라 뜨겁게 붙는 대신, 서로 지치지 않게 속도를 조절하시면 좋겠습니다" },
  "공기·공기": { bias: 0.34, text: "같은 공기의 결이라 말이 잘 통합니다. 다만 둘 다 결정을 미루기 쉬우니 마감을 정해 두시면 좋겠습니다" },
  "흙·흙": { bias: 0.4, text: "같은 흙의 결이라 조건과 절차에서 서로를 믿는 편입니다. 변화가 필요할 때는 누군가 먼저 움직이셔야 합니다" },
  "물·물": { bias: 0.32, text: "같은 물의 결이라 감정의 결이 맞닿습니다. 다만 서운한 것을 쌓아 두면 한 번에 터지기 쉬운 자리입니다" },
  "공기·불": { bias: 0.55, text: "공기가 불을 키우는 자리입니다. 상대의 말이 내 판단을 밀어 주니, 먼저 물어보는 쪽이 유리합니다" },
  "물·흙": { bias: 0.52, text: "물이 흙을 적셔 싹을 틔우는 자리입니다. 오래 두고 보는 거래에서 서로에게 이득이 남습니다" },
  "불·흙": { bias: -0.14, text: "불과 흙은 속도가 다릅니다. 상대는 조건을, 나는 결론을 먼저 보니 순서를 맞추는 것이 관건입니다" },
  "공기·물": { bias: -0.16, text: "공기와 물은 결이 다릅니다. 말로 정리하는 쪽과 느낌으로 판단하는 쪽이라 기준을 문서로 남기시면 좋겠습니다" },
  "물·불": { bias: -0.52, text: "불과 물이 서로를 지우는 자리입니다. 감정이 오가는 자리에서는 한 발 물러서는 편이 낫습니다" },
  "공기·흙": { bias: -0.5, text: "공기와 흙은 부딪히기 쉬운 자리입니다. 아이디어와 실행 사이에서 서로 답답해할 수 있습니다" },
};

export function sunSignBias(mine: SunSign, theirs: SunSign): { bias: number; text: string } {
  return SIGN_PAIR[pairKey(mine.element, theirs.element)] ?? { bias: 0, text: "무난한 결입니다" };
}

/** 태어난 계절의 오행이 내 일간(日干) 오행에 어떻게 닿는지 */
export function seasonBias(season: SeasonInfo, myElement: string): { bias: number; text: string } {
  const theirs = season.element;
  const mine = myElement as Element;
  if (SAENG[theirs] === mine) return { bias: 0.26, text: `${season.label}에 태어난 기운이 내 기운을 살립니다` };
  if (theirs === mine) return { bias: 0.22, text: `${season.label}의 기운이 내 기운과 같은 결입니다` };
  if (SAENG[mine] === theirs) return { bias: -0.06, text: `${season.label}의 기운에 내 기운이 조금 새어 나갑니다` };
  if (GEUK[theirs] === mine) return { bias: -0.28, text: `${season.label}의 기운이 내 기운을 누릅니다` };
  return { bias: 0.1, text: `${season.label}의 기운이 내 쪽으로 붙어 힘이 됩니다` };
}

/** 월·일 수비학 — 생일수(일)와 생월일수(월+일)를 함께 본다. */
export function monthDayNumbers(m: number, d: number): { day: number; monthDay: number } {
  return { day: reduceNumber(d), monthDay: reduceNumber(m + d) };
}
