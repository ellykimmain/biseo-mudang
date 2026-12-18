"use client";

import { useEffect, useState } from "react";
import { onToast, type ToastDetail } from "@/lib/toast";

export function Toaster() {
  const [items, setItems] = useState<(ToastDetail & { id: number })[]>([]);

  useEffect(
    () =>
      onToast((detail) => {
        const id = Date.now() + Math.random();
        setItems((prev) => [...prev.slice(-2), { ...detail, id }]);
        window.setTimeout(() => setItems((prev) => prev.filter((item) => item.id !== id)), 2800);
      }),
    [],
  );

  if (items.length === 0) return null;

  return (
    <div className="pointer-events-none fixed top-[62px] left-0 right-0 z-[70] mx-auto flex w-full max-w-[440px] flex-col items-center gap-2 px-5">
      {items.map((item) => (
        <p
          key={item.id}
          role="status"
          className={`animate-ribbon-in w-full rounded-[16px] px-4 py-3 text-center text-[13px] font-semibold leading-snug shadow-lift ${
            item.tone === "error" ? "bg-[#2A1416] text-white" : "bg-night text-white"
          }`}
        >
          {item.message}
        </p>
      ))}
    </div>
  );
}
