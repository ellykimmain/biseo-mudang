/* Gemini 해석 — 계산값을 문장으로 옮기는 역할만 한다.
 *
 * GEMINI_API_KEY 가 없거나 호출이 실패하면 규칙 기반 문장으로 즉시 대체한다.
 * 어떤 경우에도 계산되지 않은 수치·사실을 만들어내지 않도록 프롬프트에서 못 박는다.
 */

import { DailyContext, RulesCopy, dailyPromptPayload } from "./engine";
import { Compatibility, PersonRecord, SystemReading } from "./types";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODELS = [DEFAULT_MODEL, "gemini-2.5-flash"];

export function geminiEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([
    promise,
    new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
  ]);
}

async function callGemini(prompt: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  for (const model of Array.from(new Set(FALLBACK_MODELS))) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    try {
      const res = await withTimeout(fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.85, maxOutputTokens: 900, responseMimeType: "application/json" },
          }),
          signal: controller.signal,
        },
      ), 6000);
      if (!res || !res.ok) continue;
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (text.trim()) return text.trim();
    } catch {
      // 다음 모델로 넘어간다
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  try {
    const parsed = JSON.parse(cleaned) as unknown;
    if (parsed && typeof parsed === "object") return parsed as Record<string, unknown>;
  } catch {
    const match = /\{[\s\S]*\}/.exec(cleaned);
    if (match) {
      try {
        return JSON.parse(match[0]) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
  }
  return null;
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function interpretDaily(ctx: DailyContext): Promise<{ copy: RulesCopy | null; source: "ai" | "rules" }> {
  if (!geminiEnabled()) return { copy: null, source: "rules" };

  const payload = dailyPromptPayload(ctx);
  const prompt = `당신은 '비서무당'이다. 사주·베딕·수비학·타로 네 체계를 교차 검증해, 한국의 실무자에게 오늘의 판단을 한 장으로 내리는 비서다.

[말투]
- 차분한 실무 단정체. "~하십시오", "~입니다" 위주. 위로·감탄·이모지 금지.
- 한자(甲辰 등)를 그대로 쓰지 말고 "큰 나무의 기운"처럼 우리말로 풀어라.
- 계산되지 않은 사실(직장 상태, 과거 고생, 금액, 계약 내용)을 지어내지 마라. 주어진 데이터만 근거로 대라.
- 네 체계 중 실제로 같은 방향을 가리키는 것만 골라 근거로 쓰라. 억지로 다 붙이지 마라.

[계산된 자료]
${JSON.stringify(payload, null, 2)}

[작성 지침]
- oneLiner: 45자 내외. 오늘 바로 할 행동 하나와 피할 것 하나를 담아 단정하라. 물음표 금지.
- judge: 18자 내외의 명령형 판정.
- reason: 2문장. 반드시 위 자료의 실제 값(일진·일지 관계·달 하우스·개인일수·카드)을 근거로 대라.
- action: 2문장. 위 slots의 실제 시간대를 써서 무엇을 언제 할지 지시하라.
- 업종(${payload.industryLabel})의 실무 언어(${payload.focus.join(", ")})를 쓰라.

아래 JSON만 출력하라.
{"oneLiner":"","judge":"","reason":"","action":""}`;

  const text = await callGemini(prompt);
  if (!text) return { copy: null, source: "rules" };

  const obj = parseJsonObject(text);
  if (!obj) return { copy: null, source: "rules" };

  const copy: RulesCopy = {
    oneLiner: str(obj.oneLiner),
    judge: str(obj.judge),
    reason: str(obj.reason),
    action: str(obj.action),
  };
  if (!copy.oneLiner || !copy.judge || !copy.reason || !copy.action) {
    return { copy: null, source: "rules" };
  }
  return { copy, source: "ai" };
}

export async function interpretCompatibility(
  person: PersonRecord,
  systems: SystemReading[],
  score: number,
  basis: "birth" | "name-only",
): Promise<{ note: string | null; source: "ai" | "rules" }> {
  if (!geminiEnabled()) return { note: null, source: "rules" };

  const prompt = `당신은 '비서무당'이다. 아래 계산된 궁합 자료만 근거로, 이 사람을 어떻게 대할지 실무 지침을 쓴다.

[말투] 차분한 실무 단정체(~하십시오). 위로·추측·없는 사실 금지. 한자 금지.

[자료]
상대: ${person.name} / ${person.org || "소속 미상"} ${person.title || ""} / 관계: ${person.relation}
메모: ${person.memo || "없음"}
생년월일: ${basis === "birth" ? person.birthDate : "모름(이름·회사명 기반)"}
점수: ${score}
체계: ${JSON.stringify(systems.map((s) => ({ label: s.label, datum: s.datum, stance: s.stance })))}

[작성]
- note: 3문장. 첫 문장은 관계의 결론, 둘째는 실제 근거(위 datum 중 하나), 셋째는 다음 미팅에서 할 행동 하나.
- 없는 사건·감정을 지어내지 마라.

JSON만 출력: {"note":""}`;

  const text = await callGemini(prompt);
  if (!text) return { note: null, source: "rules" };
  const obj = parseJsonObject(text);
  const note = obj ? str(obj.note) : "";
  return note ? { note, source: "ai" } : { note: null, source: "rules" };
}
