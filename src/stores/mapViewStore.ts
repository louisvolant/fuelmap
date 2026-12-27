import { create } from "zustand";
import type { BoundingBox } from "@/countries/types";

interface MapViewState {
  bounds: BoundingBox | null;
  zoom: number | null;
  setView: (bounds: BoundingBox, zoom: number) => void;
}

function sameBounds(a: BoundingBox | null, b: BoundingBox): boolean {
  if (!a) return false;
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
}

/**
 * Shared map viewport state (`bounds` + `zoom`), kept out of `App` root state
 * so `moveend` only re-renders subscribers that actually depend on the viewport.
 */
export const useMapViewStore = create<MapViewState>((set) => ({
  bounds: null,
  zoom: null,
  setView: (bounds, zoom) =>
    set((state) => {
      if (state.zoom === zoom && sameBounds(state.bounds, bounds)) return state;
      return { bounds, zoom };
    }),
}));
