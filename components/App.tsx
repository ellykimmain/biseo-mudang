"use client";

import { useCallback, useEffect, useState } from "react";
import type { DatePreview, IndustryKey, Profile } from "@/lib/types";
import { INDUSTRIES } from "@/lib/industries";
import { AppStoreProvider, useAppStore } from "@/lib/store";
import { BrandRow, Sheet, TabBar, TabKey } from "@/components/ui";
import { TodayTab } from "@/components/TodayTab";
import { CalendarTab } from "@/components/CalendarTab";
import { PeopleTab } from "@/components/PeopleTab";
import { SettingsTab } from "@/components/SettingsTab";
import { Onboarding } from "@/components/Onboarding";
import { IndustryOptions } from "@/components/IndustryOptions";
import { InstallProvider } from "@/components/InstallProvider";
import { Toaster } from "@/components/Toaster";
import { trackEvent } from "@/lib/gtag";
import { StorageFullError } from "@/lib/repository";
import { toast } from "@/lib/toast";

/** 샘플 체험용 데모 명식 — 운영자 정보가 아니라 중립 예시(대표·1985-03-15). */
const SAMPLE_PROFILE: Profile = {
  name: "대표",
  birthDate: "1985-03-15",
  birthTime: null,
  industry: "ceo",
  birthCity: "서울",
  createdAt: "2025-01-01T00:00:00.000Z",
};

const TAB_KEYS: TabKey[] = ["today", "calendar", "people", "settings"];

export default function App({ preview }: { preview: DatePreview }) {
  return (
    <InstallProvider>
      <AppStoreProvider>
        <Shell preview={preview} />
        <Toaster />
      </AppStoreProvider>
    </InstallProvider>
  );
}

function Shell({ preview }: { preview: DatePreview }) {
  const { profile: saved, people, slots, saveProfile, addPerson, removePerson, toggleSlot, resetAll, refresh } =
    useAppStore();
  const [tab, setTab] = useState<TabKey>("today");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [peopleNonce, setPeopleNonce] = useState(0);
  const [backupNonce, setBackupNonce] = useState(0);
  const [sample, setSample] = useState<Profile | null>(null);

  const profile = saved ?? sample;
  const isSample = !saved && Boolean(sample);

  // 첫 페인트용 표식(html[data-profile])을 실제 상태와 맞춘다.
  // 데이터를 지우면 이 표식이 남아 온보딩이 숨는 일이 없도록 여기서 지운다.
  useEffect(() => {
    if (profile) document.documentElement.dataset.profile = "1";
    else delete document.documentElement.dataset.profile;
  }, [profile]);

  useEffect(() => {
    try {
      const requested = new URLSearchParams(window.location.search).get("tab");
      if (requested && (TAB_KEYS as string[]).includes(requested)) setTab(requested as TabKey);
    } catch {
      // 주소를 읽지 못하면 기본 탭으로 둔다
    }
  }, []);

  useEffect(() => {
    const toTop = () => {
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    toTop();
    const raf = requestAnimationFrame(toTop);
    const timer = window.setTimeout(toTop, 80);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [tab]);

  /** 명식 저장 — 샘플로 보고 있는 동안은 이 기기에 저장하지 않는다. */
  const applyProfile = useCallback(
    async (next: Profile) => {
      if (isSample) {
        setSample(next);
        return;
      }
      try {
        await saveProfile(next);
      } catch (error) {
        toast(
          error instanceof StorageFullError
            ? "저장 공간이 부족해요. 설정에서 명함 사진을 정리한 뒤 다시 시도해 주세요"
            : "저장하지 못했어요. 잠시 뒤 다시 시도해 주세요",
          "error",
        );
      }
    },
    [isSample, saveProfile],
  );

  const openBackup = useCallback(() => {
    setBackupNonce((n) => n + 1);
    setTab("settings");
  }, []);

  if (!profile) {
    return (
      <Onboarding
        preview={preview}
        onDone={async (next) => {
          setSample(null);
          try {
            await saveProfile(next);
          } catch (error) {
            toast(
              error instanceof StorageFullError
                ? "저장 공간이 부족해요. 브라우저 저장 공간을 정리한 뒤 다시 시도해 주세요"
                : "명식을 저장하지 못했어요. 잠시 뒤 다시 시도해 주세요",
              "error",
            );
            throw error;
          }
        }}
        onSample={() => setSample(SAMPLE_PROFILE)}
        onRestored={async () => {
          setSample(null);
          await refresh();
        }}
      />
    );
  }

  const industry = INDUSTRIES[profile.industry] ?? INDUSTRIES.office;

  return (
    <div className="min-h-screen bg-canvas">
      <div className="relative mx-auto flex min-h-screen w-full max-w-[440px] flex-col bg-canvas">
        <BrandRow
          modeLabel={industry.mode}
          onMode={() => setPickerOpen(true)}
          onSettings={() => setTab("settings")}
        />

        <main className="flex-1">
          {tab === "today" ? (
            <TodayTab
              profile={profile}
              onOpenPeople={() => setTab("people")}
              onOpenMode={() => setPickerOpen(true)}
              onOpenBackup={openBackup}
              onOpenSettings={() => setTab("settings")}
              onSaveName={(name) => void applyProfile({ ...profile, name })}
              sample={isSample ? { onExit: () => setSample(null) } : undefined}
            />
          ) : null}
          {tab === "calendar" ? (
            <CalendarTab profile={profile} slots={slots} onToggleSlot={toggleSlot} />
          ) : null}
          {tab === "people" ? (
            <PeopleTab
              key={`people-${peopleNonce}`}
              profile={profile}
              people={people}
              onAdd={addPerson}
              onRemove={removePerson}
            />
          ) : null}
          {tab === "settings" ? (
            <SettingsTab
              key={`settings-${backupNonce}`}
              profile={profile}
              peopleCount={people.length}
              onChangeProfile={applyProfile}
              onReset={async () => {
                await resetAll();
                setSample(null);
              }}
              onImported={async () => {
                setSample(null);
                await refresh();
              }}
              initialSection={backupNonce > 0 ? "backup" : null}
            />
          ) : null}
        </main>

        <TabBar
          active={tab}
          onChange={(next) => {
            if (next === tab) return;
            if (next === "people" && tab === "people") setPeopleNonce((n) => n + 1);
            trackEvent("tab_switch", { tab: next, from: tab });
            setTab(next);
          }}
        />
      </div>

      <Sheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="내 자리 언어"
        subtitle="고른 기준으로 판단과 택일 문구가 바뀝니다."
      >
        <div className="pb-1">
          <IndustryOptions
            current={profile.industry}
            onPick={(key: IndustryKey) => {
              trackEvent("feature_select", { feature: "industry_mode", industry: key });
              void applyProfile({ ...profile, industry: key });
              setPickerOpen(false);
            }}
          />
        </div>
      </Sheet>
    </div>
  );
}
