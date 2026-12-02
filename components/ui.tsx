"use client";

import { ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { STATUS_HEX, STATUS_LABEL } from "@/lib/status";
import type { Status } from "@/lib/types";

/* ── 아이콘 ───────────────────────────────────────── */

type IconName = "today" | "calendar" | "people" | "settings" | "plus" | "chevron" | "check" | "close" | "back" | "doc";

const PATHS: Record<IconName, ReactNode> = {
  today: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.6 5.6l1.1 1.1M17.3 17.3l1.1 1.1M18.4 5.6l-1.1 1.1M6.7 17.3l-1.1 1.1" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 9.5h17M8 3.5v3M16 3.5v3" />
    </>
  ),
  people: (
    <>
      <circle cx="9.5" cy="8.5" r="3.2" />
      <path d="M3.8 19.2c.5-3 2.9-4.6 5.7-4.6s5.2 1.6 5.7 4.6" />
      <path d="M16.2 6.2a3 3 0 0 1 0 5.8M17.4 14.9c1.9.5 3.1 2 3.4 4.3" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  chevron: <path d="M9 6l6 6-6 6" />,
  check: <path d="M5 12.5l4.2 4.2L19 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M14 6l-6 6 6 6" />,
  doc: (
    <>
      <path d="M7 3.5h6.5L18 8v12.5H7z" />
      <path d="M13 3.5V8h5M9.5 12h6M9.5 15.5h4" />
    </>
  ),
};

export function Icon({
  name,
  size = 20,
  className = "",
  strokeWidth = 1.6,
}: {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

/* ── 상태 표시 ─────────────────────────────────────── */

export function StatusDot({ status, size = 5 }: { status: Status; size?: number }) {
  return (
    <span
      className="inline-block rounded-full"
      style={{ width: size, height: size, backgroundColor: STATUS_HEX[status] }}
    />
  );
}

export function StatusPill({ status, label }: { status: Status; label?: string }) {
  const bg: Record<Status, string> = {
    good: "rgba(47,107,79,0.08)",
    hold: "rgba(138,122,85,0.10)",
    avoid: "rgba(140,58,50,0.08)",
  };
  return (
    <span
      className="inline-flex min-w-[54px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 py-1 text-[10.5px] font-medium"
      style={{ backgroundColor: bg[status], color: STATUS_HEX[status], whiteSpace: "nowrap" }}
    >
      <StatusDot status={status} size={4} />
      {label ?? STATUS_LABEL[status]}
    </span>
  );
}

export function GradeBadge({
  grade,
  tone,
  size = "sm",
  variant = "default",
  label = "적합도",
}: {
  grade: string;
  tone: "a" | "b" | "c";
  size?: "sm" | "lg";
  variant?: "default" | "onDark";
  label?: string;
}) {
  const tones = {
    a: { color: "#2F6B4F", bg: "rgba(47,107,79,0.08)" },
    b: { color: "#8A6D3B", bg: "rgba(176,141,87,0.14)" },
    c: { color: "#8C3A32", bg: "rgba(140,58,50,0.08)" },
  }[tone];

  const onDark = variant === "onDark";
  const ink = onDark ? "#D9C39A" : tones.color;

  if (size === "lg") {
    return (
      <div
        className="grid h-[86px] w-[86px] shrink-0 place-items-center rounded-full"
        style={{
          border: `1px solid ${onDark ? "rgba(176,141,87,0.55)" : `${tones.color}55`}`,
          backgroundColor: onDark ? "rgba(255,255,255,0.03)" : tones.bg,
        }}
      >
        <div className="text-center leading-none">
          <p
            className="text-[9px] tracking-[0.16em]"
            style={{ color: onDark ? "rgba(250,250,248,0.45)" : tones.color }}
          >
            {label}
          </p>
          <p className="mt-1 text-[30px] font-semibold tracking-tight" style={{ color: ink }}>
            {grade}
          </p>
        </div>
      </div>
    );
  }

  return (
    <span
      className="inline-flex min-w-[30px] items-center justify-center rounded-md px-1.5 py-1 text-[11px] font-semibold"
      style={{ color: tones.color, backgroundColor: tones.bg }}
    >
      {grade}
    </span>
  );
}

/* ── 토글 ─────────────────────────────────────────── */

export function Toggle({
  on,
  onChange,
  label,
}: {
  on: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors ${
        on ? "bg-ink" : "bg-line"
      }`}
    >
      <span
        className={`absolute top-[3px] h-5 w-5 rounded-full bg-white shadow-sm transition-all ${
          on ? "left-[21px]" : "left-[3px]"
        }`}
      />
    </button>
  );
}

/* ── 패널 ─────────────────────────────────────────── */

export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center">
      <button
        aria-label="닫기"
        onClick={onClose}
        className="absolute inset-0 bg-ink/35 backdrop-blur-[2px]"
      />
      <div className="animate-sheet-up relative max-h-[90vh] w-full max-w-md overflow-hidden rounded-t-[22px] bg-paper pb-5 shadow-[0_-20px_60px_-30px_rgba(15,23,42,0.5)]">
        <div className="flex justify-center pt-3">
          <span className="h-1 w-9 rounded-full bg-ink/15" />
        </div>
        <div className="flex items-start justify-between px-5 pt-3">
          <div>
            <h2 className="text-[16px] font-semibold tracking-tight text-ink">{title}</h2>
            {subtitle ? <p className="mt-1 text-[11.5px] text-ink/45">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="grid h-8 w-8 place-items-center rounded-full text-ink/40 hover:bg-ink/5"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
        <div className="no-scrollbar max-h-[calc(90vh-92px)] overflow-y-auto px-5 pt-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center px-6">
      <button aria-label="닫기" onClick={onClose} className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" />
      <div className="animate-fade-in relative w-full max-w-[330px] rounded-2xl bg-paper p-5 shadow-lift">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold tracking-tight text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="grid h-7 w-7 place-items-center rounded-full text-ink/40 hover:bg-ink/5"
          >
            <Icon name="close" size={15} />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/* ── 탭 바 ────────────────────────────────────────── */

export type TabKey = "today" | "calendar" | "people" | "settings";

const TAB_ITEMS: { key: TabKey; label: string; icon: IconName }[] = [
  { key: "today", label: "오늘", icon: "today" },
  { key: "calendar", label: "캘린더", icon: "calendar" },
  { key: "people", label: "인물", icon: "people" },
  { key: "settings", label: "설정", icon: "settings" },
];

export function TabBar({ active, onChange }: { active: TabKey; onChange: (key: TabKey) => void }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 mx-auto w-full max-w-md border-t border-line bg-paper shadow-[0_-10px_24px_-18px_rgba(15,23,42,0.35)]">
      <div className="flex items-stretch justify-around px-3 pb-[max(8px,env(safe-area-inset-bottom))] pt-1.5">
        {TAB_ITEMS.map((item) => {
          const on = active === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              aria-current={on ? "page" : undefined}
              className="flex w-[72px] flex-col items-center gap-1 rounded-lg py-1.5"
            >
              <Icon name={item.icon} size={20} className={on ? "text-ink" : "text-ink/35"} strokeWidth={on ? 1.8 : 1.5} />
              <span
                className={`text-[10.5px] tracking-tight ${
                  on ? "font-semibold text-ink" : "font-medium text-ink/40"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export function Footnote({ text }: { text: string }) {
  return (
    <p className="mt-6 px-2 text-center text-[10px] leading-[1.7] text-ink/35">
      {text}
    </p>
  );
}

/* ── 헤더 ─────────────────────────────────────────── */

export function BrandRow({
  industryLabel,
  onIndustry,
  meta,
}: {
  industryLabel: string;
  onIndustry: () => void;
  meta?: string;
}) {
  return (
    <header className="flex items-center justify-between pb-1">
      <div className="flex items-center gap-2">
        <span className="grid h-[26px] w-[26px] place-items-center rounded-[8px] bg-ink text-[11px] font-semibold tracking-tight text-paper">
          비
        </span>
        <span className="text-[13.5px] font-semibold tracking-[-0.01em] text-ink">비서무당</span>
        {meta ? <span className="ml-1 text-[10.5px] text-ink/35">{meta}</span> : null}
      </div>
      <button
        onClick={onIndustry}
        className="flex items-center gap-1.5 rounded-full border border-line bg-white/70 px-2.5 py-1.5 text-[11px] font-medium text-ink/65"
      >
        {industryLabel}
        <Icon name="chevron" size={11} className="rotate-90 text-ink/30" />
      </button>
    </header>
  );
}
