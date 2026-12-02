"use client";

import { useEffect, useState } from "react";
import type { IndustryKey } from "@/lib/types";
import { INDUSTRIES } from "@/lib/industries";
import { AppStoreProvider, useAppStore } from "@/lib/store";
import { BrandRow, Sheet, TabBar, TabKey } from "@/components/ui";
import { TodayTab } from "@/components/TodayTab";
import { CalendarTab } from "@/components/CalendarTab";
import { PeopleTab } from "@/components/PeopleTab";
import { SettingsTab } from "@/components/SettingsTab";
import { Onboarding } from "@/components/Onboarding";
import { IndustryOptions } from "@/components/IndustryOptions";

export default function App() {
  return (
    <AppStoreProvider>
      <Shell />
    </AppStoreProvider>
  );
}

function Shell() {
  const { ready, profile, people, slots, saveProfile, addPerson, removePerson, toggleSlot, resetAll } = useAppStore();
  const [tab, setTab] = useState<TabKey>("today");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [peopleNonce, setPeopleNonce] = useState(0);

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

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center bg-[#F0EEE9]">
        <div className="flex items-center gap-2 text-[12px] text-ink/40">
          <span className="grid h-[26px] w-[26px] place-items-center rounded-[8px] bg-ink text-[11px] font-semibold text-paper">비</span>
          명식을 읽는 중…
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F0EEE9]">
        <div className="mx-auto min-h-screen w-full max-w-md bg-paper">
          <Onboarding onDone={(next) => void saveProfile(next)} />
        </div>
      </div>
    );
  }

  const industry = INDUSTRIES[profile.industry] ?? INDUSTRIES.office;

  return (
    <div className="min-h-screen bg-[#F0EEE9]">
      <div className="relative mx-auto flex min-h-screen w-full max-w-md flex-col bg-paper shadow-[0_0_60px_-20px_rgba(15,23,42,0.25)]">
        <main className="flex-1">
          <div className="px-5 pt-3">
            <BrandRow industryLabel={industry.chip} onIndustry={() => setPickerOpen(true)} meta="판단 비서" />
          </div>
          {tab === "today" ? (
            <TodayTab profile={profile} people={people} onOpenPeople={() => setTab("people")} />
          ) : null}
          {tab === "calendar" ? <CalendarTab profile={profile} slots={slots} onToggleSlot={toggleSlot} /> : null}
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
              profile={profile}
              peopleCount={people.length}
              onChangeProfile={saveProfile}
              onReset={resetAll}
            />
          ) : null}
        </main>

        <TabBar
          active={tab}
          onChange={(next) => {
            if (next === "people" && tab === "people") setPeopleNonce((n) => n + 1);
            setTab(next);
          }}
        />
      </div>

      <Sheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="업종 · 역할"
        subtitle="선택한 기준으로 판단과 택일 문구가 바뀝니다."
      >
        <div className="pb-1">
          <IndustryOptions
            current={profile.industry}
            onPick={(key: IndustryKey) => {
              void saveProfile({ ...profile, industry: key });
              setPickerOpen(false);
            }}
          />
        </div>
      </Sheet>
    </div>
  );
}
