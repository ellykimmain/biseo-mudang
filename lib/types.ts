/* 비서무당 — 공통 타입 */

export type IndustryKey = "ceo" | "owner" | "doctor" | "freelancer" | "office";

export type Status = "good" | "hold" | "avoid";

export type SystemKey = "saju" | "vedic" | "numerology" | "tarot" | "zodiac";

/** 인물의 생일을 어디까지 아는지 */
export type BirthPrecision = "full" | "month-day" | "none";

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

/** 첫 화면용 — 생일 없이 '날짜'만으로 계산한 오늘 미리보기.
 *
 * 개인 명식(사주·베딕·궁합)은 넣지 않는다. 일진·월건·날짜수·그날의 타로 카드만으로
 * 오늘의 기운과 미팅·계약에 어울리는 시간대를 낸다. 화면에는 "날짜 기준"임을 밝힌다.
 */
export interface DatePreview {
  date: string; // YYYY-MM-DD
  dateLabel: string; // 12월 18일 금요일
  dayLabel: string; // 병인일
  monthLabel: string; // 경자월
  weekday: string;
  isWeekend: boolean;
  status: Status;
  score: number;
  headline: string;
  line: string;
  bestTime: string;
  bestLabel: string;
  avoidTime: string;
  avoidLabel: string;
  /** 계산 근거 한 줄 — 일진·월건·날짜수·카드 */
  evidence: string;
  cardLabel: string;
  dayNumber: number;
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
  /** 연·월·일을 모두 알 때만 채운다 (YYYY-MM-DD) */
  birthDate: string | null;
  /** 월·일만 알 때 (MM-DD) — 사주 대신 별자리·계절로 보정한다 */
  birthMonthDay?: string | null;
  /** HH:MM, 모르면 null */
  birthTime: string | null;
  /** 생일을 어디까지 아는지. 없으면 birthDate 유무로 판단한다 */
  birthPrecision?: BirthPrecision;
  /** 명함에서 읽은 연락처 */
  phone?: string;
  email?: string;
  address?: string;
  /** 명함 사진 썸네일(data URL) — 기기에만 저장 */
  cardImage?: string | null;
  /** 다음 미팅 날짜 (YYYY-MM-DD), 없으면 null */
  nextMeeting?: string | null;
  createdAt: string;
  history?: { date: string; note: string }[];
}

/** 인물의 생일 정보만 뽑아 쓰는 헬퍼 */
export function birthPrecisionOf(person: PersonRecord): BirthPrecision {
  if (person.birthPrecision) return person.birthPrecision;
  if (person.birthDate) return "full";
  if (person.birthMonthDay) return "month-day";
  return "none";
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
  basis: "birth" | "month-day" | "name-only";
  source: "ai" | "rules";
  generatedAt: string;
}
