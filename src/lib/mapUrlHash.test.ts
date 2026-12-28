import { beforeEach, describe, expect, it } from "vitest";
import {
  clearMapHash,
  formatMapHash,
  parseMapHash,
  readMapHash,
  writeMapHash,
} from "./mapUrlHash";

describe("parseMapHash", () => {
  it("parses valid hashes with or without a leading #", () => {
    expect(parseMapHash("#map=12.2/45.0330/6.8330")).toEqual({
      center: [6.833, 45.033],
      zoom: 12.2,
    });
    expect(parseMapHash("map=13/48.8566/2.3522")).toEqual({
      center: [2.3522, 48.8566],
      zoom: 13,
    });
  });

  it("rejects malformed or out-of-range values", () => {
    expect(parseMapHash("")).toBeNull();
    expect(parseMapHash("#other=1/2/3")).toBeNull();
    expect(parseMapHash("#map=12/45")).toBeNull();
    expect(parseMapHash("#map=abc/45/6")).toBeNull();
    expect(parseMapHash("#map=-1/45/6")).toBeNull();
    expect(parseMapHash("#map=25/45/6")).toBeNull();
    expect(parseMapHash("#map=12/91/6")).toBeNull();
    expect(parseMapHash("#map=12/45/181")).toBeNull();
  });
});

describe("formatMapHash", () => {
  it("formats zoom to 1 decimal and coordinates to 4 decimals", () => {
    expect(formatMapHash([6.83304, 45.03299], 12.24)).toBe(
      "#map=12.2/45.0330/6.8330",
    );
  });
});

describe("readMapHash / writeMapHash / clearMapHash", () => {
  beforeEach(() => {
    window.history.replaceState(null, "", "/");
  });

  it("writes and reads the map hash via replaceState", () => {
    writeMapHash([6.833, 45.033], 12.2);
    expect(window.location.hash).toBe("#map=12.2/45.0330/6.8330");
    expect(readMapHash()).toEqual({ center: [6.833, 45.033], zoom: 12.2 });
  });

  it("clears #map= hashes without touching unrelated hashes", () => {
    window.history.replaceState(null, "", "/#section");
    clearMapHash();
    expect(window.location.hash).toBe("#section");

    writeMapHash([2.3522, 48.8566], 13);
    expect(window.location.hash).toBe("#map=13.0/48.8566/2.3522");
    clearMapHash();
    expect(window.location.hash).toBe("");
  });
});
