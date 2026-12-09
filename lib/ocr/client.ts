/* 브라우저에서 명함 글자를 읽는다 — 키 없이도 동작하는 무료 경로.
 *
 * tesseract.js 는 처음 쓸 때만 내려받고(워커·코어·한국어+영어 데이터), 이후에는 재사용한다.
 * 서버 함수에서 돌리면 콜드 스타트·메모리 때문에 느리거나 끊겨서, 실제 연산은 기기에서 한다.
 */

import { parseBusinessCard, type ParsedCard } from "./parse-card";

type Progress = (status: string, ratio: number) => void;

interface BrowserWorker {
  recognize: (image: string) => Promise<{ data: { text: string } }>;
}

let workerPromise: Promise<BrowserWorker> | null = null;

async function getWorker(onProgress?: Progress): Promise<BrowserWorker> {
  if (workerPromise) return workerPromise;

  workerPromise = (async () => {
    const { createWorker } = await import("tesseract.js");
    const worker = await createWorker(["kor", "eng"], 1, {
      // 언어 데이터는 같은 사이트의 정적 파일(public/tessdata)에서 받는다.
      langPath: `${window.location.origin}/tessdata`,
      gzip: true,
      logger: (message: { status?: string; progress?: number }) => {
        if (!onProgress || !message?.status) return;
        const ratio = typeof message.progress === "number" ? message.progress : 0;
        if (message.status === "recognizing text") onProgress("글자를 읽는 중", ratio);
        else if (message.status.includes("loading language") || message.status.includes("initializing")) {
          onProgress("읽을 준비 중", ratio * 0.4);
        }
      },
    });
    return worker as unknown as BrowserWorker;
  })();

  try {
    return await workerPromise;
  } catch (error) {
    workerPromise = null;
    throw error;
  }
}

export async function readCardInBrowser(image: string, onProgress?: Progress): Promise<ParsedCard> {
  const worker = await getWorker(onProgress);
  const { data } = await worker.recognize(image);
  return parseBusinessCard(data.text ?? "");
}
