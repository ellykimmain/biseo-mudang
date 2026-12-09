/* 업종(역할)별 화면 문구 — 클라이언트에서도 쓰는 이름표만 둔다.
 *
 * 판정 문구·택일 라벨·미팅 기준 같은 해석 데이터는 서버 전용
 * `lib/server/industry-copy.ts` 에 있다. 브라우저 번들에는 이 파일만 실린다.
 */

import type { IndustryKey } from "./types";

export interface Industry {
  key: IndustryKey;
  label: string;
  /** 헤더 모드 알약에 쓰는 짧은 이름 (예: 대표 모드) */
  mode: string;
  /** 오늘 상태 배지에 쓰는 운 이름 (예: 계약운) */
  fortune: string;
  chip: string;
  desc: string;
}

export const INDUSTRY_ORDER: IndustryKey[] = ["office", "ceo", "owner", "doctor", "freelancer"];

export const INDUSTRIES: Record<IndustryKey, Industry> = {
  office: {
    key: "office",
    label: "직장인·팀장",
    mode: "직장인 모드",
    fortune: "보고운",
    chip: "직장인",
    desc: "보고 · 승진 · 미팅 · 이직",
  },
  ceo: {
    key: "ceo",
    label: "법인·스타트업 대표",
    mode: "대표 모드",
    fortune: "계약운",
    chip: "법인·대표",
    desc: "큰 결정 · 계약 · 핵심 인력",
  },
  owner: {
    key: "owner",
    label: "자영업·매장 사장",
    mode: "사장 모드",
    fortune: "장사운",
    chip: "매장 사장",
    desc: "오픈 · 임대차 · 채용",
  },
  doctor: {
    key: "doctor",
    label: "병원·클리닉 원장",
    mode: "원장 모드",
    fortune: "진료운",
    chip: "병원 원장",
    desc: "개원 · 인증 · 장비 도입",
  },
  freelancer: {
    key: "freelancer",
    label: "프리랜서·영업",
    mode: "프리랜서 모드",
    fortune: "작업운",
    chip: "프리랜서",
    desc: "집중 · 일정 · 컨디션 · 대화",
  },
};

export function industryOf(key: IndustryKey): Industry {
  return INDUSTRIES[key] ?? INDUSTRIES.office;
}
