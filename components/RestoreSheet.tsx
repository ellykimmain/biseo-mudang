"use client";

import { useRef, useState } from "react";
import { Modal, Sheet } from "@/components/ui";
import {
  applyBackup,
  decodeRecoveryCode,
  readBackupFile,
  summarize,
  summaryLine,
  type BackupFile,
  type ImportMode,
} from "@/lib/backup";
import { trackEvent } from "@/lib/gtag";
import { toast } from "@/lib/toast";

/** 잃어버린 명식을 되살리는 문 — 첫 화면과 설정 양쪽에서 같은 시트를 쓴다.
 *
 * iOS는 홈 화면 앱의 저장소가 Safari와 따로 생기므로, 설치 후 이 시트로 복구 코드를 붙여 넣는다.
 */
export function RestoreSheet({
  open,
  onClose,
  onApplied,
}: {
  open: boolean;
  onClose: () => void;
  onApplied: () => Promise<void> | void;
}) {
  const [text, setText] = useState("");
  const [pending, setPending] = useState<BackupFile | null>(null);
  const [replaceOpen, setReplaceOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const runImport = async (mode: ImportMode) => {
    if (!pending) return;
    setBusy(true);
    try {
      const result = await applyBackup(pending, mode);
      trackEvent("backup_import", { mode, people: result.people, entry: "restore_sheet" });
      await onApplied();
      toast(mode === "replace" ? "백업으로 되살렸어요" : `백업을 합쳤어요 · 인물 ${result.people}명`);
      setPending(null);
      setText("");
      onClose();
    } catch {
      toast("가져오지 못했어요. 저장 공간을 확인해 주세요", "error");
    } finally {
      setBusy(false);
    }
  };

  const readCode = async () => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      setPending(await decodeRecoveryCode(text));
    } catch (error) {
      toast(error instanceof Error ? error.message : "복구 코드를 읽지 못했어요", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Sheet
        open={open}
        onClose={onClose}
        title="복구 코드로 이어받기"
        subtitle="설정 → 내 데이터 백업에서 복사해 둔 코드나 백업 파일을 넣어 주세요."
      >
        <div className="space-y-3 pb-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="BM1:… 로 시작하는 복구 코드를 붙여 넣으세요"
            className="h-[92px] w-full resize-none rounded-[16px] bg-canvas px-3.5 py-3 text-[12px] leading-[1.5] text-ink outline-none placeholder:text-[#C0C3C8]"
          />
          <div className="flex gap-2">
            <button
              onClick={() => void readCode()}
              disabled={busy || !text.trim()}
              className="press flex-1 rounded-2xl bg-[#2F4A3E] py-3.5 text-[13.5px] font-bold text-white disabled:opacity-40"
            >
              코드 확인
            </button>
            <button
              onClick={() => fileRef.current?.click()}
              className="press flex-1 rounded-2xl bg-canvas py-3.5 text-[13.5px] font-semibold text-[#3D4147]"
            >
              백업 파일 고르기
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
                setPending(await readBackupFile(file));
              } catch (error) {
                toast(error instanceof Error ? error.message : "파일을 읽지 못했어요", "error");
              }
            }}
          />

          {pending ? (
            <div className="rounded-[18px] bg-green-soft/70 px-4 py-3.5">
              <p className="text-[12.5px] font-bold text-green">가져올 백업</p>
              <p className="mt-1 text-[13.5px] font-semibold text-[#2F4A3E]">{summaryLine(summarize(pending))}</p>
              <div className="mt-3 flex gap-2">
                <button
                  onClick={() => void runImport("merge")}
                  disabled={busy}
                  className="press flex-1 rounded-2xl bg-green py-3.5 text-[13.5px] font-bold text-white"
                >
                  이어받기
                </button>
                <button
                  onClick={() => setReplaceOpen(true)}
                  disabled={busy}
                  className="press flex-1 rounded-2xl bg-white py-3.5 text-[13.5px] font-bold text-[#8A5E00]"
                >
                  덮어쓰기
                </button>
              </div>
            </div>
          ) : null}

          <p className="text-[11.5px] leading-[1.6] text-faint">
            복구 코드에는 명함 사진이 빠져 있습니다. 사진까지 옮기려면 JSON 백업 파일을 골라 주세요.
          </p>
        </div>
      </Sheet>

      <Modal open={replaceOpen} onClose={() => setReplaceOpen(false)} title="덮어쓸까요?">
        <p className="text-[14px] leading-relaxed text-muted">
          지금 이 기기에 있는 명식·인물 기록을 지우고, 가져올 백업으로 바꿉니다. 되돌릴 수 없습니다.
        </p>
        <div className="mt-5 flex gap-2">
          <button
            onClick={() => setReplaceOpen(false)}
            className="flex-1 rounded-2xl bg-canvas py-3.5 text-[14px] font-semibold text-[#5A5E64]"
          >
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
    </>
  );
}
