#!/usr/bin/env python3
"""Small regression checks for verified Yamanote geometry integration."""
from __future__ import annotations

import json
import pathlib

from build_yamanote_osm_geometry import OFFICIAL_STATIONS

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def read_json(path: pathlib.Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def main() -> None:
    index = read_json(DATA / "official-geometry-region" / "index.json")
    lines = read_json(DATA / "lines.json")
    asset = read_json(DATA / "osm-derived" / "yamanote-loop.geojson")
    route_map = {route["id"]: route for route in lines}
    route_index = index["routes"]

    assert len(route_index) == 812
    verified_count = sum(route.get("confidence") == "verified" for route in route_index.values())
    missing_count = sum(route.get("confidence") != "verified" for route in route_index.values())
    assert index["categories"] == {"candidate": 0, "verified": verified_count, "missing": missing_count}
    # The N02-2025 integration closed the remaining 27 geometry gaps.
    assert (verified_count, missing_count) == (812, 0)

    yamanote = route_map["x9042"]
    names = [station["name"] for station in yamanote["stations"]]
    official_names = {name for _, name in OFFICIAL_STATIONS}
    assert len(names) == 30 and len(set(names)) == 30 and set(names) == official_names
    for route_id in ("p1529", "p1531", "x9042"):
        assert route_index[route_id]["confidence"] == "verified"
        assert route_index[route_id]["line"] == "山手線"

    geometry_ids = set()
    for cell in index["cells"].values():
        collection = read_json(DATA / "official-geometry-region" / cell["path"])
        geometry_ids.update(feature["id"] for feature in collection["features"])
    assert {"p1529", "p1531"}.issubset(geometry_ids)

    feature = asset["features"][0]
    props = feature["properties"]
    assert feature["id"] == "x9042" and feature["geometry"]["type"] == "MultiLineString"
    assert len(feature["geometry"]["coordinates"]) == 2
    assert props["sourceWayCounts"] == [212, 223]
    assert props["excludedRailwayServiceWays"] == 15
    assert all(part[0] == part[-1] for part in feature["geometry"]["coordinates"])
    official_codes = [f"JY{i:02d}" for i in range(1, 31)]
    forward, reverse = props["stationCodeOrders"]
    assert forward == official_codes
    assert reverse == ["JY01", *[f"JY{i:02d}" for i in range(30, 1, -1)]]
    official_name_by_code = dict(OFFICIAL_STATIONS)
    for component_matches, expected_codes in zip(props["stationMatches"], props["stationCodeOrders"]):
        assert [station["code"] for station in component_matches] == expected_codes
        assert all(station["name"] == official_name_by_code[station["code"]] for station in component_matches)

    metadata = route_index["x9042"]
    assert metadata["geometryAsset"] == "osm-derived/yamanote-loop.geojson"
    assert metadata["geometryBounds"] == asset["bbox"] == feature["bbox"]
    assert metadata["geometrySource"] == "OpenStreetMap"
    assert metadata["sourceUrl"] == props["sourceUrl"]
    assert metadata["sourceRelationVersion"] == props["relationVersion"]
    assert metadata["sourceRelationTimestamp"] == props["relationTimestamp"]
    assert metadata["license"] == asset["license"] == "ODbL-1.0"
    assert metadata["licenseUrl"] == asset["licenseUrl"]
    assert metadata["attribution"] == asset["attribution"] == "© OpenStreetMap contributors"
    assert "no interpolation" in props["geometryMethod"]

    map_js = (ROOT / "route-map" / "map-picker.js").read_text(encoding="utf-8")
    html = (ROOT / "route-map" / "index.html").read_text(encoding="utf-8")
    assert "loadExternalGeometry" in map_js
    assert "smoothFactor: item.properties.geometrySource === 'OpenStreetMap' ? 0 : 1" in map_js
    assert "OpenStreetMap contributors" in map_js and "ODbL 1.0" in map_js
    assert 'value="official"' in html and 'value="site"' in html
    assert 'href="../data/osm-derived/README.md"' in html
    assert (DATA / "osm-derived" / "README.md").is_file()
    assert 'src="./map-picker.js?v=' in html

    print("PASS: route counts, x9042 30 station identities, two closed OSM loops, source/bbox/license metadata, p1529/p1531 preservation, and map integration smoke checks")


if __name__ == "__main__":
    main()
