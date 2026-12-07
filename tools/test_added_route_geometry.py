#!/usr/bin/env python3
"""Checks the 27 routes added from N02-2025 still sit on their drawn track.

Does not need the MLIT download. `tools/apply_missing_n02_geometry.py --check`
re-derives the same coordinates when that GeoJSON is available.
"""

import json
import math
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX = ROOT / "data" / "official-geometry-region" / "index.json"
CELLS = ROOT / "data" / "official-geometry-region" / "cells"
ADDED = [
    "p38", "p377", "p384", "p390", "p392", "p408", "p484", "p506", "p970", "p990",
    "p1052", "p1062", "p1065", "p1074", "p1086", "p1574", "p1745", "p1844", "p1847",
    "p1856", "p1920", "p2023", "p2151", "p2182", "p2183", "p2197", "p2409",
]
PROTECTED = ["p148", "p646", "p842", "x9043", "p1529", "p1531", "p817", "p819", "p1188", "p664", "p663"]


def project(point, coords):
    best = 1e18
    for start, end in zip(coords, coords[1:]):
        lat0 = math.radians((start[1] + end[1]) / 2)
        mx = 111320 * math.cos(lat0)
        my = 110540
        bx, by = (end[0] - start[0]) * mx, (end[1] - start[1]) * my
        px, py = (point[0] - start[0]) * mx, (point[1] - start[1]) * my
        ab2 = bx * bx + by * by
        t = 0.0 if ab2 == 0 else max(0.0, min(1.0, (px * bx + py * by) / ab2))
        best = min(best, math.hypot(px - t * bx, py - t * by))
    return best


def main():
    index = json.loads(INDEX.read_text())
    assert index["categories"] == {"candidate": 0, "verified": 812, "missing": 0}
    assert len(index["routes"]) == 812
    yamanote = index["routes"]["x9042"]
    assert yamanote["confidence"] == "verified"
    assert yamanote["geometryAsset"] == "osm-derived/yamanote-loop.geojson"
    assert yamanote["license"] == "ODbL-1.0"
    for route_id in PROTECTED:
        assert index["routes"][route_id]["confidence"] == "verified", route_id
    for route_id in ADDED:
        meta = index["routes"][route_id]
        assert meta["confidence"] == "verified", route_id
        assert meta["geometryId"] == route_id
        assert "N02-2025" in meta["matchConfidence"]
        assert "missingReason" not in meta

    lines = {line["id"]: line for line in json.loads((ROOT / "data" / "lines.json").read_text())}
    parts = defaultdict(list)
    seen = defaultdict(set)
    for cell in CELLS.glob("*.geojson"):
        collection = json.loads(cell.read_text())
        assert collection["type"] == "FeatureCollection"
        for feature in collection["features"]:
            assert feature["properties"]["confidence"] == "verified"
            assert feature["id"] == feature["properties"]["routeId"]
            assert feature["geometry"]["type"] == "MultiLineString"
            assert feature["id"] not in seen[cell.name]
            seen[cell.name].add(feature["id"])
            if feature["id"] in ADDED:
                parts[feature["id"]].extend(feature["geometry"]["coordinates"])
    assert set(parts) == set(ADDED)
    for route_id in ADDED:
        for station in lines[route_id]["stations"]:
            distance = min(project((station["lng"], station["lat"]), part) for part in parts[route_id])
            assert distance <= 15, f"{route_id} {station['name']} is {distance:.1f} m from its track"
    print(f"ok: {len(ADDED)} routes, every station within 15 m, {len(list(CELLS.glob('*.geojson')))} cells")


if __name__ == "__main__":
    main()
