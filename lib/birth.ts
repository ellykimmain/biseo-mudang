/* 생년월일 8자리 입력 — 자동 하이픈과 실시간 날짜 검증을 한 곳에 둔다.
 * 온보딩(첫 화면)과 설정의 명식 수정이 같은 규칙을 쓰도록 여기서만 판단한다.
 */

import { parseDateKey, weekdayLabel } from "./date";

/** 숫자만 남겨 8자리까지 자르고 YYYY-MM-DD로 끊어 준다. */
export function formatBirthDigits(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

export interface BirthCheck {
  /** 8자리가 모두 찼는지 */
  full: boolean;
  /** 실제로 있는 날짜인지 */
  ok: boolean;
  /** YYYY-MM-DD (ok 일 때만) */
  date?: string;
  /** 1990년 5월 3일 목요일 */
  label?: string;
  /** 형식·날짜 오류 안내 */
  error?: string;
}

export function checkBirthDigits(value: string): BirthCheck {
  const digits = value.replace(/\D/g, "");
  if (digits.length < 8) return { full: false, ok: false };

  const y = Number(digits.slice(0, 4));
  const m = Number(digits.slice(4, 6));
  const d = Number(digits.slice(6, 8));
  const thisYear = new Date().getFullYear();

  if (y < 1900 || y > thisYear) return { full: true, ok: false, error: "연도를 다시 확인해 주세요 (1900년 이후)" };
  if (m < 1 || m > 12) return { full: true, ok: false, error: "달은 1월부터 12월까지만 있습니다" };

  const date = `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
  const parsed = parseDateKey(date);
  if (!parsed) return { full: true, ok: false, error: "그런 날짜는 없습니다. 하루를 다시 확인해 주세요" };

  return {
    full: true,
    ok: true,
    date,
    label: `${parsed.y}년 ${parsed.m}월 ${parsed.d}일 ${weekdayLabel(parsed.y, parsed.m, parsed.d)}요일`,
  };
}

/** 명식에 쓸 기본값 — 직군·이름은 결과 화면에서 한 번에 바꾼다. */
export const DEFAULT_INDUSTRY = "office" as const;
