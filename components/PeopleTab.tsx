"use client";

import { useEffect, useState } from "react";
import type { Compatibility, PersonRecord, Profile, Relation } from "@/lib/types";
import { requestCompatibility } from "@/lib/api-client";
import { todayKey } from "@/lib/date";
import { STATUS_HEX } from "@/lib/status";
import { Card, Footnote, Icon, Label, Modal, Pill, Sheet, Toggle } from "@/components/ui";
import { trackEvent } from "@/lib/gtag";

const RELATIONS: Relation[] = ["거래처", "직원", "동료", "상사", "투자자"];

const TONE_COLOR: Record<"a" | "b" | "c", string> = { a: "#00704A", b: "#9A6B00", c: "#D14343" };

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

  const person = people.find((p) => p.id === selectedId) ?? null;
  const shown = filter === "전체" ? people : people.filter((p) => p.relation === filter);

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
      has_birth_date: Boolean(person.birthDate),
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

    return (
      <div className="animate-fade-in px-5 pb-28 pt-3">
        <div className="flex items-center justify-between">
          <button onClick={() => setSelectedId(null)} className="flex items-center gap-1 text-[13.5px] font-semibold text-muted">
            <Icon name="back" size={13} strokeWidth={2.2} />
            궁합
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
                  {compat.grade} · {compat.basis === "birth" ? "4체계" : "3체계"}
                </span>
              </div>
            ) : (
              <div className="h-[54px] w-[76px] shrink-0 animate-pulse rounded-xl bg-[#EDEFF2]" />
            )}
          </div>

          <div className="mt-5 h-px w-full bg-line" />
          <div className="mt-4">
            <Label>미팅 타이밍</Label>
            <p className="mt-1.5 text-[14px] leading-[1.6] text-[#3D4147]">
              {loading ? "계산 중…" : error ?? compat?.timing ?? "생년월일을 넣으면 더 정확해집니다."}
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

        {compat ? (
          <>
            <Card className="mt-3 px-6 py-5">
              <div className="flex items-baseline justify-between">
                <Label>{compat.basis === "birth" ? "4체계 교차 검증" : "3체계 교차 검증"}</Label>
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
                compat.basis === "birth"
                  ? "사주·베딕·수비학·타로 네 체계로 계산했습니다. 판단은 참고 자료일 뿐입니다."
                  : "생년월일을 몰라 이름·회사명 획수와 관계 타로로 계산했습니다."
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
        생년월일을 몰라도 됩니다. 이름·회사명·직책·메모로 수비학과 타로를 계산합니다.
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

          <Card className="mt-4 overflow-hidden">
            {shown.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`flex w-full items-center gap-3 px-5 py-4 text-left ${i > 0 ? "border-t border-line" : ""}`}
              >
                <span className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-full bg-green-soft text-[15px] font-bold text-green">
                  {p.name.slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[15.5px] font-bold tracking-[-0.02em] text-ink">{p.name}</span>
                    <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-[#7B7F85]">
                      {p.relation}
                    </span>
                    {!p.birthDate ? (
                      <span className="rounded-full bg-amber-soft px-2 py-0.5 text-[10.5px] font-semibold text-[#9A6B00]">
                        생일 미상
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[12.5px] text-muted">
                    {[p.org, p.title].filter(Boolean).join(" · ") || "소속 미입력"}
                  </span>
                </span>
                <Icon name="chevron" size={13} className="ml-0.5 shrink-0 text-[#C9CCD1]" />
              </button>
            ))}
            {shown.length === 0 ? (
              <p className="px-5 py-8 text-center text-[13px] text-muted">이 관계의 인물이 아직 없습니다.</p>
            ) : null}
          </Card>

          <p className="num mt-3 px-1 text-[12px] text-faint">
            {people.length}명 · 생년월일 미입력 {people.filter((p) => !p.birthDate).length}명
          </p>
        </>
      ) : (
        <Card className="mt-5 px-6 py-9 text-center">
          <p className="text-[16px] font-bold text-ink">아직 등록한 인물이 없습니다</p>
          <p className="mt-2 text-[13px] leading-[1.7] text-muted">
            거래처·직원·상사를 넣어 두면
            <br />
            미팅 전에 먹히는 접근과 피할 마찰을 계산합니다.
          </p>
          <button
            onClick={() => setAddOpen(true)}
            className="mt-5 rounded-full bg-green px-6 py-3.5 text-[14px] font-bold text-white"
          >
            첫 인물 추가
          </button>
        </Card>
      )}

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="인물 추가" subtitle="관계를 판단할 최소 정보만 받습니다.">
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
  const [unknown, setUnknown] = useState(true);
  const [birth, setBirth] = useState("");
  const [time, setTime] = useState("");
  const [saving, setSaving] = useState(false);

  const canSubmit = name.trim().length > 0 && !saving;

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
      birthDate: unknown || !birth ? null : birth,
      birthTime: unknown || !birth || !time ? null : time,
      nextMeeting: nextMeeting || null,
      createdAt: new Date().toISOString(),
    });
    setSaving(false);
  };

  return (
    <div className="pb-1">
      <div className="space-y-2.5">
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

        <div>
          <p className="px-1 text-[12.5px] font-semibold text-faint">관계</p>
          <div className="mt-2 grid grid-cols-3 gap-1.5">
            {RELATIONS.map((r) => (
              <button
                key={r}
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

        <div className="rounded-[18px] bg-canvas px-4 py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-ink">생년월일 모름</p>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">이름·회사명 획수와 관계 타로로 계산</p>
            </div>
            <Toggle on={unknown} onChange={setUnknown} label="생년월일 모름" />
          </div>

          {!unknown ? (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white pt-3">
              <label className="block">
                <span className="text-[11.5px] font-medium text-faint">생년월일 (8자리)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={birth}
                  placeholder="20010101"
                  maxLength={10}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                    if (digits.length <= 4) setBirth(digits);
                    else if (digits.length <= 6) setBirth(`${digits.slice(0, 4)}-${digits.slice(4)}`);
                    else setBirth(`${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`);
                  }}
                  className="mt-1 w-full bg-transparent text-[14.5px] text-ink outline-none placeholder:text-[#C0C3C8]"
                />
              </label>
              <label className="block">
                <span className="text-[11.5px] font-medium text-faint">태어난 시간</span>
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[14.5px] text-ink outline-none"
                />
              </label>
            </div>
          ) : null}
        </div>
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
          {saving ? "계산 중…" : "인물 추가"}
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
