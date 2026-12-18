"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { PersonRecord, Profile } from "./types";
import { FortuneRepository, getRepository, profileSignature } from "./repository";

interface AppState {
  ready: boolean;
  profile: Profile | null;
  people: PersonRecord[];
  slots: Record<string, boolean>;
  saveProfile: (profile: Profile) => Promise<void>;
  addPerson: (person: PersonRecord) => Promise<void>;
  removePerson: (id: string) => Promise<void>;
  toggleSlot: (key: string) => Promise<void>;
  resetAll: () => Promise<void>;
  /** 백업 가져오기처럼 저장소를 통째로 바꾼 뒤 화면 상태를 다시 읽는다. */
  refresh: () => Promise<void>;
  signature: string;
}

const NOOP_STATE: AppState = {
  ready: false,
  profile: null,
  people: [],
  slots: {},
  saveProfile: async () => {},
  addPerson: async () => {},
  removePerson: async () => {},
  toggleSlot: async () => {},
  resetAll: async () => {},
  refresh: async () => {},
  signature: "",
};

const StoreContext = createContext<AppState>(NOOP_STATE);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const repo: FortuneRepository = useMemo(() => getRepository(), []);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [people, setPeople] = useState<PersonRecord[]>([]);
  const [slots, setSlots] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    (async () => {
      const [savedProfile, savedPeople, savedSlots] = await Promise.all([
        repo.getProfile(),
        repo.listPeople(),
        repo.getSlots(),
      ]);
      if (!alive) return;
      setProfile(savedProfile);
      setPeople(savedPeople);
      setSlots(savedSlots);
      setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [repo]);

  const saveProfile = useCallback(
    async (next: Profile) => {
      await repo.saveProfile(next);
      setProfile(next);
    },
    [repo],
  );

  const addPerson = useCallback(
    async (person: PersonRecord) => {
      await repo.savePerson(person);
      setPeople((prev) => {
        const exists = prev.some((p) => p.id === person.id);
        return exists ? prev.map((p) => (p.id === person.id ? person : p)) : [person, ...prev];
      });
    },
    [repo],
  );

  const removePerson = useCallback(
    async (id: string) => {
      await repo.deletePerson(id);
      setPeople((prev) => prev.filter((p) => p.id !== id));
    },
    [repo],
  );

  const toggleSlot = useCallback(
    async (key: string) => {
      const next = { ...slots, [key]: !slots[key] };
      setSlots(next);
      await repo.setSlots(next);
    },
    [repo, slots],
  );

  const resetAll = useCallback(async () => {
    await repo.clearProfile();
    setProfile(null);
    setPeople([]);
    setSlots({});
  }, [repo]);

  const refresh = useCallback(async () => {
    const [nextProfile, nextPeople, nextSlots] = await Promise.all([
      repo.getProfile(),
      repo.listPeople(),
      repo.getSlots(),
    ]);
    setProfile(nextProfile);
    setPeople(nextPeople);
    setSlots(nextSlots);
  }, [repo]);

  const value: AppState = {
    ready,
    profile,
    people,
    slots,
    saveProfile,
    addPerson,
    removePerson,
    toggleSlot,
    resetAll,
    refresh,
    signature: profile ? profileSignature(profile) : "",
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAppStore(): AppState {
  return useContext(StoreContext);
}
