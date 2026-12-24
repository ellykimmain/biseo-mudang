/* キリ｜四柱とタロット — AI による解釈の補強（任意）。
 *
 * GEMINI_API_KEY / OPENAI_API_KEY があるときだけ、計算済みの命式・大運・タロットを
 * 日本語の短文に言い直す。キーが無い・失敗・禁止語が混じる場合は、ルール文をそのまま返す。
 * 計算値（柱・五行・カード）は絶対に書き換えない。
 */

import "server-only";

import { KIRI_SITE_URL } from "./kiri";
import type { KiriInput, KiriResult } from "../kiri-types";

const BANNED = /韓国|最強|99%|100%|秘書|保証|必ず当|絶対に当|#/;
const KANA = /[\u3040-\u30ff]/;

function hasKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY);
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promise, new Promise<null>((resolve) => setTimeout(() => resolve(null), ms))]);
}

async function callGemini(prompt: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await withTimeout(
      fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.8, maxOutputTokens: 700, responseMimeType: "application/json" },
        }),
        signal: controller.signal,
      }),
      5500,
    );
    if (!res || !res.ok) return null;
    const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    return data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function callOpenAi(prompt: string): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (!key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const res = await withTimeout(
      fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          temperature: 0.8,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: "あなたは日本語で短く冷たく言い切る占い師。JSONだけを返す。" },
            { role: "user", content: prompt },
          ],
        }),
        signal: controller.signal,
      }),
      5500,
    );
    if (!res || !res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    return data.choices?.[0]?.message?.content ?? null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function parseJson(text: string | null): Record<string, unknown> | null {
  if (!text) return null;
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

function good(value: unknown, min: number, max: number): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim().replace(/[「」"]/g, "");
  if (t.length < min || t.length > max) return null;
  if (!KANA.test(t) || BANNED.test(t)) return null;
  return t;
}

function buildPrompt(result: KiriResult, input: KiriInput): string {
  const data = {
    concern: result.heading.concernLabel,
    pillars: result.pillars.map((c) => ({
      label: c.label,
      stem: c.stem,
      branch: c.branch,
      stemElement: c.stemElement,
      branchElement: c.branchElement,
      unknown: c.unknown,
    })),
    dayMaster: result.dayMaster.label,
    elements: result.elements.map((e) => `${e.key}:${e.count}`).join(" "),
    elementNote: result.elementNote.summary,
    flow2027: { year: result.flow.yearKanji, tenGod: result.flow.tenGod, state: result.flow.stateLabel, body: result.flow.body },
    daYun: result.daYun?.text ?? null,
    tarot: { name: result.tarot.name, position: result.tarot.positionLabel, keyword: result.tarot.keyword, reading: result.tarot.reading },
    draft: {
      oneLinerMain: result.card.main.replace(/\n/g, ""),
      oneLinerSub: result.card.sub.replace(/\n/g, ""),
      temperament: result.temperament,
      flowBody: result.flow.body,
      concernAdvice: result.flow.concernAdvice,
      tarotReading: result.tarot.reading,
      tarotAction: result.tarot.action,
    },
  };
  return `あなたは日本語で占う「キリ」。四柱推命の命式とタロット1枚から、冷たく直球で短く言い切る。
上の計算データだけを根拠に、下書き(draft)を同じ意味のまま、より刺さる日本語に整え直す。

守ること:
- 計算データにない事実・数字・固有名詞を作らない。
- 褒めて慰めない。断定で短く。ただし暴言・差別・健康や法律の断定は禁止。
- 「韓国」「最強」「99%」「秘書」「保証」「必ず当たる」などの表現とハッシュタグは使わない。
- 計算結果の柱・五行・カード・大運は変えない。

出力JSONのみ:
{"oneLinerMain":"(12〜22字・句点で終わる・引用符なし・一番刺さる主文)","oneLinerSub":"(18〜34字・句点で終わる・主文の続きになる添え一行)","temperament":"(気質 2文以内)","flowBody":"(2027年の流れ 2〜3文)","concernAdvice":"(悩みへの助言 1〜2文)","tarotReading":"(カードの読み 1〜2文)","tarotAction":"(今月の一手 1文・具体的な行動)"}

[データ]
${JSON.stringify(data)}`;
}

export async function refineKiri(result: KiriResult, input: KiriInput): Promise<KiriResult> {
  if (!hasKey()) return result;

  const prompt = buildPrompt(result, input);
  const text = (await callGemini(prompt)) ?? (await callOpenAi(prompt));
  const obj = parseJson(text);
  if (!obj) return result;

  const main = good(obj.oneLinerMain, 6, 30);
  const sub = good(obj.oneLinerSub, 6, 48);
  const temperament = good(obj.temperament, 12, 160);
  const flowBody = good(obj.flowBody, 12, 200);
  const concernAdvice = good(obj.concernAdvice, 8, 140);
  const tarotReading = good(obj.tarotReading, 6, 120);
  const tarotAction = good(obj.tarotAction, 6, 90);

  if (!main && !sub && !temperament && !flowBody && !concernAdvice && !tarotReading && !tarotAction) return result;

  const nextCard = {
    ...result.card,
    main: main ?? result.card.main,
    sub: sub ?? result.card.sub,
  };
  const next: KiriResult = {
    ...result,
    card: nextCard,
    oneLiner: `${nextCard.main}${nextCard.sub}`.replace(/\n/g, ""),
    temperament: temperament ?? result.temperament,
    flow: {
      ...result.flow,
      body: flowBody ?? result.flow.body,
      concernAdvice: concernAdvice ?? result.flow.concernAdvice,
    },
    tarot: {
      ...result.tarot,
      reading: tarotReading ?? result.tarot.reading,
      action: tarotAction ?? result.tarot.action,
    },
    source: "ai",
  };
  next.shareText = `「${next.oneLiner}」\n${KIRI_SITE_URL}`;
  return next;
}
