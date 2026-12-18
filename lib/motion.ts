"use client";

import { useEffect, useRef, useState } from "react";

/** 값이 0에서 목표까지 400ms 동안 차오르는 카운트업. 움직임 줄이기를 켜면 바로 목표값. */
export function useCountUp(target: number, duration = 400): number {
  const [value, setValue] = useState(target);
  const started = useRef(false);

  useEffect(() => {
    const reduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || duration <= 0) {
      setValue(target);
      return;
    }
    // 첫 프레임에 0 → 다음 프레임부터 차오르게 해, SSR 숫자와 어긋나지 않게 한다.
    const from = started.current ? value : 0;
    started.current = true;
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(from + (target - from) * eased));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, duration]);

  return value;
}

/** 화면에 처음 나타날 때 한 번만 — 스태거 등장용 지연값 */
export function useStagger(count: number, step = 60, base = 0): number[] {
  return Array.from({ length: count }, (_, i) => base + i * step);
}
