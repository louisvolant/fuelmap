import type { BoundingBox, CountryCode } from "@/countries/types";

type LonLat = [number, number];
type Ring = readonly LonLat[];
type Polygon = readonly Ring[];

export interface CountryBorderEntry {
  code: CountryCode;
  bbox: BoundingBox;
  polygons: readonly Polygon[];
}

let cachedBorders: CountryBorderEntry[] | null = null;
let loadingPromise: Promise<CountryBorderEntry[]> | null = null;

/**
 * Lazy-load the official Eurostat GISCO 1:3M simplified borders (~41 KB gzipped)
 * so they add zero bytes to the initial bundle and are only fetched when the
 * user zooms in to `COUNTRY_SWITCH_MIN_ZOOM`.
 */
export async function loadCountryBorders(): Promise<CountryBorderEntry[]> {
  if (cachedBorders) return cachedBorders;
  if (!loadingPromise) {
    loadingPromise = import("./countryBorders.json").then((mod) => {
      cachedBorders = mod.default as unknown as CountryBorderEntry[];
      return cachedBorders;
    });
  }
  return loadingPromise;
}

function pointInRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInPolygon(lon: number, lat: number, polygon: Polygon): boolean {
  if (polygon.length === 0 || !pointInRing(lon, lat, polygon[0])) return false;
  // Exclude interior holes (enclaves).
  for (let i = 1; i < polygon.length; i += 1) {
    if (pointInRing(lon, lat, polygon[i])) return false;
  }
  return true;
}

/**
 * Return the enabled country containing `[lon, lat]`, or `null` if outside
 * the 7 supported countries (or if the border dataset is not yet loaded).
 */
export function detectCountryAt(
  lon: number,
  lat: number,
  borders: readonly CountryBorderEntry[] | null = cachedBorders,
): CountryCode | null {
  if (!borders) return null;
  for (const country of borders) {
    const [west, south, east, north] = country.bbox;
    if (lon < west || lon > east || lat < south || lat > north) continue;
    for (const polygon of country.polygons) {
      if (pointInPolygon(lon, lat, polygon)) return country.code;
    }
  }
  return null;
}
