import { NextResponse } from "next/server";
import { computeMonth, toEngineProfile } from "@/lib/server/engine";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { profile?: Profile; year?: number; month?: number };
  try {
    body = (await request.json()) as { profile?: Profile; year?: number; month?: number };
  } catch {
    return NextResponse.json({ error: "요청 본문을 읽지 못했습니다." }, { status: 400 });
  }

  const { profile, year, month } = body;
  if (!profile?.birthDate || !year || !month) {
    return NextResponse.json({ error: "profile, year, month 가 필요합니다." }, { status: 400 });
  }
  if (month < 1 || month > 12) {
    return NextResponse.json({ error: "month 는 1~12 입니다." }, { status: 400 });
  }

  const result = computeMonth(toEngineProfile(profile), year, month);
  if (!result) {
    return NextResponse.json({ error: "계산할 수 없는 생년월일입니다." }, { status: 400 });
  }
  return NextResponse.json(result);
}
