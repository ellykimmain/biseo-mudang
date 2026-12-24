/* キリ｜四柱とタロット — サーバー専用の鑑定エンジン（日本語版）。
 *
 * 既存の四柱推命エンジン(ganji.ts: 節気・月건・日柱・時柱)と 타로 카드 풀(tarot.ts)을
 * 그대로 쓰고, 그 위에 일본어 해석(通変星・五行バランス・大運・タロット22枚)을 얹는다.
 * 모든 계산·판정·문장은 서버에서만 돈다. 클라이언트에는 결과 JSON만 내려간다.
 */

import "server-only";

import { dateKey, dayOfYear, daysInMonth, pad2, parseDateKey, todayInSeoul, weekdayOf } from "../date";
import {
  ELEMENT_ORDER,
  GAN,
  GAN_ELEMENT,
  GEUK,
  SAENG,
  ZHI_ELEMENT,
  buildPillars,
  dayPillar,
  ganIndexOf,
  pillarOf,
  yearPillar,
  zhiIndexOf,
  zhiRelation,
  type Element,
  type Pillars,
} from "./ganji";
import { JIEQI_DOY } from "./jieqi-table";
import { drawCard } from "./tarot";
import type {
  KiriConcern,
  KiriElementBar,
  KiriFlowState,
  KiriGender,
  KiriInput,
  KiriPillarCell,
  KiriResult,
  KiriTodayFortune,
} from "../kiri-types";

export const KIRI_SITE_URL = "https://biseo-mudang.vercel.app/ja";
export const KIRI_FOOTNOTE = "計算は四柱命式エンジン、解釈はロジック＋AI監修";

/* ── 文字の読み・色 ──────────────────────────────── */

const ELEM_JA: Record<Element, string> = { 목: "木", 화: "火", 토: "土", 금: "金", 수: "水" };
const ELEM_BY_JA: Record<string, Element> = { 木: "목", 火: "화", 土: "토", 金: "금", 水: "수" };

const ELEMENT_COLOR: Record<string, string> = {
  木: "#8DB89A",
  火: "#D9A28C",
  土: "#CBB68F",
  金: "#C7CDD8",
  水: "#7EB8D4",
};

const ELEMENT_LUCKY_COLOR: Record<string, string> = {
  木: "深緑",
  火: "朱赤",
  土: "山吹",
  金: "白・シルバー",
  水: "紺",
};

const STEM_READING: Record<string, string> = {
  甲: "きのえ",
  乙: "きのと",
  丙: "ひのえ",
  丁: "ひのと",
  戊: "つちのえ",
  己: "つちのと",
  庚: "かのえ",
  辛: "かのと",
  壬: "みずのえ",
  癸: "みずのと",
};

const BRANCH_ANIMAL: Record<string, string> = {
  子: "ねずみ",
  丑: "うし",
  寅: "とら",
  卯: "うさぎ",
  辰: "たつ",
  巳: "へび",
  午: "うま",
  未: "ひつじ",
  申: "さる",
  酉: "とり",
  戌: "いぬ",
  亥: "いのしし",
};

const HOUR_BRANCH_JA = ["子の刻", "丑の刻", "寅の刻", "卯の刻", "辰の刻", "巳の刻", "午の刻", "未の刻", "申の刻", "酉の刻", "戌の刻", "亥の刻"];

/* ── 入力 ────────────────────────────────────────── */

export type KiriParseResult = { ok: true; value: KiriInput } | { ok: false; error: string };

const CONCERNS: KiriConcern[] = ["overall", "love", "work", "money", "today"];
const GENDERS: KiriGender[] = ["none", "male", "female"];

export function parseKiriInput(raw: unknown, now: Date = new Date()): KiriParseResult {
  if (!raw || typeof raw !== "object") return { ok: false, error: "入力内容を読み取れませんでした。" };
  const body = raw as Record<string, unknown>;

  const birthDate = typeof body.birthDate === "string" ? body.birthDate.trim() : "";
  const p = parseDateKey(birthDate);
  if (!p) return { ok: false, error: "生年月日を入力してください。" };
  if (p.y < 1900 || p.y > 2026) return { ok: false, error: "生年月日をもう一度確認してください。" };
  const seoul = todayInSeoul(now);
  if (birthDate > dateKey(seoul.y, seoul.m, seoul.d)) return { ok: false, error: "未来の日付は鑑定できません。" };

  const timeUnknown = body.timeUnknown === true;
  let hourBranch: number | null = null;
  if (!timeUnknown) {
    const hb = body.hourBranch;
    if (typeof hb !== "number" || !Number.isInteger(hb) || hb < 0 || hb > 11) {
      return { ok: false, error: "出生時刻を選ぶか、「出生時刻がわからない」にチェックを入れてください。" };
    }
    hourBranch = hb;
  }

  const gender: KiriGender = GENDERS.includes(body.gender as KiriGender) ? (body.gender as KiriGender) : "none";
  const concern: KiriConcern = CONCERNS.includes(body.concern as KiriConcern) ? (body.concern as KiriConcern) : "overall";

  const rawName = typeof body.name === "string" ? body.name.replace(/[\u0000-\u001f\u007f]/g, "").trim() : "";
  const name = rawName.slice(0, 20);

  return { ok: true, value: { name, birthDate, hourBranch, timeUnknown, gender, concern } };
}

const CONCERN_LABEL: Record<KiriConcern, string> = {
  overall: "2027年の総合運",
  love: "恋愛・人間関係",
  work: "仕事・転機",
  money: "金運",
  today: "今日の運勢",
};

/* ── 通変星 ──────────────────────────────────────── */

type TenGod = "比肩" | "劫財" | "食神" | "傷官" | "偏財" | "正財" | "偏官" | "正官" | "偏印" | "印綬";

function tenGod(dayStem: number, otherStem: number): TenGod {
  const me = GAN_ELEMENT[dayStem] as Element;
  const ot = GAN_ELEMENT[otherStem] as Element;
  const samePol = dayStem % 2 === otherStem % 2;
  if (me === ot) return samePol ? "比肩" : "劫財";
  if (SAENG[me] === ot) return samePol ? "食神" : "傷官";
  if (GEUK[me] === ot) return samePol ? "偏財" : "正財";
  if (GEUK[ot] === me) return samePol ? "偏官" : "正官";
  return samePol ? "偏印" : "印綬";
}

const TEN_GOD_STATE: Record<TenGod, KiriFlowState> = {
  比肩: "steady",
  劫財: "guard",
  食神: "push",
  傷官: "guard",
  偏財: "steady",
  正財: "steady",
  偏官: "push",
  正官: "steady",
  偏印: "guard",
  印綬: "push",
};

const TEN_GOD_FLOW: Record<TenGod, string> = {
  比肩: "2027年は、自分のペースを守る年。人が増えても、背中は預けるな。",
  劫財: "2027年は、奪い合いの年。貸す・共同・口約束は、全部あと回しでいい。",
  食神: "2027年は、出したものが返る年。発信も趣味も、出し惜しみするほど損をする。",
  傷官: "2027年は、言葉が刃になる年。鋭さは仕事にだけ向けろ。人に向けると確実に切れる。",
  偏財: "2027年は、流れの金の年。大きく振らず、小さく回せ。気前のよさは相手を選べ。",
  正財: "2027年は、地道が勝つ年。増やすより、入ってくる口を一本に絞れ。",
  偏官: "2027年は、圧をかけられる年。逃げずに受けた者だけ、来年立場が上がる。",
  正官: "2027年は、評価される年。ルール通りにやるほど認められる。私情は胸にしまえ。",
  偏印: "2027年は、考えすぎの年。一人で抱えると閉じる。学び直しに金と時間を使え。",
  印綬: "2027年は、助けが入る年。学ぶ・資格・受け取るが向く。遠慮は運を逃がす。",
};

const TEN_GOD_DA_YUN: Record<TenGod, string> = {
  比肩: "自分の色がはっきり出る十年。",
  劫財: "人との奪い合いが起きやすい十年。",
  食神: "才能と発信が伸びる十年。",
  傷官: "言葉が鋭く出る十年。",
  偏財: "人と金が広く動く十年。",
  正財: "収入と蓄積が固まる十年。",
  偏官: "圧と責任が増す十年。",
  正官: "評価と立場が上がる十年。",
  偏印: "内側で考えが深まる十年。",
  印綬: "学びと支えが増える十年。",
};

const REL_JA: Record<string, string> = {
  chung: "冲（正反対）",
  yukhap: "六合（引き合う）",
  samhap: "三合（同じ流れ）",
  same: "比和（同じ地支）",
  none: "これといった結びつきはない",
};

const REL_NOTE: Record<string, string> = {
  chung: "環境や人間関係が一度入れ替わる。引っ張られて決めるな。",
  yukhap: "人縁がまとまりやすい。頼るなら今年、人が動く。",
  samhap: "同じ方向の人が集まる。仲間が増えるほど運が開く。",
  same: "同じ土台が重なる。足元を見直すなら今年。",
  none: "大きな波はない。自分のペースを崩さなければ問題ない。",
};

/* ── 気質（日主） ─────────────────────────────────── */

const ARCHETYPE: Record<string, string> = {
  甲: "まっすぐ伸びる大樹。曲がるのは嫌いだが、折れにくい。押し通す力がある一方で、考えを曲げるのが苦手。",
  乙: "しなやかな草花。風に合わせて生き延びる器用さがある。だが、芯は誰よりも頑固。",
  丙: "太陽。隠れられず、目立つ宿命にある。明るさで人を集めるが、落ちるときは一気に落ちる。",
  丁: "灯火。小さくとも、闇では一番強い。人の痛みに敏感で、放っておけない。燃え尽きやすさが唯一の弱点。",
  戊: "山。動かないことが強み。頼られると断れず、背負い込みすぎる。",
  己: "田畑。受け止めて育てる土。誰にでも与えるが、自分が渇いていることに気づきにくい。",
  庚: "鋼の剣。曲がらず、はっきりしている。白黒つけるのが速い。言葉が刃になりやすい。",
  辛: "磨かれた宝石。繊細で美意識が高い。傷つきやすさを隠すために、強がる。",
  壬: "大海。跳ねる波と深い静けさを併せ持つ。自由を好み、束縛を嫌う。",
  癸: "雨と露。静かに染み込む水。気づけば人を潤している。内にため込みやすい。",
};

function counterElement(ja: string): string {
  const ex = ELEM_BY_JA[ja];
  if (!ex) return "水";
  for (const e of ELEMENT_ORDER) {
    if (GEUK[e] === ex) return ELEM_JA[e];
  }
  return "水";
}

/* ── ズバリ一言（悩み × 流れ） ──────────────────── */

/* `\n` は結果カードの見た目用の「意図した改行」。
 * 390px のモバイル幅で `合う / うな。` のように語の途中で折れるのを防ぎ、
 * `、` の後・文の切れ目といった意味の単位で 1〜2 行に落とす。
 * 共有文(oneLiner / shareText)では改行を外して 1 本の文に戻す。 */
const ONE_LINERS: Record<KiriConcern, Record<KiriFlowState, { main: string; sub: string }[]>> = {
  overall: {
    push: [
      { main: "2027年は、\n押す年だ。", sub: "迷っている時間だけが\n敵になる。" },
      { main: "動くなら、\n今年。", sub: "悩んで足踏みしている間に、\n席は埋まる。" },
    ],
    steady: [
      { main: "今年は、\nまだ動かない。", sub: "春まで温存した方がいい。" },
      { main: "上げる年じゃない。", sub: "整える年だ。\nそれが終わるまで次は来ない。" },
    ],
    guard: [
      { main: "守りで、\n当たりの年。", sub: "急いだ分だけ、\n確実に削られる。" },
      { main: "今年は、\n攻めるな。", sub: "守って耐えた者だけが、\n来年笑う。" },
    ],
  },
  love: {
    push: [
      { main: "追うなら、\n今。", sub: "待つより、言う側に立て。" },
      { main: "押し切っていい年。", sub: "相手の出方より、\n自分の本音を先に出せ。" },
    ],
    steady: [
      { main: "期待するのを、\nやめろ。", sub: "それで関係は\nちょうどよくなる。" },
      { main: "詰め寄るな。", sub: "今年は距離を保つほど、\n相手が寄ってくる。" },
    ],
    guard: [
      { main: "黙って、\n耐えるな。", sub: "伝わらない優しさは、\n今年ただの消耗になる。" },
      { main: "許して、\n黙って腐るな。", sub: "それだけが今年、身を削る。" },
    ],
  },
  work: {
    push: [
      { main: "断る理由を、\n探すな。", sub: "受ける条件を先に決めろ。" },
      { main: "動け。", sub: "今年は動いた者から順に、\n席が埋まる。" },
    ],
    steady: [
      { main: "転機は、\n来ない。", sub: "来るのは、\n準備が終わった人だけ。" },
      { main: "今の場所で、\n粘れ。", sub: "今年の我慢は、\n来年そのまま武器になる。" },
    ],
    guard: [
      { main: "辞めるなら、\n静かに。", sub: "騒いだ分だけ、次が遠のく。" },
      { main: "今は、\n張り合うな。", sub: "波が過ぎるまで、\n実績だけ積んでおけ。" },
    ],
  },
  money: {
    push: [
      { main: "貯めるな。", sub: "稼ぐ先を、一つ増やせ。" },
      { main: "今年の金は、\n動かして増やす。", sub: "ただし、\n増やし方を先に決めろ。" },
    ],
    steady: [
      { main: "入る量は、\n変えるな。", sub: "漏れを一箇所、塞げ。" },
      { main: "派手に増やすな。", sub: "口座の数より、\n固定費を一つ削れ。" },
    ],
    guard: [
      { main: "今年の金は、\n動かすと逃げる。", sub: "賭けるな、貸すな。" },
      { main: "今年は、\n賭けるな。", sub: "守って残った金だけが、\n来年の元手になる。" },
    ],
  },
  today: {
    push: [
      { main: "今日は、\n押していい日。", sub: "迷うより、\n一つ先に動け。" },
      { main: "今日の運は、\n自分から開く。", sub: "連絡も発信も、\n先に出す。" },
    ],
    steady: [
      { main: "今日は、\n整える日。", sub: "増やさず、\n一つだけ締めろ。" },
      { main: "今日は、\nいつも通りでいい。", sub: "新しいことは、\n明日に回せ。" },
    ],
    guard: [
      { main: "今日は、\n守る日。", sub: "いつもより、\n一拍おいて返せ。" },
      { main: "今日は、\n決め急ぐな。", sub: "返事も買い物も、\n一晩置け。" },
    ],
  },
};

/* ── 今日の運勢（今日の日柱 × 日主） ───────────────── */

const TODAY_LABEL = "今日の運勢";
const TODAY_ONE_LINE_LABEL = "今日の一言";
const JA_WEEKDAY = ["日", "月", "火", "水", "木", "金", "土"] as const;

/** 今日のカレンダー日(Asia/Tokyo)。日本は夏時間なし。 */
function todayInTokyo(now: Date = new Date()): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day") };
}

/** 今日の日干(日柱の天干)を日主から見た十神 — 今日の流れ・やること・避けることの本体。 */
const TODAY_TEN_GOD: Record<TenGod, { state: KiriFlowState; headline: string; do: string; avoid: string }> = {
  比肩: { state: "steady", headline: "今日は、自分のペースを守る日。", do: "一人で進めたいことを、先に一つ片づける。", avoid: "人の誘いに乗って、予定を増やすこと。" },
  劫財: { state: "guard", headline: "今日は、貸し借りが増える日。", do: "財布と約束に、先に線を引いてから動く。", avoid: "立て替え、共同の出費、口約束。" },
  食神: { state: "push", headline: "今日は、出したものが返る日。", do: "発信か提案を、一つ先に出す。", avoid: "出し惜しみして、様子を見ること。" },
  傷官: { state: "guard", headline: "今日は、言葉が刃になる日。", do: "意見は事実だけ、短く書いて置く。", avoid: "感情のままの返信と、正論の押し付け。" },
  偏財: { state: "push", headline: "今日は、人と金が動く日。", do: "連絡か約束を一つ、自分から入れる。", avoid: "勢いの買い物と、気前のいい貸し。" },
  正財: { state: "steady", headline: "今日は、地道が通る日。", do: "数字と手順を一つ、きちんと締める。", avoid: "近道の話と、口だけで終わる約束。" },
  偏官: { state: "push", headline: "今日は、圧を受ける日。", do: "逃げずに一つ受け、条件を添えて返す。", avoid: "勢いでの反論と、締め切りの後回し。" },
  正官: { state: "steady", headline: "今日は、評価が届く日。", do: "決まり通りに、一つ先に終わらせる。", avoid: "私情を挟むことと、中途半端な妥協。" },
  偏印: { state: "guard", headline: "今日は、考えすぎに閉じる日。", do: "迷いは書き出し、一人で結論を出さない。", avoid: "夜更けの決断と、抱え込み。" },
  印綬: { state: "push", headline: "今日は、助けが入る日。", do: "聞く・頼る・学ぶを、遠慮なく一つ使う。", avoid: "遠慮して、一人で抱えること。" },
};

/** 今日の地支と日支(ユーザーの生まれた日の地支)の結びつき。 */
const TODAY_BRANCH_JA: Record<ReturnType<typeof zhiRelation>, string> = {
  chung: "日支と冲（ぶつかりやすい）",
  yukhap: "日支と六合（縁がまとまる）",
  samhap: "日支と三合（仲間が集まる）",
  same: "日支と比和（土台が重なる）",
  none: "日支と大きな結びつきはない",
};

const TODAY_BRANCH_CLAUSE: Record<ReturnType<typeof zhiRelation>, string> = {
  chung: "人や予定がぶつかりやすい。決め急ぐな。",
  yukhap: "人に会うなら、この日がいい。",
  samhap: "同じ方向の人が集まる。誘いには乗れ。",
  same: "足元を見直すなら、この日。",
  none: "",
};

/** 今日の日干の五行と日主の五行の関係（相生・相剋・比和）。 */
function todayElementRelation(todayElem: Element, me: Element): { kind: KiriTodayFortune["relationKind"]; text: string } {
  if (todayElem === me) return { kind: "比和", text: `同じ${ELEM_JA[todayElem]}の気が重なる` };
  if (SAENG[todayElem] === me) return { kind: "相生", text: `今日の${ELEM_JA[todayElem]}が日主の${ELEM_JA[me]}を生む` };
  if (SAENG[me] === todayElem) return { kind: "相生", text: `日主の${ELEM_JA[me]}が今日の${ELEM_JA[todayElem]}を生む` };
  if (GEUK[todayElem] === me) return { kind: "相剋", text: `今日の${ELEM_JA[todayElem]}が日主の${ELEM_JA[me]}を剋す` };
  return { kind: "相剋", text: `日主の${ELEM_JA[me]}が今日の${ELEM_JA[todayElem]}を剋す` };
}

const CARD_LABEL = "命式をもとにした今日の一文";

const CONCERN_ADVICE: Record<KiriConcern, Record<KiriFlowState, string>> = {
  overall: {
    push: "2027年は、迷う時間が一番の敵。決めるなら今月中、動くなら春までにしろ。",
    steady: "上げる年じゃない。土台を固める年。それが終わるまで、次は来ない。",
    guard: "守りに入るのが正解の年。急がなければ、削られずに済む。",
  },
  love: {
    push: "追うなら今。相手の返事を待つより、自分の本音を先に出す側に立て。",
    steady: "期待を下ろした瞬間に、関係はちょうどよくなる。何も変わらないなら、それは答えだ。",
    guard: "優しさで黙って耐えるのは、2027年でやめろ。伝わらない善意はただの消耗だ。",
  },
  work: {
    push: "挑戦の年。断る理由を探すより、受ける条件を先に決めろ。",
    steady: "転機は急に来ない。2027年は、職場での立ち位置を固める年。",
    guard: "去るなら静かに。騒いで辞めるほど、次は来ない。",
  },
  money: {
    push: "知識と体力を金に替える年。貯めるより、稼ぐ先を増やせ。",
    steady: "入る量は変えなくていい。漏れを一箇所塞ぐだけで、残り始める。",
    guard: "2027年の財は動かすと逃げる。大きな賭けはせず、置き場を見直せ。",
  },
  today: {
    push: "今日は押して当たる日。迷う時間を減らし、一つ先に動け。",
    steady: "今日は整える日。増やさず、一つだけ締めろ。",
    guard: "今日は守って当たる日。返事も決断も、一晩置け。",
  },
};

/* ── タロット 22枚（日本語） ───────────────────────── */

interface TarotJa {
  name: string;
  keyword: string;
  up: string;
  rev: string;
  actUp: string;
  actRev: string;
}

const TAROT_JA: TarotJa[] = [
  {
    name: "愚者",
    keyword: "出発",
    up: "形から入っていい。ただし財布と約束は先に締めておけ。",
    rev: "勢いだけで踏み出すと、帰り道を探すことになる。",
    actUp: "興味のあることに、今月一度だけ小さく飛び込む",
    actRev: "新しい契約や支払いは、一晩寝かせてから決める",
  },
  {
    name: "魔術師",
    keyword: "主導",
    up: "最初に口を開いた側が地図を描く番だ。伝えるなら今。",
    rev: "言葉だけが先に走る。約束は書面で残せ。",
    actUp: "今月頭に、言いたかったことを自分から先に一言伝える",
    actRev: "約束は口頭で終わらせず、メッセージか紙に残す",
  },
  {
    name: "女教皇",
    keyword: "沈黙",
    up: "答えはもう相手の中にある。今は聞き役に回れ。",
    rev: "見えない情報が足元をすくう。確認せずに頷くな。",
    actUp: "答える前に、相手の話を最後まで聞き切る",
    actRev: "気になることは、ため込まずに一度だけ直接聞く",
  },
  {
    name: "女帝",
    keyword: "実り",
    up: "育てたものが実る番。受け取るのを遠慮するな。",
    rev: "甘さが境界を溶かす。線は先に引け。",
    actUp: "手をかけたもの・人から、見返りを遠慮なく受け取る",
    actRev: "頼まれる前に、引き受ける範囲をはっきり言う",
  },
  {
    name: "皇帝",
    keyword: "支配",
    up: "ルールを決めるのは今。曖昧なまま流すと後で損をする。",
    rev: "押さえつけるほど反発される。命令を一つ減らせ。",
    actUp: "曖昧なままの約束を一つ、今月決めてルールにする",
    actRev: "指図する回数を半分に減らし、相手に任せる",
  },
  {
    name: "教皇",
    keyword: "手続き",
    up: "近道より前例に従え。確認一つで事故を防げる。",
    rev: "古いやり方にしがみつくと、チャンスごと逃す。",
    actUp: "自己流より、実績のある手順・先例を一度たどってみる",
    actRev: "習慣になっているやり方を一つだけ変えて試す",
  },
  {
    name: "恋人",
    keyword: "選択",
    up: "選ぶなら、優しい方ではなく後悔しない方。人を一人に絞れ。",
    rev: "どっちつかずが一番失礼だ。決めないなら、相手を解放しろ。",
    actUp: "迷っている二択を、今月は必ず一つに絞る",
    actRev: "返事を濁している相手・案件に、自分から白黒つける",
  },
  {
    name: "戦車",
    keyword: "前進",
    up: "勢いで押して通る月。方向だけ先に固定しろ。",
    rev: "スピードが制御を超える。予定を一つ減らせ。",
    actUp: "決めた一つの目標に、今月の予定を一つだけ寄せる",
    actRev: "予定を一つ減らし、休む時間を先に予定に入れる",
  },
  {
    name: "力",
    keyword: "自制",
    up: "強く出るより長く耐える方が勝つ。怒りを武器にするな。",
    rev: "感情をぶつけていい相手はいない。返信は一晩置け。",
    actUp: "腹が立っても、返信は一晩置いてから送る",
    actRev: "一度だけ、弱音を信頼できる相手に口に出す",
  },
  {
    name: "隠者",
    keyword: "内省",
    up: "一人で見直すべき資料がある。騒がしい場所から出ろ。",
    rev: "閉じこもりすぎる。一人の頭で結論を出すな。",
    actUp: "一人になれる時間を予定に入れ、そこで考えをまとめる",
    actRev: "迷う前に、経験のある人へ一度だけ相談する",
  },
  {
    name: "運命の輪",
    keyword: "転換",
    up: "流れが変わる。来た波は逃がすな、欲張るな。",
    rev: "待っていても戻らない。条件を書き換えて動け。",
    actUp: "来た流れに乗る。誘いや知らせには、その日のうちに返事をする",
    actRev: "待つのをやめて、条件を一つ書き換えて動く",
  },
  {
    name: "正義",
    keyword: "公正",
    up: "書面と数字が勝負を決める。契約書を最後まで読め。",
    rev: "不利な条件が後から出る。署名は一晩置け。",
    actUp: "契約・書類・大事なメッセージは、送る前に最初から最後まで読む",
    actRev: "サインや送信は一晩置き、条件を一つ確認してから決める",
  },
  {
    name: "吊るされた男",
    keyword: "停止",
    up: "今動くと損。止まることも判断の一つ。",
    rev: "止めすぎた。先延ばしの負債を一つだけ返せ。",
    actUp: "今月は新しいことを始めず、途中のものを止めて見直す",
    actRev: "先延ばしにしていたもの一つを、今日中に終わらせる",
  },
  {
    name: "死神",
    keyword: "終わり",
    up: "切るなら今。終わらせた分だけ、次が来る。",
    rev: "惰性で続ける関係は、あなたの時間を食う。",
    actUp: "終わらせるもの一つを決め、今月きれいに手放す",
    actRev: "惰性で続けているものに、期限を決めて区切りをつける",
  },
  {
    name: "節制",
    keyword: "調整",
    up: "極端をやめて中間を取れ。それで十分収まる。",
    rev: "欲張るとバランスが崩れる。一歩引け。",
    actUp: "極端になっているものを一つ、真ん中の値に調整する",
    actRev: "欲を出しすぎているものを一つ減らして、余白をつくる",
  },
  {
    name: "悪魔",
    keyword: "執着",
    up: "その関係・その買い物は、なぜ欲しいのか書き出せ。答えが出たら手を引け。",
    rev: "抜け出せる月。ただし代償を先に確認しろ。",
    actUp: "手放せないものの理由を書き出し、本当に必要か一つだけ見直す",
    actRev: "やめたい習慣・関係から抜けるための、最初の一歩を決める",
  },
  {
    name: "塔",
    keyword: "崩壊",
    up: "予想外の崩れが来る。積み上げた物を点検しろ。",
    rev: "大きな事故はないが、小さな損が出る。出費は止めろ。",
    actUp: "積み上げたもの・大事な予定を、今月一度点検し直す",
    actRev: "大きな出費・勢いの買い物を、今月は止める",
  },
  {
    name: "星",
    keyword: "希望",
    up: "止まっていた道が開く。長く温めてきた計画を出せ。",
    rev: "期待が先行している。根拠を確認してから動け。",
    actUp: "温めてきた計画を、今月一つだけ人に見せる",
    actRev: "期待だけで動かず、根拠を一つ確認してから進める",
  },
  {
    name: "月",
    keyword: "不安",
    up: "見えない変数がある。今夜の結論は明日に回せ。",
    rev: "誤解が解ける月。口約束だけは残すな。",
    actUp: "見えない不安を、確かめるまで結論にしない",
    actRev: "口約束は、画面か紙に残しておく",
  },
  {
    name: "太陽",
    keyword: "成果",
    up: "出すなら表へ。隠すより晒す方が強い月。",
    rev: "自慢しすぎは足をすくわれる。数字だけで語れ。",
    actUp: "やったことを、今月は一つだけ表に出して伝える",
    actRev: "自慢を控え、成果は数字だけで伝える",
  },
  {
    name: "審判",
    keyword: "覚醒",
    up: "先延ばしの決定を下す月。下ろさないほど重くなる。",
    rev: "評価を恐れて機会を逃す。根拠を並べて話せ。",
    actUp: "先延ばしにしていた決断を一つ、今月中に下ろす",
    actRev: "評価を恐れず、根拠を並べて自分の考えを一度伝える",
  },
  {
    name: "世界",
    keyword: "完成",
    up: "一区切りつける月。締めと会計を先に済ませろ。",
    rev: "最後のひと手間が抜けている。細部を確認しろ。",
    actUp: "一区切りつけるものの締めと会計を、今月末までに済ませる",
    actRev: "最後のひと手間、細部の確認を一つ丁寧にやる",
  },
];

const ROMAN = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI"];

/* ── 小道具 ──────────────────────────────────────── */

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function cycleIndexOf(pillar: string): number {
  for (let i = 0; i < 60; i += 1) {
    if (pillarOf(i) === pillar) return i;
  }
  return 0;
}

function daysInYear(y: number): number {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365;
}

function pillarCell(
  key: KiriPillarCell["key"],
  label: string,
  pillar: string | null,
): KiriPillarCell {
  if (!pillar) {
    return {
      key,
      label,
      stem: null,
      branch: null,
      stemReading: "",
      branchAnimal: "",
      stemElement: "",
      branchElement: "",
      elementColor: "#8B93A7",
      unknown: true,
    };
  }
  const stem = pillar[0];
  const branch = pillar[1];
  const stemEl = ELEM_JA[GAN_ELEMENT[ganIndexOf(pillar)]];
  const branchEl = ELEM_JA[ZHI_ELEMENT[zhiIndexOf(pillar)]];
  return {
    key,
    label,
    stem,
    branch,
    stemReading: STEM_READING[stem] ?? "",
    branchAnimal: BRANCH_ANIMAL[branch] ?? "",
    stemElement: stemEl,
    branchElement: branchEl,
    elementColor: ELEMENT_COLOR[stemEl] ?? "#d9ddea",
    unknown: false,
  };
}

/* ── 大運（簡易） ─────────────────────────────────── */

function computeDaYun(
  y: number,
  m: number,
  d: number,
  gender: KiriGender,
  pillars: Pillars,
  dayStem: number,
  nowYear: number,
): KiriResult["daYun"] {
  const table = JIEQI_DOY[y];
  if (!table) return null;
  const doy = dayOfYear(y, m, d);
  const yangYear = ganIndexOf(pillars.year) % 2 === 0;
  // 陽男・陰女は順行、陰男・陽女は逆行。性別未選択は順行で見る。
  const forward = gender === "none" ? true : (gender === "male") === yangYear;

  let days = 30;
  if (forward) {
    let next: number | null = null;
    for (let i = 0; i < table.length; i += 1) {
      if (table[i] > doy) {
        next = table[i];
        break;
      }
    }
    if (next === null) {
      const nextYear = JIEQI_DOY[y + 1];
      days = nextYear ? daysInYear(y) - doy + nextYear[0] : 30;
    } else {
      days = next - doy;
    }
  } else {
    let prev: number | null = null;
    for (let i = table.length - 1; i >= 0; i -= 1) {
      if (table[i] <= doy) {
        prev = table[i];
        break;
      }
    }
    if (prev === null) {
      const prevYear = JIEQI_DOY[y - 1];
      days = prevYear ? doy + (daysInYear(y - 1) - prevYear[11]) : 30;
    } else {
      days = doy - prev;
    }
  }

  const startAge = Math.min(10, Math.max(1, Math.round(days / 3)));
  const dir = forward ? 1 : -1;
  const monthIdx = cycleIndexOf(pillars.month);
  const age = Math.max(0, nowYear - y);
  const k = age < startAge ? 1 : Math.floor((age - startAge) / 10) + 1;
  const kanji = pillarOf(monthIdx + dir * k);
  const startYear = y + startAge + (k - 1) * 10;
  const endYear = startYear + 9;
  const god = tenGod(dayStem, ganIndexOf(kanji));
  const note = TEN_GOD_DA_YUN[god];
  return {
    kanji,
    tenGod: god,
    startYear,
    endYear,
    startAge,
    note,
    text: `${kanji}（${startYear}–${endYear}）・${god}。${note}`,
  };
}

/* ── 本体 ────────────────────────────────────────── */

export function computeKiri(input: KiriInput, now: Date = new Date()): KiriResult {
  const p = parseDateKey(input.birthDate)!;
  const seoul = todayInSeoul(now);
  const nowYear = seoul.y;

  const birthTime = input.timeUnknown || input.hourBranch === null ? null : `${pad2(input.hourBranch * 2)}:00`;
  const pillars = buildPillars(p.y, p.m, p.d, birthTime);
  const dayStem = ganIndexOf(pillars.day);
  const dayElem = pillars.dayMasterElement;
  const dayElemJa = ELEM_JA[dayElem];
  const yinYang: "陽" | "陰" = dayStem % 2 === 0 ? "陽" : "陰";

  const cells: KiriPillarCell[] = [
    pillarCell("year", "年柱", pillars.year),
    pillarCell("month", "月柱", pillars.month),
    pillarCell("day", "日柱", pillars.day),
    pillarCell("hour", "時柱", input.timeUnknown || input.hourBranch === null ? null : pillars.hour),
  ];

  /* 五行バランス */
  const counts: Record<string, number> = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  let total = 0;
  for (const cell of cells) {
    if (cell.unknown || !cell.stem || !cell.branch) continue;
    counts[cell.stemElement] += 1;
    counts[cell.branchElement] += 1;
    total += 2;
  }
  const ordered = ["木", "火", "土", "金", "水"].map((key) => ({ key, count: counts[key] }));
  const maxCount = Math.max(1, ...ordered.map((o) => o.count));
  const elements: KiriElementBar[] = ordered.map((o) => ({
    key: o.key,
    count: o.count,
    ratio: Math.round((o.count / maxCount) * 100),
    color: ELEMENT_COLOR[o.key],
  }));
  const sortedAsc = [...ordered].sort((a, b) => a.count - b.count);
  const sortedDesc = [...ordered].sort((a, b) => b.count - a.count);
  const missing = ordered.filter((o) => o.count === 0).map((o) => o.key);
  const excess = ordered.filter((o) => o.count >= 3).map((o) => o.key);
  const strongest = sortedDesc[0].key;
  const weakest = sortedAsc[0].key;

  let balanceAdvice: string;
  if (missing.length) {
    balanceAdvice = `命式に${missing.join("・")}がない。${missing[0]}をくれる人と場所に寄ること。自分で作り出そうとすると空回りする。`;
  } else if (excess.length) {
    balanceAdvice = `命式は${excess.join("・")}が強く出ている。燃やし切るより、${counterElement(excess[0])}の側を生活に入れること。`;
  } else {
    balanceAdvice = `五行は大きく崩れていない。強い${strongest}を活かし、薄い${weakest}を意識して補うこと。`;
  }

  const partNote = input.timeUnknown ? "時柱が未詳のため、六文字での簡易鑑定。骨格は年・月・日と日主で見ている。" : "";
  const summary = partNote ? `${balanceAdvice}${partNote}` : balanceAdvice;
  const temperament = `${ARCHETYPE[pillars.dayMaster] ?? ""}${balanceAdvice}${partNote}`;

  /* 2027年の流れ */
  const flowYear = 2027;
  const flowPillar = yearPillar(flowYear); // 丁未
  const flowStem = ganIndexOf(flowPillar);
  const flowGod = tenGod(dayStem, flowStem);
  const dayBranchIdx = zhiIndexOf(pillars.day);
  const rel = zhiRelation(zhiIndexOf(flowPillar), dayBranchIdx);

  let state: KiriFlowState = TEN_GOD_STATE[flowGod];
  if (rel === "chung") {
    state = state === "push" ? "steady" : "guard";
  } else if (rel === "yukhap") {
    state = state === "guard" ? "steady" : "push";
  } else if (rel === "samhap" && state === "guard") {
    state = "steady";
  }

  const stateLabel = state === "push" ? "攻め" : state === "guard" ? "守る" : "整える";
  const stateLine = state === "push" ? "攻めて当たる年" : state === "guard" ? "守りで当たる年" : "整えて伸ばす年";
  const flowHeadline = `${flowYear}年は、${stateLine}。`;
  const dayBranchKanji = pillars.day[1];
  const flowBody = `${TEN_GOD_FLOW[flowGod]}年支の${flowPillar[1]}は、日支の${dayBranchKanji}（${BRANCH_ANIMAL[dayBranchKanji]}）と${REL_JA[rel]}。${REL_NOTE[rel]}`;

  /* 今日の運勢（今日の日柱 × 日主） — 日付は Asia/Tokyo 基準。
   * 日柱の天干が日主から見てどの十神か、五行が相生・相剋・比和のどれか、
   * 日支(生まれた日)との地支関係(冲・六合・三合・比和)から 1 ブロックを作る。 */
  const today = todayInTokyo(now);
  const todayPillar = dayPillar(today.y, today.m, today.d);
  const todayStemIdx = ganIndexOf(todayPillar);
  const todayElem = GAN_ELEMENT[todayStemIdx] as Element;
  const todayGod = tenGod(dayStem, todayStemIdx);
  const todayRel = zhiRelation(zhiIndexOf(todayPillar), dayBranchIdx);
  const todayBase = TODAY_TEN_GOD[todayGod];
  let todayState: KiriFlowState = todayBase.state;
  if (todayRel === "chung") {
    todayState = todayState === "push" ? "steady" : "guard";
  } else if (todayRel === "yukhap") {
    todayState = todayState === "guard" ? "steady" : "push";
  } else if (todayRel === "samhap" && todayState === "guard") {
    todayState = "steady";
  }
  const todayStateLabel = todayState === "push" ? "攻め" : todayState === "guard" ? "守る" : "整える";
  const todayElemRel = todayElementRelation(todayElem, dayElem);
  const todayFortune: KiriTodayFortune = {
    date: dateKey(today.y, today.m, today.d),
    dateLabel: `${today.y}年${today.m}月${today.d}日（${JA_WEEKDAY[weekdayOf(today.y, today.m, today.d)]}）`,
    dayPillar: todayPillar,
    dayPillarReading: `${STEM_READING[todayPillar[0]] ?? ""}・${BRANCH_ANIMAL[todayPillar[1]] ?? ""}`,
    tenGod: todayGod,
    relationKind: todayElemRel.kind,
    relationText: todayElemRel.text,
    branchRelation: TODAY_BRANCH_JA[todayRel],
    state: todayState,
    stateLabel: todayStateLabel,
    label: TODAY_LABEL,
    oneLineLabel: TODAY_ONE_LINE_LABEL,
    headline: `${todayBase.headline}${TODAY_BRANCH_CLAUSE[todayRel]}`,
    do: todayBase.do,
    avoid: todayBase.avoid,
  };

  /* 悩みへの助言。「今日の運勢」を選んだときは今日の流れ(十神・地支)の状態に合わせる。 */
  const concernAdvice = CONCERN_ADVICE[input.concern][input.concern === "today" ? todayState : state];

  /* ズバリ一言（カードは主文 + 添え一行）。
   * 「今日の運勢」を選んだときは 2027 年の流れではなく、今日の日柱(十神・日支関係)から引く。 */
  const lines = ONE_LINERS[input.concern][state];
  const todayLines = ONE_LINERS.today[todayState];
  const isTodayConcern = input.concern === "today";
  const pick = isTodayConcern
    ? hashString(`${input.name}|${input.birthDate}|${input.concern}|${todayPillar}|${todayGod}|${todayRel}`) % todayLines.length
    : hashString(`${input.name}|${input.birthDate}|${input.concern}|${flowGod}|${rel}`) % lines.length;
  const picked = isTodayConcern ? todayLines[pick] : lines[pick];
  const cardMain = picked.main;
  const cardSub = picked.sub;
  // 共有文は改行(見た目用の意図した改行)を外して 1 本の文にする。
  const oneLiner = `${cardMain}${cardSub}`.replace(/\n/g, "");
  const dayMasterLabel = `${pillars.dayMaster}${dayElemJa}`;
  const oneLinerMeta = isTodayConcern
    ? `日主・${dayMasterLabel}／今日・${todayPillar}（${todayGod}）`
    : `日主・${dayMasterLabel}／${flowYear}年・${flowPillar}（${flowGod}）`;

  /* 大運 */
  const daYun = computeDaYun(p.y, p.m, p.d, input.gender, pillars, dayStem, nowYear);

  /* タロット 1枚（今月） */
  const monthKey = `${seoul.y}-${pad2(seoul.m)}`;
  const hourSeed = input.timeUnknown || input.hourBranch === null ? "unknown" : String(input.hourBranch);
  const card = drawCard(`${input.name}|${input.birthDate}|${hourSeed}|${input.concern}|${monthKey}`);
  const tarotJa = TAROT_JA[card.arcana.index];
  const reading = card.reversed ? tarotJa.rev : tarotJa.up;
  const action = card.reversed ? tarotJa.actRev : tarotJa.actUp;

  /* 見出し・ラッキー */
  const displayName = input.name || "あなた";
  const genderLabel = input.gender === "male" ? "・男性" : input.gender === "female" ? "・女性" : "";
  const timeLabel = input.timeUnknown || input.hourBranch === null ? "時刻未詳" : `${HOUR_BRANCH_JA[input.hourBranch]}`;
  const birthLabel = `${p.y}年${p.m}月${p.d}日生まれ・${timeLabel}${genderLabel}`;

  const luckyElement = missing[0] ?? weakest;

  return {
    input,
    heading: {
      name: displayName,
      birthLabel,
      concernLabel: CONCERN_LABEL[input.concern],
    },
    pillars: cells,
    dayMaster: {
      kanji: pillars.dayMaster,
      reading: STEM_READING[pillars.dayMaster] ?? "",
      element: dayElemJa,
      yinYang,
      label: `${dayMasterLabel}（${yinYang}の${dayElemJa}）`,
    },
    elements,
    elementNote: {
      total,
      strongest,
      weakest,
      missing,
      excess,
      summary,
    },
    temperament,
    flow: {
      yearKanji: flowPillar,
      yearNumber: flowYear,
      tenGod: flowGod,
      state,
      stateLabel,
      relation: REL_JA[rel],
      headline: flowHeadline,
      body: flowBody,
      concernAdvice,
      stateLine,
    },
    daYun,
    oneLiner,
    card: { main: cardMain, sub: cardSub, label: CARD_LABEL },
    todayFortune,
    oneLinerKicker: "ズバリ一言",
    oneLinerMeta,
    tarot: {
      index: card.arcana.index,
      number: ROMAN[card.arcana.index] ?? String(card.arcana.index),
      name: tarotJa.name,
      nameEn: card.arcana.name,
      keyword: tarotJa.keyword,
      reversed: card.reversed,
      positionLabel: card.reversed ? "逆位置" : "正位置",
      reading,
      actionLabel: "今月の一手",
      action,
    },
    lucky: {
      element: luckyElement,
      color: ELEMENT_LUCKY_COLOR[luckyElement] ?? "紺",
      label: "ラッキーカラー",
    },
    footnote: KIRI_FOOTNOTE,
    shareUrl: KIRI_SITE_URL,
    shareText: `「${oneLiner}」\n${KIRI_SITE_URL}`,
    source: "rules",
    generatedAt: new Date().toISOString(),
  };
}
