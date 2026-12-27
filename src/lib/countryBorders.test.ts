import { beforeAll, describe, expect, it } from "vitest";
import { detectCountryAt, loadCountryBorders } from "./countryBorders";

describe("detectCountryAt (Eurostat GISCO 1:3M borders)", () => {
  beforeAll(async () => {
    await loadCountryBorders();
  });

  it.each<[number, number, string]>([
    // France
    [2.3522, 48.8566, "FR"], // Paris
    [4.8357, 45.764, "FR"], // Lyon
    [7.262, 43.7102, "FR"], // Nice
    [6.72, 44.93, "FR"], // Montgenèvre
    [3.0573, 50.6292, "FR"], // Lille
    [7.7521, 48.5734, "FR"], // Strasbourg
    [-1.77, 43.36, "FR"], // Hendaye
    [9.45, 42.7, "FR"], // Bastia (Corsica)
    // Italy
    [6.755, 44.938, "IT"], // Claviere (right across from Montgenèvre)
    [7.6869, 45.0703, "IT"], // Turin
    [9.19, 45.4642, "IT"], // Milan
    [12.4964, 41.9028, "IT"], // Rome
    [14.2681, 40.8518, "IT"], // Naples
    [13.3615, 38.1157, "IT"], // Palermo (Sicily)
    [9.1217, 39.2238, "IT"], // Cagliari (Sardinia)
    // Switzerland
    [6.1432, 46.2044, "CH"], // Geneva
    [8.5417, 47.3769, "CH"], // Zurich
    [7.5886, 47.5596, "CH"], // Basel
    // Belgium & Luxembourg
    [4.3517, 50.8503, "BE"], // Brussels
    [6.1296, 49.6116, "LU"], // Luxembourg
    // Germany
    [7.81, 48.57, "DE"], // Kehl (right across from Strasbourg)
    [13.405, 52.52, "DE"], // Berlin
    [11.582, 48.1351, "DE"], // Munich
    // Spain
    [-1.79, 43.34, "ES"], // Irun (right across from Hendaye)
    [-3.7038, 40.4168, "ES"], // Madrid
    [2.1734, 41.3851, "ES"], // Barcelona
    [2.6502, 39.5696, "ES"], // Palma de Mallorca
  ])("identifies (%s, %s) as %s", (lon, lat, expected) => {
    expect(detectCountryAt(lon, lat)).toBe(expected);
  });

  it("returns null outside the 7 supported countries", () => {
    expect(detectCountryAt(-0.1276, 51.5072)).toBeNull(); // London
    expect(detectCountryAt(0, 0)).toBeNull(); // Atlantic Ocean
  });
});
