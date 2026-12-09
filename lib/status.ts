import type { Status } from "./types";

/** 달력 범례·스크린리더용 — “회피일” 같은 딱딱한 말 대신 부드러운 이름을 쓴다. */
export const STATUS_LABEL: Record<Status, string> = {
  good: "좋은 날",
  hold: "무난한 날",
  avoid: "쉬어갈 날",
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
