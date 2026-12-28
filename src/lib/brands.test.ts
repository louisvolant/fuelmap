import { describe, expect, it } from "vitest";
import { LOCAL_ONLY_BRANDS, matchBrand } from "@/lib/brands";

describe("matchBrand", () => {
  it("matches aliases case- and accent-insensitively", () => {
    expect(matchBrand("Total")).toBe("totalenergies");
    expect(matchBrand("TOTALENERGIES")).toBe("totalenergies");
    expect(matchBrand("Intermarché")).toBe("intermarche");
    expect(matchBrand("E.Leclerc")).toBe("leclerc");
  });

  it("matches substrings for compound names", () => {
    expect(matchBrand("Total Access")).toBe("totalenergies");
    expect(matchBrand("Carrefour Market")).toBe("carrefour");
    expect(matchBrand("Esso Express")).toBe("esso");
    expect(matchBrand("Super U")).toBe("u");
    expect(matchBrand("Station U")).toBe("u");
    expect(matchBrand("Supermarché Match")).toBe("match");
  });

  it("only matches single-letter brands exactly", () => {
    expect(matchBrand("U")).toBe("u");
    expect(matchBrand("Auberge du Lac")).toBeUndefined();
  });

  it("matches short brands as whole words", () => {
    // "bp" is too short to be searched for, but appears in real provider and
    // OpenStreetMap strings — it must match `BP France`, never `bpost`.
    expect(matchBrand("BP")).toBe("bp");
    expect(matchBrand("BP France")).toBe("bp");
    expect(matchBrand("BP-Autohof")).toBe("bp");
    expect(matchBrand("British Petroleum")).toBe("bp");
    expect(matchBrand("bpost")).toBeUndefined();
    expect(matchBrand("Super U")).toBe("u");
    expect(matchBrand("U Express")).toBe("u");
  });

  it("matches German provider brands", () => {
    expect(matchBrand("Aral")).toBe("aral");
    expect(matchBrand("ARAL Tankstelle Hamburg")).toBe("aral");
    expect(matchBrand("JET")).toBe("jet");
    expect(matchBrand("STAR Tankstelle")).toBe("star");
    expect(matchBrand("Orlen")).toBe("orlen");
    expect(matchBrand("HEM")).toBe("hem");
  });

  it("matches Italian and Spanish provider brands without false word hits", () => {
    expect(matchBrand("Tamoil")).toBe("tamoil");
    expect(matchBrand("Tamoil Italia")).toBe("tamoil");
    expect(matchBrand("Q8")).toBe("q8");
    expect(matchBrand("Q8easy")).toBe("q8");
    expect(matchBrand("IP")).toBe("ip");
    expect(matchBrand("IP Matic")).toBe("ip");
    expect(matchBrand("Api-Ip")).toBe("ip");
    expect(matchBrand("Italiana Petroli")).toBe("ip");
    expect(matchBrand("Tripoli")).toBeUndefined();
    expect(matchBrand("Equipe")).toBeUndefined();
    expect(matchBrand("Socogas")).toBe("socogas");
    expect(matchBrand("Repsol")).toBe("repsol");
    expect(matchBrand("Cepsa")).toBe("cepsa");
    expect(matchBrand("Moeve")).toBe("cepsa");
    expect(matchBrand("Galp")).toBe("galp");
  });

  it("matches legacy TotalEnergies networks", () => {
    expect(matchBrand("Elf")).toBe("totalenergies");
    expect(matchBrand("Station Elf")).toBe("totalenergies");
    expect(matchBrand("Fina")).toBe("totalenergies");
    expect(matchBrand("Total Relais")).toBe("totalenergies");
  });

  it("returns undefined for unknown brands", () => {
    expect(matchBrand("Random Station")).toBeUndefined();
    expect(matchBrand("")).toBeUndefined();
    expect(matchBrand(undefined)).toBeUndefined();
    expect(matchBrand(null)).toBeUndefined();
  });

  it("identifies brands not indexed by Brandfetch as local-only", () => {
    expect(LOCAL_ONLY_BRANDS.has("dyneff")).toBe(true);
    expect(LOCAL_ONLY_BRANDS.has("elan")).toBe(true);
    expect(LOCAL_ONLY_BRANDS.has("fulli")).toBe(true);
    expect(LOCAL_ONLY_BRANDS.has("match")).toBe(true);
    expect(LOCAL_ONLY_BRANDS.has("star")).toBe(true);
    expect(LOCAL_ONLY_BRANDS.has("totalenergies")).toBe(false);
  });
});
