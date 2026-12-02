"use client";

import { useState } from "react";
import type { IndustryKey, Profile } from "@/lib/types";
import { IndustryOptions } from "@/components/IndustryOptions";
import { Icon, Toggle } from "@/components/ui";

export function Onboarding({ onDone }: { onDone: (profile: Profile) => void }) {
  const [step, setStep] = useState<0 | 1>(0);
  const [industry, setIndustry] = useState<IndustryKey | null>(null);
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [unknownTime, setUnknownTime] = useState(true);
  const [birthTime, setBirthTime] = useState("");

  const canFinish = name.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(birthDate) && industry !== null;

  const submit = () => {
    if (!canFinish || !industry) return;
    onDone({
      name: name.trim(),
      birthDate,
      birthTime: unknownTime || !birthTime ? null : birthTime,
      industry,
      birthCity: "서울",
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-paper">
      <div className="mx-auto flex min-h-full w-full max-w-md flex-col px-6 pb-8 pt-6">
        <div className="flex items-center gap-2">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-[8px] bg-ink text-[11px] font-semibold text-paper">
            비
          </span>
          <span className="text-[13.5px] font-semibold tracking-[-0.01em] text-ink">비서무당</span>
          <span className="ml-auto text-[10px] tracking-[0.12em] text-ink/30">{step + 1} / 2</span>
        </div>

        <div className="flex flex-1 flex-col justify-center pb-6">
          {step === 0 ? (
            <>
              <p className="text-[10.5px] font-medium tracking-[0.14em] text-bronze">업종 · 역할</p>
              <h1 className="mt-2.5 text-[26px] font-semibold leading-[1.32] tracking-[-0.035em] text-ink">
                어떤 자리에서
                <br />
                판단하십니까?
              </h1>
              <p className="mt-2.5 text-[11.5px] leading-[1.65] text-ink/45">
                고른 기준에 맞춰 판정 문구와 택일 시간대를 조정합니다.
                <br />
                설정에서 언제든 바꿀 수 있습니다.
              </p>
              <div className="mt-6">
                <IndustryOptions current={industry} onPick={setIndustry} />
              </div>
            </>
          ) : (
            <>
              <p className="text-[10.5px] font-medium tracking-[0.14em] text-bronze">명식 입력</p>
              <h1 className="mt-2.5 text-[26px] font-semibold leading-[1.32] tracking-[-0.035em] text-ink">
                판단의 기준이 될
                <br />
                생년월일을 주십시오
              </h1>
              <p className="mt-2.5 text-[11.5px] leading-[1.65] text-ink/45">
                사주·베딕·수비학 계산에만 씁니다. 출생시간을 모르면 삼주로 계산합니다.
              </p>

              <div className="mt-6 space-y-3">
                <label className="block rounded-xl border border-line bg-white px-3.5 py-2.5">
                  <span className="block text-[9.5px] font-medium tracking-[0.06em] text-ink/40">이름</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="김융융"
                    className="mt-0.5 w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-ink/25"
                  />
                </label>

                <label className="block rounded-xl border border-line bg-white px-3.5 py-2.5">
                  <span className="block text-[9.5px] font-medium tracking-[0.06em] text-ink/40">생년월일 (8자리 직접 입력)</span>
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
                    className="mt-0.5 w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-ink/25"
                  />
                </label>

                <div className="rounded-xl border border-line bg-white px-3.5 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11.5px] font-medium text-ink">출생시간 모름</p>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-ink/40">
                        시주 없이 년·월·일 세 기둥으로 계산
                      </p>
                    </div>
                    <Toggle on={unknownTime} onChange={setUnknownTime} label="출생시간 모름" />
                  </div>
                  {!unknownTime ? (
                    <label className="mt-3 block border-t border-line/60 pt-3">
                      <span className="text-[9.5px] text-ink/35">태어난 시간</span>
                      <input
                        type="time"
                        value={birthTime}
                        onChange={(e) => setBirthTime(e.target.value)}
                        className="mt-1 w-full bg-transparent text-[13px] text-ink outline-none"
                      />
                    </label>
                  ) : null}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex gap-2">
          {step === 1 ? (
            <button
              onClick={() => setStep(0)}
              className="flex-1 rounded-xl border border-line bg-white py-3.5 text-[12.5px] font-medium text-ink/55"
            >
              이전
            </button>
          ) : null}
          <button
            onClick={() => {
              if (step === 0) {
                if (industry) setStep(1);
                return;
              }
              submit();
            }}
            disabled={step === 0 ? !industry : !canFinish}
            className={`flex-[1.6] rounded-xl py-3.5 text-[12.5px] font-semibold transition-colors ${
              (step === 0 ? industry : canFinish)
                ? "bg-ink text-paper shadow-[0_12px_24px_-16px_rgba(15,23,42,0.6)]"
                : "border border-ink/10 bg-[#F2F0EA] text-ink/40"
            }`}
          >
            {step === 0 ? "다음" : "계산 시작"}
          </button>
        </div>
        <p className="mt-2.5 flex items-center justify-center gap-1 text-center text-[9.5px] text-ink/30">
          <Icon name="settings" size={10} />
          판단은 참고 자료이며, 결정은 본인 몫입니다.
        </p>
      </div>
    </div>
  );
}
