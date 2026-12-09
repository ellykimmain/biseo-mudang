import { NextResponse } from "next/server";
import { existsSync } from "node:fs";
import path from "node:path";
import { readCardWithVision, visionEnabled } from "@/lib/server/vision";
import { parseBusinessCard, type ParsedCard } from "@/lib/ocr/parse-card";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MAX_BYTES = 8 * 1024 * 1024;

/* tesseract 워커는 한 번만 띄워 인스턴스 안에서 재사용한다.
 * 콜드 스타트가 아니면 두 번째 명함부터는 바로 읽는다. */
type TesseractWorker = {
  recognize: (image: Buffer) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<unknown>;
};

let workerPromise: Promise<TesseractWorker> | null = null;

/** 언어 데이터는 배포에 함께 들어간 `public/tessdata` 에서 읽는다(외부 CDN 의존 없음).
 *  파일이 없으면 tesseract 기본 CDN 으로 넘긴다.
 */
function langPath(): string | undefined {
  const dir = process.env.TESSDATA_DIR || path.join(process.cwd(), "public", "tessdata");
  return existsSync(path.join(dir, "kor.traineddata.gz")) ? dir : undefined;
}

async function getWorker(): Promise<TesseractWorker> {
  if (workerPromise) return workerPromise;
  workerPromise = (async () => {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker(["kor", "eng"], 1, {
      langPath: langPath(),
      cachePath: "/tmp",
      gzip: true,
      logger: () => {},
    });
    return worker as unknown as TesseractWorker;
  })();
  try {
    return await workerPromise;
  } catch (error) {
    workerPromise = null;
    throw error;
  }
}

async function readTextWithOcr(buffer: Buffer): Promise<string> {
  const worker = await getWorker();
  const { data } = await worker.recognize(buffer);
  return data.text ?? "";
}

function splitDataUrl(image: string): { buffer: Buffer; mimeType: string } | null {
  const match = /^data:(image\/[A-Za-z0-9.+-]+);base64,([\s\S]+)$/.exec(image.trim());
  if (!match) return null;
  try {
    return { buffer: Buffer.from(match[2], "base64"), mimeType: match[1] };
  } catch {
    return null;
  }
}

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

  // 1) Gemini 키가 있으면 Vision 으로 먼저 읽는다.
  if (visionEnabled()) {
    const vision = await readCardWithVision(
      decoded.buffer.toString("base64"),
      decoded.mimeType,
    ).catch(() => null);
    if (vision?.rawText) {
      return NextResponse.json({ ok: true, method: "gemini", card: vision });
    }
  }

  // 2) 키가 없거나 실패하면 무료 OCR(tesseract kor+eng)로 읽는다.
  try {
    const text = await readTextWithOcr(decoded.buffer);
    const card: ParsedCard = parseBusinessCard(text);
    if (!card.rawText) {
      return NextResponse.json(
        { ok: false, error: "명함 글자를 찾지 못했습니다. 밝은 곳에서 다시 찍어 주시겠어요?" },
        { status: 422 },
      );
    }
    return NextResponse.json({ ok: true, method: "ocr", card });
  } catch {
    return NextResponse.json(
      { ok: false, error: "명함을 읽는 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주시겠어요?" },
      { status: 502 },
    );
  }
}
