/* 수비학 — 생년월일 수비학 + 한글 이름 획수 수비학 */

import "server-only";

import { parseDateKey } from "../date";

export interface PersonalNumbers {
  lifePath: number;
  personalYear: number;
  personalMonth: number;
  personalDay: number;
}

/** 자릿수 합. 11·22·33은 마스터 넘버로 남긴다. */
export function reduceNumber(n: number, keepMaster = true): number {
  let value = Math.abs(Math.trunc(n));
  while (value > 9 && !(keepMaster && [11, 22, 33].includes(value))) {
    value = String(value)
      .split("")
      .reduce((sum, digit) => sum + Number(digit), 0);
  }
  return value;
}

function digitsSum(n: number): number {
  return String(Math.abs(Math.trunc(n)))
    .split("")
    .reduce((sum, d) => sum + Number(d), 0);
}

export function lifePathNumber(birthDate: string): number {
  const p = parseDateKey(birthDate);
  if (!p) return 0;
  return reduceNumber(digitsSum(p.y) + digitsSum(p.m) + digitsSum(p.d));
}

export function personalNumbers(birthDate: string, targetDate: string): PersonalNumbers | null {
  const b = parseDateKey(birthDate);
  const t = parseDateKey(targetDate);
  if (!b || !t) return null;

  const lifePath = reduceNumber(digitsSum(b.y) + digitsSum(b.m) + digitsSum(b.d));
  const personalYear = reduceNumber(reduceNumber(b.m) + reduceNumber(b.d) + reduceNumber(t.y));
  const personalMonth = reduceNumber(personalYear + t.m);
  const personalDay = reduceNumber(personalMonth + t.d);
  return { lifePath, personalYear, personalMonth, personalDay };
}

/* ── 한글 이름 획수 ─────────────────────────────── */

const CHO_STROKES = [1, 2, 1, 2, 3, 3, 3, 3, 4, 2, 4, 1, 3, 4, 4, 2, 3, 3, 3];
const JUNG_STROKES = [2, 3, 3, 4, 2, 3, 3, 4, 2, 4, 5, 3, 3, 2, 4, 5, 3, 3, 1, 2, 1];
const JONG_STROKES = [0, 1, 2, 3, 1, 4, 4, 2, 3, 5, 6, 6, 5, 6, 6, 6, 3, 3, 5, 2, 4, 1, 3, 4, 2, 3, 3, 3];

export interface NameStrokes {
  total: number;
  syllables: { syllable: string; strokes: number }[];
}

/** 한글 음절을 초성·중성·종성 획수로 쪼개 이름 총획을 센다. */
export function nameStrokes(name: string): NameStrokes {
  const syllables: { syllable: string; strokes: number }[] = [];

  for (const char of Array.from(name.replace(/\s/g, ""))) {
    const code = char.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const index = code - 0xac00;
      const cho = Math.floor(index / 588);
      const jung = Math.floor((index % 588) / 28);
      const jong = index % 28;
      syllables.push({
        syllable: char,
        strokes: (CHO_STROKES[cho] ?? 0) + (JUNG_STROKES[jung] ?? 0) + (JONG_STROKES[jong] ?? 0),
      });
    } else if (char.trim()) {
      // 한자·영문은 획수를 셀 수 없으므로 글자당 1획으로 둔다.
      syllables.push({ syllable: char, strokes: 1 });
    }
  }

  return { total: syllables.reduce((sum, s) => sum + s.strokes, 0), syllables };
}

export function nameNumber(name: string): { number: number; total: number; strokes: { syllable: string; strokes: number }[] } {
  const { total, syllables } = nameStrokes(name);
  return { number: reduceNumber(total), total, strokes: syllables };
}

/* ── 숫자 해석 ──────────────────────────────────── */

export interface NumberMeaning {
  title: string;
  keyword: string;
  business: string;
}

export const NUMBER_MEANING: Record<number, NumberMeaning> = {
  1: { title: "개척", keyword: "시작·결단", business: "먼저 제안하고 먼저 결정할 때 길이 열립니다. 남의 허락을 기다리시면 판이 넘어갈 수도 있습니다." },
  2: { title: "조율", keyword: "관계·중재", business: "사람 사이를 잇는 자리에서 값이 납니다. 혼자 밀어붙이시면 조금 손해가 클 듯합니다." },
  3: { title: "표현", keyword: "제안·확산", business: "말과 글이 곧 계약서가 되는 날입니다. 제안서나 발표에서 성과가 날 듯합니다." },
  4: { title: "구조", keyword: "기반·검토", business: "서류와 구조를 다지는 때입니다. 서두른 확장은 뒤에 무거워질 수 있습니다." },
  5: { title: "변화", keyword: "이동·확장", business: "판을 바꾸는 쪽이 조금 유리해 보입니다. 다만 말이 앞서면 신뢰를 잃기 쉽습니다." },
  6: { title: "책임", keyword: "보살핌·관리", business: "맡은 사람을 챙기는 자리에서 인정받습니다. 남의 몫까지 떠안으시면 조금 힘드실 수 있습니다." },
  7: { title: "분석", keyword: "탐구·검증", business: "숨어 있는 숫자를 읽는 때입니다. 단독 검토가 협상보다 편하실 듯합니다." },
  8: { title: "권한", keyword: "돈·계약", business: "돈과 권한이 붙는 때입니다. 조건을 문서로 남긴 것만 남는 법입니다." },
  9: { title: "완결", keyword: "마감·정리", business: "벌인 일을 닫는 때입니다. 새 확장보다 수금과 마무리가 이득으로 보입니다." },
  11: { title: "직관", keyword: "영감·설득", business: "사람을 움직이는 말이 통하는 때입니다. 다만 근거 없는 확신은 조금 위험해 보입니다." },
  22: { title: "설계", keyword: "구축·확장", business: "큰 구조를 세우는 때입니다. 혼자 다 짊어지시면 무거우실 수 있습니다." },
  33: { title: "교육", keyword: "전수·봉사", business: "가르치고 키우는 일에서 성과가 납니다. 다만 희생이 과하면 소진되기 쉽습니다." },
};

export function numberMeaning(n: number): NumberMeaning {
  return NUMBER_MEANING[n] ?? NUMBER_MEANING[reduceNumber(n, false)] ?? NUMBER_MEANING[9];
}

/** 개인일수에 따른 기운 (-1 ~ 1) */
export function numberBias(n: number): number {
  const table: Record<number, number> = {
    1: 0.7, 2: 0.1, 3: 0.6, 4: -0.2, 5: 0.5, 6: 0.2, 7: 0.0, 8: 0.8, 9: 0.3,
    11: 0.6, 22: 0.5, 33: 0.3,
  };
  return table[n] ?? 0;
}

/** 두 수의 궁합 (0~100) */
export function pairScore(a: number, b: number): number {
  const base: Record<string, number> = {
    "1-1": 66, "1-2": 58, "1-3": 82, "1-4": 48, "1-5": 88, "1-6": 62, "1-7": 54,
    "1-8": 78, "1-9": 84,
    "2-2": 72, "2-3": 68, "2-4": 80, "2-5": 52, "2-6": 90, "2-7": 58, "2-8": 74, "2-9": 62,
    "3-3": 78, "3-4": 50, "3-5": 72, "3-6": 88, "3-7": 46, "3-8": 56, "3-9": 84,
    "4-4": 60, "4-5": 44, "4-6": 76, "4-7": 40, "4-8": 86, "4-9": 52,
    "5-5": 68, "5-6": 58, "5-7": 74, "5-8": 50, "5-9": 66,
    "6-6": 74, "6-7": 48, "6-8": 70, "6-9": 80,
    "7-7": 56, "7-8": 42, "7-9": 64,
    "8-8": 76, "8-9": 58,
    "9-9": 70,
  };
  const key = a <= b ? `${a}-${b}` : `${b}-${a}`;
  return base[key] ?? 60;
}
