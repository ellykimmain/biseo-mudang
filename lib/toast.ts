"use client";

/** 아주 작은 토스트 — 저장 공간 부족처럼 화면을 멈추지 않고 알려야 할 때만 쓴다. */

export type ToastTone = "info" | "error";

export interface ToastDetail {
  message: string;
  tone: ToastTone;
}

const EVENT = "bm:toast";

export function toast(message: string, tone: ToastTone = "info") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastDetail>(EVENT, { detail: { message, tone } }));
}

export function onToast(handler: (detail: ToastDetail) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<ToastDetail>).detail);
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}
