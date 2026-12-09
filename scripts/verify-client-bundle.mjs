/* 클라이언트 번들 누출 검사 — `npm run build` 뒤에 돌린다.
 *
 * 비서무당의 계산식(만세력·베딕·수비학·타로)과 해석 문구는 서버에만 있어야 한다.
 * 이 스크립트는 `.next/static/chunks` 안에 그 원문이 남아 있으면 실패(exit 1)로 알린다.
 *
 * 사용:
 *   node scripts/verify-client-bundle.mjs                 # 기본 .next
 *   NEXT_DIST_DIR=.next-build node scripts/verify-client-bundle.mjs
 */

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const dist = process.env.NEXT_DIST_DIR || ".next";
const chunkRoot = join(dist, "static", "chunks");

/** 브라우저 번들에 절대 있으면 안 되는 표식들 */
const FORBIDDEN = [
  // 만세력·간지
  { label: "천간 한자(甲)", needle: "甲" },
  { label: "지지 동물(쥐)", needle: "쥐" },
  { label: "육합 용어", needle: "육합" },
  { label: "절입 용어", needle: "절입" },
  { label: "절기표 상수", needle: "JIEQI" },
  { label: "절기표 시작 연도", needle: "1930" },
  // 베딕
  { label: "나크샤트라(아슈위니)", needle: "아슈위니" },
  { label: "비므쇼타리", needle: "비므쇼타리" },
  { label: "다샤 표기(Ketu/Vimshottari)", needle: "Vimshottari" },
  { label: "찬드라슈타마 문장", needle: "찬드라슈타마" },
  // 타로
  { label: "타로 해석문(바보)", needle: "빈손으로 나서도" },
  // 해석 문구(업종 카피)
  { label: "대표 모드 판정문", needle: "확답은 내일로" },
  { label: "직장인 모드 판단문", needle: "보고는 한 가지로" },
  { label: "원장 모드 카피", needle: "장비 도입은 오늘" },
  // 판단 결과 문구
  { label: "일진 표기", needle: "일진 " },
];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) out.push(...walk(full));
    else if (name.endsWith(".js")) out.push(full);
  }
  return out;
}

let files;
try {
  files = walk(chunkRoot);
} catch {
  console.error(`✗ ${chunkRoot} 가 없습니다. 먼저 \`npm run build\` 를 실행하세요.`);
  process.exit(2);
}

const hits = [];
let bytes = 0;
for (const file of files) {
  const text = readFileSync(file, "utf8");
  bytes += Buffer.byteLength(text);
  for (const rule of FORBIDDEN) {
    if (text.includes(rule.needle)) hits.push({ file, rule: rule.label, needle: rule.needle });
  }
}

// 서버 번들에는 엔진이 있어야 한다(검사 자체가 헛돌지 않도록 하는 교차 확인).
const serverDir = join(dist, "server");
let serverHasEngine = false;
try {
  const serverFiles = walk(serverDir);
  serverHasEngine = serverFiles.some((f) => readFileSync(f, "utf8").includes("찬드라슈타마"));
} catch {
  serverHasEngine = false;
}

console.log(`검사 대상: ${files.length}개 클라이언트 청크 (${(bytes / 1024).toFixed(1)} kB)`);
console.log(`서버 번들에 엔진 포함: ${serverHasEngine ? "예" : "아니오"}`);

if (hits.length) {
  console.error("\n✗ 클라이언트 번들에서 계산·해석 원문이 발견됐습니다:");
  for (const hit of hits) console.error(`  - ${hit.rule} ("${hit.needle}") → ${hit.file}`);
  process.exit(1);
}

if (!serverHasEngine) {
  console.error("\n✗ 서버 번들에서 엔진을 찾지 못했습니다. 빌드 경로를 확인하세요.");
  process.exit(1);
}

console.log("\n✓ 클라이언트 번들에 계산식·해석 문구가 없습니다.");
