/* API 응답 스냅샷 — 서버 이관 전후 결과가 같은지 비교하기 위한 회귀 테스트용.
 * 사용: node scripts/api-snapshot.mjs http://127.0.0.1:3210 out.json
 */
const base = process.argv[2] || "http://127.0.0.1:3210";
const out = process.argv[3] || "snapshot.json";
import { writeFileSync } from "node:fs";

const profiles = {
  ceoNoTime: { name: "김융융", birthDate: "1984-09-20", birthTime: null, industry: "ceo", birthCity: "서울", createdAt: "2026-12-01T00:00:00.000Z" },
  officeWithTime: { name: "박서준", birthDate: "1991-02-28", birthTime: "07:40", industry: "office", birthCity: "서울", createdAt: "2026-12-01T00:00:00.000Z" },
  owner: { name: "이사장", birthDate: "1975-11-03", birthTime: "23:10", industry: "owner", birthCity: "부산", createdAt: "2026-12-01T00:00:00.000Z" },
  doctor: { name: "원장님", birthDate: "1968-06-12", birthTime: null, industry: "doctor", birthCity: "서울", createdAt: "2026-12-01T00:00:00.000Z" },
  freelancer: { name: "최프리", birthDate: "2001-01-01", birthTime: "12:00", industry: "freelancer", birthCity: "서울", createdAt: "2026-12-01T00:00:00.000Z" },
};

const dates = ["2026-12-09", "2026-12-10", "2026-12-12", "2027-01-05", "2026-02-17", "2026-12-22", "2026-12-25"];

const persons = {
  withBirth: {
    id: "p1", name: "정거래", org: "주식회사 한빛", title: "구매팀장", relation: "거래처",
    memo: "단가 민감", birthDate: "1988-04-17", birthTime: null, nextMeeting: "2026-12-15", createdAt: "2026-12-01T00:00:00.000Z",
  },
  nameOnly: {
    id: "p2", name: "김상사", org: "(주)대성물산", title: "이사", relation: "상사",
    memo: "", birthDate: null, birthTime: null, nextMeeting: null, createdAt: "2026-12-01T00:00:00.000Z",
  },
  investor: {
    id: "p3", name: "Sarah Kim", org: "Blue Harbor Capital", title: "Partner", relation: "투자자",
    memo: "Series A", birthDate: "1982-09-30", birthTime: "15:20", nextMeeting: "2026-12-20", createdAt: "2026-12-01T00:00:00.000Z",
  },
};

async function post(path, body) {
  const res = await fetch(`${base}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, body: json };
}

const result = { daily: {}, calendar: {}, compatibility: {}, errors: {} };

for (const [key, profile] of Object.entries(profiles)) {
  for (const date of dates) {
    result.daily[`${key}|${date}`] = await post("/api/fortune/daily", { profile, date });
  }
  result.calendar[key] = await post("/api/fortune/calendar", { profile, year: 2026, month: 12 });
  result.calendar[`${key}|2027-01`] = await post("/api/fortune/calendar", { profile, year: 2027, month: 1 });
}

for (const [key, person] of Object.entries(persons)) {
  for (const [pkey, profile] of [["ceoNoTime", profiles.ceoNoTime], ["officeWithTime", profiles.officeWithTime]]) {
    result.compatibility[`${pkey}|${key}`] = await post("/api/fortune/compatibility", { profile, person, date: "2026-12-09" });
  }
}

// 잘못된 입력 — 400 응답 형태도 같이 고정한다.
result.errors.noBirth = await post("/api/fortune/daily", { profile: { ...profiles.ceoNoTime, birthDate: "" }, date: "2026-12-09" });
result.errors.noDate = await post("/api/fortune/daily", { profile: profiles.ceoNoTime });
result.errors.badMonth = await post("/api/fortune/calendar", { profile: profiles.ceoNoTime, year: 2026, month: 13 });
result.errors.noPersonName = await post("/api/fortune/compatibility", { profile: profiles.ceoNoTime, person: { id: "x", name: "" } });
result.errors.badJson = await post("/api/fortune/daily", { profile: profiles.ceoNoTime, date: "2026-13-45" });

// generatedAt 은 매번 달라지므로 지운다.
const strip = (node) => {
  if (Array.isArray(node)) return node.map(strip);
  if (node && typeof node === "object") {
    const next = {};
    for (const [k, v] of Object.entries(node)) {
      if (k === "generatedAt") continue;
      next[k] = strip(v);
    }
    return next;
  }
  return node;
};

writeFileSync(out, JSON.stringify(strip(result), null, 1));
const counts = { daily: Object.keys(result.daily).length, calendar: Object.keys(result.calendar).length, compatibility: Object.keys(result.compatibility).length };
console.log("saved", out, counts);
