import { NextResponse } from "next/server";
import { computeKiri, parseKiriInput } from "@/lib/server/kiri";
import { refineKiri } from "@/lib/server/kiri-ai";

export const dynamic = "force-dynamic";

/** キリ｜四柱とタロット — 命式・2027年の流れ・今月のタロット1枚をサーバーで確定計算する。 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "リクエストを読み取れませんでした。" }, { status: 400 });
  }

  const parsed = parseKiriInput(body);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  const result = computeKiri(parsed.value);
  const refined = await refineKiri(result, parsed.value);
  return NextResponse.json(refined);
}
