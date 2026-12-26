import type { NormalizedStation } from "@/countries/types";
import { matchBrand } from "@/lib/brands";
import { distanceMeters } from "@/lib/geo";
import type { OsmFuelStation } from "@/lib/osmStations";

/** Only stations carrying a brand string can enrich anything. */
function branded(nodes: OsmFuelStation[]): OsmFuelStation[] {
  return nodes.filter((node) => Boolean(node.brand));
}

/** Whether a station still needs live enrichment (missing or unrecognized brand). */
function needsBrandEnrichment(brand?: string): boolean {
  return !brand || !matchBrand(brand);
}

/** Only replace an existing unrecognized brand with a recognized candidate. */
function canReplaceBrand(
  existing: string | undefined,
  candidate: string | undefined,
): boolean {
  if (!candidate) return false;
  return !existing || Boolean(matchBrand(candidate));
}

/**
 * Fill in the `brand` of stations that do not have one, matching first by exact
 * official identifier (`ref:FR:prix-carburants`) when present in OpenStreetMap,
 * and otherwise using the nearest OSM fuel station within `maxDistanceMeters`,
 * with a **unique assignment**: each OSM station brands at most one official
 * station (greedy by increasing distance). This avoids branding several
 * official stations with the same node in dense areas.
 *
 * `maxDistanceMeters` is intentionally generous: official and OSM coordinates
 * often differ by more than a hundred metres. Pure and side-effect free.
 */
export function enrichStationsWithBrands(
  stations: NormalizedStation[],
  nodes: OsmFuelStation[],
  maxDistanceMeters = 150,
): NormalizedStation[] {
  return enrichStationsWithBrandsDetailed(stations, nodes, maxDistanceMeters)
    .stations;
}

/** Provenance of a single brand match, persisted in the overlay. */
export interface BrandAssignment {
  stationId: string;
  /** OSM node that provided the brand, e.g. `"node/123"`. */
  osmKey: string;
  /** Distance (meters) between the official and OSM positions. */
  distanceM: number;
}

/**
 * Same match as `enrichStationsWithBrands`, plus per-station provenance so the
 * persistent overlay can record which OSM node branded what and how far apart
 * they were.
 */
export function enrichStationsWithBrandsDetailed(
  stations: NormalizedStation[],
  nodes: OsmFuelStation[],
  maxDistanceMeters = 150,
): { stations: NormalizedStation[]; assignments: BrandAssignment[] } {
  const candidates = branded(nodes);
  if (candidates.length === 0) return { stations, assignments: [] };

  const result = stations.map((station) => ({ ...station }));
  const usedNodes = new Set<number>();
  const brandedStations = new Set<string>();
  const assignments: BrandAssignment[] = [];

  // First pass: exact official ID matching via OpenStreetMap `ref` tag.
  const refToNodeIndex = new Map<string, number>();
  candidates.forEach((node, index) => {
    if (!node.ref) return;
    const normRef = node.ref.trim().replace(/^FR:/i, "");
    if (normRef && !refToNodeIndex.has(normRef)) {
      refToNodeIndex.set(normRef, index);
    }
  });

  if (refToNodeIndex.size > 0) {
    for (const station of result) {
      if (!needsBrandEnrichment(station.brand)) continue;
      const stationRef = (station.sourceId || station.id)
        .trim()
        .replace(/^FR:/i, "");
      if (!stationRef) continue;
      const index = refToNodeIndex.get(stationRef);
      if (index === undefined || usedNodes.has(index)) continue;
      if (!canReplaceBrand(station.brand, candidates[index].brand)) continue;

      station.brand = candidates[index].brand;
      usedNodes.add(index);
      brandedStations.add(station.id);
      const distance = distanceMeters(
        [station.lon, station.lat],
        [candidates[index].lon, candidates[index].lat],
      );
      assignments.push({
        stationId: station.id,
        osmKey: candidates[index].key,
        distanceM: distance,
      });
    }
  }

  // Second pass: greedy distance matching within `maxDistanceMeters`.
  // Cheap bounding-box prefilter: avoids a trigonometric distance computation
  // for the vast majority of (station, node) pairs.
  const latWindow = maxDistanceMeters / 110_000;
  const lonWindow = maxDistanceMeters / 60_000;

  // Candidate pairs (station needing a brand ↔ OSM station within reach).
  const pairs: { station: NormalizedStation; index: number; distance: number }[] =
    [];
  for (const station of result) {
    if (!needsBrandEnrichment(station.brand) || brandedStations.has(station.id)) {
      continue;
    }
    candidates.forEach((node, index) => {
      if (usedNodes.has(index)) return;
      if (!canReplaceBrand(station.brand, node.brand)) return;
      if (Math.abs(node.lat - station.lat) > latWindow) return;
      if (Math.abs(node.lon - station.lon) > lonWindow) return;
      const distance = distanceMeters(
        [station.lon, station.lat],
        [node.lon, node.lat],
      );
      if (distance <= maxDistanceMeters) {
        pairs.push({ station, index, distance });
      }
    });
  }

  pairs.sort((a, b) => a.distance - b.distance);

  for (const { station, index, distance } of pairs) {
    if (usedNodes.has(index) || brandedStations.has(station.id)) continue;
    station.brand = candidates[index].brand;
    usedNodes.add(index);
    brandedStations.add(station.id);
    assignments.push({
      stationId: station.id,
      osmKey: candidates[index].key,
      distanceM: distance,
    });
  }

  return assignments.length === 0
    ? { stations, assignments }
    : { stations: result, assignments };
}
