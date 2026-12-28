import { expect, type Page } from "@playwright/test";
import { test } from "./support/fixtures";
import { mockFuelApi } from "./support/mockFuelApi";
import { mockGeoApi } from "./support/mockGeoApi";
import { mockOsmStations } from "./support/mockOsmStations";
import { mockSpainApi } from "./support/mockSpainApi";
import { waitForMap } from "./support/map";

interface TestMap {
  getCenter: () => { lng: number; lat: number };
}

function distanceTo(page: Page, lon: number, lat: number) {
  return page.evaluate(
    ({ targetLon, targetLat }) => {
      const map = (window as unknown as { __fuelmapMap: TestMap }).__fuelmapMap;
      const center = map.getCenter();
      return Math.hypot(center.lng - targetLon, center.lat - targetLat);
    },
    { targetLon: lon, targetLat: lat },
  );
}

test.describe("geolocation already authorized", () => {
  test.use({
    geolocation: { latitude: 48.8566, longitude: 2.3522 },
    permissions: ["geolocation"],
  });

  test("opens the map around the user position", async ({ page }) => {
    await mockFuelApi(page);
    await mockOsmStations(page);
    await mockGeoApi(page);
    await page.goto("/");
    await waitForMap(page);

    await expect
      .poll(() => distanceTo(page, 2.3522, 48.8566))
      .toBeLessThan(0.1);
  });
});

test.describe("geolocation unavailable", () => {
  test("falls back to the IP location and country", async ({ page }) => {
    await mockFuelApi(page);
    await mockSpainApi(page);
    await mockOsmStations(page);
    await mockGeoApi(page, {
      country: "ES",
      city: "Madrid",
      lat: 40.4168,
      lon: -3.7038,
    });
    await page.goto("/");
    await waitForMap(page);

    await expect
      .poll(() => distanceTo(page, -3.7038, 40.4168))
      .toBeLessThan(0.2);

    const country = await page.evaluate(() =>
      localStorage.getItem("fuelmap.country"),
    );
    expect(country).toContain("ES");
  });

  test("keeps the default view when there is no IP location", async ({
    page,
  }) => {
    await mockFuelApi(page);
    await mockOsmStations(page);
    await mockGeoApi(page);
    await page.goto("/");
    await waitForMap(page);

    // France's default center.
    await expect.poll(() => distanceTo(page, 2.2137, 46.2276)).toBeLessThan(0.5);
  });
});

test.describe("URL hash position sync", () => {
  test("opens directly at the coordinates and zoom from the URL hash", async ({
    page,
  }) => {
    await mockFuelApi(page);
    await mockOsmStations(page);
    await mockGeoApi(page);
    await page.goto("/#map=12.2/45.0330/6.8330");
    await waitForMap(page);

    await expect.poll(() => distanceTo(page, 6.833, 45.033)).toBeLessThan(0.05);
    const zoom = await page.evaluate(
      () =>
        (
          window as unknown as { __fuelmapMap: { getZoom: () => number } }
        ).__fuelmapMap.getZoom(),
    );
    expect(Math.abs(zoom - 12.2)).toBeLessThan(0.2);
  });

  test("updates the URL hash on pan and clears it when disabled in settings", async ({
    page,
  }) => {
    await mockFuelApi(page);
    await mockOsmStations(page);
    await mockGeoApi(page);
    await page.goto("/");
    await waitForMap(page);

    await page.evaluate(() => {
      const map = (
        window as unknown as {
          __fuelmapMap: {
            jumpTo: (options: { center: [number, number]; zoom: number }) => void;
          };
        }
      ).__fuelmapMap;
      map.jumpTo({ center: [4.8357, 45.764], zoom: 13 });
    });

    await expect
      .poll(() => page.evaluate(() => window.location.hash))
      .toMatch(/^#map=13\.0\/45\.764\d\/4\.835\d$/);

    await page.getByRole("button", { name: "Réglages" }).click();
    await page
      .getByRole("switch", { name: /Synchroniser la position dans l'URL/ })
      .uncheck();

    await expect
      .poll(() => page.evaluate(() => window.location.hash))
      .toBe("");
  });
});
