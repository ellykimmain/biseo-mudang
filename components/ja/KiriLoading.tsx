"use client";

export const KIRI_LOADING_STEPS = [
  "命式を算出中",
  "今年の流れを照合中",
  "今の一手を整えています",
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

/** 鑑定中 — 星雲の動画(ループ・無音)を全画面に敷き、暗いベールの上に 3 段のチェックを重ねる。 */
export default function KiriLoading({ step }: { step: number }) {
  return (
    <div className="kiri-loading" role="status" aria-live="polite" aria-label="鑑定中">
      <video
        className="kiri-loading-video"
        src="/ja/kiri-nebula.mp4"
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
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
