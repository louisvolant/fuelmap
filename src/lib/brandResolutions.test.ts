import { describe, expect, it } from "vitest";
import {
  applyBrandResolutions,
  BRAND_RESOLVER_VERSION,
  collectNewResolutions,
  isResolutionFresh,
  quantizeBounds,
  stableBboxKey,
  type BrandResolution,
} from "@/lib/brandResolutions";

function makeResolution(overrides: Partial<BrandResolution> = {}): BrandResolution {
  return {
    stationId: "FR:1",
    brand: "TotalEnergies",
    lat: 48.85,
    lon: 2.35,
    resolvedAt: Date.now(),
    resolverVersion: BRAND_RESOLVER_VERSION,
    ...overrides,
  };
}

describe("brandResolutions", () => {
  it("accepts fresh resolutions and rejects expired or versioned-out ones", () => {
    expect(isResolutionFresh(makeResolution())).toBe(true);
    expect(
      isResolutionFresh(
        makeResolution({ resolvedAt: Date.now() - 100 * 24 * 60 * 60 * 1000 }),
      ),
    ).toBe(false);
    expect(isResolutionFresh(makeResolution({ resolverVersion: "v0" }))).toBe(
      false,
    );
  });

  it("applies cached brands to unbranded stations only", () => {
    const stations = [
      { id: "FR:1", brand: undefined, lat: 48.85, lon: 2.35 },
      { id: "FR:2", brand: "Esso", lat: 48.86, lon: 2.36 },
      { id: "FR:3", brand: undefined, lat: 48.87, lon: 2.37 },
    ];
    const resolutions = new Map([
      ["FR:1", makeResolution({ stationId: "FR:1", brand: "TotalEnergies" })],
      ["FR:2", makeResolution({ stationId: "FR:2", brand: "Shell" })],
    ]);
    const result = applyBrandResolutions(stations, resolutions);
    expect(result[0].brand).toBe("TotalEnergies");
    // Never overwrites an existing brand.
    expect(result[1].brand).toBe("Esso");
    expect(result[2].brand).toBeUndefined();
  });

  it("preserves resolutions across minor coordinate jitter and drops large shifts", () => {
    const resolutions = new Map([["FR:1", makeResolution({ lat: 48.85, lon: 2.35 })]]);

    const jittered = [{ id: "FR:1", brand: undefined, lat: 48.851, lon: 2.351 }];
    expect(applyBrandResolutions(jittered, resolutions)[0].brand).toBe("TotalEnergies");

    const relocated = [{ id: "FR:1", brand: undefined, lat: 48.853, lon: 2.35 }];
    expect(applyBrandResolutions(relocated, resolutions)[0].brand).toBeUndefined();
  });

  it("collects only newly branded stations for persistence", () => {
    const before: { id: string; brand?: string; lat: number; lon: number }[] = [
      { id: "FR:1", brand: undefined, lat: 48.85, lon: 2.35 },
    ];
    const after: { id: string; brand?: string; lat: number; lon: number }[] = [
      { id: "FR:1", brand: "TotalEnergies", lat: 48.85, lon: 2.35 },
    ];
    const collected = collectNewResolutions(before, after);
    expect(collected).toHaveLength(1);
    expect(collected[0]).toMatchObject({
      stationId: "FR:1",
      brand: "TotalEnergies",
      resolverVersion: BRAND_RESOLVER_VERSION,
    });

    const upgraded = collectNewResolutions(
      [{ id: "FR:73500007", brand: "Casino", lat: 45.2, lon: 6.669 }],
      [{ id: "FR:73500007", brand: "Auchan", lat: 45.2, lon: 6.669 }],
    );
    expect(upgraded).toHaveLength(1);
    expect(upgraded[0]).toMatchObject({
      stationId: "FR:73500007",
      brand: "Auchan",
    });
  });

  it("produces a stable bbox key across micro-pans", () => {
    const first = stableBboxKey([2.351, 48.851, 2.449, 48.949]);
    const nudged = stableBboxKey([2.352, 48.852, 2.45, 48.95]);
    expect(nudged).toBe(first);
    const far = stableBboxKey([3.0, 48.851, 3.1, 48.949]);
    expect(far).not.toBe(first);
  });

  it("quantizes bounds outward to the 0.05-degree grid without shrinking inward", () => {
    expect(quantizeBounds([2.476, 48.796, 2.526, 48.824])).toEqual([
      2.45, 48.75, 2.55, 48.85,
    ]);
    expect(quantizeBounds([2.351, 48.851, 2.449, 48.949])).toEqual([
      2.35, 48.85, 2.45, 48.95,
    ]);
  });

  it("round-trips enriched brands through persistence", () => {
    const fresh: { id: string; brand?: string; lat: number; lon: number }[] = [
      { id: "FR:1", brand: undefined, lat: 48.85, lon: 2.35 },
      { id: "FR:2", brand: undefined, lat: 48.86, lon: 2.36 },
    ];
    const enriched: { id: string; brand?: string; lat: number; lon: number }[] = [
      { id: "FR:1", brand: "TotalEnergies", lat: 48.85, lon: 2.35 },
      { id: "FR:2", brand: undefined, lat: 48.86, lon: 2.36 },
    ];
    const saved = collectNewResolutions(fresh, enriched);
    expect(saved).toHaveLength(1);

    // Simulate a reload: raw stations without brands plus the saved overlay.
    const reloaded = applyBrandResolutions(fresh, new Map(saved.map((r) => [r.stationId, r])));
    expect(reloaded[0].brand).toBe("TotalEnergies");
    expect(reloaded[1].brand).toBeUndefined();
  });

  it("keeps match provenance for the overlay", () => {
    const fresh: { id: string; brand?: string; lat: number; lon: number }[] = [
      { id: "FR:1", brand: undefined, lat: 48.85, lon: 2.35 },
    ];
    const enriched: { id: string; brand?: string; lat: number; lon: number }[] = [
      { id: "FR:1", brand: "TotalEnergies", lat: 48.85, lon: 2.35 },
    ];
    const saved = collectNewResolutions(
      fresh,
      enriched,
      new Map([["FR:1", { osmKey: "node/7", distanceM: 12 }]]),
    );
    expect(saved[0]).toMatchObject({ osmKey: "node/7", distanceM: 12 });
  });
});
