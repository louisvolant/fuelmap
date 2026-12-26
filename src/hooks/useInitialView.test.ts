import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setMeta } from "@/lib/db/indexedDb";
import {
  LAST_POSITION_TTL_MS,
  readLastPosition,
  writeLastPosition,
} from "@/lib/geolocationStorage";
import { resolveInitialCamera } from "@/hooks/useInitialView";

function stubGeolocation(position: [number, number] | null) {
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: {
      getCurrentPosition: vi.fn((success: PositionCallback) => {
        if (!position) return; // Never resolves (simulates a denial).
        success({
          coords: { longitude: position[0], latitude: position[1], accuracy: 10 },
        } as GeolocationPosition);
      }),
    },
  });
}

function stubPermission(state: string | "unsupported") {
  Object.defineProperty(navigator, "permissions", {
    configurable: true,
    value:
      state === "unsupported"
        ? undefined
        : { query: vi.fn(async () => ({ state })) },
  });
}

function stubGeoApi(payload: unknown) {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(JSON.stringify(payload), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    ),
  );
}

describe("resolveInitialCamera", () => {
  beforeEach(async () => {
    localStorage.clear();
    await setMeta("preset:fuelmap.geoGranted", undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the remembered position without asking again", async () => {
    writeLastPosition([2.3522, 48.8566]);
    const getCurrentPosition = vi.fn();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition },
    });

    const camera = await resolveInitialCamera();
    expect(camera).toEqual({
      center: [2.3522, 48.8566],
      country: null,
      source: "geolocation",
    });
    expect(getCurrentPosition).not.toHaveBeenCalled();
  });

  it("requests a fresh fix when the remembered position expired while keeping the granted preset", async () => {
    writeLastPosition([2.3522, 48.8566], Date.now() - LAST_POSITION_TTL_MS - 1);
    await setMeta("preset:fuelmap.geoGranted", true);
    stubPermission("prompt");
    stubGeolocation([4.8357, 45.764]);

    const camera = await resolveInitialCamera();
    expect(camera).toEqual({
      center: [4.8357, 45.764],
      country: null,
      source: "geolocation",
    });
    expect(readLastPosition()).toEqual([4.8357, 45.764]);
  });

  it("locates when permission is already granted and remembers it", async () => {
    stubPermission("granted");
    stubGeolocation([2.3522, 48.8566]);

    const camera = await resolveInitialCamera();
    expect(camera?.source).toBe("geolocation");
    expect(camera?.center).toEqual([2.3522, 48.8566]);
    expect(readLastPosition()).toEqual([2.3522, 48.8566]);
  });

  it("uses an IndexedDB acceptance marker when localStorage was cleared", async () => {
    await setMeta("preset:fuelmap.geoGranted", true);
    stubPermission("prompt");
    stubGeolocation([2.3522, 48.8566]);

    const camera = await resolveInitialCamera();
    expect(camera?.source).toBe("geolocation");
    expect(camera?.center).toEqual([2.3522, 48.8566]);
  });

  it("falls back to the IP location when geolocation is not usable", async () => {
    stubPermission("denied");
    stubGeolocation(null);
    stubGeoApi({ country: "ES", city: "Madrid", lat: 40.4168, lon: -3.7038 });

    const camera = await resolveInitialCamera();
    expect(camera).toEqual({
      center: [-3.7038, 40.4168],
      country: "ES",
      source: "ip",
    });
  });

  it("returns null when nothing is available", async () => {
    stubPermission("denied");
    stubGeolocation(null);
    stubGeoApi({ country: null, city: null, lat: null, lon: null });

    expect(await resolveInitialCamera()).toBeNull();
  });
});
