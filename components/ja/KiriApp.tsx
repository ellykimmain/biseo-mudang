"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import KiriLoading, { KIRI_LOADING_STEPS } from "./KiriLoading";
import KiriResultView from "./KiriResultView";
import type { KiriConcern, KiriGender, KiriResult } from "@/lib/kiri-types";

const HOUR_OPTIONS = [
  "子の刻（23:00–01:00）",
  "丑の刻（01:00–03:00）",
  "寅の刻（03:00–05:00）",
  "卯の刻（05:00–07:00）",
  "辰の刻（07:00–09:00）",
  "巳の刻（09:00–11:00）",
  "午の刻（11:00–13:00）",
  "未の刻（13:00–15:00）",
  "申の刻（15:00–17:00）",
  "酉の刻（17:00–19:00）",
  "戌の刻（19:00–21:00）",
  "亥の刻（21:00–23:00）",
];

const GENDER_OPTIONS: { key: KiriGender; label: string }[] = [
  { key: "none", label: "未選択" },
  { key: "male", label: "男性" },
  { key: "female", label: "女性" },
];

const CONCERN_OPTIONS: { key: KiriConcern; label: string; hint: string }[] = [
  { key: "overall", label: "2027年の総合運", hint: "流れと一手" },
  { key: "love", label: "恋愛・人間関係", hint: "縁と距離" },
  { key: "work", label: "仕事・転機", hint: "動くか、待つか" },
  { key: "money", label: "金運", hint: "稼ぐか、守るか" },
  { key: "today", label: "今日の運勢", hint: "今日の日柱と一手" },
];

/* 鑑定中は最低 4.2 秒。3 段のチェックを 1.2 秒間隔で順に ✓ にし、最後の✓から少し置いて結果へ。 */
const MIN_LOADING_MS = 4200;
const STEP_TIMES = [1200, 2400, 3600];

/* 生年月日はブラウザのロケールに左右される input[type=date] を使わず、年・月・日の3セレクトで聞く。 */
const BIRTH_MIN_YEAR = 1900;
const TODAY = new Date();
const BIRTH_MAX_YEAR = TODAY.getFullYear();
/** 新しい年から並べる（2026 → 1900）。1990年代がすぐ手の届く位置に来る。 */
const YEAR_OPTIONS = Array.from(
  { length: BIRTH_MAX_YEAR - BIRTH_MIN_YEAR + 1 },
  (_, i) => BIRTH_MAX_YEAR - i,
);
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);

/** その年月の日数。年が未選択の2月は閏年(2024)基準で29日まで許す。 */
function daysInMonth(year: number | null, month: number | null): number {
  if (!month) return 31;
  return new Date(year ?? 2024, month, 0).getDate();
}

/** 未来の日付は選べないように、今年・今月のときだけ今日までに丸める。 */
function maxDayIn(year: string, month: string): number {
  const y = year ? Number(year) : null;
  const m = month ? Number(month) : null;
  let dim = daysInMonth(y, m);
  if (y === BIRTH_MAX_YEAR && m === TODAY.getMonth() + 1) dim = Math.min(dim, TODAY.getDate());
  return dim;
}

type Phase = "input" | "loading" | "result";

export default function KiriApp() {
  const [phase, setPhase] = useState<Phase>("input");
  const [loadingStep, setLoadingStep] = useState(0);
  const [result, setResult] = useState<KiriResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [hourBranch, setHourBranch] = useState("");
  const [timeUnknown, setTimeUnknown] = useState(false);
  const [gender, setGender] = useState<KiriGender>("none");
  const [concern, setConcern] = useState<KiriConcern>("overall");

  const runRef = useRef(0);

  const birthDate =
    birthYear && birthMonth && birthDay
      ? `${birthYear}-${birthMonth.padStart(2, "0")}-${birthDay.padStart(2, "0")}`
      : "";
  const maxMonth = birthYear === String(BIRTH_MAX_YEAR) ? TODAY.getMonth() + 1 : 12;
  const maxDay = maxDayIn(birthYear, birthMonth);

  const handleYearChange = useCallback(
    (v: string) => {
      setBirthYear(v);
      if (v === String(BIRTH_MAX_YEAR) && birthMonth && Number(birthMonth) > TODAY.getMonth() + 1) {
        setBirthMonth(String(TODAY.getMonth() + 1));
        if (birthDay && Number(birthDay) > TODAY.getDate()) setBirthDay(String(TODAY.getDate()));
        return;
      }
      if (birthMonth && birthDay) {
        const max = maxDayIn(v, birthMonth);
        if (Number(birthDay) > max) setBirthDay(String(max));
      }
    },
    [birthMonth, birthDay],
  );

  const handleMonthChange = useCallback(
    (v: string) => {
      setBirthMonth(v);
      if (birthDay) {
        const max = maxDayIn(birthYear, v);
        if (Number(birthDay) > max) setBirthDay(String(max));
      }
    },
    [birthYear, birthDay],
  );

  useEffect(() => {
    document.documentElement.lang = "ja";
    document.documentElement.classList.add("kiri-html");
    return () => {
      document.documentElement.classList.remove("kiri-html");
    };
  }, []);

  const handleSubmit = useCallback(
    async (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (!birthDate) {
        setError("生年月日（年・月・日）を選んでください。");
        return;
      }
      if (!timeUnknown && hourBranch === "") {
        setError("出生時刻を選ぶか、「出生時刻がわからない」にチェックを入れてください。");
        return;
      }
      setError(null);
      setResult(null);
      setPhase("loading");
      setLoadingStep(0);

      const runId = runRef.current + 1;
      runRef.current = runId;
      const timers = STEP_TIMES.map((ms, i) =>
        window.setTimeout(() => {
          if (runRef.current === runId) setLoadingStep(i + 1);
        }, ms),
      );
      const started = performance.now();

      try {
        const res = await fetch("/api/ja/kiri", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            birthDate,
            hourBranch: timeUnknown || hourBranch === "" ? null : Number(hourBranch),
            timeUnknown,
            gender,
            concern,
          }),
        });
        const data = (await res.json()) as KiriResult & { error?: string };
        if (!res.ok) {
          throw new Error(data?.error || "鑑定できませんでした。入力内容を確認してください。");
        }
        const remain = MIN_LOADING_MS - (performance.now() - started);
        if (remain > 0) await new Promise((r) => window.setTimeout(r, remain));
        if (runRef.current !== runId) return;
        setLoadingStep(KIRI_LOADING_STEPS.length);
        setResult(data);
        setPhase("result");
        window.scrollTo(0, 0);
      } catch (err) {
        if (runRef.current !== runId) return;
        setPhase("input");
        setError(err instanceof Error ? err.message : "鑑定できませんでした。時間をおいて再度お試しください。");
      } finally {
        timers.forEach((t) => window.clearTimeout(t));
      }
    },
    [name, birthDate, hourBranch, timeUnknown, gender, concern],
  );

  const handleReset = useCallback(() => {
    setResult(null);
    setError(null);
    setLoadingStep(0);
    setPhase("input");
    window.scrollTo(0, 0);
  }, []);

  if (phase === "loading") {
    return <KiriLoading step={loadingStep} />;
  }

  return (
    <div className="kiri-shell">
      <div className="kiri-stars" aria-hidden="true" />
      <div className="kiri-vignette" aria-hidden="true" />

      <main className="kiri-main">
        <header className="kiri-top">
          <span className="kiri-brand">キリ</span>
          <span className="kiri-top-right">
            <span className="kiri-top-sub">四柱とタロット</span>
            <a className="kiri-lang" href="/" hrefLang="ko" lang="ko">
              韓国語
            </a>
          </span>
        </header>

        {phase === "input" && (
          <>
            <section className="kiri-hero">
              <p className="kiri-eyebrow">四柱推命×タロット</p>
              <h1 className="kiri-title">
                流れてくる四柱推命が
                <br />
                当たらない人へ。
              </h1>
              <p className="kiri-lead">命式を正しく出して、今の一手だけ読む。</p>
            </section>

            <form className="kiri-panel kiri-form" onSubmit={handleSubmit} noValidate>
              <div className="kiri-field">
                <label className="kiri-label" htmlFor="kiri-name">
                  お名前<span>ニックネーム可</span>
                </label>
                <input
                  id="kiri-name"
                  className="kiri-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例：ゆう"
                  maxLength={20}
                  autoComplete="off"
                  enterKeyHint="next"
                />
              </div>

              <div className="kiri-field">
                <span className="kiri-label" id="kiri-birth-label">
                  生年月日
                </span>
                <div className="kiri-birth-row" role="group" aria-labelledby="kiri-birth-label">
                  <select
                    id="kiri-birth-year"
                    className={`kiri-input kiri-select kiri-birth-select${birthYear ? "" : " is-empty"}`}
                    value={birthYear}
                    onChange={(e) => handleYearChange(e.target.value)}
                    aria-label="生まれた年"
                  >
                    <option value="">年</option>
                    {YEAR_OPTIONS.map((y) => (
                      <option key={y} value={String(y)}>
                        {y}年
                      </option>
                    ))}
                  </select>
                  <select
                    id="kiri-birth-month"
                    className={`kiri-input kiri-select kiri-birth-select${birthMonth ? "" : " is-empty"}`}
                    value={birthMonth}
                    onChange={(e) => handleMonthChange(e.target.value)}
                    aria-label="生まれた月"
                  >
                    <option value="">月</option>
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m} value={String(m)} disabled={m > maxMonth}>
                        {m}月
                      </option>
                    ))}
                  </select>
                  <select
                    id="kiri-birth-day"
                    className={`kiri-input kiri-select kiri-birth-select${birthDay ? "" : " is-empty"}`}
                    value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)}
                    aria-label="生まれた日"
                  >
                    <option value="">日</option>
                    {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={String(d)}>
                        {d}日
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="kiri-field">
                <label className="kiri-label" htmlFor="kiri-hour">
                  出生時刻<span>2時間ごとの刻で選択</span>
                </label>
                <select
                  id="kiri-hour"
                  className={`kiri-input kiri-select${timeUnknown ? " is-disabled" : ""}`}
                  value={hourBranch}
                  onChange={(e) => setHourBranch(e.target.value)}
                  disabled={timeUnknown}
                >
                  <option value="">選択してください</option>
                  {HOUR_OPTIONS.map((label, i) => (
                    <option key={label} value={String(i)}>
                      {label}
                    </option>
                  ))}
                </select>
                <label className={`kiri-check${timeUnknown ? " is-on" : ""}`}>
                  <input
                    type="checkbox"
                    checked={timeUnknown}
                    onChange={(e) => setTimeUnknown(e.target.checked)}
                  />
                  <span className="kiri-check-box" aria-hidden="true" />
                  <span>出生時刻がわからない（時刻未詳）</span>
                </label>
              </div>

              <div className="kiri-field">
                <span className="kiri-label">性別</span>
                <div className="kiri-seg" role="group" aria-label="性別">
                  {GENDER_OPTIONS.map((o) => (
                    <button
                      type="button"
                      key={o.key}
                      className={`kiri-seg-btn${gender === o.key ? (o.key === "none" ? " is-neutral" : " is-active") : ""}`}
                      aria-pressed={gender === o.key}
                      onClick={() => setGender(o.key)}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="kiri-field">
                <span className="kiri-label">
                  今の悩み<span>1つ選択</span>
                </span>
                <div className="kiri-concerns" role="radiogroup" aria-label="今の悩み">
                  {CONCERN_OPTIONS.map((c) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={concern === c.key}
                      key={c.key}
                      className={`kiri-concern${concern === c.key ? " is-active" : ""}`}
                      onClick={() => setConcern(c.key)}
                    >
                      <span className="kiri-concern-mark" aria-hidden="true">
                        ✦
                      </span>
                      <span className="kiri-concern-label">{c.label}</span>
                      <span className="kiri-concern-hint">{c.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <p className="kiri-error" role="alert">
                  {error}
                </p>
              )}

              <button type="submit" className="kiri-submit">
                <span className="kiri-submit-shine" aria-hidden="true" />
                <span className="kiri-submit-main">鑑定する</span>
                <span className="kiri-submit-sub">命式とタロットを見る・無料</span>
              </button>
            </form>

            <footer className="kiri-footer">
              <p className="kiri-footnote">登録なし・入力は鑑定の計算にだけ使う</p>
              <p className="kiri-footnote is-faint">計算は四柱命式エンジン、解釈はロジック＋AI監修</p>
            </footer>
          </>
        )}

        {phase === "result" && result && (
          <>
            <section className="kiri-identity">
              <p className="kiri-eyebrow">{result.heading.concernLabel}</p>
              <h1 className="kiri-name">
                {result.heading.name === "あなた" ? "あなた" : result.heading.name}
                <span>の鑑定</span>
              </h1>
              <p className="kiri-birth">{result.heading.birthLabel}</p>
            </section>

            <KiriResultView result={result} onReset={handleReset} />
          </>
        )}
      </main>
    </div>
  );
}
