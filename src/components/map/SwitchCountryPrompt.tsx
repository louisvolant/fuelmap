import { useEffect, useState } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { getCountry } from "@/countries";
import type { BoundingBox, CountryCode } from "@/countries/types";
import { stationsQueryKey } from "@/hooks/useCountryStations";
import { stableBboxKey } from "@/lib/brandResolutions";
import {
  detectCountryAt,
  loadCountryBorders,
  type CountryBorderEntry,
} from "@/lib/countryBorders";

/** Minimum zoom level before detecting and prefetching a neighbouring country. */
export const COUNTRY_SWITCH_MIN_ZOOM = 11;

interface SwitchCountryPromptProps {
  bounds: BoundingBox | null;
  zoom?: number;
  activeCountry: CountryCode;
  onSwitch: (country: CountryCode) => void;
}

/**
 * Quietly prefetch a neighbouring country's stations using the exact same
 * TanStack Query keys as `useCountryStations`, so switching is instant.
 */
function prefetchCountry(
  queryClient: QueryClient,
  country: CountryCode,
  bounds: BoundingBox,
): void {
  const source = getCountry(country).dataSource;
  if (!source) return;

  if (source.kind === "area") {
    const boundsKey = stableBboxKey(bounds);
    void queryClient.prefetchQuery({
      queryKey: ["stations-area", country, boundsKey],
      staleTime: source.refreshIntervalMs,
      queryFn: () => source.fetchArea(bounds),
    });
    return;
  }

  void queryClient.prefetchQuery({
    queryKey: stationsQueryKey(country),
    staleTime: source.refreshIntervalMs,
    queryFn: () => source.fetchStations(),
  });
}

/**
 * Compact floating button shown when the user pans into another enabled country
 * at zoom >= 11. Lazy-loads the official Eurostat GISCO borders, silently
 * prefetches the neighbour's stations, and switches only when clicked (without
 * moving the camera).
 */
export function SwitchCountryPrompt({
  bounds,
  zoom,
  activeCountry,
  onSwitch,
}: SwitchCountryPromptProps) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [borders, setBorders] = useState<CountryBorderEntry[] | null>(null);
  const [dismissed, setDismissed] = useState<CountryCode | null>(null);

  const shouldDetect =
    bounds !== null && zoom !== undefined && zoom >= COUNTRY_SWITCH_MIN_ZOOM;

  useEffect(() => {
    if (!shouldDetect || borders) return;
    let cancelled = false;
    void loadCountryBorders().then((loaded) => {
      if (!cancelled) setBorders(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [shouldDetect, borders]);

  const detected =
    shouldDetect && borders && bounds
      ? detectCountryAt((bounds[0] + bounds[2]) / 2, (bounds[1] + bounds[3]) / 2, borders)
      : null;

  useEffect(() => {
    if (!detected || detected === activeCountry || !bounds) return;
    prefetchCountry(queryClient, detected, bounds);
  }, [queryClient, detected, activeCountry, bounds]);

  if (!detected || detected === activeCountry || detected === dismissed) {
    return null;
  }

  const countryName = t(`countries.${detected}`);

  return (
    <div className="pointer-events-auto flex items-center gap-1 rounded-full bg-white/95 py-1 pr-1.5 pl-3 text-xs font-semibold text-slate-800 shadow-lg ring-1 ring-slate-900/10 dark:bg-slate-800/95 dark:text-slate-100 dark:ring-white/10">
      <button
        type="button"
        onClick={() => {
          setDismissed(null);
          onSwitch(detected);
        }}
        className="hover:underline"
      >
        {t("map.loadCountryStations", { country: countryName })}
      </button>
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={() => setDismissed(detected)}
        className="flex h-5 w-5 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
      >
        ×
      </button>
    </div>
  );
}
