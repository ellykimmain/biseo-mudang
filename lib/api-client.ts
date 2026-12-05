"use client";

import { computeCompatibility, computeDaily, computeMonth, toEngineProfile } from "./engine";
import type { CalendarMonth, Compatibility, DailyFortune, PersonRecord, Profile } from "./types";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`요청 실패 (${res.status})`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

/** 서버 API가 있으면 AI 해석까지, 실패하면 같은 엔진으로 브라우저에서 즉시 계산한다. */
export async function requestDaily(profile: Profile, date: string, useAi = true): Promise<DailyFortune> {
  if (!useAi) {
    const local = computeDaily(toEngineProfile(profile), date);
    if (!local) throw new Error("생년월일을 한 번 확인해 주시겠습니까?");
    return local;
  }
  try {
    return await postJson<DailyFortune>("/api/fortune/daily", { profile, date });
  } catch {
    const local = computeDaily(toEngineProfile(profile), date);
    if (!local) throw new Error("생년월일을 한 번 확인해 주시겠습니까?");
    return local;
  }
}

export async function requestMonth(profile: Profile, year: number, month: number): Promise<CalendarMonth> {
  try {
    return await postJson<CalendarMonth>("/api/fortune/calendar", { profile, year, month });
  } catch {
    const local = computeMonth(toEngineProfile(profile), year, month);
    if (!local) throw new Error("생년월일을 한 번 확인해 주시겠습니까?");
    return local;
  }
}

export async function requestCompatibility(
  profile: Profile,
  person: PersonRecord,
  date: string,
): Promise<Compatibility> {
  try {
    return await postJson<Compatibility>("/api/fortune/compatibility", { profile, person, date });
  } catch {
    return computeCompatibility(toEngineProfile(profile), person, date);
  }
}
