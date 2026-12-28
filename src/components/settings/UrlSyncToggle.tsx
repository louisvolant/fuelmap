import { useTranslation } from "react-i18next";
import { clearMapHash } from "@/lib/mapUrlHash";
import { useUrlSyncStore } from "@/stores/urlSyncStore";

/** Settings switch for syncing the map center and zoom in the URL hash. */
export function UrlSyncToggle() {
  const { t } = useTranslation();
  const syncUrlPosition = useUrlSyncStore((state) => state.syncUrlPosition);
  const setSyncUrlPosition = useUrlSyncStore(
    (state) => state.setSyncUrlPosition,
  );

  return (
    <section>
      <h3 className="mb-2 text-sm font-semibold">
        {t("settings.urlPositionTitle")}
      </h3>
      <label className="flex cursor-pointer items-center justify-between gap-3">
        <span className="flex flex-col">
          <span className="text-sm">{t("settings.urlPositionLabel")}</span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {t("settings.urlPositionDescription")}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={syncUrlPosition}
          onChange={(event) => {
            const enabled = event.target.checked;
            setSyncUrlPosition(enabled);
            if (!enabled) clearMapHash();
          }}
          className="h-5 w-5 shrink-0 accent-sky-600"
        />
      </label>
    </section>
  );
}
