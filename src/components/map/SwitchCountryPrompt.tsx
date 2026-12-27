import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { BoundingBox, CountryCode } from "@/countries/types";
import { detectCountryAt } from "@/lib/countryBorders";

/** Minimum zoom level before proposing to load a neighbouring country's stations. */
export const COUNTRY_SWITCH_MIN_ZOOM = 11;

interface SwitchCountryPromptProps {
  bounds: BoundingBox | null;
  zoom?: number;
  activeCountry: CountryCode;
  onSwitch: (country: CountryCode) => void;
}

/**
 * Compact floating button shown when the user pans into another enabled country
 * at zoom >= 11. Clicking it switches the active country without moving the
 * camera, so filters and fuel catalogs never change unexpectedly.
 */
export function SwitchCountryPrompt({
  bounds,
  zoom,
  activeCountry,
  onSwitch,
}: SwitchCountryPromptProps) {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState<CountryCode | null>(null);

  if (!bounds || zoom === undefined || zoom < COUNTRY_SWITCH_MIN_ZOOM) {
    return null;
  }

  const centerLon = (bounds[0] + bounds[2]) / 2;
  const centerLat = (bounds[1] + bounds[3]) / 2;
  const detected = detectCountryAt(centerLon, centerLat);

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
