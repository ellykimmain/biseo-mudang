"use client";

import { useEffect, useState } from "react";
import { MASCOT_IMAGE, MASCOT_MOOD_LABEL, type MascotMood } from "@/lib/mascot";

/**
 * 비서무당 마스코트 — 3D 라벤더 퍼 캐릭터.
 * 표정은 mood 하나로 결정된다(점수 4단계 + 주말·공휴일 이불 + 동지 팥죽 + 크리스마스).
 * 기본 표정은 눈 깜빡임, 90점 이상은 통통 튀는 바운스, 나머지는 숨쉬는 float 위에
 * 터치하면 살짝 튀는 spring 반응을 얹는다. 모든 프레임은 560x560 같은 좌표계다.
 */
export function Mascot({
  size = 96,
  mood = "default",
  variant = "hero",
  className = "",
  priority = false,
  interactive = false,
}: {
  size?: number;
  mood?: MascotMood;
  variant?: "hero" | "compact";
  className?: string;
  priority?: boolean;
  interactive?: boolean;
}) {
  const [blink, setBlink] = useState(false);
  const [popKey, setPopKey] = useState(0);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const canBlink = mood === "default";

  useEffect(() => {
    if (reduced || !canBlink) return;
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

    scheduleBlink();

    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [reduced, canBlink]);

  // mood 가 바뀌면 눈 상태를 초기화한다(이불·팥죽 상태에서 깜빡임 프레임이 남지 않도록).
  useEffect(() => {
    setBlink(false);
  }, [mood]);

  const poke = () => {
    if (reduced) return;
    // key 를 바꿔 애니메이션을 처음부터 다시 재생한다.
    setPopKey((k) => k + 1);
  };

  const isCompact = variant === "compact";
  const shadow = isCompact
    ? "drop-shadow(0 2px 3px rgba(76,44,120,0.20))"
    : "drop-shadow(0 18px 26px rgba(76,44,120,0.18))";

  // 바운스는 90점 이상(신남)에서만, 나머지는 잔잔한 float.
  const motionClass = reduced ? "" : mood === "happy" ? "mascot-bounce" : "mascot-float";

  const art = (
    <div className="relative h-full w-full select-none" aria-hidden="true">
      <div className="absolute inset-0" style={{ filter: shadow }}>
        <div className={`absolute inset-0 ${motionClass}`}>
          <div
            key={`pop-${popKey}`}
            className={`absolute inset-0 ${popKey > 0 && !reduced ? "mascot-pop" : ""}`}
          >
            {/* 표정 프레임 — mood 가 바뀌면 부드럽게 갈아 끼운다. */}
            <img
              key={mood}
              src={MASCOT_IMAGE[mood]}
              alt=""
              width={size}
              height={size}
              draggable={false}
              fetchPriority={priority ? "high" : "auto"}
              className="mascot-mood-in absolute inset-0 h-full w-full object-contain"
            />
            {/* 눈 감은 프레임 — 기본 표정에서만 위에 opacity 0↔1 로 덮어 깜빡인다. */}
            {canBlink ? (
              <img
                src="/mascot/mood-default-blink.webp"
                alt=""
                width={size}
                height={size}
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain transition-opacity duration-[100ms] ease-out"
                style={{ opacity: blink ? 1 : 0 }}
              />
            ) : null}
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
      aria-label={`비서무당 마스코트 — ${MASCOT_MOOD_LABEL[mood]}. 눌러 보기`}
      className={`shrink-0 rounded-[32px] outline-none focus-visible:ring-2 focus-visible:ring-green/40 ${className}`}
      style={{ width: size, height: size }}
    >
      {art}
    </button>
  );
}
