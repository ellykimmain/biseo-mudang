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
import { Mascot } from "@/components/Mascot";
import { IndustryOptions } from "@/components/IndustryOptions";
import { trackEvent } from "@/lib/gtag";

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
      <div className="grid min-h-screen place-items-center bg-canvas">
        <div className="flex flex-col items-center gap-4">
          <Mascot size={104} priority />
          <p className="text-[13.5px] font-medium text-faint">명식을 읽는 중…</p>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-canvas">
        <div className="mx-auto min-h-screen w-full max-w-[440px] bg-canvas">
          <Onboarding onDone={(next) => void saveProfile(next)} />
        </div>
      </div>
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
            <TodayTab profile={profile} onOpenPeople={() => setTab("people")} />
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
        title="업종 · 역할"
        subtitle="선택한 기준으로 판단과 택일 문구가 바뀝니다."
      >
        <div className="pb-1">
          <IndustryOptions
            current={profile.industry}
            onPick={(key: IndustryKey) => {
              trackEvent("feature_select", { feature: "industry_mode", industry: key });
              void saveProfile({ ...profile, industry: key });
              setPickerOpen(false);
            }}
          />
        </div>
      </Sheet>
    </div>
  );
}
