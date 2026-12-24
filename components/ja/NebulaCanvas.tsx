"use client";

/* キリ — ローディング専用の星空ワープ（Canvas 2D / 60fps）。
 *
 * 冷たい夜空の青(#7EB8D4)と月明かりの金(#E8D5A3)だけを使い、星が中心から
 * 全方位へ筋を引いて飛ぶ。動画ファイルは使わない。その場で描くので待ち時間がない。
 * 星雲は結果画面には出さない（結果は落ち着いた単色の夜）。
 */

import { useEffect, useRef } from "react";

interface Props {
  className?: string;
}

interface Star {
  angle: number;
  radius: number;
  speed: number;
  hue: number;
  size: number;
  twinkle: number;
}

interface Cloud {
  angle: number;
  dist: number;
  size: number;
  spin: number;
  sprite: HTMLCanvasElement;
  alpha: number;
  phase: number;
}

const STAR_RGB = ["230,236,244", "126,184,212", "190,215,235", "232,213,163"];

function makeSprite(r: number, g: number, b: number, seed: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const x = c.getContext("2d");
  if (x) {
    const grad = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, `rgba(${r},${g},${b},0.50)`);
    grad.addColorStop(0.3, `rgba(${r},${g},${b},0.22)`);
    grad.addColorStop(0.62, `rgba(${r},${g},${b},0.07)`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = grad;
    x.fillRect(0, 0, 256, 256);
    let s = seed;
    const rand = () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
    x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 30; i += 1) {
      const a = rand() * Math.PI * 2;
      const d = rand() * 96;
      const rr = 8 + rand() * 24;
      const px = 128 + Math.cos(a) * d;
      const py = 128 + Math.sin(a) * d;
      const g2 = x.createRadialGradient(px, py, 0, px, py, rr);
      g2.addColorStop(0, `rgba(${r},${g},${b},${0.04 + rand() * 0.08})`);
      g2.addColorStop(1, "rgba(0,0,0,0)");
      x.fillStyle = g2;
      x.beginPath();
      x.arc(px, py, rr, 0, Math.PI * 2);
      x.fill();
    }
  }
  return c;
}

function makeCore(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const x = c.getContext("2d");
  if (x) {
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(226,240,250,0.80)");
    g.addColorStop(0.16, "rgba(158,206,230,0.46)");
    g.addColorStop(0.42, "rgba(96,150,196,0.18)");
    g.addColorStop(0.72, "rgba(52,86,140,0.05)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
  }
  return c;
}

export default function NebulaCanvas({ className }: Props) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    const reduced = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let cssW = 1;
    let cssH = 1;
    let dpr = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      cssW = Math.max(1, Math.round(rect.width));
      cssH = Math.max(1, Math.round(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = "#0B0F1A";
      ctx.fillRect(0, 0, cssW, cssH);
    };
    resize();

    const sprites = [
      makeSprite(126, 184, 212, 11), // 星光の青
      makeSprite(64, 110, 160, 23), // 深い青
      makeSprite(206, 224, 238, 37), // 氷白
      makeSprite(36, 54, 96, 53), // 夜の紺
      makeSprite(232, 213, 163, 71), // 月明かりの金（少量）
    ];

    const clouds: Cloud[] = Array.from({ length: 9 }, (_, i) => ({
      angle: (i / 9) * Math.PI * 2 + i * 0.61,
      dist: 0.14 + ((i * 7) % 5) * 0.085,
      size: 0.48 + ((i * 3) % 4) * 0.16,
      spin: (i % 2 === 0 ? 1 : -1) * (0.08 + ((i * 5) % 3) * 0.03),
      sprite: sprites[i % 4 === 4 ? 4 : i % 4],
      alpha: 0.36 + ((i * 2) % 3) * 0.12,
      phase: i * 1.37,
    }));
    clouds[8].sprite = sprites[4];
    clouds[8].alpha = 0.14;

    const core = makeCore();

    const starCount = reduced ? 60 : 280;
    const stars: Star[] = [];
    const spawn = (initial: boolean): Star => {
      const angle = Math.random() * Math.PI * 2;
      const radius = initial ? 0.04 + Math.pow(Math.random(), 0.62) * 0.98 : 0.015 + Math.random() * 0.08;
      const hueRoll = Math.random();
      return {
        angle,
        radius,
        speed: 0.5 + Math.random() * 0.85,
        hue: hueRoll < 0.52 ? 0 : hueRoll < 0.8 ? 1 : hueRoll < 0.94 ? 2 : 3,
        size: 0.55 + Math.random() * 1.45,
        twinkle: Math.random() * Math.PI * 2,
      };
    };
    for (let i = 0; i < starCount; i += 1) stars.push(spawn(true));

    const drawScene = (dt: number, t: number) => {
      const cx = cssW / 2;
      const cy = cssH / 2;
      const maxR = Math.hypot(cx, cy) * 1.04;

      /* 残像 — 前フレームを薄く塗って星の筋を残す */
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(11,15,26,0.42)";
      ctx.fillRect(0, 0, cssW, cssH);

      /* 星雲 — 加算でゆっくり回す */
      ctx.globalCompositeOperation = "lighter";
      for (const c of clouds) {
        const a = c.angle + t * c.spin * 1.9;
        const d = c.dist * maxR * (0.92 + 0.08 * Math.sin(t * 0.5 + c.phase));
        const breathe = 1 + 0.16 * Math.sin(t * 1.1 + c.phase);
        const size = c.size * maxR * breathe;
        const x = cx + Math.cos(a) * d;
        const y = cy + Math.sin(a) * d;
        ctx.globalAlpha = Math.min(1, c.alpha * (0.72 + 0.28 * Math.sin(t * 0.7 + c.phase)) * 0.5);
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(a + t * c.spin * 0.8);
        ctx.drawImage(c.sprite, -size / 2, -size / 2, size, size);
        ctx.restore();
      }

      /* 中心の光 — 吸い込まれる先（控えめに） */
      const coreSize = maxR * 1.15 * (1 + 0.05 * Math.sin(t * 1.6));
      ctx.globalAlpha = 0.62;
      ctx.drawImage(core, cx - coreSize / 2, cy - coreSize / 2, coreSize, coreSize);

      /* 星 — 放射ワープ */
      const growK = reduced ? 0 : 2.55;
      for (const s of stars) {
        const prevR = s.radius;
        if (!reduced) {
          s.radius *= Math.exp(dt * s.speed * growK);
          s.angle += dt * (0.5 + 0.95 / (0.2 + s.radius * 3.2));
        }
        if (s.radius > 1.08) {
          Object.assign(s, spawn(false));
          continue;
        }
        const cos = Math.cos(s.angle);
        const sin = Math.sin(s.angle);
        const px = cx + cos * prevR * maxR;
        const py = cy + sin * prevR * maxR;
        const nx = cx + cos * s.radius * maxR;
        const ny = cy + sin * s.radius * maxR;

        const rgb = STAR_RGB[s.hue] ?? STAR_RGB[0];
        const fadeIn = Math.min(1, Math.max(0, (s.radius - 0.02) * 5.5));
        const tw = reduced ? 0.85 : 0.66 + 0.34 * Math.sin(t * (1.6 + (s.hue % 3)) + s.twinkle);
        const alpha = Math.min(1, fadeIn * (0.32 + s.radius * 1.05) * tw);
        if (alpha <= 0.01) continue;

        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = `rgb(${rgb})`;
        ctx.lineWidth = Math.max(0.6, s.size * (0.5 + s.radius * 1.35));
        ctx.lineCap = "round";
        if (!reduced) {
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(nx, ny);
          ctx.stroke();
        }
        ctx.fillStyle = `rgb(${rgb})`;
        ctx.beginPath();
        ctx.arc(nx, ny, Math.max(0.4, s.size * (0.42 + s.radius * 0.7)), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    if (reduced) {
      drawScene(0, 0);
      const ro = new ResizeObserver(() => {
        resize();
        drawScene(0, 0);
      });
      ro.observe(canvas);
      return () => ro.disconnect();
    }

    let raf = 0;
    let last = performance.now();
    let elapsed = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      elapsed += dt;
      drawScene(dt, elapsed);
      raf = window.requestAnimationFrame(frame);
    };
    raf = window.requestAnimationFrame(frame);

    const ro = new ResizeObserver(() => resize());
    ro.observe(canvas);

    return () => {
      window.cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return <canvas ref={ref} className={className ?? "kiri-canvas"} aria-hidden="true" />;
}
