"use client";

/* 서버 API 클라이언트 — 브라우저는 계산하지 않는다.
 *
 * 사주·베딕·수비학·타로 계산과 해석 문구는 모두 서버(`app/api/fortune/*`)에서만 돌고,
 * 화면은 결과 JSON만 받아 그린다. 그래서 클라이언트 번들에는 계산식도 문구 원문도 없다.
 */

import type { CalendarMonth, Compatibility, DailyFortune, PersonRecord, Profile } from "./types";

const TIMEOUT_MS = 15000;

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!res.ok) {
      let message = `요청을 처리하지 못했습니다 (${res.status})`;
      try {
        const data = (await res.json()) as { error?: string };
        if (data?.error) message = data.error;
      } catch {
        // 본문이 JSON이 아니면 기본 문구를 쓴다
      }
      throw new ApiError(message, res.status);
    }
    return (await res.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError("응답이 조금 늦습니다. 잠시 뒤 다시 확인해 주시겠습니까?", 408);
    }
    throw new ApiError("연결이 잠시 끊긴 듯합니다. 다시 한 번 확인해 주시겠습니까?", 0);
  } finally {
    clearTimeout(timer);
  }
}

/** 오늘(또는 특정 날짜)의 판단 — interpret:false 면 AI 문장 없이 계산 문장만 받는다. */
export async function requestDaily(
  profile: Profile,
  date: string,
  options: { interpret?: boolean } = {},
): Promise<DailyFortune> {
  return postJson<DailyFortune>("/api/fortune/daily", {
    profile,
    date,
    interpret: options.interpret !== false,
  });
}

/** 한 달 3색 달력 */
export async function requestMonth(profile: Profile, year: number, month: number): Promise<CalendarMonth> {
  return postJson<CalendarMonth>("/api/fortune/calendar", { profile, year, month });
}

/** 인물 궁합 — 생년월일이 없으면 이름·회사명 기반으로 서버가 계산한다. */
export async function requestCompatibility(
  profile: Profile,
  person: PersonRecord,
  date: string,
): Promise<Compatibility> {
  return postJson<Compatibility>("/api/fortune/compatibility", { profile, person, date });
}
