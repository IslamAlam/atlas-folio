#!/usr/bin/env node
/**
 * Regenerate src/data/travel-countries-geo.json -- simplified country
 * boundary polygons for the /travel page's toggleable "Countries" highlight
 * layer, filtered down to just the countries in src/data/travel-countries.json.
 *
 * Source: Natural Earth 1:10m admin-0 country boundaries (the highest
 * resolution Natural Earth publishes), via the `world-atlas` npm package
 * (TopoJSON), topology-simplified with `topojson-simplify` to keep the
 * shipped file small while preserving fine coastline/border detail.
 * Country codes are matched between world-atlas's ISO 3166-1 numeric ids
 * and travel-countries.json's alpha-2 codes using the `world-countries`
 * package as a lookup table.
 *
 * Re-run this whenever the list of visited countries changes:
 *
 *   yarn travel:geo
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as topojson from 'topojson-client';
import * as topojsonSimplify from 'topojson-simplify';
import world10m from 'world-atlas/countries-10m.json' with { type: 'json' };
import worldCountries from 'world-countries';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '..', 'src', 'data');

// How aggressively to simplify. Higher = smaller file, coarser shapes.
// 0.05 keeps fine coastline detail (e.g. Norway's fjords, Greek islands,
// Canada's Arctic archipelago) while cutting the full 10m dataset down to
// a few hundred KB once filtered to a few dozen countries.
const SIMPLIFY_WEIGHT = 0.05;

const visited = JSON.parse(fs.readFileSync(path.join(dataDir, 'travel-countries.json'), 'utf-8'));

const alpha2ToNumeric = {};
worldCountries.forEach((c) => {
  alpha2ToNumeric[c.cca2] = Number(c.ccn3);
});

const nameByNumeric = {};
visited.forEach((v) => {
  const num = alpha2ToNumeric[v.countryCode];
  if (num === undefined) {
    console.warn(`No ISO numeric code found for ${v.country} (${v.countryCode}) -- skipping.`);
    return;
  }
  nameByNumeric[num] = v.countryCode;
});
const visitedNumeric = new Set(Object.keys(nameByNumeric).map(Number));

const presimplified = topojsonSimplify.presimplify(world10m);
const simplified = topojsonSimplify.simplify(presimplified, SIMPLIFY_WEIGHT);
const geo = topojson.feature(simplified, simplified.objects.countries);

const matched = geo.features
  .filter((f) => visitedNumeric.has(Number(f.id)))
  .map((f) => ({
    type: 'Feature',
    properties: {
      countryCode: nameByNumeric[Number(f.id)],
      name: f.properties.name,
    },
    geometry: f.geometry,
  }));

const missing = visited.filter(
  (v) => !matched.some((f) => f.properties.countryCode === v.countryCode),
);
if (missing.length > 0) {
  console.warn(
    'Visited countries with no matching boundary polygon:',
    missing.map((v) => `${v.country} (${v.countryCode})`).join(', '),
  );
}

const featureCollection = { type: 'FeatureCollection', features: matched };
const outPath = path.join(dataDir, 'travel-countries-geo.json');
fs.writeFileSync(outPath, JSON.stringify(featureCollection));

console.log(
  `Wrote ${matched.length}/${visited.length} country boundaries to ${path.relative(process.cwd(), outPath)} ` +
    `(${(fs.statSync(outPath).size / 1024).toFixed(0)} KB).`,
);
