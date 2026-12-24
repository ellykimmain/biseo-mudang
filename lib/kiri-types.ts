/* キリ｜四柱とタロット — 画面と API の間でやり取りする型だけ。
 * 計算も解釈もここには置かない(サーバー専用の lib/server/kiri.ts にある)。
 */

export type KiriConcern = "overall" | "love" | "work" | "money" | "today";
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

/** 今日の運勢 — 今日(Asia/Tokyo)の日柱と日主(ユーザーの日干)の関係から出す 1 ブロック。 */
export interface KiriTodayFortune {
  /** YYYY-MM-DD (Asia/Tokyo) */
  date: string;
  /** 2026年12月24日（木） */
  dateLabel: string;
  /** 今日の日柱干支（例: 丁未） */
  dayPillar: string;
  /** 今日の日柱の読み（例: ひのと・ひつじ） */
  dayPillarReading: string;
  /** 日主から見た今日の十神（例: 正官） */
  tenGod: string;
  /** 五行の関係（相生・相剋・比和） */
  relationKind: "相生" | "相剋" | "比和";
  /** 五行の関係の説明（例: 今日の火が日主の金を剋す） */
  relationText: string;
  /** 今日の地支と日支の関係 */
  branchRelation: string;
  state: KiriFlowState;
  /** 攻め / 守る / 整える */
  stateLabel: string;
  /** 「今日の運勢」 */
  label: string;
  /** 「今日の一言」 */
  oneLineLabel: string;
  /** 今日の流れ 一文 */
  headline: string;
  /** 今日やること 一文 */
  do: string;
  /** 今日避けること 一文 */
  avoid: string;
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
  todayFortune: KiriTodayFortune;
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
