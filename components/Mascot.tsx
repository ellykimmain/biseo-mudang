"use client";

import { useEffect, useRef, useState } from "react";

/**
 * 비서무당 마스코트 — 3D 라벤더 퍼 캐릭터.
 * 눈 깜빡임과 금테 안경 고쳐 쓰는 동작을 이미지 프레임 전환으로 재생한다.
 * 모든 프레임은 같은 좌표계(1254x1254)로 만들어져 겹쳐도 어긋나지 않는다.
 */
export function Mascot({
  size = 96,
  variant = "hero",
  className = "",
  priority = false,
}: {
  size?: number;
  variant?: "hero" | "compact";
  className?: string;
  priority?: boolean;
}) {
  const [blink, setBlink] = useState(false);
  const [adjust, setAdjust] = useState(false);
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

    scheduleBlink();
    scheduleAdjust();

    return () => {
      alive = false;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [reduced]);

  const isCompact = variant === "compact";
  const shadow = isCompact
    ? "drop-shadow(0 2px 3px rgba(76,44,120,0.22))"
    : "drop-shadow(0 14px 22px rgba(76,44,120,0.20))";

  return (
    <div
      className={`pointer-events-none relative shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <div className="absolute inset-0" style={{ filter: shadow }}>
        <div className={`absolute inset-0 ${reduced ? "" : "mascot-float"}`}>
          <div className={`absolute inset-0 ${adjust && !reduced ? "mascot-tilt" : ""}`}>
            {/* 눈 뜬 프레임 */}
            <img
              src="/mascot/mascot-body.webp"
              alt=""
              width={size}
              height={size}
              draggable={false}
              fetchPriority={priority ? "high" : "auto"}
              className="absolute inset-0 h-full w-full object-contain transition-opacity duration-[110ms] ease-out"
              style={{ opacity: blink ? 0 : 1 }}
            />
            {/* 눈 감은 프레임 */}
            <img
              src="/mascot/mascot-body-blink.webp"
              alt=""
              width={size}
              height={size}
              draggable={false}
              className="absolute inset-0 h-full w-full object-contain transition-opacity duration-[110ms] ease-out"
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
  );
}
