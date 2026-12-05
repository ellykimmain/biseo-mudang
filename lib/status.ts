import type { Status } from "./types";

export const STATUS_LABEL: Record<Status, string> = {
  good: "권장",
  hold: "보류",
  avoid: "회피",
};

export const STATUS_HEX: Record<Status, string> = {
  good: "#00704A",
  hold: "#D99A00",
  avoid: "#D14343",
};

/** 오늘 상태를 한 단어로 — 히어로 배지 문구 */
export const STATUS_WORD: Record<Status, string> = {
  good: "좋음",
  hold: "무난",
  avoid: "주의",
};
