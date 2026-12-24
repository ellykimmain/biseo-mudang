/* キリ｜四柱とタロット — 画面と API の間でやり取りする型だけ。
 * 計算も解釈もここには置かない(サーバー専用の lib/server/kiri.ts にある)。
 */

export type KiriConcern = "overall" | "love" | "work" | "money";
export type KiriGender = "none" | "male" | "female";
export type KiriFlowState = "push" | "steady" | "guard";

export interface KiriInput {
  name: string;
  /** YYYY-MM-DD */
  birthDate: string;
  /** 0=子の刻 … 11=亥の刻。時刻未詳なら null */
  hourBranch: number | null;
  timeUnknown: boolean;
  gender: KiriGender;
  concern: KiriConcern;
}

export interface KiriPillarCell {
  key: "year" | "month" | "day" | "hour";
  label: string;
  stem: string | null;
  branch: string | null;
  stemReading: string;
  branchAnimal: string;
  stemElement: string;
  branchElement: string;
  elementColor: string;
  unknown: boolean;
}

export interface KiriElementBar {
  key: string;
  count: number;
  ratio: number;
  color: string;
}

export interface KiriResult {
  input: KiriInput;
  heading: {
    name: string;
    birthLabel: string;
    concernLabel: string;
  };
  pillars: KiriPillarCell[];
  dayMaster: {
    kanji: string;
    reading: string;
    element: string;
    yinYang: "陽" | "陰";
    label: string;
  };
  elements: KiriElementBar[];
  elementNote: {
    total: number;
    strongest: string;
    weakest: string;
    missing: string[];
    excess: string[];
    summary: string;
  };
  temperament: string;
  flow: {
    yearKanji: string;
    yearNumber: number;
    tenGod: string;
    state: KiriFlowState;
    stateLabel: string;
    relation: string;
    headline: string;
    body: string;
    concernAdvice: string;
    stateLine: string;
  };
  daYun: {
    kanji: string;
    tenGod: string;
    startYear: number;
    endYear: number;
    startAge: number;
    text: string;
    note: string;
  } | null;
  oneLiner: string;
  card: {
    main: string;
    sub: string;
    label: string;
  };
  oneLinerKicker: string;
  oneLinerMeta: string;
  tarot: {
    index: number;
    number: string;
    name: string;
    nameEn: string;
    keyword: string;
    reversed: boolean;
    positionLabel: string;
    reading: string;
    actionLabel: string;
    action: string;
  };
  lucky: {
    element: string;
    color: string;
    label: string;
  };
  footnote: string;
  shareUrl: string;
  shareText: string;
  source: "ai" | "rules";
  generatedAt: string;
}
