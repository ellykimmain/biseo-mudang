"use client";

import { useEffect, useRef, useState } from "react";
import type { BirthPrecision, Compatibility, PersonRecord, Profile, Relation } from "@/lib/types";
import { birthPrecisionOf } from "@/lib/types";
import { requestCardOcr, requestCompatibility } from "@/lib/api-client";
import { readCardInBrowser } from "@/lib/ocr/client";
import { profileSignature } from "@/lib/repository";
import { todayKey } from "@/lib/date";
import { STATUS_HEX } from "@/lib/status";
import { Card, Footnote, Icon, Label, Modal, Pill, Sheet, Toggle } from "@/components/ui";
import { trackEvent } from "@/lib/gtag";

const RELATIONS: Relation[] = ["거래처", "직원", "동료", "상사", "투자자"];

const TONE_COLOR: Record<"a" | "b" | "c", string> = { a: "#00704A", b: "#9A6B00", c: "#D14343" };

/** 목록에서 다시 계산하지 않도록 같은 날·같은 사람의 점수를 담아 둔다(이 세션 한정). */
const scoreCache = new Map<string, { score: number; tone: "a" | "b" | "c" }>();

function scoreKey(profile: Profile, person: PersonRecord, date: string): string {
  return [
    person.id,
    person.name,
    person.org,
    person.birthDate ?? "",
    person.birthMonthDay ?? "",
    person.birthTime ?? "",
    profileSignature(profile),
    date,
  ].join("|");
}

/** 생일을 어디까지 아는지에 따른 한 줄 표기 */
function birthLabel(person: PersonRecord): string {
  const precision = birthPrecisionOf(person);
  if (precision === "full" && person.birthDate) {
    const [y, m, d] = person.birthDate.split("-");
    return `${y}. ${Number(m)}. ${Number(d)}${person.birthTime ? ` ${person.birthTime}` : ""}`;
  }
  if (precision === "month-day" && person.birthMonthDay) {
    const [m, d] = person.birthMonthDay.split("-");
    return `${Number(m)}월 ${Number(d)}일생 (연도 모름)`;
  }
  return "생일 미상";
}

export function PeopleTab({
  profile,
  people,
  onAdd,
  onRemove,
}: {
  profile: Profile;
  people: PersonRecord[];
  onAdd: (person: PersonRecord) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [filter, setFilter] = useState<"전체" | Relation>("전체");
  const [compat, setCompat] = useState<Compatibility | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [scores, setScores] = useState<Record<string, { score: number; tone: "a" | "b" | "c" }>>({});

  const person = people.find((p) => p.id === selectedId) ?? null;
  const shown = filter === "전체" ? people : people.filter((p) => p.relation === filter);
  const today = todayKey();

  /* 목록의 '오늘 궁합 점수' — 문장 없이 계산값만 받아 온다(하나씩 순서대로). */
  useEffect(() => {
    let alive = true;
    const pending = people.filter((p) => !scoreCache.has(scoreKey(profile, p, today)));
    if (!pending.length) return;

    (async () => {
      for (const item of pending) {
        const key = scoreKey(profile, item, today);
        try {
          const result = await requestCompatibility(profile, item, today, { interpret: false });
          scoreCache.set(key, { score: result.score, tone: result.tone });
          if (alive) setScores((prev) => ({ ...prev, [item.id]: { score: result.score, tone: result.tone } }));
        } catch {
          // 한 명이 실패해도 목록은 그대로 보여 준다
        }
      }
    })();

    return () => {
      alive = false;
    };
  }, [people, profile, today]);

  /* 상세 화면 궁합 */
  useEffect(() => {
    if (!person) {
      setCompat(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setCompat(null);
    setError(null);
    trackEvent("compatibility_check", {
      relation: person.relation,
      birth_precision: birthPrecisionOf(person),
    });
    requestCompatibility(profile, person, todayKey())
      .then((data) => {
        if (alive) setCompat(data);
      })
      .catch((e: Error) => {
        if (alive) setError(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [profile, person]);

  if (person) {
    const tone = compat?.tone ?? "b";
    const color = TONE_COLOR[tone];
    const precision = birthPrecisionOf(person);

    return (
      <div className="animate-fade-in px-5 pb-28 pt-3">
        <div className="flex items-center justify-between">
          <button onClick={() => setSelectedId(null)} className="flex items-center gap-1 text-[13.5px] font-semibold text-muted">
            <Icon name="back" size={13} strokeWidth={2.2} />
            내 명함첩
          </button>
          <button onClick={() => setDeleteOpen(true)} className="text-[13px] font-medium text-faint">
            삭제
          </button>
        </div>

        <Card className="mt-3 px-6 pb-6 pt-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[24px] font-bold tracking-[-0.04em] text-ink">{person.name}</h2>
                <Pill tone="neutral" className="px-2.5 py-1.5 text-[11.5px]">
                  {person.relation}
                </Pill>
              </div>
              <p className="mt-1.5 truncate text-[13.5px] text-muted">
                {[person.org, person.title].filter(Boolean).join(" · ") || "소속 미입력"}
              </p>
              <p className="num mt-1 text-[12px] text-faint">{birthLabel(person)}</p>
            </div>

            {compat ? (
              <div className="flex shrink-0 flex-col items-end">
                <div className="flex items-end text-ink">
                  <span className="num text-[42px] font-bold leading-none tracking-[-0.05em]">{compat.score}</span>
                  <span className="mb-[3px] ml-1 text-[14px] font-bold">점</span>
                </div>
                <span
                  className="mt-1.5 inline-flex items-center rounded-full px-2 py-1 text-[11px] font-bold leading-none"
                  style={{ color, backgroundColor: `${color}14` }}
                >
                  {compat.grade} · {precision === "full" ? "4체계" : "3체계"}
                </span>
              </div>
            ) : (
              <div className="h-[54px] w-[76px] shrink-0 animate-pulse rounded-xl bg-[#EDEFF2]" />
            )}
          </div>

          {person.phone || person.email || person.address ? (
            <>
              <div className="mt-5 h-px w-full bg-line" />
              <div className="mt-4 space-y-2">
                {person.phone ? (
                  <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className="flex items-center justify-between gap-3 text-[13.5px]">
                    <span className="text-[12px] font-semibold text-faint">연락처</span>
                    <span className="num font-medium text-[#33373C]">{person.phone}</span>
                  </a>
                ) : null}
                {person.email ? (
                  <a href={`mailto:${person.email}`} className="flex items-center justify-between gap-3 text-[13.5px]">
                    <span className="shrink-0 text-[12px] font-semibold text-faint">이메일</span>
                    <span className="truncate font-medium text-[#33373C]">{person.email}</span>
                  </a>
                ) : null}
                {person.address ? (
                  <div className="flex items-start justify-between gap-3 text-[13.5px]">
                    <span className="shrink-0 text-[12px] font-semibold text-faint">주소</span>
                    <span className="text-right font-medium leading-[1.5] text-[#33373C]">{person.address}</span>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}

          <div className="mt-5 h-px w-full bg-line" />
          <div className="mt-4">
            <Label>미팅 타이밍</Label>
            <p className="mt-1.5 text-[14px] leading-[1.6] text-[#3D4147]">
              {loading ? "계산 중…" : error ?? compat?.timing ?? "생일을 넣으면 더 정확해집니다."}
            </p>
            <div className="mt-3 flex items-center justify-between rounded-[16px] bg-canvas px-4 py-3">
              <span className="text-[12.5px] font-semibold text-faint">다음 미팅</span>
              <span
                className={`num text-[13.5px] ${
                  compat?.nextMeetingLabel && compat.nextMeetingLabel !== "일정 없음"
                    ? "font-semibold text-ink"
                    : "font-medium text-faint"
                }`}
              >
                {compat?.nextMeetingLabel ?? person.nextMeeting ?? "미정"}
              </span>
            </div>
          </div>
        </Card>

        {person.cardImage ? (
          <Card className="mt-3 overflow-hidden px-3 py-3">
            <Label className="px-2">명함 사진</Label>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={person.cardImage}
              alt={`${person.name} 명함`}
              className="mt-2 w-full rounded-[16px] border border-line object-cover"
            />
          </Card>
        ) : null}

        {compat ? (
          <>
            <Card className="mt-3 px-6 py-5">
              <div className="flex items-baseline justify-between">
                <Label>
                  {precision === "full" ? "4체계 교차 검증" : precision === "month-day" ? "3체계 교차 검증 · 월·일 기준" : "3체계 교차 검증"}
                </Label>
              </div>
              <ul className="mt-3 space-y-3">
                {compat.systems.map((system, i) => (
                  <li key={`${system.label}-${i}`}>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-[6px] w-[6px] shrink-0 rounded-full"
                        style={{ backgroundColor: STATUS_HEX[system.stance] }}
                      />
                      <span className="text-[13.5px] font-semibold text-ink">{system.label}</span>
                    </div>
                    <p className="mt-1 pl-3.5 text-[13px] leading-[1.5] text-[#4C5056]">{system.line}</p>
                    <p className="num mt-0.5 pl-3.5 text-[11.5px] leading-relaxed text-faint">{system.datum}</p>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="mt-3 px-6 py-5">
              <p className="flex items-center gap-2 text-[13px] font-bold text-green">
                <span className="h-[6px] w-[6px] rounded-full bg-green" />
                통하는 접근
              </p>
              <ul className="mt-3 space-y-2">
                {compat.approach.map((line, i) => (
                  <li key={i} className="flex gap-2.5 text-[14px] leading-[1.55] text-[#33373C]">
                    <span className="mt-[8px] h-[4px] w-[4px] shrink-0 rounded-full bg-green/60" />
                    {line}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="mt-3 px-6 py-5">
              <p className="flex items-center gap-2 text-[13px] font-bold text-red">
                <span className="h-[6px] w-[6px] rounded-full bg-red" />
                조심할 마찰
              </p>
              <ul className="mt-3 space-y-2">
                {compat.friction.map((line, i) => (
                  <li key={i} className="flex gap-2.5 text-[14px] leading-[1.55] text-[#33373C]">
                    <span className="mt-[8px] h-[4px] w-[4px] shrink-0 rounded-full bg-red/60" />
                    {line}
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="mt-3 px-6 py-5">
              <Label>관계 노트</Label>
              <p className="mt-2 text-[14px] leading-[1.7] text-[#33373C]">{compat.note}</p>
            </Card>

            {person.memo ? (
              <Card className="mt-3 px-6 py-5">
                <Label>메모</Label>
                <p className="mt-2 whitespace-pre-wrap text-[13.5px] leading-[1.65] text-[#4C5056]">{person.memo}</p>
              </Card>
            ) : null}

            <Footnote
              text={
                precision === "full"
                  ? "사주·베딕·수비학·타로 네 체계로 계산했습니다. 판단은 참고 자료일 뿐입니다."
                  : precision === "month-day"
                    ? "연도를 몰라 사주 대신 태양궁·계절·생일 수비학·타로로 계산했습니다. 연도까지 넣으면 사주를 더합니다."
                    : "생일을 몰라 이름·회사명 획수와 관계 타로로 계산했습니다."
              }
            />
          </>
        ) : (
          <div className="mt-3 space-y-2.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-[92px] animate-pulse rounded-card bg-white/70" />
            ))}
          </div>
        )}

        <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title={`${person.name} 삭제`}>
          <p className="text-[14px] leading-relaxed text-muted">
            이 인물과 계산된 궁합 기록이 이 기기에서 지워집니다. 되돌릴 수 없습니다.
          </p>
          <div className="mt-5 flex gap-2">
            <button
              onClick={() => setDeleteOpen(false)}
              className="flex-1 rounded-2xl bg-canvas py-3.5 text-[14px] font-semibold text-[#5A5E64]"
            >
              취소
            </button>
            <button
              onClick={() => {
                setDeleteOpen(false);
                setSelectedId(null);
                void onRemove(person.id);
              }}
              className="flex-1 rounded-2xl bg-red py-3.5 text-[14px] font-bold text-white"
            >
              삭제
            </button>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="animate-fade-in px-5 pb-28 pt-3">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[13.5px] font-medium text-muted">관계 관리</p>
          <h2 className="mt-1 text-[30px] font-bold leading-none tracking-[-0.05em] text-ink">궁합</h2>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-1.5 rounded-full bg-green px-4 py-3 text-[13.5px] font-bold leading-none text-white"
        >
          <Icon name="plus" size={13} strokeWidth={2.6} />
          인물 추가
        </button>
      </div>

      <p className="mt-4 flex items-start gap-2 px-1 text-[13px] leading-[1.6] text-muted">
        <span className="mt-[7px] block h-[5px] w-[5px] shrink-0 rounded-full bg-green" />
        명함을 찍어 두면 회사·직책·연락처까지 정리됩니다. 생일은 아는 만큼만 넣으셔도 됩니다.
      </p>

      {people.length > 0 ? (
        <>
          <div className="no-scrollbar -mx-1 mt-4 flex items-center gap-1.5 overflow-x-auto px-1">
            {(["전체", ...RELATIONS] as const).map((key) => {
              const on = filter === key;
              return (
                <button
                  key={key}
                  onClick={() => setFilter(key)}
                  className={`shrink-0 rounded-full px-3 py-2 text-[12.5px] font-semibold transition-colors ${
                    on ? "bg-ink text-white" : "bg-card text-muted shadow-card"
                  }`}
                >
                  {key}
                  {key === "전체" ? <span className="ml-1 text-[10.5px] opacity-50">{people.length}</span> : null}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between px-1">
            <Label>내 명함첩</Label>
            <span className="num text-[11.5px] text-faint">{people.length}명 · 오늘 궁합</span>
          </div>

          <Card className="mt-2 overflow-hidden">
            {shown.map((p, i) => {
              const chip = scores[p.id] ?? scoreCache.get(scoreKey(profile, p, today)) ?? null;
              const chipColor = chip ? TONE_COLOR[chip.tone] : "#A9ADB3";
              const line = [p.phone, p.memo].filter(Boolean).join(" · ");
              return (
                <button
                  key={p.id}
                  onClick={() => setSelectedId(p.id)}
                  className={`flex w-full items-center gap-3 px-5 py-3.5 text-left ${i > 0 ? "border-t border-line" : ""}`}
                >
                  <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-full bg-green-soft text-[15px] font-bold text-green">
                    {p.name.slice(0, 1)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[15.5px] font-bold tracking-[-0.02em] text-ink">{p.name}</span>
                      <span className="shrink-0 rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-[#7B7F85]">
                        {p.relation}
                      </span>
                      {birthPrecisionOf(p) === "none" ? (
                        <span className="shrink-0 rounded-full bg-amber-soft px-2 py-0.5 text-[10.5px] font-semibold text-[#9A6B00]">
                          생일 미상
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-muted">
                      {[p.org, p.title].filter(Boolean).join(" · ") || "소속 미입력"}
                    </span>
                    {line ? <span className="mt-0.5 block truncate text-[11.5px] text-faint">{line}</span> : null}
                  </span>
                  <span className="flex w-[42px] shrink-0 flex-col items-end">
                    {chip ? (
                      <>
                        <span className="num text-[17px] font-bold leading-none" style={{ color: chipColor }}>
                          {chip.score}
                        </span>
                        <span className="mt-1 text-[10px] font-medium text-faint">오늘</span>
                      </>
                    ) : (
                      <span className="h-[22px] w-[26px] animate-pulse rounded-md bg-[#EDEFF2]" />
                    )}
                  </span>
                  <Icon name="chevron" size={13} className="ml-0.5 shrink-0 text-[#C9CCD1]" />
                </button>
              );
            })}
            {shown.length === 0 ? (
              <p className="px-5 py-8 text-center text-[13px] text-muted">이 관계의 인물이 아직 없습니다.</p>
            ) : null}
          </Card>

          <p className="num mt-3 px-1 text-[12px] text-faint">
            {people.length}명 · 생일 미상 {people.filter((p) => birthPrecisionOf(p) === "none").length}명
          </p>
        </>
      ) : (
        <Card className="mt-5 px-6 py-9 text-center">
          <p className="text-[16px] font-bold text-ink">아직 명함첩이 비어 있습니다</p>
          <p className="mt-2 text-[13px] leading-[1.7] text-muted">
            명함을 한 장 찍어 올리면
            <br />
            이름·회사·직책·연락처가 그대로 들어옵니다.
          </p>
          <button
            onClick={() => setAddOpen(true)}
            className="mt-5 rounded-full bg-green px-6 py-3.5 text-[14px] font-bold text-white"
          >
            첫 명함 등록
          </button>
        </Card>
      )}

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="명함 등록" subtitle="명함을 찍으면 칸을 채워 드립니다. 확인하고 고쳐 저장하세요.">
        <AddPersonForm
          onCancel={() => setAddOpen(false)}
          onSubmit={async (record) => {
            await onAdd(record);
            setAddOpen(false);
            setSelectedId(record.id);
          }}
        />
      </Sheet>
    </div>
  );
}

/* ── 추가 폼 ──────────────────────────────────────── */

type CardState =
  | { status: "idle" }
  | { status: "reading"; label: string; ratio: number }
  | { status: "done"; filled: number; rawText: string; method: "gemini" | "browser" }
  | { status: "error"; message: string };

function AddPersonForm({
  onCancel,
  onSubmit,
}: {
  onCancel: () => void;
  onSubmit: (person: PersonRecord) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [org, setOrg] = useState("");
  const [title, setTitle] = useState("");
  const [relation, setRelation] = useState<Relation>("거래처");
  const [memo, setMemo] = useState("");
  const [nextMeeting, setNextMeeting] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [birthMode, setBirthMode] = useState<BirthPrecision>("none");
  const [birth, setBirth] = useState("");
  const [monthDay, setMonthDay] = useState("");
  const [unknownTime, setUnknownTime] = useState(true);
  const [time, setTime] = useState("");
  const [card, setCard] = useState<CardState>({ status: "idle" });
  const [cardImage, setCardImage] = useState<string | null>(null);
  const [showRaw, setShowRaw] = useState(false);
  const [saving, setSaving] = useState(false);

  const cameraRef = useRef<HTMLInputElement | null>(null);
  const albumRef = useRef<HTMLInputElement | null>(null);

  const fullBirthReady = birthMode !== "full" || /^\d{4}-\d{2}-\d{2}$/.test(birth);
  const monthDayReady = birthMode !== "month-day" || /^\d{2}-\d{2}$/.test(monthDay);
  const canSubmit = name.trim().length > 0 && fullBirthReady && monthDayReady && !saving;

  const handleFile = async (file: File | null) => {
    if (!file) return;
    setCard({ status: "reading", label: "명함을 준비하는 중", ratio: 0 });
    setShowRaw(false);
    trackEvent("feature_select", { feature: "card_ocr", step: "upload" });
    try {
      const [payload, thumb] = await Promise.all([
        shrinkImage(file, 1600, 0.82),
        shrinkImage(file, 420, 0.62).catch(() => null),
      ]);
      if (thumb && thumb.length < 90000) setCardImage(thumb);

      // 1) 서버에 Gemini 키가 있으면 Vision 이 읽는다.
      const server = await requestCardOcr(payload);
      const fromServer = server.ok && server.card ? server.card : null;
      let fields = fromServer;
      let method: "gemini" | "browser" = "gemini";

      // 2) 키가 없거나 실패하면 기기에서 tesseract(한국어+영어) 로 읽는다.
      if (!fields) {
        method = "browser";
        fields = await readCardInBrowser(payload, (label, ratio) =>
          setCard({ status: "reading", label, ratio }),
        );
      }

      const read = fields;
      if (read.name) setName((prev) => prev || read.name);
      if (read.org) setOrg((prev) => prev || read.org);
      if (read.title) setTitle((prev) => prev || read.title);
      if (read.phone) setPhone((prev) => prev || read.phone);
      if (read.email) setEmail((prev) => prev || read.email);
      if (read.address) setAddress((prev) => prev || read.address);
      setCard({ status: "done", filled: read.filled, rawText: read.rawText, method });
      trackEvent("feature_select", { feature: "card_ocr", step: "done", filled: read.filled });
    } catch {
      setCard({
        status: "error",
        message: "사진을 읽지 못했습니다. 밝은 곳에서 다시 찍거나, 칸을 직접 채워 주세요.",
      });
    } finally {
      if (cameraRef.current) cameraRef.current.value = "";
      if (albumRef.current) albumRef.current.value = "";
    }
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    await onSubmit({
      id: `p-${Date.now()}`,
      name: name.trim(),
      org: org.trim(),
      title: title.trim(),
      relation,
      memo: memo.trim(),
      phone: phone.trim() || undefined,
      email: email.trim() || undefined,
      address: address.trim() || undefined,
      birthPrecision: birthMode,
      birthDate: birthMode === "full" && birth ? birth : null,
      birthMonthDay: birthMode === "month-day" && monthDay ? monthDay : null,
      birthTime: birthMode === "full" && !unknownTime && time ? time : null,
      cardImage,
      nextMeeting: nextMeeting || null,
      createdAt: new Date().toISOString(),
    });
    setSaving(false);
  };

  return (
    <div className="pb-1">
      <div className="space-y-2.5">
        {/* 명함 사진 */}
        <div className="rounded-[18px] border border-dashed border-[#CFE0D7] bg-green-soft/50 px-4 py-3.5">
          <p className="text-[13.5px] font-bold text-ink">명함으로 채우기</p>
          <p className="mt-0.5 text-[11.5px] leading-[1.5] text-muted">
            이름·회사·직책·연락처를 사진에서 읽어 옵니다. 읽은 값은 저장 전에 고칠 수 있습니다.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => cameraRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-green py-2.5 text-[13px] font-bold text-white"
            >
              <CameraIcon />
              명함 촬영
            </button>
            <button
              type="button"
              onClick={() => albumRef.current?.click()}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white py-2.5 text-[13px] font-bold text-green shadow-card"
            >
              <AlbumIcon />
              앨범에서
            </button>
          </div>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
          />
          <input
            ref={albumRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0] ?? null)}
          />

          {card.status === "reading" ? (
            <div className="mt-3">
              <p className="flex items-center gap-2 text-[12px] font-semibold text-green">
                <span className="h-[6px] w-[6px] animate-pulse rounded-full bg-green" />
                {card.label}…
              </p>
              <div className="mt-1.5 h-[4px] w-full overflow-hidden rounded-full bg-white">
                <span
                  className="block h-full rounded-full bg-green/70 transition-[width] duration-300"
                  style={{ width: `${Math.round(Math.min(1, Math.max(0.04, card.ratio)) * 100)}%` }}
                />
              </div>
            </div>
          ) : null}

          {card.status === "done" ? (
            <div className="mt-3 rounded-[14px] bg-white px-3 py-2.5">
              <p className="text-[12px] font-semibold text-ink">
                {card.filled > 0
                  ? `명함에서 ${card.filled}개 항목을 채웠습니다. 확인하고 고쳐 주세요.`
                  : "글자는 읽었지만 넣을 칸을 찾지 못했습니다. 직접 채워 주세요."}
              </p>
              <button
                type="button"
                onClick={() => setShowRaw((v) => !v)}
                className="mt-1 text-[11.5px] font-semibold text-green underline-offset-2 hover:underline"
              >
                {showRaw ? "읽은 내용 접기" : "읽은 내용 보기"}
              </button>
              {showRaw ? (
                <pre className="mt-1.5 max-h-[120px] overflow-y-auto whitespace-pre-wrap rounded-[10px] bg-canvas px-2.5 py-2 text-[11px] leading-[1.5] text-[#5A5E64]">
                  {card.rawText}
                </pre>
              ) : null}
            </div>
          ) : null}

          {card.status === "error" ? (
            <p className="mt-3 rounded-[14px] bg-red-soft px-3 py-2 text-[11.5px] font-medium leading-[1.5] text-red">
              {card.message}
            </p>
          ) : null}

          {cardImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cardImage} alt="읽어 온 명함" className="mt-3 w-full rounded-[12px] border border-white object-cover" />
          ) : null}
        </div>

        <Field label="이름">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="박준혁"
            className="w-full bg-transparent text-[15.5px] font-medium text-ink outline-none placeholder:text-[#C0C3C8]"
          />
        </Field>
        <div className="grid grid-cols-2 gap-2.5">
          <Field label="회사 · 소속">
            <input
              value={org}
              onChange={(e) => setOrg(e.target.value)}
              placeholder="(주)넥스트"
              className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-[#C0C3C8]"
            />
          </Field>
          <Field label="직책">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="대표"
              className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-[#C0C3C8]"
            />
          </Field>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <Field label="연락처 (선택)">
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              placeholder="010-0000-0000"
              className="num w-full bg-transparent text-[14.5px] text-ink outline-none placeholder:text-[#C0C3C8]"
            />
          </Field>
          <Field label="이메일 (선택)">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              inputMode="email"
              placeholder="name@company.com"
              className="w-full truncate bg-transparent text-[14.5px] text-ink outline-none placeholder:text-[#C0C3C8]"
            />
          </Field>
        </div>

        <div>
          <p className="px-1 text-[12.5px] font-semibold text-faint">관계</p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {RELATIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRelation(r)}
                className={`rounded-xl py-2.5 text-[13px] font-semibold transition-colors ${
                  relation === r ? "bg-green text-white" : "bg-canvas text-muted"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>

        {/* 생일 — 아는 만큼만 */}
        <div className="rounded-[18px] bg-canvas px-4 py-3.5">
          <div className="flex items-baseline justify-between">
            <p className="text-[14px] font-semibold text-ink">생일</p>
            <p className="text-[11.5px] text-faint">아는 만큼만</p>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            {(
              [
                { key: "full", label: "연·월·일" },
                { key: "month-day", label: "월·일만" },
                { key: "none", label: "모름" },
              ] as const
            ).map((option) => (
              <button
                key={option.key}
                type="button"
                onClick={() => setBirthMode(option.key)}
                className={`rounded-xl py-2.5 text-[12.5px] font-semibold transition-colors ${
                  birthMode === option.key ? "bg-green text-white" : "bg-white text-muted"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {birthMode === "full" ? (
            <label className="mt-3 block border-t border-white pt-3">
              <span className="text-[11.5px] font-medium text-faint">생년월일 (8자리)</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={birth}
                placeholder="20010101"
                maxLength={10}
                onChange={(e) => setBirth(maskDate(e.target.value))}
                className="num mt-1 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-[#C0C3C8]"
              />
            </label>
          ) : null}

          {birthMode === "month-day" ? (
            <label className="mt-3 block border-t border-white pt-3">
              <span className="text-[11.5px] font-medium text-faint">생일 (월·일)</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={monthDay}
                placeholder="0321"
                maxLength={5}
                onChange={(e) => setMonthDay(maskMonthDay(e.target.value))}
                className="num mt-1 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-[#C0C3C8]"
              />
              <span className="mt-1 block text-[11.5px] leading-[1.5] text-muted">
                연도를 몰라도 별자리·계절로 궁합을 봅니다(3체계).
              </span>
            </label>
          ) : null}

          {birthMode === "none" ? (
            <p className="mt-3 border-t border-white pt-3 text-[11.5px] leading-[1.5] text-muted">
              이름·회사명 획수와 관계 타로로 계산합니다(3체계).
            </p>
          ) : null}

          {birthMode === "full" ? (
            <div className="mt-3 border-t border-white pt-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-ink">태어난 시 모름</p>
                  <p className="mt-0.5 text-[11.5px] text-muted">
                    {unknownTime ? "켜 두면 시주 없이 세 기둥으로 계산합니다" : "알고 있는 시간을 넣어 주세요"}
                  </p>
                </div>
                <Toggle on={unknownTime} onChange={setUnknownTime} label="태어난 시 모름" />
              </div>
              {!unknownTime ? (
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-2.5 w-full bg-transparent text-[14.5px] text-ink outline-none"
                />
              ) : null}
            </div>
          ) : null}
        </div>

        <Field label="주소 (선택)">
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="서울시 강남구 테헤란로 152"
            className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-[#C0C3C8]"
          />
        </Field>

        <Field label="메모 (선택)">
          <textarea
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            rows={2}
            placeholder="결재선이 길다, 숫자로 말해야 통한다 …"
            className="w-full resize-none bg-transparent text-[14.5px] leading-relaxed text-ink outline-none placeholder:text-[#C0C3C8]"
          />
        </Field>

        <Field label="다음 미팅 (선택)">
          <input
            type="date"
            value={nextMeeting}
            onChange={(e) => setNextMeeting(e.target.value)}
            className="w-full bg-transparent text-[14.5px] text-ink outline-none"
          />
        </Field>
      </div>

      <div className="mt-4 flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-2xl bg-canvas py-4 text-[14.5px] font-semibold text-[#5A5E64]">
          취소
        </button>
        <button
          onClick={submit}
          disabled={!canSubmit}
          className={`flex-[1.6] rounded-2xl py-4 text-[14.5px] font-bold ${
            canSubmit ? "bg-green text-white" : "bg-[#EDEFF2] text-[#A9ADB3]"
          }`}
        >
          {saving ? "저장 중…" : "명함첩에 저장"}
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block rounded-[18px] bg-canvas px-4 py-3">
      <span className="block text-[12px] font-semibold tracking-[0.02em] text-faint">{label}</span>
      <div className="mt-0.5">{children}</div>
    </label>
  );
}

function CameraIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1-1.6h6.6l1 1.6h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" />
      <circle cx="12" cy="12.4" r="3.2" />
    </svg>
  );
}

function AlbumIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3.6" y="4.6" width="16.8" height="14.8" rx="3" />
      <path d="M4 16.2l4.4-4.2 3.4 3.1 3-2.6 5 4.5" />
      <circle cx="9" cy="9.4" r="1.3" />
    </svg>
  );
}

/* ── 입력 마스크 · 사진 축소 ─────────────────────── */

function maskDate(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 4) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
}

function maskMonthDay(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}-${digits.slice(2)}`;
}

/** 명함 사진을 보내기 좋게 줄인다. 긴 변 maxSide, JPEG 품질 quality. */
async function shrinkImage(file: File, maxSide: number, quality: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", quality);
}
