"use client";

import { useState } from "react";
import KiriTarotGlyph from "./KiriTarotGlyph";
import type { KiriElementBar, KiriResult } from "@/lib/kiri-types";

function XLogo() {
  return (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

const LUCKY_SWATCH: Record<string, string> = {
  深緑: "#3E7C69",
  朱赤: "#B25A45",
  山吹: "#C7A046",
  "白・シルバー": "#D9DEE7",
  紺: "#22345A",
};

/** 五行のミニマル円形ダイアグラム（相生の順に五角形へ並べる）。 */
function ElementRing({ elements, strongest }: { elements: KiriElementBar[]; strongest: string }) {
  const cx = 110;
  const cy = 110;
  const r = 72;
  const pts = elements.map((_, i) => {
    const a = ((-90 + i * 72) * Math.PI) / 180;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  });
  return (
    <svg viewBox="0 0 220 220" className="kiri-el-ring" role="img" aria-label="五行バランス">
      <circle cx={cx} cy={cy} r={r} className="kiri-ring-guide" />
      <polygon points={pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")} className="kiri-ring-web" />
      {elements.map((e, i) => {
        const p = pts[i];
        const dim = e.count === 0;
        const isStrong = e.key === strongest;
        return (
          <g key={e.key}>
            <circle
              cx={p.x}
              cy={p.y}
              r={21}
              fill={dim ? "rgba(11,15,26,0.9)" : "rgba(126,184,212,0.07)"}
              stroke={dim ? "#8B93A7" : e.color}
              strokeWidth={isStrong ? 1.8 : 1.1}
              strokeDasharray={dim ? "3 4" : undefined}
              opacity={dim ? 0.6 : 1}
            />
            <text x={p.x} y={p.y - 1} textAnchor="middle" className="kiri-ring-key" fill={dim ? "#8B93A7" : e.color}>
              {e.key}
            </text>
            <text x={p.x} y={p.y + 13} textAnchor="middle" className="kiri-ring-count" fill="#8B93A7">
              {e.count}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export default function KiriResultView({
  result,
  onReset,
}: {
  result: KiriResult;
  onReset: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const shareHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(result.shareText)}`;
  const {
    heading,
    pillars,
    dayMaster,
    elements,
    elementNote,
    temperament,
    flow,
    daYun,
    card,
    todayFortune,
    oneLinerMeta,
    tarot,
    lucky,
    footnote,
  } = result;

  return (
    <div className="kiri-result">
      {/* ① シェアカード — 夜のメモ帳に残した一文 */}
      <section className="kiri-card" aria-label={card.label}>
        <p className="kiri-card-main">{card.main}</p>
        <span className="kiri-card-rule" aria-hidden="true" />
        <p className="kiri-card-sub">{card.sub}</p>
        <span className="kiri-card-divider" aria-hidden="true" />
        <p className="kiri-card-label">{card.label}</p>
        <p className="kiri-card-meta">{oneLinerMeta}</p>
        <p className="kiri-card-watermark" aria-hidden="true">
          キリ
        </p>
      </section>
      <div className="kiri-share-row">
        <a className="kiri-share" href={shareHref} target="_blank" rel="noopener noreferrer">
          <XLogo />
          <span>Xで結果をシェア</span>
        </a>
      </div>

      {/* ② 四柱命式 */}
      <section className="kiri-section kiri-chart" aria-label="四柱命式">
        <div className="kiri-section-head">
          <h2 className="kiri-h2">
            四柱命式<em>FOUR PILLARS</em>
          </h2>
          <span className="kiri-chip">{dayMaster.label}</span>
        </div>

        <div className="kiri-pillars" role="table" aria-label="年柱・月柱・日柱・時柱">
          {pillars.map((cell) => (
            <div
              className={`kiri-pillar${cell.key === "day" ? " is-day" : ""}${cell.unknown ? " is-unknown" : ""}`}
              role="columnheader"
              key={cell.key}
            >
              <span className="kiri-pillar-label">{cell.label}</span>
              {cell.unknown ? (
                <span className="kiri-pillar-unknown">時刻未詳</span>
              ) : (
                <>
                  <span className="kiri-pillar-stem" style={{ color: cell.elementColor }}>
                    {cell.stem}
                  </span>
                  <span className="kiri-pillar-branch">{cell.branch}</span>
                  <span className="kiri-pillar-sub">
                    {cell.stemElement}・{cell.branchElement}
                  </span>
                  <span className="kiri-pillar-animal">{cell.branchAnimal}</span>
                </>
              )}
            </div>
          ))}
        </div>

        <div className="kiri-chart-mid">
          <ElementRing elements={elements} strongest={elementNote.strongest} />
          <div className="kiri-chart-side">
            <span className="kiri-chart-cap">日主</span>
            <p className="kiri-daymaster">
              <strong>{dayMaster.kanji}</strong>
              <span className="kiri-daymaster-reading">{dayMaster.reading}</span>
              <span className="kiri-daymaster-el">
                {dayMaster.yinYang}の{dayMaster.element}
              </span>
            </p>
          </div>
        </div>
        <dl className="kiri-el-facts">
          <div>
            <dt>強い</dt>
            <dd>{elementNote.strongest}</dd>
          </div>
          <div>
            <dt>薄い</dt>
            <dd>{elementNote.weakest}</dd>
          </div>
          {elementNote.missing.length > 0 && (
            <div>
              <dt>不足</dt>
              <dd>{elementNote.missing.join("・")}</dd>
            </div>
          )}
          <div>
            <dt>{lucky.label}</dt>
            <dd>
              <i style={{ background: LUCKY_SWATCH[lucky.color] ?? "#7EB8D4" }} aria-hidden="true" />
              {lucky.color}
            </dd>
          </div>
        </dl>

        <div className="kiri-block">
          <h3 className="kiri-h3">気質</h3>
          <p className="kiri-text">{temperament}</p>
        </div>

        {/* 今日の運勢 — 今日の日柱 × 日主 */}
        <section className="kiri-today" aria-label={todayFortune.label}>
          <div className="kiri-today-head">
            <h3 className="kiri-h3">
              {todayFortune.label}
              <span className="kiri-h3-sub">TODAY</span>
            </h3>
            <span className="kiri-chip">
              {todayFortune.dayPillar}・{todayFortune.tenGod}
            </span>
          </div>
          <p className="kiri-today-date">
            {todayFortune.dateLabel}・{todayFortune.dayPillarReading}
          </p>
          <p className="kiri-today-one">
            <span className="kiri-today-one-label">{todayFortune.oneLineLabel}</span>
            {todayFortune.headline}
          </p>
          <dl className="kiri-today-facts">
            <div>
              <dt>やること</dt>
              <dd>{todayFortune.do}</dd>
            </div>
            <div>
              <dt>避けること</dt>
              <dd>{todayFortune.avoid}</dd>
            </div>
          </dl>
          <p className="kiri-today-meta">
            {todayFortune.dayPillar}（{todayFortune.dayPillarReading}）・{todayFortune.tenGod}／{todayFortune.stateLabel}
            ・{todayFortune.relationKind}（{todayFortune.relationText}）・{todayFortune.branchRelation}
          </p>
        </section>

        <div className="kiri-block">
          <h3 className="kiri-h3">
            {flow.yearNumber}年の流れ
            <span className="kiri-h3-sub">
              {flow.yearKanji}・{flow.tenGod}／{flow.stateLabel}
            </span>
          </h3>
          <p className="kiri-flow-head">{flow.headline}</p>
          <p className="kiri-text">{flow.body}</p>
          <p className="kiri-advice">
            <span className="kiri-advice-label">{heading.concernLabel}</span>
            {flow.concernAdvice}
          </p>
        </div>

        {daYun && (
          <p className="kiri-dayun">
            <span>大運</span>
            {daYun.text}
          </p>
        )}
      </section>

      {/* ③ 今月のタロット 1枚（細い線画） */}
      <section className="kiri-section kiri-tarot-panel" aria-label="今月のタロット">
        <div className="kiri-section-head">
          <h2 className="kiri-h2">
            今月のタロット<em>ONE CARD</em>
          </h2>
          <span className="kiri-chip is-quiet">タップでめくる</span>
        </div>

        <div className="kiri-tarot-stage">
          <button
            type="button"
            className={`kiri-tarot${flipped ? " is-flipped" : ""}`}
            onClick={() => setFlipped((v) => !v)}
            aria-pressed={flipped}
            aria-label={flipped ? "カードを裏に戻す" : "タロットカードをめくる"}
          >
            <span className="kiri-tarot-inner">
              <span className="kiri-tarot-face kiri-tarot-back">
                <span className="kiri-tarot-back-glyph" aria-hidden="true">
                  ✦
                </span>
                <span className="kiri-tarot-back-cap">TAP TO REVEAL</span>
                <span className="kiri-tarot-watermark">キリ</span>
              </span>
              <span className="kiri-tarot-face kiri-tarot-front">
                <span className="kiri-tarot-no">{tarot.number}</span>
                <KiriTarotGlyph index={tarot.index} className="kiri-tarot-art" />
                <span className="kiri-tarot-name">{tarot.name}</span>
                <span className="kiri-tarot-pos">
                  {tarot.reversed ? "今の配置" : "今の流れ"}：{tarot.keyword}
                </span>
              </span>
            </span>
          </button>
        </div>

        <p className="kiri-tarot-hint">{flipped ? "もう一度タップで戻す" : "カードをタップしてめくる"}</p>

        <div className={`kiri-reveal${flipped ? " is-open" : ""}`} aria-hidden={!flipped}>
          <p className="kiri-tarot-reading">{tarot.reading}</p>
          <div className="kiri-action">
            <span className="kiri-action-label">{tarot.actionLabel}</span>
            <p>{tarot.action}</p>
          </div>
        </div>
      </section>

      <footer className="kiri-footer">
        <p className="kiri-footnote">{footnote}</p>
        <button type="button" className="kiri-again" onClick={onReset}>
          もう一度占う
        </button>
      </footer>
    </div>
  );
}
