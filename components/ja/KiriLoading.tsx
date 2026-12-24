"use client";

import NebulaCanvas from "./NebulaCanvas";

export const KIRI_LOADING_STEPS = [
  "生年月日・節気から命式を算出中…",
  "星雲と大運の配置をマッピング中…",
  "今月のタロットを一枚抽出中…",
];

function CheckMark() {
  return (
    <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
      <path
        d="M2.3 6.5 4.9 9.1 9.7 3.3"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function KiriLoading({ step }: { step: number }) {
  return (
    <div className="kiri-loading" role="status" aria-live="polite" aria-label="鑑定中">
      <NebulaCanvas className="kiri-loading-canvas" />
      <div className="kiri-loading-scrim" aria-hidden="true" />
      <div className="kiri-loading-center">
        <div className="kiri-loading-ring" aria-hidden="true">
          <span className="kiri-loading-ring-line" />
          <span className="kiri-loading-ring-core">キリ</span>
        </div>
        <p className="kiri-loading-title">鑑定中</p>
        <ul className="kiri-steps">
          {KIRI_LOADING_STEPS.map((text, i) => {
            const past = i < step;
            const active = i === step;
            return (
              <li
                key={text}
                className={`kiri-step${past ? " is-past" : ""}${active ? " is-active" : ""}`}
                aria-current={active ? "step" : undefined}
              >
                <span className="kiri-step-mark" aria-hidden="true">
                  {past ? <CheckMark /> : <span className="kiri-step-dot" />}
                </span>
                <span className="kiri-step-text">{text}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
