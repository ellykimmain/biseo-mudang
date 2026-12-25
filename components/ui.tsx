"use client";

import { ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { STATUS_HEX, STATUS_LABEL } from "@/lib/status";
import type { Status } from "@/lib/types";

/* ── 아이콘 ───────────────────────────────────────── */

type IconName =
  | "home"
  | "calendar"
  | "people"
  | "settings"
  | "plus"
  | "chevron"
  | "arrow"
  | "check"
  | "close"
  | "back"
  | "bell"
  | "gear";

const PATHS: Record<IconName, ReactNode> = {
  home: <path d="M4 10.4 12 3.8l8 6.6V19a1.6 1.6 0 0 1-1.6 1.6h-3.9v-5.7H9.5v5.7H5.6A1.6 1.6 0 0 1 4 19z" />,
  calendar: (
    <>
      <rect x="3.6" y="5" width="16.8" height="15" rx="4" />
      <path d="M3.6 9.6h16.8M8 3.4v3M16 3.4v3" />
      <circle cx="8.4" cy="14.4" r="1.15" />
      <circle cx="12" cy="14.4" r="1.15" />
      <circle cx="15.6" cy="14.4" r="1.15" />
    </>
  ),
  people: (
    <>
      <circle cx="9.2" cy="8.4" r="3.1" />
      <path d="M3.6 19c.5-2.9 2.8-4.5 5.6-4.5s5.1 1.6 5.6 4.5" />
      <path d="M15.8 5.9a3 3 0 0 1 0 5.6M17 14.6c1.8.5 3 1.9 3.3 4.1" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7.5h8M16.5 7.5H20M4 16.5h3.5M12 16.5h8" />
      <circle cx="14.2" cy="7.5" r="2.2" />
      <circle cx="9.7" cy="16.5" r="2.2" />
    </>
  ),
  plus: <path d="M12 5.5v13M5.5 12h13" />,
  chevron: <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  arrow: <path d="M4.5 12h14M13 6.5l5.5 5.5-5.5 5.5" />,
  check: <path d="M5 12.4l4.4 4.3L19 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  bell: (
    <>
      <path d="M6.2 10.2a5.8 5.8 0 0 1 11.6 0c0 4.1 1.4 5.5 1.4 5.5H4.8s1.4-1.4 1.4-5.5Z" />
      <path d="M10.2 19a2 2 0 0 0 3.6 0" />
    </>
  ),
  gear: (
    <>
      <circle cx="12" cy="12" r="3.1" />
      <path d="M12 3.4v2M12 18.6v2M3.4 12h2M18.6 12h2M5.9 5.9l1.4 1.4M16.7 16.7l1.4 1.4M18.1 5.9l-1.4 1.4M7.3 16.7l-1.4 1.4" />
    </>
  ),
};

export function Icon({
  name,
  size = 20,
  className = "",
  strokeWidth = 1.7,
  filled = false,
}: {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
  filled?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={filled ? 0 : strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}

/* ── 표면 ─────────────────────────────────────────── */

export function Card({
  children,
  className = "",
  as = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section";
}) {
  const Tag = as;
  return <Tag className={`rounded-card bg-card shadow-card ${className}`}>{children}</Tag>;
}

export function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`text-[12.5px] font-semibold tracking-[0.08em] text-faint ${className}`}>{children}</p>
  );
}

/* ── 알약 ─────────────────────────────────────────── */

type Tone = "green" | "greenSolid" | "neutral" | "amber" | "red" | "onDark";

const TONE: Record<Tone, string> = {
  green: "bg-green-soft text-green",
  greenSolid: "bg-green text-white",
  neutral: "bg-[#F1F2F4] text-[#6B6F76]",
  amber: "bg-amber-soft text-[#9A6B00]",
  red: "bg-red-soft text-red",
  onDark: "bg-white/10 text-white/70",
};

export function Pill({
  tone = "green",
  children,
  className = "",
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-3.5 py-2 text-[13.5px] font-semibold leading-none ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function StatusDot({ status, size = 6, className = "" }: { status: Status; size?: number; className?: string }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full ${className}`}
      style={{ width: size, height: size, backgroundColor: STATUS_HEX[status] }}
    />
  );
}

export function StatusPill({ status, label }: { status: Status; label?: string }) {
  const tone: Tone = status === "good" ? "green" : status === "avoid" ? "red" : "amber";
  return (
    <Pill tone={tone} className="gap-1.5">
      <StatusDot status={status} size={5} />
      {label ?? STATUS_LABEL[status]}
    </Pill>
  );
}

export function GradeBadge({
  grade,
  tone,
  size = "sm",
  label = "궁합",
}: {
  grade: string;
  tone: "a" | "b" | "c";
  size?: "sm" | "lg";
  label?: string;
}) {
  const color = tone === "a" ? "#00704A" : tone === "b" ? "#9A6B00" : "#D14343";
  if (size === "lg") {
    return (
      <div className="text-right">
        <p className="text-[12px] font-semibold tracking-[0.08em]" style={{ color }}>
          {label}
        </p>
        <p className="mt-1 text-[34px] font-bold leading-none tracking-[-0.04em]" style={{ color }}>
          {grade}
        </p>
      </div>
    );
  }
  return (
    <span
      className="inline-flex min-w-[30px] items-center justify-center rounded-full px-2 py-1 text-[12.5px] font-bold"
      style={{ color, backgroundColor: `${color}14` }}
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
      className={`relative h-[28px] w-[48px] shrink-0 rounded-full transition-colors duration-200 ${
        on ? "bg-green" : "bg-[#E3E5E8]"
      }`}
    >
      <span
        className={`absolute top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-all duration-200 ${
          on ? "left-[23px]" : "left-[3px]"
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
      <button aria-label="닫기" onClick={onClose} className="absolute inset-0 bg-black/30 backdrop-blur-[2px]" />
      <div className="animate-sheet-up relative max-h-[90vh] w-full max-w-[440px] overflow-hidden rounded-t-[28px] bg-card pb-6 shadow-[0_-20px_60px_-30px_rgba(0,0,0,0.4)]">
        <div className="flex justify-center pt-3.5">
          <span className="h-1 w-10 rounded-full bg-[#E3E5E8]" />
        </div>
        <div className="flex items-start justify-between px-6 pt-4">
          <div>
            <h2 className="text-[20px] font-bold tracking-[-0.03em] text-ink">{title}</h2>
            {subtitle ? <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{subtitle}</p> : null}
          </div>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="grid h-9 w-9 place-items-center rounded-full bg-[#F2F3F5] text-[#8A8E94] transition-colors hover:bg-[#E9EAED]"
          >
            <Icon name="close" size={15} />
          </button>
        </div>
        <div className="no-scrollbar max-h-[calc(90vh-104px)] overflow-y-auto px-6 pt-5">{children}</div>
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
      <button aria-label="닫기" onClick={onClose} className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" />
      <div className="animate-fade-in relative w-full max-w-[340px] rounded-[26px] bg-card p-6 shadow-lift">
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-ink">{title}</h2>
          <button
            onClick={onClose}
            aria-label="닫기"
            className="grid h-8 w-8 place-items-center rounded-full bg-[#F2F3F5] text-[#8A8E94]"
          >
            <Icon name="close" size={14} />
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
  { key: "today", label: "오늘", icon: "home" },
  { key: "calendar", label: "3색 달력", icon: "calendar" },
  { key: "people", label: "궁합", icon: "people" },
  { key: "settings", label: "설정", icon: "settings" },
];

export function TabBar({ active, onChange }: { active: TabKey; onChange: (key: TabKey) => void }) {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 mx-auto w-full max-w-[440px] border-t border-[#ECEEF1] bg-white/95 shadow-tab backdrop-blur-xl">
      <div className="flex items-stretch justify-around px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-2">
        {TAB_ITEMS.map((item) => {
          const on = active === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              aria-current={on ? "page" : undefined}
              className="flex min-h-[54px] flex-1 flex-col items-center justify-center gap-1.5 rounded-2xl py-1.5"
            >
              <Icon
                name={item.icon}
                size={24}
                filled={on && item.key === "today"}
                strokeWidth={on ? 2 : 1.65}
                className={on ? "text-green" : "text-[#A3A7AD]"}
              />
              <span
                className={`text-[12.5px] tracking-[-0.01em] ${on ? "font-bold text-green" : "font-medium text-[#9CA0A6]"}`}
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
  return <p className="mt-6 px-2 text-center text-[11.5px] leading-[1.7] text-faint">{text}</p>;
}

/* ── 헤더 ─────────────────────────────────────────── */

export function BrandRow({
  modeLabel,
  onMode,
  onSettings,
}: {
  modeLabel: string;
  onMode: () => void;
  onSettings: () => void;
}) {
  return (
    <header className="flex items-center justify-between px-5 pb-1 pt-4">
      <h1 className="text-[21px] font-bold tracking-[-0.045em] text-ink">비서무당</h1>
      <div className="flex items-center gap-2">
        <a
          href="/ja"
          hrefLang="ja"
          lang="ja"
          aria-label="日本語版 キリ"
          className="rounded-full px-1.5 py-2 text-[12px] font-semibold leading-none text-[#8A8E94] transition-colors hover:bg-black/5"
        >
          日本語
        </a>
        <button
          onClick={onMode}
          className="flex items-center gap-1 rounded-full bg-green-soft px-3.5 py-2 text-[12.5px] font-semibold leading-none text-green"
        >
          {modeLabel}
          <Icon name="chevron" size={11} strokeWidth={2.2} className="rotate-90" />
        </button>
        <button
          onClick={onSettings}
          aria-label="설정"
          className="grid h-9 w-9 place-items-center rounded-full text-[#6E7278] transition-colors hover:bg-black/5"
        >
          <Icon name="settings" size={21} strokeWidth={1.7} />
        </button>
      </div>
    </header>
  );
}
