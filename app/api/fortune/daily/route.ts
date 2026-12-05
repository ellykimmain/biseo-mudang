import { NextResponse } from "next/server";
import { computeDailyContext, toDailyFortune, toEngineProfile } from "@/lib/engine";
import { interpretDaily } from "@/lib/ai";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { profile?: Profile; date?: string };
  try {
    body = (await request.json()) as { profile?: Profile; date?: string };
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

  const { copy, source } = await interpretDaily(ctx);
  return NextResponse.json(toDailyFortune(ctx, copy ?? undefined, source));
}
