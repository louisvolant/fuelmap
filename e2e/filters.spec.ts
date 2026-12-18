import { expect, type Page } from "@playwright/test";
import { test } from "./support/fixtures";
import { mockFuelApi } from "./support/mockFuelApi";

type TestMap = {
  getLayer: (id: string) => unknown;
  getSource: (id: string) => {
    serialize: () => { data: { features: { properties?: { id?: string } }[] } };
  };
  queryRenderedFeatures: (options: unknown) => { properties?: { id?: string } }[];
};

async function waitForStations(page: Page): Promise<void> {
  await page.waitForFunction(() =>
    Boolean((window as unknown as { __fuelmapMap?: unknown }).__fuelmapMap),
  );
  await page.waitForFunction(
    () => {
      const map = (window as unknown as { __fuelmapMap?: TestMap }).__fuelmapMap;
      if (!map || !map.getLayer("station-clusters")) return false;
      return map.queryRenderedFeatures({ layers: ["station-clusters"] }).length > 0;
    },
    undefined,
    { timeout: 20_000 },
  );
}

async function sourceStationIds(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const map = (window as unknown as { __fuelmapMap: TestMap }).__fuelmapMap;
    return map
      .getSource("stations")
      .serialize()
      .data.features.map((feature) => feature.properties?.id ?? "")
      .sort();
  });
}

test.beforeEach(async ({ page }) => {
  await mockFuelApi(page);
  await page.goto("/");
  await waitForStations(page);
});

test("filters stations down to a single fuel", async ({ page }) => {
  await page.getByRole("button", { name: "E85" }).click();

  await expect
    .poll(() => sourceStationIds(page))
    .toEqual(["FR:75104004"]);
});

test("replaces the selected fuel when another one is clicked", async ({ page }) => {
  const gazole = page.getByRole("button", { name: "Gazole" });
  const e10 = page.getByRole("button", { name: "SP95-E10" });

  await gazole.click();
  await expect(gazole).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => sourceStationIds(page))
    .toEqual(["FR:75101001", "FR:75102002", "FR:75103003"]);

  await e10.click();
  await expect(gazole).toHaveAttribute("aria-pressed", "false");
  await expect(e10).toHaveAttribute("aria-pressed", "true");
  await expect
    .poll(() => sourceStationIds(page))
    .toEqual(["FR:75101001", "FR:75102002"]);
});

test("clearing filters restores every station", async ({ page }) => {
  const e85 = page.getByRole("button", { name: "E85" });
  await e85.click();
  await expect.poll(() => sourceStationIds(page)).toHaveLength(1);

  await e85.click();
  await expect.poll(() => sourceStationIds(page)).toHaveLength(4);
});

test("remembers the selected fuel after a reload", async ({ page }) => {
  const e85 = page.getByRole("button", { name: "E85" });
  await e85.click();
  await expect(e85).toHaveAttribute("aria-pressed", "true");

  // Wait for the preset write, then drop the localStorage mirror so only
  // IndexedDB can restore the selection.
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("fuelmap.filters")))
    .toContain("e85");
  await page.evaluate(() => localStorage.removeItem("fuelmap.filters"));

  await page.reload();

  await expect(page.getByRole("button", { name: "E85" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});
