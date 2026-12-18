/* 저장소 추상화 — 지금은 localStorage, 이후 Supabase로 갈아끼운다.
 *
 * 화면·엔진은 전부 FortuneRepository 인터페이스만 본다. Supabase로 옮길 때는
 * createSupabaseRepository() 구현만 채우고 getRepository("supabase")로 바꾸면 된다.
 */

import type { Compatibility, DailyFortune, PersonRecord, Profile } from "./types";

export interface FortuneRepository {
  getProfile(): Promise<Profile | null>;
  saveProfile(profile: Profile): Promise<void>;
  clearProfile(): Promise<void>;

  listPeople(): Promise<PersonRecord[]>;
  savePerson(person: PersonRecord): Promise<void>;
  deletePerson(id: string): Promise<void>;

  getSlots(): Promise<Record<string, boolean>>;
  setSlots(slots: Record<string, boolean>): Promise<void>;

  getCachedDaily(date: string, profileKey: string): Promise<DailyFortune | null>;
  setCachedDaily(date: string, profileKey: string, fortune: DailyFortune): Promise<void>;

  getCachedCompatibility(personId: string, profileKey: string): Promise<Compatibility | null>;
  setCachedCompatibility(compatibility: Compatibility, profileKey: string): Promise<void>;
}

const KEYS = {
  profile: "biseo-mudang.profile.v1",
  people: "biseo-mudang.people.v1",
  slots: "biseo-mudang.slots.v1",
  // v4: 판단 문구를 전면 개정했다 — 예전 캐시(딱딱한 지시문)는 버린다.
  daily: "biseo-mudang.cache.daily.v4",
  compatibility: "biseo-mudang.cache.compat.v3",
  legacyIndustry: "biseo-mudang.industry",
};

/** 문구 개정 전에 쌓인 캐시 — 새 키로 바꾸면서 한 번 지운다. */
const STALE_KEYS = ["biseo-mudang.cache.daily.v3", "biseo-mudang.cache.compat.v2"];

/** 궁합 캐시는 이만큼만 남긴다(인물을 지워도 캐시가 계속 쌓이던 문제). */
const COMPAT_CACHE_LIMIT = 50;

/** 저장 공간이 모자랄 때 — 화면이 "저장 공간이 부족해요"로 안내한다. */
export class StorageFullError extends Error {
  constructor(message = "저장 공간이 부족합니다.") {
    super(message);
    this.name = "StorageFullError";
  }
}

function dropStaleCaches() {
  if (!canUseStorage()) return;
  for (const key of STALE_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // 저장소를 못 쓰는 브라우저는 그냥 넘어간다
    }
  }
  // 0.1 프로토타입 잔재 — 이제 읽지도 쓰지도 않으니 지운다.
  try {
    window.localStorage.removeItem(KEYS.legacyIndustry);
  } catch {
    // ignore
  }
}

function canUseStorage(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function readJson<T>(key: string, fallback: T): T {
  if (!canUseStorage()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  if (!canUseStorage()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    const quota =
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");
    if (quota) throw new StorageFullError();
    throw error;
  }
}

export class LocalRepository implements FortuneRepository {
  constructor() {
    dropStaleCaches();
  }

  async getProfile(): Promise<Profile | null> {
    const saved = readJson<Profile | null>(KEYS.profile, null);
    if (saved && saved.birthDate) return saved;
    return null;
  }

  async saveProfile(profile: Profile): Promise<void> {
    writeJson(KEYS.profile, profile);
  }

  async clearProfile(): Promise<void> {
    if (!canUseStorage()) return;
    window.localStorage.removeItem(KEYS.profile);
    window.localStorage.removeItem(KEYS.people);
    window.localStorage.removeItem(KEYS.slots);
    window.localStorage.removeItem(KEYS.daily);
    window.localStorage.removeItem(KEYS.compatibility);
  }

  async listPeople(): Promise<PersonRecord[]> {
    return readJson<PersonRecord[]>(KEYS.people, []);
  }

  async savePerson(person: PersonRecord): Promise<void> {
    const list = await this.listPeople();
    const next = list.some((p) => p.id === person.id)
      ? list.map((p) => (p.id === person.id ? person : p))
      : [person, ...list];
    writeJson(KEYS.people, next);
  }

  async deletePerson(id: string): Promise<void> {
    const list = await this.listPeople();
    writeJson(KEYS.people, list.filter((p) => p.id !== id));
  }

  async getSlots(): Promise<Record<string, boolean>> {
    return readJson<Record<string, boolean>>(KEYS.slots, {});
  }

  async setSlots(slots: Record<string, boolean>): Promise<void> {
    writeJson(KEYS.slots, slots);
  }

  async getCachedDaily(date: string, profileKey: string): Promise<DailyFortune | null> {
    const cache = readJson<Record<string, { profileKey: string; fortune: DailyFortune }>>(KEYS.daily, {});
    const hit = cache[date];
    if (hit && hit.profileKey === profileKey) return hit.fortune;
    return null;
  }

  async setCachedDaily(date: string, profileKey: string, fortune: DailyFortune): Promise<void> {
    const cache = readJson<Record<string, { profileKey: string; fortune: DailyFortune }>>(KEYS.daily, {});
    cache[date] = { profileKey, fortune };
    // 최근 30일만 남긴다
    const keys = Object.keys(cache).sort();
    while (keys.length > 30) {
      const oldest = keys.shift();
      if (oldest) delete cache[oldest];
    }
    writeJson(KEYS.daily, cache);
  }

  async getCachedCompatibility(personId: string, profileKey: string): Promise<Compatibility | null> {
    const cache = readJson<Record<string, { profileKey: string; item: Compatibility; at?: number }>>(
      KEYS.compatibility,
      {},
    );
    const hit = cache[personId];
    if (hit && hit.profileKey === profileKey) return hit.item;
    return null;
  }

  async setCachedCompatibility(compatibility: Compatibility, profileKey: string): Promise<void> {
    const cache = readJson<Record<string, { profileKey: string; item: Compatibility; at?: number }>>(
      KEYS.compatibility,
      {},
    );
    cache[compatibility.personId] = { profileKey, item: compatibility, at: Date.now() };
    // 오래된 것부터 버린다 — 인물을 지워도 캐시가 무한정 쌓이지 않게.
    const entries = Object.entries(cache);
    if (entries.length > COMPAT_CACHE_LIMIT) {
      entries
        .sort((a, b) => (a[1].at ?? 0) - (b[1].at ?? 0))
        .slice(0, entries.length - COMPAT_CACHE_LIMIT)
        .forEach(([id]) => delete cache[id]);
    }
    writeJson(KEYS.compatibility, cache);
  }
}

/** Supabase로 옮길 때 이 클래스만 채운다. 테이블: profiles, people, slots, fortunes */
export class SupabaseRepository implements FortuneRepository {
  private fail(): never {
    throw new Error("Supabase 저장소가 아직 연결되지 않았습니다. lib/repository.ts의 SupabaseRepository를 채우십시오.");
  }
  async getProfile() { return this.fail(); }
  async saveProfile() { this.fail(); }
  async clearProfile() { this.fail(); }
  async listPeople() { return this.fail(); }
  async savePerson() { this.fail(); }
  async deletePerson() { this.fail(); }
  async getSlots() { return this.fail(); }
  async setSlots() { this.fail(); }
  async getCachedDaily() { return this.fail(); }
  async setCachedDaily() { this.fail(); }
  async getCachedCompatibility() { return this.fail(); }
  async setCachedCompatibility() { this.fail(); }
}

let singleton: FortuneRepository | null = null;

export function getRepository(kind: "local" | "supabase" = "local"): FortuneRepository {
  if (singleton) return singleton;
  singleton = kind === "supabase" ? new SupabaseRepository() : new LocalRepository();
  return singleton;
}

export function profileSignature(profile: Profile): string {
  return `${profile.name}|${profile.birthDate}|${profile.birthTime ?? "unknown"}|${profile.industry}`;
}
