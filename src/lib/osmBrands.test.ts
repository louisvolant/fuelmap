import { describe, expect, it } from "vitest";
import type { NormalizedStation } from "@/countries/types";
import { distanceMeters } from "@/lib/geo";
import {
  enrichStationsWithBrands,
  enrichStationsWithBrandsDetailed,
} from "@/lib/osmBrands";
import type { OsmFuelStation } from "@/lib/osmStations";

function station(
  id: string,
  lon: number,
  lat: number,
  brand?: string,
  sourceId = id,
): NormalizedStation {
  return {
    id,
    country: "FR",
    lon,
    lat,
    brand,
    isHighway: false,
    fuels: [],
    services: [],
    automat24h: false,
    sourceId,
  };
}

function node(
  key: string,
  lon: number,
  lat: number,
  brand?: string,
  ref?: string,
): OsmFuelStation {
  return {
    key,
    lon,
    lat,
    brand,
    ...(ref ? { ref } : {}),
    opening24h: false,
  };
}

describe("enrichStationsWithBrands", () => {
  it("fills the brand from the nearest OSM station", () => {
    const stations = [station("a", 2.3522, 48.8566)];
    const nodes = [
      node("node/1", 2.35221, 48.85661, "Total"),
      node("node/2", 2.4, 48.9, "Shell"),
    ];
    expect(enrichStationsWithBrands(stations, nodes)[0].brand).toBe("Total");
  });

  it("keeps an existing brand", () => {
    const stations = [station("a", 2.3522, 48.8566, "Carrefour")];
    const nodes = [node("node/1", 2.3522, 48.8566, "Total")];
    expect(enrichStationsWithBrands(stations, nodes)[0].brand).toBe("Carrefour");
  });

  it("ignores OSM stations beyond the radius", () => {
    const stations = [station("a", 2.3522, 48.8566)];
    const nodes = [node("node/1", 2.4, 48.9, "Shell")];
    expect(enrichStationsWithBrands(stations, nodes)[0].brand).toBeUndefined();
  });

  it("assigns each OSM station to at most one official station", () => {
    // Two official stations ~80 m apart, a single OSM node between them.
    const stations = [
      station("near", 2.3522, 48.8566),
      station("far", 2.3522, 48.8573),
    ];
    const nodes = [node("node/1", 2.3522, 48.8566, "Avia")];

    const enriched = enrichStationsWithBrands(stations, nodes);
    expect(enriched.find((s) => s.id === "near")?.brand).toBe("Avia");
    expect(enriched.find((s) => s.id === "far")?.brand).toBeUndefined();
  });

  it("is a no-op when there is nothing to match", () => {
    const stations = [station("a", 2.3522, 48.8566)];
    expect(enrichStationsWithBrands(stations, [])).toBe(stations);
    expect(
      enrichStationsWithBrands(stations, [node("node/1", 2.3522, 48.8566)]),
    ).toBe(stations);
  });

  it("reports provenance for every match", () => {
    const stations = [station("a", 2.3522, 48.8566)];
    const nodes = [node("node/7", 2.35221, 48.85661, "Total")];
    const { stations: enriched, assignments } =
      enrichStationsWithBrandsDetailed(stations, nodes);
    expect(enriched[0].brand).toBe("Total");
    expect(assignments).toHaveLength(1);
    expect(assignments[0]).toMatchObject({
      stationId: "a",
      osmKey: "node/7",
    });
    expect(assignments[0].distanceM).toBeGreaterThanOrEqual(0);
    expect(assignments[0].distanceM).toBeLessThanOrEqual(120);
  });

  it("matches by exact ref:FR:prix-carburants beyond 150m and before closer unrelated nodes", () => {
    const stations = [station("FR:94100013", 2.487, 48.807, undefined, "94100013")];
    // node/far is ~250 m away with matching ref; node/close is ~55 m away without ref.
    const nodes = [
      node("node/close", 2.487, 48.8075, "Shell"),
      node("node/far", 2.487, 48.80925, "Total", "94100013"),
    ];
    expect(distanceMeters([2.487, 48.807], [2.487, 48.80925])).toBeGreaterThan(
      150,
    );

    const { stations: enriched, assignments } =
      enrichStationsWithBrandsDetailed(stations, nodes);
    expect(enriched[0].brand).toBe("Total");
    expect(assignments).toHaveLength(1);
    expect(assignments[0].osmKey).toBe("node/far");
    expect(assignments[0].distanceM).toBeGreaterThan(150);
  });

  it("matches a station 140m away under the default 150m proximity threshold", () => {
    const stations = [station("FR:94100014", 2.487, 48.807, undefined, "94100014")];
    // ~139 m north of the station (past the old 120 m cutoff, within 150 m).
    const nodes = [node("node/140m", 2.487, 48.80825, "BP")];
    const d = distanceMeters([2.487, 48.807], [2.487, 48.80825]);
    expect(d).toBeGreaterThan(120);
    expect(d).toBeLessThanOrEqual(150);

    const { stations: enriched, assignments } =
      enrichStationsWithBrandsDetailed(stations, nodes);
    expect(enriched[0].brand).toBe("BP");
    expect(assignments).toHaveLength(1);
    expect(assignments[0].osmKey).toBe("node/140m");
  });

  it("replaces an unrecognized brand when live OSM provides a known one", () => {
    const stations = [station("FR:73500007", 6.669, 45.2, "Casino", "73500007")];
    const nodes = [node("way/100869311", 6.6691, 45.1996, "Auchan", "73500007")];

    const { stations: enriched, assignments } =
      enrichStationsWithBrandsDetailed(stations, nodes);
    expect(enriched[0].brand).toBe("Auchan");
    expect(assignments).toHaveLength(1);
    expect(assignments[0].osmKey).toBe("way/100869311");
  });

  it("keeps an unrecognized brand when the live OSM candidate is also unrecognized", () => {
    const stations = [station("FR:73500007", 6.669, 45.2, "Casino", "73500007")];
    const nodes = [node("way/100869311", 6.6691, 45.1996, "Station Locale", "73500007")];

    const { stations: enriched, assignments } =
      enrichStationsWithBrandsDetailed(stations, nodes);
    expect(enriched[0].brand).toBe("Casino");
    expect(assignments).toHaveLength(0);
    // Keep the original array reference so MapLibre skips re-clustering all stations.
    expect(enriched).toBe(stations);
  });
});
