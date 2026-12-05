"use client";

import { useEffect, useState } from "react";

/**
 * 비서무당 마스코트 — 3D 라벤더 퍼 캐릭터.
 * 눈 깜빡임과 금테 안경 고쳐 쓰는 동작을 이미지 프레임 전환으로 재생하고,
 * 숨쉬는 듯한 float 위에 터치하면 살짝 튀는 spring 반응을 얹는다.
 * 모든 프레임은 같은 좌표계(560x560)로 만들어져 겹쳐도 어긋나지 않는다.
 */
export function Mascot({
  size = 96,
  variant = "hero",
  className = "",
  priority = false,
  interactive = false,
}: {
  size?: number;
  variant?: "hero" | "compact";
  className?: string;
  priority?: boolean;
  interactive?: boolean;
}) {
  const [blink, setBlink] = useState(false);
  const [adjust, setAdjust] = useState(false);
  const [popKey, setPopKey] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reduced) return;
    let alive = true;
    const timers: number[] = [];
    const later = (fn: () => void, ms: number) => {
      timers.push(window.setTimeout(fn, ms));
    };

    const scheduleBlink = () => {
      const gap = 3200 + Math.random() * 3600;
      later(() => {
        if (!alive) return;
        setBlink(true);
        later(() => alive && setBlink(false), 120);
        // 가끔 두 번 깜빡임
        if (Math.random() < 0.24) {
          later(() => {
            if (!alive) return;
            setBlink(true);
            later(() => alive && setBlink(false), 110);
          }, 300);
        }
        scheduleBlink();
      }, gap);
    };

    const scheduleAdjust = () => {
      const gap = 9000 + Math.random() * 7000;
      later(() => {
        if (!alive) return;
        setAdjust(true);
        later(() => alive && setAdjust(false), 620);
        scheduleAdjust();
      }, gap);
    };

    // 평상시에도 가끔 살짝 통통 — 10~15초 사이 무작위로 한 번씩.
    const schedulePop = () => {
      const gap = 10000 + Math.random() * 5000;
      later(() => {
        if (!alive) return;
        setPopKey((k) => k + 1);
        schedulePop();
      }, gap);
    };

    scheduleBlink();
    scheduleAdjust();
    schedulePop();

    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [reduced]);

  const poke = () => {
    if (reduced) return;
    // key 를 바꿔 애니메이션을 처음부터 다시 재생한다.
    setPopKey((k) => k + 1);
  };

  const isCompact = variant === "compact";
  const shadow = isCompact
    ? "drop-shadow(0 2px 3px rgba(76,44,120,0.20))"
    : "drop-shadow(0 18px 26px rgba(76,44,120,0.18))";

  const art = (
    <div className="relative h-full w-full select-none" aria-hidden="true">
      <div className="absolute inset-0" style={{ filter: shadow }}>
        <div className={`absolute inset-0 ${reduced ? "" : "mascot-float"}`}>
          <div
            key={`pop-${popKey}`}
            className={`absolute inset-0 ${popKey > 0 && !reduced ? "mascot-pop" : ""}`}
          >
            <div className={`absolute inset-0 ${adjust && !reduced ? "mascot-tilt" : ""}`}>
              {/* 눈 뜬 프레임 — 바닥에 항상 opacity 1 로 깔아 둔다(깜빡임 때 배경이 비치지 않도록). */}
              <img
                src="/mascot/mascot-body.webp"
                alt=""
                width={size}
                height={size}
                draggable={false}
                fetchPriority={priority ? "high" : "auto"}
                className="absolute inset-0 h-full w-full object-contain"
              />
              {/* 눈 감은 프레임 — 위에만 opacity 0↔1 로 덮어 깜빡인다. */}
              <img
                src="/mascot/mascot-body-blink.webp"
                alt=""
                width={size}
                height={size}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain transition-opacity duration-[100ms] ease-out"
                style={{ opacity: blink ? 1 : 0 }}
              />
              {/* 금테 안경 — 살짝 밀어 올렸다 제자리로 */}
              <img
                src="/mascot/mascot-glasses.webp"
                alt=""
                width={size}
                height={size}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain"
                style={{
                  transform: adjust
                    ? "translateY(-3.2%) scale(1.02) rotate(-0.6deg)"
                    : "translateY(0) scale(1) rotate(0deg)",
                  transition: "transform 300ms cubic-bezier(.34,1.4,.64,1)",
                  transformOrigin: "50% 50%",
                }}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (!interactive) {
    return (
      <div className={`pointer-events-none shrink-0 ${className}`} style={{ width: size, height: size }}>
        {art}
      </div>
    );
  }

  return (
    <button
      type="button"
      onPointerDown={poke}
      onClick={poke}
      aria-label="비서무당 마스코트 — 눌러 보기"
      className={`shrink-0 rounded-[32px] outline-none focus-visible:ring-2 focus-visible:ring-green/40 ${className}`}
      style={{ width: size, height: size }}
    >
      {art}
    </button>
  );
}
