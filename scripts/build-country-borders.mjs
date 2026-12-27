/**
 * Downloads the official Eurostat GISCO 1:3M country polygons (public domain),
 * keeps only the 7 European countries enabled in FuelMap (excluding overseas
 * territories), simplifies each ring with Douglas-Peucker, and writes the
 * compact JSON consumed by `src/lib/countryBorders.ts`.
 *
 * Usage: `npm run borders:build`
 */
import fs from "node:fs";
import zlib from "node:zlib";

const SOURCE_URL =
  "https://gisco-services.ec.europa.eu/distribution/v2/countries/geojson/CNTR_RG_03M_2024_4326.geojson";
const OUTPUT_PATH = new URL("../src/lib/countryBorders.json", import.meta.url);

// Ordered smallest-first so enclaves/border towns resolve cleanly.
const TARGET = ["LU", "BE", "CH", "IT", "ES", "DE", "FR"];
const EUROPE_BBOX = {
  FR: [-5.5, 41.0, 10.0, 51.5],
  ES: [-10.0, 35.8, 5.0, 44.0],
  IT: [6.4, 36.4, 19.0, 47.3],
  DE: [5.5, 47.0, 15.5, 55.2],
  CH: [5.8, 45.7, 10.6, 47.9],
  BE: [2.4, 49.4, 6.5, 51.6],
  LU: [5.6, 49.4, 6.6, 50.3],
};

// ~200 m simplification tolerance at mid-European latitudes.
const EPSILON = Number(process.env.BORDER_EPSILON ?? 0.002);

function perpDistance(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  if (dx === 0 && dy === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  const t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

function douglasPeucker(points, epsilon) {
  if (points.length <= 2) return points;
  let maxDist = -1;
  let index = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const d = perpDistance(points[i], points[0], points[points.length - 1]);
    if (d > maxDist) {
      maxDist = d;
      index = i;
    }
  }
  if (maxDist > epsilon) {
    const left = douglasPeucker(points.slice(0, index + 1), epsilon);
    const right = douglasPeucker(points.slice(index), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [points[0], points[points.length - 1]];
}

function simplifyRing(ring, epsilon) {
  if (ring.length < 4) return null;
  const closed =
    ring[0][0] === ring[ring.length - 1][0] &&
    ring[0][1] === ring[ring.length - 1][1];
  const open = closed ? ring.slice(0, -1) : ring;
  if (open.length < 3) return null;
  const mid = Math.floor(open.length / 2);
  const first = douglasPeucker(open.slice(0, mid + 1), epsilon);
  const second = douglasPeucker(open.slice(mid).concat([open[0]]), epsilon);
  const merged = first.slice(0, -1).concat(second.slice(0, -1));
  if (merged.length < 3) return null;
  return merged.map(([x, y]) => [
    Math.round(x * 10000) / 10000,
    Math.round(y * 10000) / 10000,
  ]);
}

function inBbox(ring, bbox) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of ring) {
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
  }
  return minX >= bbox[0] && minY >= bbox[1] && maxX <= bbox[2] && maxY <= bbox[3];
}

function bboxOf(polygons) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const poly of polygons) {
    for (const [x, y] of poly[0]) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  return [minX, minY, maxX, maxY].map((v) => Math.round(v * 10000) / 10000);
}

const response = await fetch(SOURCE_URL);
if (!response.ok) {
  throw new Error(`Failed to fetch GISCO borders: HTTP ${response.status}`);
}
const raw = await response.json();
const byCode = new Map();
for (const feature of raw.features) {
  const code = feature.properties?.CNTR_ID;
  if (TARGET.includes(code)) byCode.set(code, feature.geometry);
}

const output = [];
let totalPoints = 0;

for (const code of TARGET) {
  const geom = byCode.get(code);
  if (!geom) throw new Error(`Missing country polygon for ${code}`);
  const rawPolys =
    geom.type === "Polygon" ? [geom.coordinates] : geom.coordinates;
  const polygons = [];
  for (const poly of rawPolys) {
    if (!inBbox(poly[0], EUROPE_BBOX[code])) continue;
    const rings = [];
    for (const ring of poly) {
      const simplified = simplifyRing(ring, EPSILON);
      if (simplified && simplified.length >= 4) {
        rings.push(simplified);
        totalPoints += simplified.length;
      }
    }
    if (rings.length > 0) polygons.push(rings);
  }
  output.push({ code, bbox: bboxOf(polygons), polygons });
}

const json = JSON.stringify(output);
fs.writeFileSync(OUTPUT_PATH, json);
console.log(
  `Wrote ${OUTPUT_PATH.pathname} (epsilon=${EPSILON}, ${totalPoints} vertices, ${json.length} B raw, ${zlib.gzipSync(json).length} B gzip)`,
);
