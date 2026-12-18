"use client";

/* 로그인 없이 쓰는 앱의 마지막 안전장치 — 내 데이터 백업 · 복원.
 *
 * 두 가지 길을 둔다.
 *  1) JSON 파일 내보내기/가져오기  — 사람이 보관하거나 카톡으로 자기에게 보낼 수 있다.
 *  2) 복구 코드(BM1:…) — 명함 사진만 빼고 gzip+base64url로 접은 짧은 문자열.
 * iOS 홈 화면 웹앱은 Safari와 저장소가 분리되므로, 설치 전에 코드를 옮기는 용도로도 쓴다.
 */

import type { PersonRecord, Profile } from "./types";
import { parseDateKey } from "./date";
import { getRepository } from "./repository";

export const BACKUP_SCHEMA = 1;

export interface BackupFile {
  schema: number;
  app: "biseo-mudang";
  exportedAt: string;
  profile: Profile | null;
  people: PersonRecord[];
  slots: Record<string, boolean>;
}

export interface BackupSummary {
  hasProfile: boolean;
  people: number;
  slots: number;
  withCards: number;
  exportedAt: string;
}

const PERSON_KEYS: (keyof PersonRecord)[] = [
  "id",
  "name",
  "org",
  "title",
  "relation",
  "memo",
  "birthDate",
  "birthMonthDay",
  "birthTime",
  "birthPrecision",
  "phone",
  "email",
  "address",
  "cardImage",
  "nextMeeting",
  "createdAt",
  "history",
];

export async function collectBackup(includeCards = true): Promise<BackupFile> {
  const repo = getRepository();
  const [profile, people, slots] = await Promise.all([repo.getProfile(), repo.listPeople(), repo.getSlots()]);
  return {
    schema: BACKUP_SCHEMA,
    app: "biseo-mudang",
    exportedAt: new Date().toISOString(),
    profile,
    people: includeCards ? people : people.map((p) => ({ ...p, cardImage: null })),
    slots,
  };
}

export function backupToJson(backup: BackupFile): string {
  return JSON.stringify(backup, null, 2);
}

export function summarize(backup: BackupFile): BackupSummary {
  return {
    hasProfile: Boolean(backup.profile),
    people: backup.people.length,
    slots: Object.values(backup.slots).filter(Boolean).length,
    withCards: backup.people.filter((p) => Boolean(p.cardImage)).length,
    exportedAt: backup.exportedAt,
  };
}

export function summaryLine(summary: BackupSummary): string {
  const parts: string[] = [];
  parts.push(summary.hasProfile ? "명식 1" : "명식 없음");
  parts.push(`인물 ${summary.people}명`);
  if (summary.slots > 0) parts.push(`택일 후보 ${summary.slots}개`);
  if (summary.withCards > 0) parts.push(`명함 사진 ${summary.withCards}장`);
  return parts.join(" · ");
}

/* ── base64url ─────────────────────────────────── */

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(text: string): Uint8Array {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (text.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function gzip(text: string): Promise<Uint8Array | null> {
  if (typeof CompressionStream === "undefined") return null;
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
}

async function gunzip(bytes: Uint8Array): Promise<string | null> {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
    return await new Response(stream).text();
  } catch {
    return null;
  }
}

/** 복구 코드 — BM1:z<base64url(gzip)> (압축을 못 하는 브라우저는 BM1:u<base64url>) */
export async function encodeRecoveryCode(backup: BackupFile): Promise<string> {
  const json = JSON.stringify({ ...backup, people: backup.people.map((p) => ({ ...p, cardImage: null })) });
  const packed = await gzip(json);
  if (packed) return `BM1:z${toBase64Url(packed)}`;
  return `BM1:u${toBase64Url(new TextEncoder().encode(json))}`;
}

export async function decodeRecoveryCode(raw: string): Promise<BackupFile> {
  const code = raw.replace(/\s+/g, "");
  if (!code.startsWith("BM1:")) throw new Error("복구 코드는 BM1: 로 시작합니다. 처음부터 다시 복사해 주세요.");
  const body = code.slice(4);
  const flag = body.slice(0, 1);
  const payload = body.slice(1);

  let json: string | null = null;
  if (flag === "z") {
    json = await gunzip(fromBase64Url(payload));
    if (json === null) throw new Error("이 브라우저에서는 압축된 복구 코드를 풀 수 없습니다. JSON 파일로 옮겨 주세요.");
  } else if (flag === "u") {
    json = new TextDecoder().decode(fromBase64Url(payload));
  } else {
    throw new Error("복구 코드 형식이 조금 다릅니다. 다시 복사해 주세요.");
  }
  return normalizeBackup(JSON.parse(json));
}

/* ── 가져오기 ──────────────────────────────────── */

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizeProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const birthDate = asString(p.birthDate);
  if (!parseDateKey(birthDate)) return null;
  const industry = asString(p.industry);
  return {
    name: asString(p.name).slice(0, 40),
    birthDate,
    birthTime: typeof p.birthTime === "string" ? p.birthTime : null,
    industry: (["ceo", "owner", "doctor", "freelancer", "office"].includes(industry) ? industry : "office") as Profile["industry"],
    birthCity: typeof p.birthCity === "string" ? p.birthCity : "서울",
    createdAt: asString(p.createdAt) || new Date().toISOString(),
  };
}

function normalizePerson(raw: unknown): PersonRecord | null {
  if (!raw || typeof raw !== "object") return null;
  const source = raw as Record<string, unknown>;
  if (!asString(source.id) || !asString(source.name)) return null;
  const person: Record<string, unknown> = {};
  for (const key of PERSON_KEYS) {
    if (source[key] !== undefined) person[key] = source[key];
  }
  person.id = asString(source.id);
  person.name = asString(source.name);
  person.createdAt = asString(source.createdAt) || new Date().toISOString();
  return person as unknown as PersonRecord;
}

export function normalizeBackup(raw: unknown): BackupFile {
  if (!raw || typeof raw !== "object") throw new Error("백업 파일을 읽지 못했습니다.");
  const data = raw as Record<string, unknown>;
  if (data.schema !== undefined && Number(data.schema) > BACKUP_SCHEMA) {
    throw new Error("더 새로운 버전의 백업입니다. 앱을 최신으로 올린 뒤 다시 시도해 주세요.");
  }
  const people = Array.isArray(data.people)
    ? data.people.map(normalizePerson).filter((p): p is PersonRecord => Boolean(p))
    : [];
  const slotsRaw = data.slots && typeof data.slots === "object" ? (data.slots as Record<string, unknown>) : {};
  const slots: Record<string, boolean> = {};
  for (const [key, value] of Object.entries(slotsRaw)) if (value) slots[key] = true;

  return {
    schema: BACKUP_SCHEMA,
    app: "biseo-mudang",
    exportedAt: asString(data.exportedAt) || new Date().toISOString(),
    profile: normalizeProfile(data.profile),
    people,
    slots,
  };
}

export type ImportMode = "replace" | "merge";

export async function applyBackup(
  backup: BackupFile,
  mode: ImportMode,
): Promise<{ profile: boolean; people: number; slots: number }> {
  const repo = getRepository();
  if (mode === "replace") await repo.clearProfile();

  if (backup.profile) await repo.saveProfile(backup.profile);

  const existing = mode === "merge" ? await repo.listPeople() : [];
  const merged = new Map(existing.map((p) => [p.id, p]));
  for (const person of backup.people) {
    const current = merged.get(person.id);
    if (!current) {
      merged.set(person.id, person);
      continue;
    }
    // 같은 id면 더 최근에 만든 쪽을 남긴다.
    const currentAt = Date.parse(current.createdAt);
    const nextAt = Date.parse(person.createdAt);
    if (Number.isFinite(nextAt) && (!Number.isFinite(currentAt) || nextAt >= currentAt)) {
      merged.set(person.id, person);
    }
  }
  for (const person of merged.values()) await repo.savePerson(person);

  const slots = mode === "merge" ? { ...(await repo.getSlots()), ...backup.slots } : backup.slots;
  await repo.setSlots(slots);

  return { profile: Boolean(backup.profile), people: merged.size, slots: Object.keys(slots).length };
}

/* ── 파일 내려받기 / iOS 공유 ───────────────────── */

export function backupFileName(): string {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  return `biseo-mudang-backup-${stamp}.json`;
}

/** iOS 홈 화면 웹앱은 <a download>가 막히는 경우가 있어 공유 시트를 먼저 시도한다. */
export async function saveBackupFile(backup: BackupFile): Promise<"shared" | "downloaded"> {
  const text = backupToJson(backup);
  const name = backupFileName();
  try {
    const file = new File([text], name, { type: "application/json" });
    const nav = navigator as Navigator & { canShare?: (data?: ShareData) => boolean };
    if (typeof nav.share === "function" && nav.canShare?.({ files: [file] })) {
      await nav.share({ files: [file], title: "비서무당 백업" });
      return "shared";
    }
  } catch {
    // 공유를 취소했거나 막혀 있으면 내려받기로 넘어간다
  }
  const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

export async function readBackupFile(file: File): Promise<BackupFile> {
  const text = await file.text();
  try {
    return normalizeBackup(JSON.parse(text));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("JSON 파일이 아닌 것 같습니다. 백업 파일을 다시 골라 주세요.");
    throw error;
  }
}
