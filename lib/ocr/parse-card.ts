/* 명함 텍스트 → 이름·회사·직책·연락처 매핑.
 *
 * OCR 이 돌려준 글자(줄바꿈 포함)를 받아 명함첩 칸에 넣을 값을 고른다.
 * 순수 함수라 서버(API 라우트)와 브라우저 어디서든 같은 결과가 나온다.
 * 확신이 낮은 칸은 비워 두고, 사용자가 한 번 확인·수정하게 한다.
 */

export interface ParsedCard {
  name: string;
  org: string;
  title: string;
  phone: string;
  email: string;
  address: string;
  /** 몇 개 칸을 채웠는지 (0~5) */
  filled: number;
  /** 읽어 낸 원문 — 사용자가 '읽은 내용'으로 펼쳐 확인한다 */
  rawText: string;
}

/** 긴 직책부터 확인해야 "대표이사"를 "이사"로 잘라 먹지 않는다. */
const TITLE_WORDS = [
  "공동대표이사",
  "각자대표이사",
  "대표이사",
  "공동대표",
  "각자대표",
  "부대표",
  "선임연구원",
  "수석연구원",
  "책임연구원",
  "전략기획팀",
  "대표",
  "사장",
  "부사장",
  "전무",
  "상무",
  "이사",
  "본부장",
  "실장",
  "센터장",
  "원장",
  "소장",
  "팀장",
  "파트장",
  "그룹장",
  "부장",
  "차장",
  "과장",
  "대리",
  "주임",
  "사원",
  "연구원",
  "매니저",
  "컨설턴트",
  "변호사",
  "회계사",
  "세무사",
  "노무사",
  "디자이너",
  "엔지니어",
  "아키텍트",
  "CTO",
  "CFO",
  "COO",
  "CMO",
  "CEO",
  "Founder",
  "Co-Founder",
  "President",
  "Vice President",
  "Managing Director",
  "General Manager",
  "Team Lead",
  "Head of",
  "Director",
  "Manager",
  "Principal",
  "Partner",
  "Associate",
  "Engineer",
  "Designer",
  "Consultant",
  "Advisor",
  "Analyst",
  "Specialist",
].sort((a, b) => b.length - a.length);

const COMPANY_RE =
  /(㈜|\(주\)|주식회사|\(유\)|\(사\)|\bInc\b|\bCorp\b|\bCo\b|\bLtd\b|\bLLC\b|\bHoldings\b|\bGroup\b|\bPartners\b|\bCompany\b|\bTechnologies\b|\bSolutions\b|\bSystems\b|\bLabs?\b|\bStudio\b|\bMedia\b|\bCapital\b|\bBank\b|\bClinic\b)/i;

const COMPANY_SUFFIX_RE =
  /(병원|의원|한의원|치과|법인|그룹|테크|테크놀로지|소프트|소프트웨어|컴퍼니|스튜디오|랩|연구소|파트너스|홀딩스|캐피탈|은행|증권|보험|건설|식품|바이오|제약|미디어|엔터|아카데미|학원|호텔|리조트|클리닉|컨설팅|에이전시|마케팅|디자인|웍스|웨어)$/;

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(?:^|[^\d-])(0\d{1,2})[-.\s)]?(\d{3,4})[-.\s]?(\d{4})(?!\d)/;
const ADDRESS_RE = /(특별시|광역시|특별자치시|도|시|군|구|동|읍|면|로|길)/;
const ADDRESS_TAIL_RE = /(\d+\s*(번지|호|층|동))|(\d+-\d+)/;

function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .replace(/\r/g, "\n")
    .replace(/[\u1160-\u11FF\u3130-\u318F]/g, " ")
    .replace(/[|ㅣ¦]/g, " ")
    .replace(/[·•∙]/g, "·")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function cleanLine(line: string): string {
  return line
    .replace(/^[\s\-–—:：·•.,、|]+/, "")
    .replace(/[\s\-–—:：·•.,、|]+$/, "")
    .trim();
}

/** "성명 : 홍길동" 같은 라벨을 걷어낸다. */
function stripLabel(line: string): string {
  return line.replace(/^(성명|이름|name|회사명|회사|소속|company|직책|직함|title|휴대폰|핸드폰|전화|tel|mobile|m|t|e-?mail|이메일|주소|address)\s*[:：.]?\s*/i, "").trim();
}

function hasLatin(text: string): boolean {
  return /[A-Za-z]/.test(text);
}

function isTitle(line: string): string {
  const compact = line.replace(/\s/g, "");
  for (const word of TITLE_WORDS) {
    if (hasLatin(word)) {
      const re = new RegExp(`(^|[^A-Za-z])${word.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}([^A-Za-z]|$)`, "i");
      if (re.test(line)) return word;
    } else if (line.includes(word) || compact.includes(word)) {
      return word;
    }
  }
  return "";
}

function looksLikeName(line: string): string | null {
  const compact = line.replace(/\s/g, "");
  // 한글 이름 2~4자
  if (/^[가-힣]{2,4}$/.test(compact)) {
    if (TITLE_WORDS.some((w) => compact === w || compact.endsWith(w))) return null;
    if (COMPANY_SUFFIX_RE.test(compact)) return null;
    return compact;
  }
  // 영문 이름 — 두 단어 이상, 회사 표식이 없는 줄
  if (/^[A-Z][A-Za-z'.-]+(?:\s+[A-Z][A-Za-z'.-]+){1,2}$/.test(line) && !COMPANY_RE.test(line)) {
    const banned = /(inc|corp|co|ltd|llc|group|company|partner|team|dept|division|street|road|building|tower|center|centre)/i;
    if (!banned.test(line)) return line.replace(/\s+/g, " ");
  }
  return null;
}

/** 줄에서 직책 단어를 걷어낸다. "박준혁 대표" → "박준혁" */
function removeTitles(line: string): string {
  let out = line;
  for (const word of TITLE_WORDS) {
    if (hasLatin(word)) {
      out = out.replace(new RegExp(`\\b${word.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}\\b`, "gi"), " ");
    } else {
      out = out.split(word).join(" ");
    }
  }
  return out.replace(/[\s·,/|]+/g, " ").trim();
}

/** 한 줄 안에서 이름을 찾는다. "박 준 혁 / 대표이사" 같은 배치를 살린다. */
function nameFromLine(line: string): string | null {
  const parts = line.split(/[\/|·,]/).map((part) => part.trim()).filter(Boolean);
  for (const part of parts) {
    const found = looksLikeName(removeTitles(part));
    if (found) return found;
  }
  return looksLikeName(removeTitles(line));
}

/** 회사명이 "NEXTWAVE / (주)넥스트웨이브"처럼 붙어 있으면 표식이 있는 토막을 고른다. */
function companyFromLine(line: string): string {
  const parts = line.split(/[\/|·,]/).map((part) => part.trim()).filter(Boolean);
  const marked = parts.find((part) => COMPANY_RE.test(part) || COMPANY_SUFFIX_RE.test(part));
  if (marked && marked !== line) return marked;
  // "NEXTWAVE (주)넥스트웨이브" 처럼 붙어 있으면 (주)·㈜ 뒤 토막만 회사명으로 본다.
  const legal = /(\(주\)|㈜|주식회사\s*)\s*\S+/.exec(line);
  if (legal) return legal[0].trim();
  return line;
}

function formatPhone(raw: string, groups: string[]): string {
  const digits = groups.join("");
  if (digits.startsWith("02")) {
    if (digits.length === 9) return `02-${digits.slice(2, 5)}-${digits.slice(5)}`;
    return `02-${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  if (digits.length === 10) return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function extractPhone(lines: string[]): string {
  const candidates: { value: string; score: number }[] = [];
  lines.forEach((line, index) => {
    const isFax = /(^|\s)(f|fax|팩스)(\s*[:：.]|\s|$)/i.test(line);
    const isMobile = /(^|\s)(m|mobile|hp|휴대폰|핸드폰|모바일)(\s*[:：.]|\s|$)/i.test(line);
    const matches = line.match(new RegExp(PHONE_RE.source, "g")) ?? [];
    for (const chunk of matches) {
      const parsed = PHONE_RE.exec(chunk);
      if (!parsed) continue;
      const digits = `${parsed[1]}${parsed[2]}${parsed[3]}`;
      if (digits.length < 9) continue;
      const value = formatPhone(chunk, [parsed[1], parsed[2], parsed[3]]);
      let score = 0;
      if (isFax) score -= 5;
      if (isMobile) score += 3;
      if (digits.startsWith("010")) score += 4;
      // 위쪽에 있는 번호를 대표번호로 본다.
      score += Math.max(0, 3 - index * 0.2);
      candidates.push({ value, score });
    }
  });
  if (!candidates.length) return "";
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].value;
}

function extractAddress(lines: string[]): string {
  let best = "";
  let bestScore = 0;
  for (const line of lines) {
    if (EMAIL_RE.test(line)) continue;
    if (!ADDRESS_RE.test(line)) continue;
    if (!/\d/.test(line)) continue;
    const compact = line.replace(/\s/g, "");
    if (compact.length < 8) continue;
    if (PHONE_RE.test(line)) continue;
    let score = 0;
    for (const token of ["시", "도", "구", "군", "로", "길", "동"]) {
      if (line.includes(token)) score += 1;
    }
    if (ADDRESS_TAIL_RE.test(line)) score += 2;
    if (/[A-Za-z]{5,}/.test(line)) score -= 3;
    if (score > bestScore) {
      bestScore = score;
      best = line;
    }
  }
  return best;
}

function extractCompany(lines: string[], used: Set<string>): string {
  let best = "";
  let bestScore = 0;
  lines.forEach((line, index) => {
    if (used.has(line)) return;
    if (EMAIL_RE.test(line) || PHONE_RE.test(line)) return;
    if (line.replace(/\s/g, "").length < 2) return;
    let score = 0;
    if (COMPANY_RE.test(line)) score += 5;
    if (COMPANY_SUFFIX_RE.test(line)) score += 4;
    if (/(주식회사|㈜|\(주\))/.test(line)) score += 2;
    if (line.replace(/\s/g, "").length >= 20) score -= 1;
    if (nameFromLine(line)) score -= 3;
    if (isTitle(line)) score -= 4;
    if (index < 4) score += 1;
    // 회사명은 명함 위쪽에 오는 경우가 많다.
    score += Math.max(0, 2 - index * 0.3);
    if (score > bestScore) {
      bestScore = score;
      best = companyFromLine(line);
    }
  });
  return bestScore >= 2 ? best : "";
}

export function parseBusinessCard(text: string): ParsedCard {
  const normalized = normalize(text);
  const lines = normalized
    .split("\n")
    .map((line) => cleanLine(stripLabel(line)))
    .filter((line) => line.length > 0 && !/^[-=_*.·\s]+$/.test(line));

  const email = (normalized.match(EMAIL_RE) ?? [""])[0].replace(/\s/g, "");

  const used = new Set<string>();
  const phone = extractPhone(lines);
  const address = extractAddress(lines);
  const company = extractCompany(lines, used);

  let title = "";
  for (const line of lines) {
    if (line === company) continue;
    const found = isTitle(line);
    if (found && found.length >= 2) {
      title = found;
      break;
    }
  }

  let name = "";
  const nameCandidates = lines
    .filter((line) => line !== company && !EMAIL_RE.test(line) && !PHONE_RE.test(line) && line !== address)
    .map((line) => nameFromLine(line))
    .filter((value): value is string => Boolean(value));
  if (nameCandidates.length) {
    // 2~4자 한글 이름 중 3자를 가장 흔한 이름으로 본다.
    nameCandidates.sort((a, b) => {
      const rank = (v: string) => (v.replace(/\s/g, "").length === 3 ? 0 : v.replace(/\s/g, "").length === 2 ? 1 : 2);
      return rank(a) - rank(b);
    });
    name = nameCandidates[0];
  }

  const filled = [name, company, title, phone, email, address].filter(Boolean).length;

  return { name, org: company, title, phone, email, address, filled, rawText: normalized };
}
