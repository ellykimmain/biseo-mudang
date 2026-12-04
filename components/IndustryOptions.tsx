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
            className={`flex w-full items-center justify-between rounded-xl border px-4 py-3.5 text-left transition-colors ${
              on ? "border-ink/80 bg-white" : "border-line bg-white/55 hover:bg-white"
            }`}
          >
            <span>
              <span className="block text-[15px] font-medium tracking-[-0.01em] text-ink">{item.label}</span>
              <span className="mt-1 block text-[12.5px] leading-relaxed text-ink/45">{item.desc}</span>
            </span>
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                on ? "bg-ink text-paper" : "border border-line text-transparent"
              }`}
            >
              <Icon name="check" size={11} strokeWidth={2.4} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
