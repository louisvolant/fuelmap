import { create } from "zustand";
import { persist } from "zustand/middleware";

interface UrlSyncState {
  /** Keep the map center and zoom synced in the URL hash (`#map=z/lat/lon`). */
  syncUrlPosition: boolean;
  setSyncUrlPosition: (value: boolean) => void;
}

export const useUrlSyncStore = create<UrlSyncState>()(
  persist(
    (set) => ({
      syncUrlPosition: true,
      setSyncUrlPosition: (syncUrlPosition) => set({ syncUrlPosition }),
    }),
    { name: "fuelmap.urlSync" },
  ),
);
