/* 비서무당 — 공통 타입 */

export type IndustryKey = "ceo" | "owner" | "doctor" | "freelancer" | "office";

export type Status = "good" | "hold" | "avoid";

export type SystemKey = "saju" | "vedic" | "numerology" | "tarot";

export type Stance = "good" | "hold" | "avoid";

export interface SystemReading {
  key: SystemKey;
  label: string;
  /** 실제 계산에서 나온 근거 한 줄 (예: "일진 庚戌 · 일지 辰과 冲") */
  datum: string;
  /** 비서무당 톤의 해석 한 줄 */
  line: string;
  stance: Stance;
  /** -1 ~ 1 로 정규화한 기운 */
  bias: number;
}

export interface FortuneSlot {
  time: string;
  label: string;
  recommended: boolean;
  /** 슬롯을 고른 근거 (시간지의 관계) */
  basis: string;
}

export interface DailyFortune {
  date: string; // YYYY-MM-DD
  weekday: string;
  status: Status;
  score: number;
  grade: string;
  oneLiner: string;
  judge: string;
  reason: string;
  action: string;
  systems: SystemReading[];
  agree: number;
  agreeLine: string;
  slots: FortuneSlot[];
  industry: IndustryKey;
  /** 화면에 표시하는 오늘 일진 (예: "정사일") — 서버가 계산해 내려준다 */
  dayLabel: string;
  source: "ai" | "rules";
  generatedAt: string;
  /** 화면 하단 각주용 — 계산된 명식·일진 요약 */
  pillarText: string;
  transitText: string;
}

export interface CalendarDay {
  date: string;
  day: number;
  weekday: string;
  status: Status;
  score: number;
  label: string;
  /** 그 날의 핵심 근거 한 줄 */
  note: string;
}

export interface CalendarMonth {
  year: number;
  month: number;
  days: CalendarDay[];
  firstWeekday: number;
  goodCount: number;
  avoidCount: number;
  bestDay: CalendarDay | null;
}

export type Relation = "거래처" | "직원" | "동료" | "상사" | "투자자";

export interface Profile {
  name: string;
  birthDate: string; // YYYY-MM-DD
  /** HH:MM, 모르면 null */
  birthTime: string | null;
  industry: IndustryKey;
  /** 수비학·베딕 계산의 기준 도시 (기본 서울) */
  birthCity?: string;
  createdAt: string;
}

export interface PersonRecord {
  id: string;
  name: string;
  org: string;
  title: string;
  relation: Relation;
  memo: string;
  birthDate: string | null;
  birthTime: string | null;
  /** 다음 미팅 날짜 (YYYY-MM-DD), 없으면 null */
  nextMeeting?: string | null;
  createdAt: string;
  history?: { date: string; note: string }[];
}

export interface Compatibility {
  personId: string;
  score: number;
  grade: string;
  tone: "a" | "b" | "c";
  summary: string;
  timing: string;
  nextMeetingLabel: string;
  approach: string[];
  friction: string[];
  note: string;
  systems: SystemReading[];
  basis: "birth" | "name-only";
  source: "ai" | "rules";
  generatedAt: string;
}
