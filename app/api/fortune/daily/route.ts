import { NextResponse } from "next/server";
import { computeDailyContext, toDailyFortune, toEngineProfile } from "@/lib/server/engine";
import { interpretDaily } from "@/lib/server/ai";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

/** 오늘의 판단 — 4체계 계산은 이 서버 안에서만 돌고, 화면에는 결과만 내려간다. */
export async function POST(request: Request) {
  let body: { profile?: Profile; date?: string; interpret?: boolean };
  try {
    body = (await request.json()) as { profile?: Profile; date?: string; interpret?: boolean };
  } catch {
    return NextResponse.json({ error: "요청 본문을 읽지 못했습니다." }, { status: 400 });
  }

  const profile = body.profile;
  const date = body.date;

  if (!profile?.birthDate || !date) {
    return NextResponse.json({ error: "profile.birthDate 와 date 가 필요합니다." }, { status: 400 });
  }

  const ctx = computeDailyContext(toEngineProfile(profile), date);
  if (!ctx) {
    return NextResponse.json({ error: "날짜 형식을 한 번 확인해 주시면 좋겠습니다." }, { status: 400 });
  }

  // 해석 문장 다듬기(AI)는 요청이 원할 때만 — 달력 미리보기는 규칙 문장으로 바로 답한다.
  const { copy, source } = body.interpret === false ? { copy: null, source: "rules" as const } : await interpretDaily(ctx);
  return NextResponse.json(toDailyFortune(ctx, copy ?? undefined, source));
}
