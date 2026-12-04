"use client";

import { useState } from "react";
import type { IndustryKey, Profile } from "@/lib/types";
import { INDUSTRIES, INDUSTRY_ORDER, industryOf } from "@/lib/industries";
import { longDateLabel } from "@/lib/date";
import { Icon, Modal, Sheet, Toggle } from "@/components/ui";

export function SettingsTab({
  profile,
  peopleCount,
  onChangeProfile,
  onReset,
}: {
  profile: Profile;
  peopleCount: number;
  onChangeProfile: (profile: Profile) => Promise<void>;
  onReset: () => Promise<void>;
}) {
  const industry = industryOf(profile.industry);
  const [editOpen, setEditOpen] = useState(false);
  const [industryOpen, setIndustryOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [name, setName] = useState(profile.name);
  const [birthDate, setBirthDate] = useState(profile.birthDate);
  const [unknownTime, setUnknownTime] = useState(profile.birthTime === null);
  const [birthTime, setBirthTime] = useState(profile.birthTime ?? "");

  const save = async () => {
    await onChangeProfile({
      ...profile,
      name: name.trim() || profile.name,
      birthDate,
      birthTime: unknownTime || !birthTime ? null : birthTime,
    });
    setEditOpen(false);
  };

  return (
    <div className="animate-fade-in px-5 pb-32 pt-2">
      <div className="mt-4">
        <p className="text-[13px] font-medium uppercase tracking-[0.14em] text-ink/35">환경 설정</p>
        <h1 className="mt-1.5 text-[29px] font-semibold leading-none tracking-[-0.03em] text-ink">설정</h1>
      </div>

      <Group title="내 명식">
        <button onClick={() => setEditOpen(true)} className="flex w-full items-center justify-between px-4 py-4 text-left">
          <span>
            <span className="block text-[15px] font-medium text-ink">{profile.name}</span>
            <span className="mt-0.5 block text-[12.5px] text-ink/40">
              {profile.birthDate.slice(0, 4)}년 {longDateLabel(profile.birthDate)} · {profile.birthTime ?? "출생시간 모름(삼주)"}
            </span>
          </span>
          <span className="flex items-center gap-1 text-[13px] text-ink/45">
            수정
            <Icon name="chevron" size={11} />
          </span>
        </button>
        <button onClick={() => setIndustryOpen(true)} className="flex w-full items-center justify-between border-t border-line/60 px-4 py-3.5 text-left">
          <span>
            <span className="block text-[15px] font-medium text-ink">{industry.label}</span>
            <span className="mt-0.5 block text-[12.5px] text-ink/40">판정과 택일 문구가 이 기준으로 바뀝니다</span>
          </span>
          <span className="flex items-center gap-1 text-[13px] text-ink/45">
            변경
            <Icon name="chevron" size={11} />
          </span>
        </button>
      </Group>

      <Group title="계산 엔진">
        <div className="px-4 py-3.5">
          <p className="text-[15px] font-medium text-ink">사주 · 베딕 · 수비학 · 타로</p>
          <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink/40">
            모두 기기에서 실제 계산합니다. Gemini 키가 설정된 서버에서는 해석 문장만 AI가 다듬습니다.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {["만세력 절기표", "라히리 아얀암사", "개인일수", "메이저 아르카나"].map((tag) => (
              <span key={tag} className="rounded-full bg-paper px-2 py-0.5 text-[11.5px] text-ink/45">
                {tag}
              </span>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line/60 px-4 py-3">
          <span className="text-[14.5px] text-ink">등록 인물</span>
          <span className="num text-[14px] text-ink/55">{peopleCount}명</span>
        </div>
      </Group>

      <Group title="요금제">
        {[
          { name: "무료", price: "0원", desc: "하루 1회 판단 · 인물 3명", current: true },
          { name: "프로", price: "9,900원", desc: "무제한 판단 · 캘린더 연동 · PDF", current: false },
          { name: "팀", price: "29,000원", desc: "구성원 5명 · 공유 인물 노트", current: false },
        ].map((plan, i) => (
          <div key={plan.name} className={`flex items-center justify-between px-4 py-3.5 ${i > 0 ? "border-t border-line/60" : ""}`}>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-[15px] font-medium text-ink">{plan.name}</span>
                {plan.current ? <span className="rounded bg-paper px-1.5 py-0.5 text-[11.5px] text-ink/45">현재</span> : null}
              </div>
              <p className="mt-0.5 text-[12.5px] text-ink/40">{plan.desc}</p>
            </div>
            <span className="num text-[14.5px] font-medium text-ink/70">{plan.price}</span>
          </div>
        ))}
      </Group>

      <button
        onClick={() => setResetOpen(true)}
        className="mt-5 w-full rounded-xl border border-line bg-white py-3.5 text-[14px] font-medium text-avoid/80"
      >
        내 명식·인물 데이터 지우기
      </button>

      <p className="mt-4 px-1 text-[12.5px] leading-relaxed text-ink/35">
        판단은 참고 자료입니다. 최종 결정과 책임은 본인에게 있습니다.
      </p>
      <p className="mt-3 text-center text-[12px] text-ink/25">비서무당 0.2.0 · 1단계 엔진 연동</p>

      {/* 명식 수정 */}
      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="내 명식" subtitle="생년월일을 바꾸면 오늘·캘린더 판단이 다시 계산됩니다.">
        <div className="space-y-3 pb-1">
          <label className="block rounded-xl border border-line bg-white px-3.5 py-2.5">
            <span className="block text-[12px] font-medium tracking-[0.06em] text-ink/40">이름</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-0.5 w-full bg-transparent text-[15.5px] text-ink outline-none"
            />
          </label>
          <label className="block rounded-xl border border-line bg-white px-3.5 py-2.5">
            <span className="block text-[12px] font-medium tracking-[0.06em] text-ink/40">생년월일 (8자리 직접 입력)</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={birthDate}
              placeholder="예: 19840920"
              maxLength={10}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                if (digits.length <= 4) setBirthDate(digits);
                else if (digits.length <= 6) setBirthDate(`${digits.slice(0, 4)}-${digits.slice(4)}`);
                else setBirthDate(`${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`);
              }}
              className="mt-0.5 w-full bg-transparent text-[15.5px] text-ink outline-none placeholder:text-ink/25"
            />
          </label>
          <div className="rounded-xl border border-line bg-white px-3.5 py-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[14px] font-medium text-ink">출생시간 모름</p>
                <p className="mt-0.5 text-[12.5px] text-ink/40">시주 없이 세 기둥으로 계산</p>
              </div>
              <Toggle on={unknownTime} onChange={setUnknownTime} label="출생시간 모름" />
            </div>
            {!unknownTime ? (
              <label className="mt-3 block border-t border-line/60 pt-3">
                <span className="text-[12px] text-ink/35">태어난 시간</span>
                <input
                  type="time"
                  value={birthTime}
                  onChange={(e) => setBirthTime(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[15.5px] text-ink outline-none"
                />
              </label>
            ) : null}
          </div>
          <button onClick={save} className="w-full rounded-xl bg-ink py-3.5 text-[14.5px] font-semibold text-paper">
            저장하고 다시 계산
          </button>
        </div>
      </Sheet>

      {/* 업종 */}
      <Sheet open={industryOpen} onClose={() => setIndustryOpen(false)} title="업종 · 역할" subtitle="선택한 기준으로 오늘과 캘린더의 판단이 바뀝니다.">
        <div className="space-y-2 pb-1">
          {INDUSTRY_ORDER.map((key: IndustryKey) => {
            const item = INDUSTRIES[key];
            const on = item.key === profile.industry;
            return (
              <button
                key={key}
                onClick={async () => {
                  await onChangeProfile({ ...profile, industry: key });
                  setIndustryOpen(false);
                }}
                className={`flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left ${
                  on ? "border-ink/70 bg-white" : "border-line bg-white/60"
                }`}
              >
                <span>
                  <span className="block text-[15px] font-medium text-ink">{item.label}</span>
                  <span className="mt-0.5 block text-[12.5px] text-ink/40">{item.desc}</span>
                </span>
                {on ? (
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-ink text-paper">
                    <Icon name="check" size={11} strokeWidth={2.4} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </Sheet>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="데이터 지우기">
        <p className="text-[14px] leading-relaxed text-ink/60">
          이 기기에 저장된 명식·인물·택일 기록이 모두 지워집니다. 되돌릴 수 없습니다.
        </p>
        <div className="mt-4 flex gap-2">
          <button onClick={() => setResetOpen(false)} className="flex-1 rounded-xl border border-line bg-white py-2.5 text-[14px] font-medium text-ink/55">
            취소
          </button>
          <button
            onClick={async () => {
              setResetOpen(false);
              await onReset();
            }}
            className="flex-1 rounded-xl bg-avoid py-2.5 text-[14px] font-semibold text-paper"
          >
            지우기
          </button>
        </div>
      </Modal>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-5">
      <p className="mb-2 px-1 text-[12.5px] font-semibold tracking-[0.12em] text-ink/35">{title}</p>
      <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">{children}</div>
    </section>
  );
}
