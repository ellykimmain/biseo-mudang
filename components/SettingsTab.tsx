"use client";

import { useEffect, useRef, useState } from "react";
import type { IndustryKey, Profile } from "@/lib/types";
import { INDUSTRIES, INDUSTRY_ORDER, industryOf } from "@/lib/industries";
import { checkBirthDigits, formatBirthDigits } from "@/lib/birth";
import { longDateLabel } from "@/lib/date";
import {
  applyBackup,
  collectBackup,
  copyText,
  decodeRecoveryCode,
  encodeRecoveryCode,
  readBackupFile,
  saveBackupFile,
  summarize,
  summaryLine,
  type BackupFile,
  type BackupSummary,
  type ImportMode,
} from "@/lib/backup";
import { toast } from "@/lib/toast";
import { Card, Icon, Label, Modal, Pill, Sheet, Toggle } from "@/components/ui";
import { InstallCard } from "@/components/InstallCard";
import { trackEvent } from "@/lib/gtag";

export function SettingsTab({
  profile,
  peopleCount,
  onChangeProfile,
  onReset,
  onImported,
  initialSection = null,
}: {
  profile: Profile;
  peopleCount: number;
  onChangeProfile: (profile: Profile) => Promise<void>;
  onReset: () => Promise<void>;
  onImported?: () => Promise<void> | void;
  initialSection?: "backup" | null;
}) {
  const industry = industryOf(profile.industry);
  const [editOpen, setEditOpen] = useState(false);
  const [industryOpen, setIndustryOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [name, setName] = useState(profile.name);
  const [birthDate, setBirthDate] = useState(profile.birthDate);
  const [unknownTime, setUnknownTime] = useState(profile.birthTime === null);
  const [birthTime, setBirthTime] = useState(profile.birthTime ?? "");

  const [exportSummary, setExportSummary] = useState<BackupSummary | null>(null);
  const [codeText, setCodeText] = useState("");
  const [importText, setImportText] = useState("");
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialSection === "backup") setBackupOpen(true);
  }, [initialSection]);

  // 시트를 열 때 현재 기기에 무엇이 담겨 있는지 먼저 보여 준다.
  useEffect(() => {
    if (!backupOpen) return;
    void collectBackup(true).then((backup) => setExportSummary(summarize(backup)));
  }, [backupOpen, peopleCount]);

  const birthCheck = checkBirthDigits(birthDate);

  const save = async () => {
    if (!birthCheck.ok || !birthCheck.date) return;
    trackEvent("birth_submit", {
      entry: "settings_edit",
      has_birth_time: !unknownTime && Boolean(birthTime),
    });
    await onChangeProfile({
      ...profile,
      name: name.trim(),
      birthDate: birthCheck.date,
      birthTime: unknownTime || !birthTime ? null : birthTime,
    });
    setEditOpen(false);
  };

  const exportFile = async () => {
    setBusy(true);
    try {
      const backup = await collectBackup(true);
      const how = await saveBackupFile(backup);
      trackEvent("backup_export", { kind: "json", people: backup.people.length, how });
      toast(how === "shared" ? "백업 파일을 공유 시트로 보냈어요" : "백업 파일을 내려받았어요");
    } catch {
      toast("백업 파일을 만들지 못했어요", "error");
    } finally {
      setBusy(false);
    }
  };

  const exportCode = async () => {
    setBusy(true);
    try {
      const code = await encodeRecoveryCode(await collectBackup(false));
      setCodeText(code);
      const ok = await copyText(code);
      trackEvent("backup_export", { kind: "code", length: code.length });
      toast(ok ? "복구 코드를 복사했어요" : "코드를 만들었어요 · 길게 눌러 복사해 주세요", ok ? "info" : "error");
    } catch {
      toast("복구 코드를 만들지 못했어요", "error");
    } finally {
      setBusy(false);
    }
  };

  const prepareImport = async (candidate: BackupFile) => {
    setPending(candidate);
    setReplaceOpen(false);
  };

  const importCode = async () => {
    if (!importText.trim()) return;
    setBusy(true);
    try {
      await prepareImport(await decodeRecoveryCode(importText));
    } catch (error) {
      toast(error instanceof Error ? error.message : "복구 코드를 읽지 못했어요", "error");
    } finally {
      setBusy(false);
    }
  };

  const runImport = async (mode: ImportMode) => {
    if (!pending) return;
    setBusy(true);
    try {
      const result = await applyBackup(pending, mode);
      trackEvent("backup_import", { mode, people: result.people });
      await onImported?.();
      toast(mode === "replace" ? "백업으로 이 기기를 되돌렸어요" : `백업을 합쳤어요 · 인물 ${result.people}명`);
      setPending(null);
      setImportText("");
      setBackupOpen(false);
    } catch {
      toast("가져오지 못했어요. 저장 공간을 확인해 주세요", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="animate-fade-in px-5 pb-28 pt-3">
      <div>
        <p className="text-[13.5px] font-medium text-muted">환경 설정</p>
        <h2 className="mt-1 text-[30px] font-bold leading-none tracking-[-0.05em] text-ink">설정</h2>
      </div>

      <Group title="내 명식">
        <button onClick={() => setEditOpen(true)} className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left">
          <span className="min-w-0">
            <span className="block text-[15.5px] font-bold tracking-[-0.02em] text-ink">
              {profile.name || "이름 없이 쓰는 중"}
            </span>
            <span className="mt-0.5 block truncate text-[12.5px] text-muted">
              {profile.birthDate.slice(0, 4)}년 {longDateLabel(profile.birthDate)} ·{" "}
              {profile.birthTime ?? "출생시간 모름(삼주)"}
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[12.5px] font-semibold text-green">
            수정
            <Icon name="chevron" size={12} strokeWidth={2.2} />
          </span>
        </button>
        <button
          onClick={() => setIndustryOpen(true)}
          className="flex w-full items-center justify-between gap-3 border-t border-line px-5 py-4 text-left"
        >
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ink">{industry.label}</span>
            <span className="mt-0.5 block text-[12.5px] text-muted">판정과 택일 문구가 이 기준으로 바뀝니다</span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[12.5px] font-semibold text-green">
            변경
            <Icon name="chevron" size={12} strokeWidth={2.2} />
          </span>
        </button>
      </Group>

      <Group title="저장 · 백업">
        <button
          onClick={() => setBackupOpen(true)}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        >
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold text-ink">내 데이터 백업 · 복원</span>
            <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">
              로그인 없이 이 기기에만 저장합니다 · 기기를 바꾸기 전에 백업해 두세요
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-0.5 text-[12.5px] font-semibold text-green">
            열기
            <Icon name="chevron" size={12} strokeWidth={2.2} />
          </span>
        </button>
        <div className="border-t border-line">
          <InstallCard variant="row" />
        </div>
      </Group>

      <Group title="계산 엔진">
        <div className="px-5 py-4">
          <p className="text-[15px] font-semibold text-ink">사주 · 베딕 · 수비학 · 타로</p>
          <p className="mt-1.5 text-[12.5px] leading-[1.65] text-muted">
            사주·베딕·수비학·타로 계산은 서버에서만 돌아갑니다. 화면은 결과만 받아 그리니, 계산식과 해석 문구는 브라우저에 남지 않습니다.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {["만세력 절기표", "라히리 아얀암사", "개인일수", "메이저 아르카나"].map((tag) => (
              <Pill key={tag} tone="neutral" className="px-2.5 py-1.5 text-[11px]">
                {tag}
              </Pill>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-between border-t border-line px-5 py-4">
          <span className="text-[14px] text-[#3D4147]">등록 인물</span>
          <span className="num text-[14px] font-semibold text-ink">{peopleCount}명</span>
        </div>
      </Group>

      <Group title="요금제">
        {/* 무료 */}
        <div className="px-5 pb-4 pt-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[15.5px] font-semibold text-ink">무료</span>
              <Pill tone="green" className="px-2 py-1 text-[10.5px]">
                현재
              </Pill>
            </div>
            <span className="num shrink-0 text-[14.5px] font-bold text-ink">0원</span>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {["오늘의 운세", "기본 택일", "맛보기 궁합 (인물 3명)"].map((item) => (
              <li key={item} className="flex items-center gap-2 text-[13px] text-[#4C5056]">
                <span className="h-[4px] w-[4px] shrink-0 rounded-full bg-green/50" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        {/* 프로 */}
        <div className="border-t border-line bg-green-soft/60 px-5 pb-5 pt-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-[15.5px] font-bold text-green">프로</span>
              <Pill tone="greenSolid" className="px-2 py-1 text-[10.5px]">
                12월 한정 첫 달 100원
              </Pill>
            </div>
            <span className="num shrink-0 text-[15px] font-bold text-green">월 3,900원</span>
          </div>
          <ul className="mt-2.5 space-y-1.5">
            {[
              "명함 사진 자동 등록",
              "내 명함첩 무제한",
              "거래처 궁합",
            ].map((item) => (
              <li key={item} className="flex items-center gap-2 text-[13px] font-medium text-[#2F4A3E]">
                <span className="grid h-[15px] w-[15px] shrink-0 place-items-center rounded-full bg-green/10 text-green">
                  <Icon name="check" size={9} strokeWidth={3} />
                </span>
                {item}
              </li>
            ))}
            <li className="flex items-center gap-2 text-[13px] text-[#5F6F66]">
              <span className="grid h-[15px] w-[15px] shrink-0 place-items-center rounded-full bg-black/5 text-[#8A9691]">
                <Icon name="check" size={9} strokeWidth={3} />
              </span>
              구글 캘린더 연동
              <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#7B857F]">준비 중</span>
            </li>
          </ul>
          <p className="mt-3 rounded-[14px] bg-white/70 px-3 py-2 text-[11.5px] leading-[1.6] text-[#5F6F66]">
            결제 연결을 준비하고 있습니다. 열리는 대로 12월 한정 첫 달 100원 혜택을 그대로 적용해 드립니다.
          </p>
        </div>
      </Group>

      <button
        onClick={() => setResetOpen(true)}
        className="mt-5 w-full rounded-[20px] bg-card py-4 text-[14px] font-semibold text-red/85 shadow-card"
      >
        내 명식·인물 데이터 지우기
      </button>

      <p className="mt-5 px-2 text-center text-[11.5px] leading-[1.7] text-faint">
        판단은 참고 자료일 뿐, 최종 결정과 책임은 본인 몫입니다.
      </p>
      <p className="mt-2 text-center text-[11.5px] font-medium text-[#C0C3C8]">비서무당 0.4.0 · v3 UI</p>

      {/* 명식 수정 */}
      <Sheet open={editOpen} onClose={() => setEditOpen(false)} title="내 명식" subtitle="생년월일을 바꾸면 오늘·캘린더 판단이 다시 계산됩니다.">
        <div className="space-y-2.5 pb-1">
          <label className="block rounded-[18px] bg-canvas px-4 py-3">
            <span className="block text-[12px] font-semibold text-faint">이름 (선택)</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="비서가 부를 이름"
              className="mt-0.5 w-full bg-transparent text-[15.5px] font-medium text-ink outline-none placeholder:text-[#C0C3C8]"
            />
          </label>
          <label className="block rounded-[18px] bg-canvas px-4 py-3">
            <span className="block text-[12px] font-semibold text-faint">생년월일 (8자리 직접 입력)</span>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={birthDate}
              placeholder="19900315"
              maxLength={10}
              onChange={(e) => setBirthDate(formatBirthDigits(e.target.value))}
              className="num mt-0.5 w-full bg-transparent text-[16px] tracking-[0.02em] text-ink outline-none placeholder:text-[#C0C3C8]"
            />
            <span className={`mt-1 block min-h-[16px] text-[11.5px] ${birthCheck.ok ? "text-green" : "text-red"}`}>
              {birthCheck.ok ? birthCheck.label : birthCheck.full ? birthCheck.error : ""}
            </span>
          </label>
          <div className="rounded-[18px] bg-canvas px-4 py-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[14px] font-semibold text-ink">출생시간 모름</p>
                <p className="mt-0.5 text-[12px] text-muted">시주 없이 세 기둥으로 계산</p>
              </div>
              <Toggle on={unknownTime} onChange={setUnknownTime} label="출생시간 모름" />
            </div>
            {!unknownTime ? (
              <label className="mt-3 block border-t border-white pt-3">
                <span className="text-[11.5px] font-medium text-faint">태어난 시간</span>
                <input
                  type="time"
                  value={birthTime}
                  onChange={(e) => setBirthTime(e.target.value)}
                  className="mt-1 w-full bg-transparent text-[15.5px] text-ink outline-none"
                />
              </label>
            ) : null}
          </div>
          <button
            onClick={() => void save()}
            disabled={!birthCheck.ok}
            className={`w-full rounded-2xl py-4 text-[14.5px] font-bold ${
              birthCheck.ok ? "bg-green text-white" : "bg-[#EDEFF2] text-[#A9ADB3]"
            }`}
          >
            저장하고 다시 계산
          </button>
        </div>
      </Sheet>

      {/* 업종 */}
      <Sheet open={industryOpen} onClose={() => setIndustryOpen(false)} title="업종 · 역할" subtitle="선택한 기준으로 오늘과 캘린더의 판단이 바뀝니다.">
        <div className="space-y-2 pb-1">
          {INDUSTRY_ORDER.map((key: IndustryKey) => {
            const item = INDUSTRIES[key];
            const on = item.key === profile.industry;
            return (
              <button
                key={key}
                onClick={async () => {
                  trackEvent("feature_select", { feature: "industry_mode", industry: key });
                  await onChangeProfile({ ...profile, industry: key });
                  setIndustryOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-[18px] px-4 py-3.5 text-left ${
                  on ? "bg-green-soft" : "bg-canvas"
                }`}
              >
                <span className="min-w-0">
                  <span className={`block text-[15px] font-semibold ${on ? "text-green" : "text-ink"}`}>{item.label}</span>
                  <span className={`mt-0.5 block text-[12.5px] ${on ? "text-green/70" : "text-muted"}`}>{item.desc}</span>
                </span>
                {on ? (
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-green text-white">
                    <Icon name="check" size={12} strokeWidth={2.6} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      </Sheet>

      {/* 백업 · 복원 */}
      <Sheet
        open={backupOpen}
        onClose={() => {
          setBackupOpen(false);
          setPending(null);
        }}
        title="내 데이터 백업 · 복원"
        subtitle="이 비서는 로그인 없이 이 기기에만 저장합니다. 기기를 바꾸기 전에 백업해 두세요."
      >
        <div className="space-y-4 pb-2">
          <div className="rounded-[18px] bg-canvas px-4 py-3.5">
            <p className="text-[12px] font-semibold text-faint">이 기기에 담긴 것</p>
            <p className="mt-1 text-[14.5px] font-bold text-ink">
              {exportSummary ? summaryLine(exportSummary) : "읽는 중…"}
            </p>
          </div>

          <div>
            <Label className="mb-2 px-1">내보내기</Label>
            <div className="space-y-2">
              <button
                onClick={() => void exportFile()}
                disabled={busy}
                className="press w-full rounded-2xl bg-green py-4 text-[14.5px] font-bold text-white disabled:opacity-60"
              >
                백업 파일 내려받기 (JSON)
              </button>
              <button
                onClick={() => void exportCode()}
                disabled={busy}
                className="press w-full rounded-2xl bg-canvas py-4 text-[14px] font-semibold text-[#3D4147]"
              >
                복구 코드 복사 (명함 사진 제외)
              </button>
            </div>
            {codeText ? (
              <textarea
                readOnly
                value={codeText}
                onFocus={(e) => e.currentTarget.select()}
                className="mt-2 h-[72px] w-full resize-none rounded-[14px] bg-canvas px-3 py-2 text-[10.5px] leading-[1.5] text-[#6B6F76] outline-none"
              />
            ) : null}
          </div>

          <div className="border-t border-line pt-4">
            <Label className="mb-2 px-1">가져오기</Label>
            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="복구 코드를 붙여 넣으세요 (BM1:…)"
              className="h-[80px] w-full resize-none rounded-[14px] bg-canvas px-3 py-2.5 text-[12px] leading-[1.5] text-ink outline-none placeholder:text-[#C0C3C8]"
            />
            <div className="mt-2 flex gap-2">
              <button
                onClick={() => void importCode()}
                disabled={busy || !importText.trim()}
                className="flex-1 rounded-2xl bg-[#2F4A3E] py-3.5 text-[13.5px] font-bold text-white disabled:opacity-40"
              >
                코드로 가져오기
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                className="flex-1 rounded-2xl bg-canvas py-3.5 text-[13.5px] font-semibold text-[#3D4147]"
              >
                파일 고르기
              </button>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  await prepareImport(await readBackupFile(file));
                } catch (error) {
                  toast(error instanceof Error ? error.message : "파일을 읽지 못했어요", "error");
                }
              }}
            />
          </div>

          {pending ? (
            <div className="rounded-[18px] bg-green-soft/70 px-4 py-3.5">
              <p className="text-[12.5px] font-bold text-green">가져올 백업</p>
              <p className="mt-1 text-[13.5px] font-semibold text-[#2F4A3E]">{summaryLine(summarize(pending))}</p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => void runImport("merge")}
                  disabled={busy}
                  className="flex-1 rounded-2xl bg-green py-3.5 text-[13.5px] font-bold text-white"
                >
                  합치기
                </button>
                <button
                  onClick={() => setReplaceOpen(true)}
                  disabled={busy}
                  className="flex-1 rounded-2xl bg-white py-3.5 text-[13.5px] font-bold text-[#8A5E00]"
                >
                  덮어쓰기
                </button>
              </div>
            </div>
          ) : null}

          <p className="text-[11.5px] leading-[1.6] text-faint">
            백업 파일에는 이 기기의 명식·인물·택일 기록이 담깁니다. 카카오톡 '나에게 보내기'로 보내 두면 기기를
            바꿀 때 바로 복원할 수 있습니다.
          </p>
        </div>
      </Sheet>

      <Modal open={resetOpen} onClose={() => setResetOpen(false)} title="데이터 지우기">
        <p className="text-[14px] leading-relaxed text-muted">
          이 기기에 저장된 명식·인물·택일 기록이 모두 지워집니다. 되돌릴 수 없습니다.
        </p>
        <div className="mt-5 flex gap-2">
          <button onClick={() => setResetOpen(false)} className="flex-1 rounded-2xl bg-canvas py-3.5 text-[14px] font-semibold text-[#5A5E64]">
            취소
          </button>
          <button
            onClick={async () => {
              setResetOpen(false);
              await onReset();
            }}
            className="flex-1 rounded-2xl bg-red py-3.5 text-[14px] font-bold text-white"
          >
            지우기
          </button>
        </div>
      </Modal>

      <Modal open={replaceOpen} onClose={() => setReplaceOpen(false)} title="덮어쓸까요?">
        <p className="text-[14px] leading-relaxed text-muted">
          지금 이 기기에 있는 명식·인물 기록을 지우고, 가져올 백업으로 바꿉니다. 되돌릴 수 없습니다.
        </p>
        <div className="mt-5 flex gap-2">
          <button onClick={() => setReplaceOpen(false)} className="flex-1 rounded-2xl bg-canvas py-3.5 text-[14px] font-semibold text-[#5A5E64]">
            취소
          </button>
          <button
            onClick={async () => {
              setReplaceOpen(false);
              await runImport("replace");
            }}
            className="flex-1 rounded-2xl bg-red py-3.5 text-[14px] font-bold text-white"
          >
            덮어쓰기
          </button>
        </div>
      </Modal>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-6">
      <Label className="mb-2 px-1">{title}</Label>
      <Card className="overflow-hidden">{children}</Card>
    </section>
  );
}
