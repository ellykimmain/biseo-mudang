"use client";

import { useEffect, useState } from "react";
import type { Compatibility, PersonRecord, Profile, Relation } from "@/lib/types";
import { requestCompatibility } from "@/lib/api-client";
import { todayKey } from "@/lib/date";
import { Footnote, GradeBadge, Icon, Modal, Sheet, Toggle } from "@/components/ui";

const RELATIONS: Relation[] = ["거래처", "직원", "동료", "상사", "투자자"];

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
    requestCompatibility(profile, person, todayKey())
      .then((data) => {
        if (alive) setCompat(data);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [profile, person]);

  if (person) {
    return (
      <div className="animate-fade-in px-5 pb-24 pt-1">
        <div className="mt-4 flex items-center justify-between">
          <button onClick={() => setSelectedId(null)} className="flex items-center gap-1 text-[13.5px] font-medium text-ink/45">
            <Icon name="back" size={12} />
            인물
          </button>
          <button onClick={() => setDeleteOpen(true)} className="text-[13px] text-ink/35">
            삭제
          </button>
        </div>

        <section className="mt-3 rounded-2xl bg-ink p-5 text-paper shadow-lift">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-[22px] font-semibold tracking-[-0.02em]">{person.name}</h1>
                <span className="rounded-full border border-white/20 px-2 py-0.5 text-[12px] text-paper/60">{person.relation}</span>
              </div>
              <p className="mt-1 truncate text-[14px] text-paper/50">
                {[person.org, person.title].filter(Boolean).join(" · ") || "소속 미입력"}
              </p>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-[12px] tracking-[0.12em] text-paper/40">다음 미팅</span>
                <span className="num text-[14px] font-medium text-paper/80">
                  {compat?.nextMeetingLabel ?? (person.nextMeeting || "미정")}
                </span>
              </div>
            </div>
            {compat ? (
              <GradeBadge grade={compat.grade} tone={compat.tone} size="lg" variant="onDark" />
            ) : (
              <div className="grid h-[86px] w-[86px] shrink-0 animate-pulse place-items-center rounded-full border border-bronze/30" />
            )}
          </div>
          <div className="mt-4 border-t border-white/10 pt-3.5">
            <p className="text-[12px] tracking-[0.12em] text-paper/40">미팅 타이밍</p>
            <p className="mt-1.5 text-[14px] leading-[1.65] text-paper/75">
              {loading ? "계산 중…" : compat?.timing ?? "생년월일을 넣으면 더 정확해집니다."}
            </p>
          </div>
        </section>

        {compat ? (
          <>
            <section className="mt-3 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-card">
              <div className="flex items-baseline justify-between">
                <p className="text-[12px] font-semibold tracking-[0.12em] text-ink/35">{compat.basis === "birth" ? "4체계 관계 판정" : "3체계 관계 판정"}</p>
                <span className="num text-[13px] text-ink/40">{compat.score}점</span>
              </div>
              <div className="mt-2 space-y-2">
                {compat.systems.map((system, i) => (
                  <div key={`${system.label}-${i}`} className="border-t border-line/50 pt-2 first:border-0 first:pt-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="h-1 w-1 rounded-full"
                        style={{
                          backgroundColor:
                            system.stance === "good" ? "#2F6B4F" : system.stance === "avoid" ? "#8C3A32" : "#8A7A55",
                        }}
                      />
                      <span className="text-[12.5px] font-semibold text-ink/60">{system.label}</span>
                    </div>
                    <p className="num mt-0.5 text-[12px] leading-relaxed text-ink/40">{system.datum}</p>
                    <p className="mt-0.5 text-[13px] leading-[1.55] text-ink/65">{system.line}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-3 rounded-2xl border border-line bg-white shadow-card">
              <div className="grid grid-cols-2">
                <div className="border-r border-line/70 px-4 pb-2 pt-4">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-semibold tracking-[0.06em] text-good">
                    <span className="h-1 w-1 rounded-full bg-good" />먹히는 접근
                  </p>
                </div>
                <div className="px-4 pb-2 pt-4">
                  <p className="flex items-center gap-1.5 text-[12.5px] font-semibold tracking-[0.06em] text-avoid">
                    <span className="h-1 w-1 rounded-full bg-avoid" />피할 마찰
                  </p>
                </div>
                {Array.from({ length: Math.max(compat.approach.length, compat.friction.length) }).map((_, i) => (
                  <div key={i} className="contents">
                    <div className="border-r border-t border-line/60 px-4 py-3">
                      <p className="text-[13.5px] leading-[1.55] text-ink/70">{compat.approach[i] ?? ""}</p>
                    </div>
                    <div className="border-t border-line/60 px-4 py-3">
                      <p className="text-[13.5px] leading-[1.55] text-ink/70">{compat.friction[i] ?? ""}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="mt-3 rounded-2xl border border-line bg-paper/60 px-4 py-4">
              <p className="text-[12px] font-semibold tracking-[0.12em] text-ink/35">관계 노트</p>
              <p className="mt-1.5 text-[14px] leading-[1.7] text-ink/65">{compat.note}</p>
            </section>

            {person.memo ? (
              <section className="mt-3 rounded-2xl border border-line bg-white px-4 py-3.5 shadow-card">
                <p className="text-[12px] font-semibold tracking-[0.12em] text-ink/35">메모</p>
                <p className="mt-1.5 whitespace-pre-wrap text-[13.5px] leading-[1.65] text-ink/65">{person.memo}</p>
              </section>
            ) : null}

            <Footnote
              text={
                compat.basis === "birth"
                  ? "사주·베딕·수비학·타로 네 체계로 계산했습니다. 판단은 참고 자료입니다."
                  : "생년월일 미입력 — 이름·회사명 획수와 관계 타로로 계산했습니다."
              }
            />
          </>
        ) : (
          <div className="mt-3 space-y-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-20 animate-pulse rounded-xl border border-line bg-white/60" />
            ))}
          </div>
        )}

        <Modal open={deleteOpen} onClose={() => setDeleteOpen(false)} title={`${person.name} 삭제`}>
          <p className="text-[14px] leading-relaxed text-ink/60">
            이 인물과 계산된 궁합 기록이 이 기기에서 지워집니다. 되돌릴 수 없습니다.
          </p>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => setDeleteOpen(false)}
              className="flex-1 rounded-xl border border-line bg-white py-2.5 text-[14px] font-medium text-ink/55"
            >
              취소
            </button>
            <button
              onClick={() => {
                setDeleteOpen(false);
                setSelectedId(null);
                void onRemove(person.id);
              }}
              className="flex-1 rounded-xl bg-avoid py-2.5 text-[14px] font-semibold text-paper"
            >
              삭제
            </button>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="animate-fade-in px-5 pb-20 pt-1">
      <div className="mt-4 flex items-end justify-between">
        <div>
          <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-ink/35">관계 관리</p>
          <h1 className="mt-1.5 text-[29px] font-semibold leading-none tracking-[-0.03em] text-ink">인물</h1>
        </div>
        <button
          onClick={() => setAddOpen(true)}
          className="flex items-center gap-1.5 rounded-full bg-ink px-3.5 py-2.5 text-[13.5px] font-medium text-paper"
        >
          <Icon name="plus" size={12} strokeWidth={2} />
          인물 추가
        </button>
      </div>

      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-dashed border-bronze/35 bg-bronze-soft/40 px-4 py-2.5">
        <span className="mt-[6px] block h-1.5 w-1.5 shrink-0 rounded-full bg-bronze" />
        <p className="text-[13px] leading-[1.6] text-ink/60">
          생년월일을 몰라도 됩니다. 이름·회사명·직책·메모로 수비학과 타로를 계산합니다.
        </p>
      </div>

      {people.length > 0 ? (
        <>
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(["전체", ...RELATIONS] as const).map((key) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`shrink-0 rounded-full border px-3.5 py-2 text-[13.5px] font-medium transition-colors ${
                  filter === key ? "border-ink bg-ink text-paper" : "border-line bg-white/60 text-ink/50"
                }`}
              >
                {key}
                {key === "전체" ? <span className="ml-1 text-[11.5px] opacity-60">{people.length}</span> : null}
              </button>
            ))}
          </div>

          <section className="mt-3 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
            {shown.map((p, i) => (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className={`flex w-full items-center gap-3 px-4 py-3.5 text-left ${i > 0 ? "border-t border-line/60" : ""}`}
              >
                <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full border border-line bg-paper text-[15.5px] font-semibold text-ink/70">
                  {p.name.slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-[16px] font-semibold tracking-[-0.01em] text-ink">{p.name}</span>
                    <span className="rounded bg-paper px-1.5 py-0.5 text-[11.5px] text-ink/45">{p.relation}</span>
                    {!p.birthDate ? <span className="rounded bg-bronze-soft px-1.5 py-0.5 text-[11px] text-bronze">생일 미상</span> : null}
                  </span>
                  <span className="mt-0.5 block truncate text-[13px] text-ink/45">
                    {[p.org, p.title].filter(Boolean).join(" · ") || "소속 미입력"}
                  </span>
                </span>
                <Icon name="chevron" size={13} className="ml-0.5 text-ink/20" />
              </button>
            ))}
            {shown.length === 0 ? (
              <p className="px-4 py-6 text-center text-[13px] text-ink/40">이 관계의 인물이 아직 없습니다.</p>
            ) : null}
          </section>

          <p className="mt-3 px-1 text-[12.5px] text-ink/35">
            {people.length}명 · 생년월일 미입력 {people.filter((p) => !p.birthDate).length}명
          </p>
        </>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-line bg-white/50 px-5 py-8 text-center">
          <p className="text-[15px] font-semibold text-ink/70">아직 등록한 인물이 없습니다</p>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink/45">
            거래처·직원·상사를 넣어 두면
            <br />
            미팅 전에 먹히는 접근과 피할 마찰을 계산합니다.
          </p>
          <button
            onClick={() => setAddOpen(true)}
            className="mt-4 rounded-xl bg-ink px-4 py-2.5 text-[14px] font-semibold text-paper"
          >
            첫 인물 추가
          </button>
        </div>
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
      <div className="space-y-3">
        <Field label="이름">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="박준혁"
            className="w-full bg-transparent text-[15.5px] text-ink outline-none placeholder:text-ink/25"
          />
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="회사 · 소속">
            <input
              value={org}
              onChange={(e) => setOrg(e.target.value)}
              placeholder="(주)넥스트"
              className="w-full bg-transparent text-[15.5px] text-ink outline-none placeholder:text-ink/25"
            />
          </Field>
          <Field label="직책">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="대표"
              className="w-full bg-transparent text-[15.5px] text-ink outline-none placeholder:text-ink/25"
            />
          </Field>
        </div>
        <div>
          <p className="text-[12.5px] font-medium tracking-[0.06em] text-ink/40">관계</p>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {RELATIONS.map((r) => (
              <button
                key={r}
                onClick={() => setRelation(r)}
                className={`rounded-lg border py-2.5 text-[13.5px] font-medium transition-colors ${
                  relation === r ? "border-ink bg-ink text-paper" : "border-line bg-white text-ink/60"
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
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-ink outline-none placeholder:text-ink/25"
          />
        </Field>

        <Field label="다음 미팅 (선택)">
          <input
            type="date"
            value={nextMeeting}
            onChange={(e) => setNextMeeting(e.target.value)}
            className="w-full bg-transparent text-[15px] text-ink outline-none"
          />
        </Field>

        <div className="rounded-xl border border-line bg-white px-3.5 py-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[14px] font-medium text-ink">생년월일 모름</p>
              <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink/40">이름·회사명 획수와 관계 타로로 계산</p>
            </div>
            <Toggle on={unknown} onChange={setUnknown} label="생년월일 모름" />
          </div>

          {!unknown ? (
            <div className="mt-3 grid grid-cols-2 gap-2 border-t border-line/60 pt-3">
              <label className="block">
                <span className="text-[12px] text-ink/35">생년월일 (8자리)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={birth}
                  placeholder="19900314"
                  maxLength={10}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                    if (digits.length <= 4) setBirth(digits);
                    else if (digits.length <= 6) setBirth(`${digits.slice(0, 4)}-${digits.slice(4)}`);
                    else setBirth(`${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`);
                  }}
                  className="mt-1 w-full bg-transparent text-[14.5px] text-ink outline-none placeholder:text-ink/25"
                />
              </label>
              <label className="block">
                <span className="text-[12px] text-ink/35">태어난 시간</span>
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

      <div className="mt-3 flex gap-2">
        <button onClick={onCancel} className="flex-1 rounded-xl border border-line bg-white py-3.5 text-[14.5px] font-medium text-ink/60">
          취소
        </button>
        <button
          onClick={submit}
          disabled={!canSubmit}
          className={`flex-[1.6] rounded-xl py-3.5 text-[14.5px] font-semibold ${canSubmit ? "bg-ink text-paper" : "bg-ink/15 text-ink/35"}`}
        >
          {saving ? "계산 중…" : "인물 추가"}
        </button>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block rounded-xl border border-line bg-white px-3.5 py-2.5">
      <span className="block text-[12px] font-medium tracking-[0.06em] text-ink/40">{label}</span>
      <div className="mt-0.5">{children}</div>
    </label>
  );
}
