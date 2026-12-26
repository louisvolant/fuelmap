/**
 * Small storage helpers around geolocation.
 *
 * The last known position is remembered for the current session (up to two
 * hours) so the app can open around the user on reload **without** waiting for a
 * GPS fix or triggering a prompt, while still re-locating after the user moves
 * to another area on a later visit. The acceptance itself is stored separately
 * and mirrored to IndexedDB: installed PWAs are more likely to keep IndexedDB
 * than localStorage, and the locate button must never forget a permission the
 * user already granted.
 */
import { getMeta, setMeta } from "@/lib/db/indexedDb";

const POSITION_KEY = "fuelmap.lastPosition";
const GRANTED_KEY = "fuelmap.geoGranted";
const GRANTED_DB_KEY = "preset:fuelmap.geoGranted";

/** Reuse the cached GPS fix only within the current session (2 hours max). */
export const LAST_POSITION_TTL_MS = 2 * 60 * 60 * 1000;

interface StoredPosition {
  position: [number, number];
  savedAt: number;
}

export function readLastPosition(now = Date.now()): [number, number] | null {
  try {
    const raw = localStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPosition>;
    if (
      !Array.isArray(parsed.position) ||
      parsed.position.length !== 2 ||
      typeof parsed.savedAt !== "number" ||
      !Number.isFinite(parsed.savedAt)
    ) {
      return null;
    }
    if (now - parsed.savedAt > LAST_POSITION_TTL_MS) {
      return null;
    }
    const [lon, lat] = parsed.position;
    return Number.isFinite(lon) && Number.isFinite(lat) ? [lon, lat] : null;
  } catch {
    // Also treats legacy timestamp-less "lon,lat" values as expired.
    return null;
  }
}

export function writeLastPosition(
  position: [number, number],
  now = Date.now(),
): void {
  try {
    const payload: StoredPosition = { position, savedAt: now };
    localStorage.setItem(POSITION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage errors (private mode).
  }
}

export function markGeolocationGranted(): void {
  try {
    localStorage.setItem(GRANTED_KEY, "1");
  } catch {
    // Ignore storage errors.
  }
  void setMeta(GRANTED_DB_KEY, true).catch(() => {
    // The localStorage marker above remains the fallback.
  });
}

export function clearGeolocationGranted(): void {
  try {
    localStorage.removeItem(GRANTED_KEY);
  } catch {
    // Ignore storage errors.
  }
  void setMeta(GRANTED_DB_KEY, false).catch(() => {
    // Ignore storage errors.
  });
}

export function isGeolocationMarkedGranted(): boolean {
  try {
    return localStorage.getItem(GRANTED_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Durable acceptance marker: localStorage first (instant), then IndexedDB
 * after an installed-PWA restart or a localStorage cleanup.
 */
export async function isGeolocationMarkedGrantedAsync(): Promise<boolean> {
  if (isGeolocationMarkedGranted()) return true;
  try {
    return (await getMeta<boolean>(GRANTED_DB_KEY)) === true;
  } catch {
    return false;
  }
}
