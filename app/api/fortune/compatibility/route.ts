import { NextResponse } from "next/server";
import { computeCompatibility, toEngineProfile } from "@/lib/server/engine";
import { interpretCompatibility } from "@/lib/server/ai";
import type { PersonRecord, Profile } from "@/lib/types";
import { todayKey } from "@/lib/date";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: { profile?: Profile; person?: PersonRecord; date?: string; interpret?: boolean };
  try {
    body = (await request.json()) as { profile?: Profile; person?: PersonRecord; date?: string; interpret?: boolean };
  } catch {
    return NextResponse.json({ error: "요청 본문을 읽지 못했습니다." }, { status: 400 });
  }

  const { profile, person } = body;
  if (!profile?.birthDate || !person?.name) {
    return NextResponse.json({ error: "profile 과 person.name 이 필요합니다." }, { status: 400 });
  }

  const result = computeCompatibility(toEngineProfile(profile), person, body.date || todayKey());

  // 명함첩 목록의 오늘 점수처럼 문장이 필요 없을 때는 AI 해석을 건너뛴다.
  if (body.interpret === false) {
    return NextResponse.json(result);
  }

  const { note, source } = await interpretCompatibility(person, result.systems, result.score, result.basis);

  return NextResponse.json({
    ...result,
    note: note ?? result.note,
    source,
  });
}
