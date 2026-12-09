"use client";

import { useState } from "react";
import type { IndustryKey, Profile } from "@/lib/types";
import { INDUSTRIES, INDUSTRY_ORDER, industryOf } from "@/lib/industries";
import { longDateLabel } from "@/lib/date";
import { Card, Icon, Label, Modal, Pill, Sheet, Toggle } from "@/components/ui";
import { trackEvent } from "@/lib/gtag";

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
    trackEvent("birth_submit", {
      entry: "settings_edit",
      has_birth_time: !unknownTime && Boolean(birthTime),
    });
    await onChangeProfile({
      ...profile,
      name: name.trim() || profile.name,
      birthDate,
      birthTime: unknownTime || !birthTime ? null : birthTime,
    });
    setEditOpen(false);
  };

  return (
    <div className="animate-fade-in px-5 pb-28 pt-3">
      <div>
        <p className="text-[13.5px] font-medium text-muted">환경 설정</p>
        <h2 className="mt-1 text-[30px] font-bold leading-none tracking-[-0.05em] text-ink">설정</h2>
      </div>

      <Group title="내 명식">
        <button onClick={() => setEditOpen(true)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
          <span className="min-w-0">
            <span className="block text-[15.5px] font-bold tracking-[-0.02em] text-ink">{profile.name}</span>
            <span className="mt-0.5 block truncate text-[12.5px] text-muted">
              {profile.birthDate.slice(0, 4)}년 {longDateLabel(profile.birthDate)} ·{" "}
              {profile.birthTime ?? "출생시간 모름(삼주)"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[12.5px] font-semibold text-green">
            수정
            <Icon name="chevron" size={12} strokeWidth={2.2} />
          </span>
        </button>
        <button
          onClick={() => setIndustryOpen(true)}
          className="flex w-full items-center justify-between gap-3 border-t border-line px-5 py-4 text-left"
        >
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ink">{industry.label}</span>
            <span className="mt-0.5 block text-[12.5px] text-muted">판정과 택일 문구가 이 기준으로 바뀝니다</span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[12.5px] font-semibold text-green">
            변경
            <Icon name="chevron" size={12} strokeWidth={2.2} />
          </span>
        </button>
      </Group>

      <Group title="계산 엔진">
        <div className="px-5 py-4">
          <p className="text-[15px] font-semibold text-ink">사주 · 베딕 · 수비학 · 타로</p>
          <p className="mt-1.5 text-[12.5px] leading-[1.65] text-muted">
            사주·베딕·수비학·타로 계산은 서버에서만 돌아갑니다. 화면은 결과만 받아 그리니, 계산식과 해석 문구는 브라우저에 남지 않습니다.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["만세력 절기표", "라히리 아얀암사", "개인일수", "메이저 아르카나"].map((tag) => (
              <Pill key={tag} tone="neutral" className="px-2.5 py-1.5 text-[11px]">
                {tag}
              </Pill>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line px-5 py-4">
          <span className="text-[14px] text-[#3D4147]">등록 인물</span>
          <span className="num text-[14px] font-semibold text-ink">{peopleCount}명</span>
        </div>
      </Group>

      <Group title="요금제">
        {/* 무료 */}
        <div className="px-5 pb-4 pt-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[15.5px] font-semibold text-ink">무료</span>
              <Pill tone="green" className="px-2 py-1 text-[10.5px]">
                현재
              </Pill>
            </div>
            <span className="num shrink-0 text-[14.5px] font-bold text-ink">0원</span>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {["오늘의 운세", "기본 택일", "맛보기 궁합 (인물 3명)"].map((item) => (
              <li key={item} className="flex items-center gap-2 text-[13px] text-[#4C5056]">
                <span className="h-[4px] w-[4px] shrink-0 rounded-full bg-green/50" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* 프로 */}
        <div className="border-t border-line bg-green-soft/60 px-5 pb-5 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[15.5px] font-bold text-green">프로</span>
              <Pill tone="greenSolid" className="px-2 py-1 text-[10.5px]">
                12월 한정 첫 달 100원
              </Pill>
            </div>
            <span className="num shrink-0 text-[15px] font-bold text-green">월 3,900원</span>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {[
              "명함 사진 자동 등록",
              "내 명함첩 무제한",
              "거래처 궁합",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2 text-[13px] font-medium text-[#2F4A3E]">
                <span className="grid h-[15px] w-[15px] shrink-0 place-items-center rounded-full bg-green/10 text-green">
                  <Icon name="check" size={9} strokeWidth={3} />
                </span>
                {item}
              </li>
            ))}
            <li className="flex items-center gap-2 text-[13px] text-[#5F6F66]">
              <span className="grid h-[15px] w-[15px] shrink-0 place-items-center rounded-full bg-black/5 text-[#8A9691]">
                <Icon name="check" size={9} strokeWidth={3} />
              </span>
              구글 캘린더 연동
              <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#7B857F]">준비 중</span>
            </li>
          </ul>
          <p className="mt-3 rounded-[14px] bg-white/70 px-3 py-2 text-[11.5px] leading-[1.6] text-[#5F6F66]">
            결제 연결을 준비하고 있습니다. 열리는 대로 12월 한정 첫 달 100원 혜택을 그대로 적용해 드립니다.
          </p>
        </div>
      </Group>

      <button
        onClick={() => setResetOpen(true)}
        className="mt-5 w-full rounded-[20px] bg-card py-4 text-[14px] font-semibold text-red/85 shadow-card"
      >
        내 명식·인물 데이터 지우기
      </button>

      <p className="mt-5 px-2 text-center text-[11.5px] leading-[1.7] text-faint">
        판단은 참고 자료일 뿐, 최종 결정과 책임은 본인 몫입니다.
      </p>
      <p className="mt-2 text-center text-[11.5px] font-medium text-[#C0C3C8]">비서무당 0.3.0 · v3 UI</p>

      {/* 명식 수정 */}
      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="내 명식" subtitle="생년월일을 바꾸면 오늘·캘린더 판단이 다시 계산됩니다.">
        <div className="space-y-2.5 pb-1">
          <label className="block rounded-[18px] bg-canvas px-4 py-3">
            <span className="block text-[12px] font-semibold text-faint">이름</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-0.5 w-full bg-transparent text-[15.5px] font-medium text-ink outline-none"
            />
          </label>
          <label className="block rounded-[18px] bg-canvas px-4 py-3">
            <span className="block text-[12px] font-semibold text-faint">생년월일 (8자리 직접 입력)</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={birthDate}
              placeholder="예: 20010101"
              maxLength={10}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 8);
                if (digits.length <= 4) setBirthDate(digits);
                else if (digits.length <= 6) setBirthDate(`${digits.slice(0, 4)}-${digits.slice(4)}`);
                else setBirthDate(`${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`);
              }}
              className="num mt-0.5 w-full bg-transparent text-[16px] tracking-[0.02em] text-ink outline-none placeholder:text-[#C0C3C8]"
            />
          </label>
          <div className="rounded-[18px] bg-canvas px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold text-ink">출생시간 모름</p>
                <p className="mt-0.5 text-[12px] text-muted">시주 없이 세 기둥으로 계산</p>
              </div>
              <Toggle on={unknownTime} onChange={setUnknownTime} label="출생시간 모름" />
            </div>
            {!unknownTime ? (
              <label className="mt-3 block border-t border-white pt-3">
                <span className="text-[11.5px] font-medium text-faint">태어난 시간</span>
                <input
                  type="time"
                  value={birthTime}
                  onChange={(e) => setBirthTime(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[15.5px] text-ink outline-none"
                />
              </label>
            ) : null}
          </div>
          <button onClick={save} className="w-full rounded-2xl bg-green py-4 text-[14.5px] font-bold text-white">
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
                  trackEvent("feature_select", { feature: "industry_mode", industry: key });
                  await onChangeProfile({ ...profile, industry: key });
                  setIndustryOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-[18px] px-4 py-3.5 text-left ${
                  on ? "bg-green-soft" : "bg-canvas"
                }`}
              >
                <span className="min-w-0">
                  <span className={`block text-[15px] font-semibold ${on ? "text-green" : "text-ink"}`}>{item.label}</span>
                  <span className={`mt-0.5 block text-[12.5px] ${on ? "text-green/70" : "text-muted"}`}>{item.desc}</span>
                </span>
                {on ? (
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-green text-white">
                    <Icon name="check" size={12} strokeWidth={2.6} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </Sheet>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="데이터 지우기">
        <p className="text-[14px] leading-relaxed text-muted">
          이 기기에 저장된 명식·인물·택일 기록이 모두 지워집니다. 되돌릴 수 없습니다.
        </p>
        <div className="mt-5 flex gap-2">
          <button onClick={() => setResetOpen(false)} className="flex-1 rounded-2xl bg-canvas py-3.5 text-[14px] font-semibold text-[#5A5E64]">
            취소
          </button>
          <button
            onClick={async () => {
              setResetOpen(false);
              await onReset();
            }}
            className="flex-1 rounded-2xl bg-red py-3.5 text-[14px] font-bold text-white"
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
    <section className="mt-6">
      <Label className="mb-2 px-1">{title}</Label>
      <Card className="overflow-hidden">{children}</Card>
    </section>
  );
}
