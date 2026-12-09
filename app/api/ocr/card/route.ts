import { NextResponse } from "next/server";
import { readCardWithVision, visionEnabled } from "@/lib/server/vision";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_BYTES = 8 * 1024 * 1024;

function splitDataUrl(image: string): { buffer: Buffer; mimeType: string } | null {
  const match = /^data:(image\/[A-Za-z0-9.+-]+);base64,([\s\S]+)$/.exec(image.trim());
  if (!match) return null;
  try {
    return { buffer: Buffer.from(match[2], "base64"), mimeType: match[1] };
  } catch {
    return null;
  }
}

/* 명함 사진 → 글자. GEMINI_API_KEY 가 있으면 Vision 으로 읽고,
 * 없으면 `reason:"no_key"` 로 알려 화면이 브라우저 OCR(lib/ocr/client.ts)로 넘어가게 한다.
 */
export async function POST(request: Request) {
  let body: { image?: string } | null = null;
  try {
    body = (await request.json()) as { image?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "요청을 읽지 못했습니다." }, { status: 400 });
  }

  if (!body?.image) {
    return NextResponse.json({ ok: false, error: "명함 사진이 없습니다." }, { status: 400 });
  }

  const decoded = splitDataUrl(body.image);
  if (!decoded) {
    return NextResponse.json({ ok: false, error: "사진 형식을 알아보지 못했습니다." }, { status: 400 });
  }
  if (decoded.buffer.byteLength > MAX_BYTES) {
    return NextResponse.json(
      { ok: false, error: "사진이 너무 큽니다. 조금 작게 찍어 다시 올려 주시겠어요?" },
      { status: 413 },
    );
  }

  if (!visionEnabled()) {
    // 키가 없으면 기기에서 읽는다 — 비용도, 서버 대기도 없다.
    return NextResponse.json({ ok: false, reason: "no_key" });
  }

  const card = await readCardWithVision(decoded.buffer.toString("base64"), decoded.mimeType).catch(() => null);
  if (!card?.rawText) {
    return NextResponse.json({ ok: false, reason: "vision_failed" });
  }
  return NextResponse.json({ ok: true, method: "gemini", card });
}
