/* Gemini 해석 — 계산값을 문장으로 옮기는 역할만 한다.
 *
 * GEMINI_API_KEY 가 없거나 호출이 실패하면 규칙 기반 문장으로 즉시 대체한다.
 * 어떤 경우에도 계산되지 않은 수치·사실을 만들어내지 않도록 프롬프트에서 못 박는다.
 * 말투는 '집사' — AI가 명령조나 허세 용어를 돌려주면 그 문장은 버리고 규칙 문장을 쓴다.
 */

import "server-only";

import { DailyContext, RulesCopy, dailyPromptPayload } from "./engine";
import { Compatibility, PersonRecord, SystemReading } from "../types";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODELS = [DEFAULT_MODEL, "gemini-2.5-flash"];

/** 명령조 어미·허세 용어·번역투 — 정규식으로만 적어 두어 문구·프롬프트에는 남기지 않는다. */
const BANNED_COPY = /(하|마)십시[오요]|(밸|벨)류에이션|이사\s*회|에\s*있어서|를\s*통해|을\s*통해|결론적으로/;

function butlerReady(text: string): boolean {
  return text.length > 0 && !BANNED_COPY.test(text);
}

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

const BUTLER_VOICE = `[말투 — 집사]
- 곁에서 오래 모신 노련한 집사가 조용히 건네는 한마디처럼, 담백하고 여백 있게 쓴다.
- 단정하지 말고 한 발 물러서서 여지를 남긴다. "~듯합니다", "~보입니다", "~편이 좋겠습니다", "~하시면 어떨까요?", "~보셔도 좋겠어요" 같은 결로 끝맺는다.
- 물음표를 적극 허용한다. "서두르면 오히려 힘들어질 수도 있지 않을까요?", "조금만 더 지켜보시는 편이 어떨까요?", "오늘은 한 발 물러서서 보는 것도 좋지 않을까요?"처럼 부드럽게 되묻거나 여운을 남긴다.
- 명령조·보고서조는 쓰지 않는다. 딱딱한 지시 어미와 설명조를 피하고, 사용자를 존중하는 "-시-"를 살린다.
- 위로·감탄·이모지는 금지. 한자(甲辰 등)는 "큰 나무의 기운"처럼 우리말로 풀어 쓴다.
- 허세·특수 전문용어는 피한다. 투자 평가 용어나 큰 조직의 회의 어휘 대신, 소규모 대표·개인에게 맞는 말을 쓴다.
- 잘 쓴 예: "잠깐 중간에 휴식이 필요한 하루입니다.", "오늘 계약이 있다면, 좋은 결과를 기대해 보셔도 좋겠어요.", "오늘 계약이 있다면, 일정을 변경해 보시는 건 어떨까요?", "어떤 계약이든 만남이든 서면이 중요한 날입니다.", "일이 잘 풀릴수록 뒤를 한 번 살펴보시면 좋겠습니다."`;

const CONDITIONAL_RULE = `[조건을 먼저 두기]
- 오늘 그 일을 하고 있다고 단정하지 않는다. "오늘 계약이 있다면", "중요한 자리를 앞두셨다면", "특별한 일정이 없다면"처럼 상황을 먼저 두고 말을 건넨다.
- 소속·단가·계약 규모처럼 사람마다 다른 사정은 짐작하지 않는다. 프리랜서·대표 모드에서도 단가 협상이나 계약을 기정사실로 두지 않고, 컨디션·집중·휴식·일정 조율·대화 흐름을 중심으로 쓴다.
- "~에 있어서", "~를 통해", "결론적으로" 같은 번역투와 지시문 같은 체크리스트 말투를 쓰지 않는다.`;

const WEEKEND_RULE = `- 주말(토·일)이면 계약 확정·결재 같은 평일 비즈니스 어휘를 쓰지 않고 주말 맥락으로 쓴다. 다음 주 일정을 미리 가늠하기, 가까운 사람과의 만남에서 말보다 약속을 남기기, 무리하게 일을 벌이기보다 한 템포 쉬어가기 같은 결.`;

export async function interpretDaily(ctx: DailyContext): Promise<{ copy: RulesCopy | null; source: "ai" | "rules" }> {
  if (!geminiEnabled()) return { copy: null, source: "rules" };

  const payload = dailyPromptPayload(ctx);
  const prompt = `당신은 '비서무당'이다. 사주·베딕·수비학·타로 네 체계를 교차 검증해, 한국의 실무자에게 오늘의 판단을 한 장으로 내리는 비서다.

${BUTLER_VOICE}
${CONDITIONAL_RULE}
${ctx.isWeekend ? WEEKEND_RULE : "- 평일이면 업무 맥락을 살리되, 명령이 아니라 조언으로 건넨다."}
- 계산되지 않은 사실(직장 상태, 과거 고생, 금액, 계약 내용, 소속 여부)을 지어내지 않는다. 주어진 데이터만 근거로 댄다.
- 네 체계 중 실제로 같은 방향을 가리키는 것만 골라 근거로 쓴다. 억지로 다 붙이지 않는다.
- 주어진 날짜가 주말인지(payload.isWeekend) 반드시 확인하고 그에 맞는 어휘를 고른다.

[계산된 자료]
${JSON.stringify(payload, null, 2)}

[작성 지침]
- oneLiner: 45자 안팎. 오늘의 분위기와 행동 하나를 담백하게. 물음표 한 번쯤 괜찮다.
- judge: 20자 안팎의 판정. 단정 대신 "~듯합니다 / ~편이 좋겠습니다" 결. 쉼표로 두 마디를 나누면 화면에서 두 줄로 보인다.
- reason: 2문장. 반드시 위 자료의 실제 값(일진·일지 관계·달 하우스·개인일수·카드)을 근거로 댄다.
- action: 2문장. 위 slots의 실제 시간대를 써서, 무엇을 언제 해 두면 좋을지 조언한다.
- 업종(${payload.industryLabel})의 실무 언어(${payload.focus.join(", ")})를 쓰되, 소규모 대표·개인에게 맞는 말로. 오늘 그 일이 있다고 단정하지 않는다.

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
  if (![copy.oneLiner, copy.judge, copy.reason, copy.action].every(butlerReady)) {
    return { copy: null, source: "rules" };
  }
  return { copy, source: "ai" };
}

export async function interpretCompatibility(
  person: PersonRecord,
  systems: SystemReading[],
  score: number,
  basis: "birth" | "month-day" | "name-only",
): Promise<{ note: string | null; source: "ai" | "rules" }> {
  if (!geminiEnabled()) return { note: null, source: "rules" };

  const prompt = `당신은 '비서무당'이다. 아래 계산된 궁합 자료만 근거로, 이 사람을 어떻게 대할지 조언을 쓴다.

${BUTLER_VOICE}
${CONDITIONAL_RULE}
- 위로·추측·없는 사실 금지. 한자 금지.
- 관계는 평가하지 않고, 곁에서 살피는 집사처럼 담백하게 말한다.

[자료]
상대: ${person.name} / ${person.org || "소속 미상"} ${person.title || ""} / 관계: ${person.relation}
메모: ${person.memo || "없음"}
생년월일: ${
  basis === "birth"
    ? person.birthDate
    : basis === "month-day"
      ? `${person.birthMonthDay} (월·일만 앎 — 연도 모름)`
      : "모름(이름·회사명 기반)"
}
점수: ${score}
체계: ${JSON.stringify(systems.map((s) => ({ label: s.label, datum: s.datum, stance: s.stance })))}

[작성]
- note: 3문장. 첫 문장은 관계의 결론, 둘째는 실제 근거(위 datum 중 하나), 셋째는 다음 미팅에서 해 두면 좋을 행동 하나.
- 없는 사건·감정을 지어내지 않는다.

JSON만 출력: {"note":""}`;

  const text = await callGemini(prompt);
  if (!text) return { note: null, source: "rules" };
  const obj = parseJsonObject(text);
  const note = obj ? str(obj.note) : "";
  return note && butlerReady(note) ? { note, source: "ai" } : { note: null, source: "rules" };
}
