import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ITALY_DATA_SOURCE,
  normalizeItStation,
  type RawItStation,
} from "@/countries/it/dataSource";

const raw: RawItStation = {
  id: "3464",
  lat: 45.464211,
  lon: 9.191383,
  brand: "Agip Eni",
  address: "VIA ROMA 1",
  city: "MILANO",
  province: "MI",
  highway: false,
  prices: { benzina: 1.999, gasolio: 2.21 },
};

const updatedAt = "2026-10-12T08:00:00+02:00";

describe("normalizeItStation", () => {
  it("builds a country-prefixed id and maps the fuels", () => {
    const station = normalizeItStation(raw, updatedAt);
    expect(station?.id).toBe("IT:3464");
    expect(station?.country).toBe("IT");
    expect(station?.brand).toBe("Agip Eni");
    expect(station?.fuels.map((fuel) => fuel.fuelId).sort()).toEqual([
      "benzina",
      "gasolio",
    ]);
    expect(station?.fuels[0].updatedAt).toBe(updatedAt);
    expect(station?.fuels[0].currency).toBe("EUR");
  });

  it("returns null without coordinates or without prices", () => {
    expect(normalizeItStation({ ...raw, lat: Number.NaN }, updatedAt)).toBeNull();
    expect(normalizeItStation({ ...raw, prices: {} }, updatedAt)).toBeNull();
  });
});

describe("ITALY_DATA_SOURCE.fetchArea", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("requests quantized viewport bounds via ?bbox=", async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ updatedAt, stations: [raw] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const stations = await ITALY_DATA_SOURCE.fetchArea([9.11, 45.41, 9.24, 45.52]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const requestedUrl = String((fetchMock.mock.calls as unknown[][])[0][0]);
    expect(requestedUrl).toMatch(/\/api\/it\/stations\?bbox=9\.1,45\.4,9\.25,45\.55$/);
    expect(stations).toHaveLength(1);
    expect(stations[0].id).toBe("IT:3464");
  });
});
