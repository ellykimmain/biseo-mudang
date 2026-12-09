/* Gemini Vision — 명함 사진에서 글자를 뽑는 선택 경로.
 *
 * GEMINI_API_KEY 가 있을 때만 쓰고, 없거나 실패하면 호출한 쪽이 tesseract OCR 로 넘어간다.
 * 사진에 없는 값은 절대 지어내지 말도록 프롬프트에서 못 박는다.
 */

import "server-only";

import { parseBusinessCard, type ParsedCard } from "../ocr/parse-card";

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const FALLBACK_MODELS = [DEFAULT_MODEL, "gemini-2.5-flash"];

export function visionEnabled(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/** 사진에서 글자만 뽑아 온다. 실패하면 null. */
export async function readCardTextWithVision(base64: string, mimeType: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;

  const prompt = `이 사진은 명함이다. 사진에 보이는 글자만 그대로 옮겨 적어라.
- 줄바꿈은 사진에 보이는 대로 유지한다.
- 없는 글자나 추측한 값은 쓰지 않는다.
- 설명·인사말 없이 옮긴 글자만 출력한다.`;

  for (const model of Array.from(new Set(FALLBACK_MODELS))) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: base64 } }],
              },
            ],
            generationConfig: { temperature: 0.1, maxOutputTokens: 600 },
          }),
          signal: controller.signal,
        },
      );
      if (!res.ok) continue;
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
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

export async function readCardWithVision(base64: string, mimeType: string): Promise<ParsedCard | null> {
  const text = await readCardTextWithVision(base64, mimeType);
  if (!text) return null;
  return parseBusinessCard(text);
}
