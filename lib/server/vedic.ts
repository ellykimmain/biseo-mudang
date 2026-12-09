/* 베딕 점성술(Jyotisha) 간이 계산.
 *
 * 태양·달의 황경은 Meeus 저정밀 급수로, 상승궁은 황도 위 점의 지평 고도를
 * 직접 훑어(0.05° 이분법) 구한다. 아얀암사는 라히리 근사값이다.
 * 정밀 천문력이 아니라 경향 판정용이며, 나크샤트라 경계(13°20′) 근처는
 * 1파다 정도 흔들릴 수 있다.
 */

import "server-only";

import { parseDateKey } from "../date";

export const SIGN_KR = [
  "양자리", "황소자리", "쌍둥이자리", "게자리", "사자자리", "처녀자리",
  "천칭자리", "전갈자리", "사수자리", "염소자리", "물병자리", "물고기자리",
] as const;

export const SIGN_EN = [
  "Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo",
  "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces",
] as const;

export const NAKSHATRA_KR = [
  "아슈위니", "바라니", "크리티카", "로히니", "므리가시라", "아르드라",
  "푸나르바수", "푸샤", "아쉴레샤", "마가", "푸르바 팔구니", "우타라 팔구니",
  "하스타", "치트라", "스와티", "비샤카", "아누라다", "제슈타",
  "물라", "푸르바 아샤다", "우타라 아샤다", "슈라바나", "다니슈타", "샤타비샤",
  "푸르바 바드라파다", "우타라 바드라파다", "레바티",
] as const;

export const DASHA_LORD_KR: Record<string, string> = {
  Ketu: "케투", Venus: "금성", Sun: "태양", Moon: "달", Mars: "화성",
  Rahu: "라후", Jupiter: "목성", Saturn: "토성", Mercury: "수성",
};

const VIMSHOTTARI_ORDER = [
  "Ketu", "Venus", "Sun", "Moon", "Mars", "Rahu", "Jupiter", "Saturn", "Mercury",
];

const VIMSHOTTARI_YEARS: Record<string, number> = {
  Ketu: 7, Venus: 20, Sun: 6, Moon: 10, Mars: 7, Rahu: 18, Jupiter: 16, Saturn: 19, Mercury: 17,
};

/** 해로운 다샤 주성(판정용) */
const MALEFIC = new Set(["Saturn", "Mars", "Rahu", "Ketu"]);

const DEG = Math.PI / 180;
const SYNODIC = 365.25636;

function normalize(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** 그레고리력 날짜 + UT 시각 → 율리우스일 */
export function julianDay(y: number, m: number, d: number, hourUT = 0): number {
  let yy = y;
  let mm = m;
  if (mm <= 2) {
    yy -= 1;
    mm += 12;
  }
  const a = Math.floor(yy / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (yy + 4716)) + Math.floor(30.6001 * (mm + 1)) + d + b - 1524.5 + hourUT / 24;
}

/** 라히리 아얀암사 근사 (2000년 23.85°, 연 0.01397° 증가) */
export function ayanamsa(y: number, fractionOfYear = 0.5): number {
  return 23.85 + (y + fractionOfYear - 2000) * 0.01397;
}

export function sunLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const C =
    (1.914602 - 0.004817 * T - 0.000014 * T * T) * Math.sin(M * DEG) +
    (0.019993 - 0.000101 * T) * Math.sin(2 * M * DEG) +
    0.000289 * Math.sin(3 * M * DEG);
  const omega = 125.04 - 1934.136 * T;
  return normalize(L0 + C - 0.00569 - 0.00478 * Math.sin(omega * DEG));
}

export function moonLongitude(jd: number): number {
  const T = (jd - 2451545.0) / 36525;
  const Lp =
    218.3164477 + 481267.88123421 * T - 0.0015786 * T * T +
    (T * T * T) / 538841 - (T * T * T * T) / 65194000;
  const D =
    297.8501921 + 445267.1114034 * T - 0.0018819 * T * T +
    (T * T * T) / 545868 - (T * T * T * T) / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T * T + (T * T * T) / 24490000;
  const Mp =
    134.9633964 + 477198.8675055 * T + 0.0087414 * T * T +
    (T * T * T) / 69699 - (T * T * T * T) / 14712000;
  const F =
    93.272095 + 483202.0175233 * T - 0.0036539 * T * T -
    (T * T * T) / 3526000 + (T * T * T * T) / 863310000;

  const lon =
    Lp +
    6.289 * Math.sin(Mp * DEG) +
    1.274 * Math.sin((2 * D - Mp) * DEG) +
    0.658 * Math.sin(2 * D * DEG) +
    0.214 * Math.sin(2 * Mp * DEG) -
    0.186 * Math.sin(M * DEG) -
    0.114 * Math.sin(2 * F * DEG) +
    0.059 * Math.sin((2 * D - 2 * Mp) * DEG) +
    0.057 * Math.sin((2 * D - M - Mp) * DEG) +
    0.053 * Math.sin((2 * D + Mp) * DEG) +
    0.046 * Math.sin((2 * D - M) * DEG) +
    0.041 * Math.sin((M - Mp) * DEG) -
    0.035 * Math.sin(D * DEG) -
    0.031 * Math.sin((M + Mp) * DEG) -
    0.015 * Math.sin((2 * F - 2 * D) * DEG) +
    0.011 * Math.sin((2 * D - 4 * Mp) * DEG);

  return normalize(lon);
}

const OBLIQUITY = 23.4392911;

/** 황도 경도 λ의 지평 고도(도) */
function altitude(lambda: number, lst: number, lat: number): number {
  const ra = Math.atan2(Math.sin(lambda * DEG) * Math.cos(OBLIQUITY * DEG), Math.cos(lambda * DEG)) / DEG;
  const dec = Math.asin(Math.sin(OBLIQUITY * DEG) * Math.sin(lambda * DEG)) / DEG;
  const H = (lst - ra) * DEG;
  const alt =
    Math.sin(lat * DEG) * Math.sin(dec * DEG) +
    Math.cos(lat * DEG) * Math.cos(dec * DEG) * Math.cos(H);
  return Math.asin(Math.max(-1, Math.min(1, alt))) / DEG;
}

/** 황도가 동쪽 지평선과 만나는 점(상승궁)의 황경(도). 시간대는 UT 기준 jd. */
export function ascendantLongitude(jd: number, lat: number, lon: number): number {
  const T = (jd - 2451545.0) / 36525;
  const gmst =
    280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * T * T - (T * T * T) / 38710000;
  const lst = normalize(gmst + lon);
  // 시간이 흐르며 고도가 올라가는 교차점이 동쪽 지평선(상승궁)이다.
  const rising = (lambda: number) => altitude(lambda, normalize(lst + 0.02), lat) > altitude(lambda, normalize(lst - 0.02), lat);

  let prev = altitude(0, lst, lat);
  let found: number | null = null;

  for (let deg = 0.25; deg <= 360; deg += 0.25) {
    const cur = altitude(deg, lst, lat);
    if ((prev < 0 && cur >= 0) || (prev >= 0 && cur < 0)) {
      let lo = deg - 0.25;
      let hi = deg;
      for (let i = 0; i < 20; i += 1) {
        const mid = (lo + hi) / 2;
        if (altitude(mid, lst, lat) < 0) lo = mid;
        else hi = mid;
      }
      const lambda = (lo + hi) / 2;
      if (rising(lambda)) {
        found = lambda;
        break;
      }
    }
    prev = cur;
  }

  return normalize(found ?? 0);
}

function toKstUtcParts(dateKey: string, time: string | null) {
  const p = parseDateKey(dateKey);
  if (!p) return null;
  const [hh, mm] = time ? time.split(":").map(Number) : [12, 0];
  const hour = Number.isFinite(hh) ? hh : 12;
  const minute = Number.isFinite(mm) ? mm : 0;
  // KST = UT+9
  const jd = julianDay(p.y, p.m, p.d, hour - 9 + minute / 60);
  return { ...p, jd, hour, minute };
}

export interface VedicPosition {
  sidereal: number;
  sign: string;
  signIndex: number;
  degreesInSign: number;
  nakshatra: string;
  nakshatraIndex: number;
  pada: number;
}

export function vedicPosition(tropical: number, y: number): VedicPosition {
  const sidereal = normalize(tropical - ayanamsa(y));
  const signIndex = Math.floor(sidereal / 30) % 12;
  const nakIndex = Math.floor(sidereal / (360 / 27)) % 27;
  const span = 360 / 27;
  return {
    sidereal,
    sign: SIGN_KR[signIndex],
    signIndex,
    degreesInSign: sidereal % 30,
    nakshatra: NAKSHATRA_KR[nakIndex],
    nakshatraIndex: nakIndex,
    pada: Math.floor((sidereal % span) / (span / 4)) + 1,
  };
}

export interface DashaPeriod {
  maha: string;
  mahaStart: string;
  mahaEnd: string;
  antar: string | null;
  antarStart: string | null;
  antarEnd: string | null;
}

function isoDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/** 달의 사이드리얼 경도로 비므쇼타리 대주기·소주기를 계산한다. */
export function vimshottari(birthMs: number, moonSidereal: number, targetMs: number): DashaPeriod | null {
  const span = 360 / 27;
  const nakIndex = Math.floor(moonSidereal / span) % 27;
  let lord = VIMSHOTTARI_ORDER[nakIndex % 9];
  const elapsed = (moonSidereal % span) / span;
  let start = birthMs - VIMSHOTTARI_YEARS[lord] * SYNODIC * elapsed * 86400000;

  for (let i = 0; i < 9; i += 1) {
    const mahaDays = VIMSHOTTARI_YEARS[lord] * SYNODIC;
    const end = start + mahaDays * 86400000;

    if (targetMs >= start && targetMs < end) {
      let subStart = start;
      let subLord = lord;
      for (let j = 0; j < 9; j += 1) {
        const subEnd = subStart + mahaDays * (VIMSHOTTARI_YEARS[subLord] / 120) * 86400000;
        if (targetMs >= subStart && targetMs < subEnd) {
          return {
            maha: lord,
            mahaStart: isoDate(start),
            mahaEnd: isoDate(end),
            antar: subLord,
            antarStart: isoDate(subStart),
            antarEnd: isoDate(subEnd),
          };
        }
        subStart = subEnd;
        subLord = VIMSHOTTARI_ORDER[(VIMSHOTTARI_ORDER.indexOf(subLord) + 1) % 9];
      }
      return { maha: lord, mahaStart: isoDate(start), mahaEnd: isoDate(end), antar: null, antarStart: null, antarEnd: null };
    }

    start = end;
    lord = VIMSHOTTARI_ORDER[(VIMSHOTTARI_ORDER.indexOf(lord) + 1) % 9];
  }
  return null;
}

export interface NatalVedic {
  moonSign: string;
  moonSignIndex: number;
  nakshatra: string;
  nakshatraIndex: number;
  pada: number;
  lagnaSign: string;
  lagnaDegrees: number;
  moonSidereal: number;
  birthMs: number;
  timeKnown: boolean;
}

export function natalVedic(birthDate: string, birthTime: string | null, lat = 37.5665, lon = 126.978): NatalVedic | null {
  const p = toKstUtcParts(birthDate, birthTime);
  if (!p) return null;

  const moon = vedicPosition(moonLongitude(p.jd), p.y);
  const asc = ascendantLongitude(p.jd, lat, lon);
  const lagna = vedicPosition(asc, p.y);

  return {
    moonSign: moon.sign,
    moonSignIndex: moon.signIndex,
    nakshatra: moon.nakshatra,
    nakshatraIndex: moon.nakshatraIndex,
    pada: moon.pada,
    lagnaSign: lagna.sign,
    lagnaDegrees: lagna.degreesInSign,
    moonSidereal: moon.sidereal,
    birthMs: Date.UTC(p.y, p.m - 1, p.d, p.hour - 9, p.minute),
    timeKnown: birthTime !== null,
  };
}

export interface TransitVedic {
  moonSign: string;
  moonSignIndex: number;
  nakshatra: string;
  nakshatraIndex: number;
  pada: number;
  tithi: number;
  tithiName: string;
  paksha: "waxing" | "waning";
  elongation: number;
}

const TITHI_NAMES = [
  "프라티파다", "드위티야", "트리티야", "차투르티", "판차미", "샤슈티",
  "삽타미", "아슈타미", "나바미", "다샤미", "에카다시", "드와다시",
  "트라요다시", "차투르다시", "푸르니마",
];

export function transitVedic(dateKey: string): TransitVedic | null {
  const p = parseDateKey(dateKey);
  if (!p) return null;
  const jd = julianDay(p.y, p.m, p.d, 3); // KST 정오 = UT 03시
  const sun = sunLongitude(jd);
  const moonTrop = moonLongitude(jd);
  const moon = vedicPosition(moonTrop, p.y);
  const elongation = normalize(moonTrop - sun);
  const tithi = Math.floor(elongation / 12) + 1;
  const paksha = tithi <= 15 ? "waxing" : "waning";
  const within = tithi <= 15 ? tithi : tithi - 15;
  const tithiName =
    tithi === 30 ? "아마바샤(삭)" : within === 15 ? "푸르니마(보름)" : TITHI_NAMES[within - 1] ?? "";

  return {
    moonSign: moon.sign,
    moonSignIndex: moon.signIndex,
    nakshatra: moon.nakshatra,
    nakshatraIndex: moon.nakshatraIndex,
    pada: moon.pada,
    tithi,
    tithiName,
    paksha,
    elongation,
  };
}

/** natal 달 별자리 기준 트랜짓 달의 하우스(1~12) */
export function moonHouseFromNatal(natalSignIndex: number, transitSignIndex: number): number {
  return ((transitSignIndex - natalSignIndex + 12) % 12) + 1;
}

/** 8번째 달(찬드라슈타마) 여부 등 달 이동 길흉 */
export function moonTransitBias(house: number): number {
  if ([1, 3, 5, 7, 9, 10, 11].includes(house)) return 0.8;
  if ([2, 4, 6, 12].includes(house)) return -0.6;
  if (house === 8) return -1;
  return 0;
}

export function tithiBias(tithi: number): number {
  if (tithi === 30) return -0.9;
  if (tithi === 15) return 0.9;
  const within = tithi <= 15 ? tithi : tithi - 15;
  if ([1, 2, 3, 5, 7, 10, 11, 12, 13].includes(within)) return 0.5;
  if ([4, 9, 14].includes(within)) return -0.7;
  return 0;
}

export function dashaBias(dasha: DashaPeriod | null): number {
  if (!dasha) return 0;
  const maha = MALEFIC.has(dasha.maha) ? -0.5 : 0.5;
  const antar = dasha.antar ? (MALEFIC.has(dasha.antar) ? -0.3 : 0.3) : 0;
  return maha + antar;
}

export function dashaLabel(dasha: DashaPeriod | null): string {
  if (!dasha) return "다샤 계산 불가";
  const maha = DASHA_LORD_KR[dasha.maha] ?? dasha.maha;
  const antar = dasha.antar ? DASHA_LORD_KR[dasha.antar] ?? dasha.antar : null;
  return antar
    ? `${maha} 대주기 · ${antar} 소주기 (${dasha.antarStart}~${dasha.antarEnd})`
    : `${maha} 대주기 (${dasha.mahaStart}~${dasha.mahaEnd})`;
}
