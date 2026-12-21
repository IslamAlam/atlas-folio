#!/usr/bin/env python3
"""
Process a Google Timeline (Semantic Location History) export into a
privacy-safe, city/country-level summary for a "Travel" page.

IMPORTANT: The raw Timeline.json export contains a detailed, precise
location history (including home, workplace, and daily routine visits).
This script never writes that raw data anywhere -- the output JSON is
intentionally minimal for a public website: just a city/country name
and an approximate centroid. No visit counts, no first/last-seen
dates, and no "home" flag are written out, so nothing about visit
frequency or timing is exposed publicly. Do not commit the raw
Timeline.json to any git repository.

Usage:
    python3 process_timeline.py /path/to/Timeline.json /path/to/output_dir

Requires (pip install --break-system-packages):
    reverse_geocoder
    pycountry
"""
import json
import re
import sys
import os
import math
from collections import defaultdict

import reverse_geocoder as rg
import pycountry


def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlambda / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


def merge_nearby_localities(localities, radius_km=8.0):
    """Greedily merge localities within radius_km of each other, within the
    same (admin1, cc) group, regardless of name. Some geocoder gazetteers
    (e.g. Zurich's "Kreis" districts, Budapest's numbered "kerulet"
    districts, Prague neighbourhoods) list city sub-districts as separate
    localities, which fragments a single city visit into dozens of tiny
    entries. Merging by physical proximity fixes this without needing
    language-specific name patterns.

    `localities` is a list of dicts with lat, lon, count, years, name.
    Returns a new list of merged locality dicts (name = the name of the
    highest-count member of each cluster).
    """
    # group by (admin1, cc) first so we never merge across regions/countries
    groups = defaultdict(list)
    for loc in localities:
        groups[(loc["admin1"], loc["cc"])].append(loc)

    merged = []
    for (admin1, cc), locs in groups.items():
        locs = sorted(locs, key=lambda l: -l["count"])
        used = [False] * len(locs)
        for i, seed in enumerate(locs):
            if used[i]:
                continue
            cluster = [seed]
            used[i] = True
            for j in range(i + 1, len(locs)):
                if used[j]:
                    continue
                if haversine_km(seed["lat"], seed["lon"], locs[j]["lat"], locs[j]["lon"]) <= radius_km:
                    cluster.append(locs[j])
                    used[j] = True
            total = sum(c["count"] for c in cluster)
            years = set()
            for c in cluster:
                years |= c["years"]
            merged.append({
                "name": seed["name"],  # highest-count member names the cluster
                "admin1": admin1,
                "cc": cc,
                "lat": seed["lat"],
                "lon": seed["lon"],
                "count": total,
                "years": years,
            })
    return merged


def parse_latlng(s):
    # Format: "40.7605601°, -111.8881397°" -- split on the comma so a
    # greedy non-digit regex doesn't accidentally eat the minus sign
    # on negative (western/southern hemisphere) coordinates.
    parts = s.replace("°", "").split(",")
    if len(parts) != 2:
        return None
    try:
        return float(parts[0].strip()), float(parts[1].strip())
    except ValueError:
        return None


def country_name(cc):
    try:
        c = pycountry.countries.get(alpha_2=cc)
        return c.name if c else cc
    except Exception:
        return cc


def year_of(iso_ts):
    # e.g. "2013-05-07T20:00:00.000+02:00"
    return int(iso_ts[:4])


def pretty_name(name, admin1, admin2, cc):
    """Collapse known city-district fragmentation from the geocoder's
    gazetteer back to the parent city name (Zurich's numbered "Kreis"
    districts, Budapest's numbered "kerulet" districts, Prague's
    "Praha N" administrative sub-areas). Anything not matching one of
    these known patterns is left as-is -- some smaller neighbourhood
    names (e.g. Hamburg-Altona, Berlin-Treptow) will still show their
    borough name rather than the parent city, which is a minor cosmetic
    limitation rather than a correctness issue."""
    if cc == "CH" and name.startswith("Zuerich"):
        return "Zurich"
    if cc == "HU" and admin1 == "Budapest":
        return "Budapest"
    if cc == "CZ" and re.match(r"^Praha \d+$", admin2 or ""):
        return "Prague"
    return name


def main():
    if len(sys.argv) < 3:
        print("Usage: process_timeline.py <Timeline.json> <output_dir>")
        sys.exit(1)

    in_path = sys.argv[1]
    out_dir = sys.argv[2]
    os.makedirs(out_dir, exist_ok=True)

    print(f"Loading {in_path} ...")
    with open(in_path) as f:
        data = json.load(f)

    segments = data.get("semanticSegments", [])
    print(f"Total semantic segments: {len(segments)}")

    # --- Extract all "visit" points (lat, lng, year) ---
    points = []
    for seg in segments:
        visit = seg.get("visit")
        if not visit:
            continue
        top = visit.get("topCandidate", {})
        loc = top.get("placeLocation", {}).get("latLng")
        if not loc:
            continue
        latlng = parse_latlng(loc)
        if not latlng:
            continue
        lat, lng = latlng
        try:
            yr = year_of(seg["startTime"])
        except Exception:
            continue
        points.append((lat, lng, yr))

    print(f"Visit points with coordinates: {len(points)}")
    if not points:
        print("No points found -- aborting.")
        sys.exit(1)

    # --- Reverse geocode all points in one batch (offline, k-d tree) ---
    coords = [(p[0], p[1]) for p in points]
    print("Reverse geocoding (offline, may take a moment to load the index)...")
    results = rg.search(coords)

    # --- Aggregate by (city name, admin1, country code) ---
    city_agg = defaultdict(lambda: {"lat_sum": 0.0, "lon_sum": 0.0, "count": 0,
                                     "years": set()})
    country_agg = defaultdict(lambda: {"count": 0, "years": set()})

    for (lat, lng, yr), res in zip(points, results):
        admin1 = res.get("admin1", "")
        cc = res["cc"]
        city = pretty_name(res["name"], admin1, res.get("admin2", ""), cc)
        key = (city, admin1, cc)
        entry = city_agg[key]
        entry["lat_sum"] += float(res["lat"])
        entry["lon_sum"] += float(res["lon"])
        entry["count"] += 1
        entry["years"].add(yr)

        centry = country_agg[cc]
        centry["count"] += 1
        centry["years"].add(yr)

    # --- Flatten fine-grained (city, admin1, cc) buckets into localities,
    #     then merge sub-city districts (Zurich "Kreis", Budapest
    #     "kerulet", Prague neighbourhoods, etc.) by physical proximity ---
    raw_localities = []
    for (city, admin1, cc), agg in city_agg.items():
        n = agg["count"]
        raw_localities.append({
            "name": city,
            "admin1": admin1,
            "cc": cc,
            "lat": agg["lat_sum"] / n,
            "lon": agg["lon_sum"] / n,
            "count": n,
            "years": agg["years"],
        })

    merged_localities = merge_nearby_localities(raw_localities, radius_km=8.0)
    # `count` is only used above to pick which sub-district's name
    # represents a merged cluster -- it is deliberately not written
    # to the output JSON (see module docstring).

    # --- Build cities.json (name + approximate location only) ---
    cities = []
    for loc in merged_localities:
        cities.append({
            "city": loc["name"],
            "region": loc["admin1"],
            "countryCode": loc["cc"],
            "country": country_name(loc["cc"]),
            "lat": round(loc["lat"], 4),
            "lon": round(loc["lon"], 4),
        })
    cities.sort(key=lambda c: (c["country"], c["city"]))

    # --- Build countries.json (name only) ---
    countries = []
    for cc in country_agg:
        countries.append({
            "countryCode": cc,
            "country": country_name(cc),
        })
    countries.sort(key=lambda c: c["country"])

    cities_path = os.path.join(out_dir, "travel-cities.json")
    countries_path = os.path.join(out_dir, "travel-countries.json")
    with open(cities_path, "w") as f:
        json.dump(cities, f, indent=2)
    with open(countries_path, "w") as f:
        json.dump(countries, f, indent=2)

    print(f"\nWrote {len(cities)} cities -> {cities_path}")
    print(f"Wrote {len(countries)} countries -> {countries_path}")
    print(f"\nCountries visited: {len(countries)}")
    print(f"Cities visited: {len(cities)}")


if __name__ == "__main__":
    main()
