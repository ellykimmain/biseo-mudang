"use client";

import { INDUSTRIES, INDUSTRY_ORDER } from "@/lib/industries";
import type { IndustryKey } from "@/lib/types";
import { Icon } from "@/components/ui";

export function IndustryOptions({
  current,
  onPick,
}: {
  current: IndustryKey | null;
  onPick: (key: IndustryKey) => void;
}) {
  return (
    <div className="space-y-2">
      {INDUSTRY_ORDER.map((key) => {
        const item = INDUSTRIES[key];
        const on = item.key === current;
        return (
          <button
            key={key}
            onClick={() => onPick(key)}
            aria-pressed={on}
            className={`flex w-full items-center justify-between gap-3 rounded-[20px] px-4 py-3.5 text-left transition-colors ${
              on ? "bg-green-soft" : "bg-card shadow-card"
            }`}
          >
            <span className="min-w-0">
              <span className={`block text-[15px] font-bold tracking-[-0.02em] ${on ? "text-green" : "text-ink"}`}>
                {item.label}
              </span>
              <span className={`mt-0.5 block text-[12.5px] leading-relaxed ${on ? "text-green/70" : "text-muted"}`}>
                {item.desc}
              </span>
            </span>
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                on ? "bg-green text-white" : "bg-canvas text-transparent"
              }`}
            >
              <Icon name="check" size={12} strokeWidth={2.6} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
