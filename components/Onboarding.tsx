"use client";

import { useState } from "react";
import type { IndustryKey, Profile } from "@/lib/types";
import { IndustryOptions } from "@/components/IndustryOptions";
import { Toggle } from "@/components/ui";
import { trackEvent } from "@/lib/gtag";
import { Mascot } from "@/components/Mascot";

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
    trackEvent("birth_submit", {
      entry: "onboarding",
      industry,
      has_birth_time: !unknownTime && Boolean(birthTime),
    });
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
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-canvas">
      <div className="mx-auto flex min-h-full w-full max-w-[440px] flex-col px-6 pb-5 pt-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Mascot size={34} variant="compact" priority />
            <span className="text-[17px] font-bold tracking-[-0.04em] text-ink">비서무당</span>
          </div>
          <span className="num text-[12px] font-semibold tracking-[0.08em] text-faint">{step + 1} / 2</span>
        </div>

        <div className="flex flex-1 flex-col justify-center pb-4 pt-2">
          {step === 0 ? (
            <>
              <div className="mb-2 flex justify-start">
                <Mascot size={96} priority />
              </div>
              <p className="text-[12.5px] font-bold tracking-[0.1em] text-green">업종 · 역할</p>
              <h1 className="mt-2 text-[28px] font-bold leading-[1.32] tracking-[-0.05em] text-ink">
                어떤 자리에서
                <br />
                판단하십니까?
              </h1>
              <p className="mt-3 text-[14px] leading-[1.65] text-muted">
                고른 기준에 맞춰 판정 문구와 택일 시간대를 조정합니다.
                <br />
                설정에서 언제든 바꿀 수 있습니다.
              </p>
              <div className="mt-5">
                <IndustryOptions current={industry} onPick={setIndustry} />
              </div>
            </>
          ) : (
            <>
              <div className="mb-2 flex justify-start">
                <Mascot size={84} priority />
              </div>
              <p className="text-[12.5px] font-bold tracking-[0.1em] text-green">명식 입력</p>
              <h1 className="mt-2 text-[28px] font-bold leading-[1.32] tracking-[-0.05em] text-ink">
                판단의 기준이 될
                <br />
                생년월일을 알려 주시겠습니까?
              </h1>
              <p className="mt-3 text-[14px] leading-[1.65] text-muted">
                사주·베딕·수비학 계산에만 씁니다. 출생시간을 모르면 삼주로 계산합니다.
              </p>

              <div className="mt-5 space-y-2.5">
                <label className="block rounded-[20px] bg-card px-4 py-3.5 shadow-card">
                  <span className="block text-[12px] font-semibold text-faint">이름</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="김융융"
                    className="mt-0.5 w-full bg-transparent text-[16px] font-medium text-ink outline-none placeholder:text-[#C0C3C8]"
                  />
                </label>

                <label className="block rounded-[20px] bg-card px-4 py-3.5 shadow-card">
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
                    className="num mt-0.5 w-full bg-transparent text-[17px] tracking-[0.02em] text-ink outline-none placeholder:text-[#C0C3C8]"
                  />
                </label>

                <div className="rounded-[20px] bg-card px-4 py-4 shadow-card">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[14px] font-semibold text-ink">출생시간 모름</p>
                      <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                        시주 없이 년·월·일 세 기둥으로 계산
                      </p>
                    </div>
                    <Toggle on={unknownTime} onChange={setUnknownTime} label="출생시간 모름" />
                  </div>
                  {!unknownTime ? (
                    <label className="mt-3 block border-t border-line pt-3">
                      <span className="text-[11.5px] font-medium text-faint">태어난 시간</span>
                      <input
                        type="time"
                        value={birthTime}
                        onChange={(e) => setBirthTime(e.target.value)}
                        className="mt-1 w-full bg-transparent text-[16px] text-ink outline-none"
                      />
                    </label>
                  ) : null}
                </div>
              </div>
            </>
          )}
        </div>

        <div className="sticky bottom-0 -mx-6 mt-auto flex gap-2 bg-canvas/95 px-6 pb-2 pt-3 backdrop-blur">
          {step === 1 ? (
            <button
              onClick={() => setStep(0)}
              className="flex-1 rounded-2xl bg-card py-4 text-[15px] font-semibold text-[#5A5E64] shadow-card"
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
            className={`flex-[1.6] rounded-2xl py-4 text-[15px] font-bold transition-colors ${
              (step === 0 ? industry : canFinish)
                ? "bg-green text-white shadow-[0_14px_30px_-16px_rgba(0,112,74,0.7)]"
                : "bg-[#EDEFF2] text-[#A9ADB3]"
            }`}
          >
            {step === 0 ? "다음" : "계산 시작"}
          </button>
        </div>
        <p className="mt-3 text-center text-[11.5px] text-faint">판단은 참고 자료일 뿐, 결정은 언제나 본인 몫입니다.</p>
      </div>
    </div>
  );
}
