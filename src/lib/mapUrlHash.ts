/**
 * Sync the map center and zoom with the URL hash (`#map=<zoom>/<lat>/<lon>`),
 * using the same convention as OpenStreetMap and MapLibre. Purely client-side
 * (no coordinates ever leave the browser via HTTP requests).
 */

export interface MapHashView {
  /** `[lon, lat]`. */
  center: [number, number];
  zoom: number;
}

const MAP_HASH_PATTERN = /^#?map=([^/]+)\/([^/]+)\/([^/]+)$/;

export function parseMapHash(hash: string): MapHashView | null {
  const match = hash.trim().match(MAP_HASH_PATTERN);
  if (!match) return null;

  const zoom = Number(match[1]);
  const lat = Number(match[2]);
  const lon = Number(match[3]);

  if (
    !Number.isFinite(zoom) ||
    !Number.isFinite(lat) ||
    !Number.isFinite(lon)
  ) {
    return null;
  }
  if (zoom < 0 || zoom > 22 || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
    return null;
  }

  return { center: [lon, lat], zoom };
}

export function formatMapHash(center: [number, number], zoom: number): string {
  return `#map=${zoom.toFixed(1)}/${center[1].toFixed(4)}/${center[0].toFixed(4)}`;
}

export function readMapHash(): MapHashView | null {
  if (typeof window === "undefined") return null;
  return parseMapHash(window.location.hash);
}

export function writeMapHash(center: [number, number], zoom: number): void {
  if (typeof window === "undefined") return;
  const next = formatMapHash(center, zoom);
  if (window.location.hash === next) return;
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}${next}`,
  );
}

export function clearMapHash(): void {
  if (typeof window === "undefined") return;
  if (!window.location.hash.startsWith("#map=")) return;
  window.history.replaceState(
    null,
    "",
    `${window.location.pathname}${window.location.search}`,
  );
}
