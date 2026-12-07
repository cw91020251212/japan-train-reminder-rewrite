#!/usr/bin/env python3
"""Verify and package the JR East Yamanote track loops from OSM relation 5376382.

The output is a separate ODbL-licensed asset. Geometry is only the original ordered
node coordinates of connected OSM railway=rail, usage=main, ref=JY ways. No
interpolation, smoothing, gap repair, or straight-line station connection is done.
"""
from __future__ import annotations

import argparse
import collections
import json
import math
import pathlib
import sys
import urllib.request

RELATION_ID = 5376382
SOURCE_URL = f"https://www.openstreetmap.org/relation/{RELATION_ID}"
API_URL = f"https://api.openstreetmap.org/api/0.6/relation/{RELATION_ID}/full.json"
ODBL_URL = "https://opendatacommons.org/licenses/odbl/1-0/"
ATTRIBUTION = "© OpenStreetMap contributors"

# JR East's 2016 official station-numbering announcement, updated for the later
# addition of JY26 Takanawa Gateway in its current official station-number map.
OFFICIAL_STATIONS = [
    ("JY01", "東京"), ("JY02", "神田"), ("JY03", "秋葉原"),
    ("JY04", "御徒町"), ("JY05", "上野"), ("JY06", "鶯谷"),
    ("JY07", "日暮里"), ("JY08", "西日暮里"), ("JY09", "田端"),
    ("JY10", "駒込"), ("JY11", "巣鴨"), ("JY12", "大塚"),
    ("JY13", "池袋"), ("JY14", "目白"), ("JY15", "高田馬場"),
    ("JY16", "新大久保"), ("JY17", "新宿"), ("JY18", "代々木"),
    ("JY19", "原宿"), ("JY20", "渋谷"), ("JY21", "恵比寿"),
    ("JY22", "目黒"), ("JY23", "五反田"), ("JY24", "大崎"),
    ("JY25", "品川"), ("JY26", "高輪ゲートウェイ"), ("JY27", "田町"),
    ("JY28", "浜松町"), ("JY29", "新橋"), ("JY30", "有楽町"),
]
FORWARD_CODES = [code for code, _ in OFFICIAL_STATIONS]
REVERSE_CODES = ["JY01"] + [f"JY{i:02d}" for i in range(30, 1, -1)]
OFFICIAL_NAME_BY_CODE = dict(OFFICIAL_STATIONS)


def haversine_m(a: tuple[float, float], b: tuple[float, float]) -> float:
    lon1, lat1 = map(math.radians, a)
    lon2, lat2 = map(math.radians, b)
    dlat = lat2 - lat1
    dlon = lon2 - lon1
    h = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 6_371_008.8 * 2 * math.asin(math.sqrt(h))


def load_source(path: pathlib.Path | None) -> dict:
    if path:
        return json.loads(path.read_text(encoding="utf-8"))
    request = urllib.request.Request(API_URL, headers={"User-Agent": "CueRailMapAudit/1.0"})
    with urllib.request.urlopen(request, timeout=45) as response:
        return json.loads(response.read())


def build_asset(source: dict, lines_path: pathlib.Path) -> tuple[dict, dict]:
    elements = source.get("elements", [])
    relations = {item["id"]: item for item in elements if item.get("type") == "relation"}
    relation = relations.get(RELATION_ID)
    if not relation:
        raise ValueError(f"OSM relation {RELATION_ID} is absent")
    tags = relation.get("tags", {})
    if not (tags.get("type") == "route" and tags.get("route") == "railway"
            and tags.get("ref") == "JY" and tags.get("name") == "山手線"
            and tags.get("operator") == "東日本旅客鉄道"):
        raise ValueError(f"unexpected relation identity tags: {tags}")

    member_way_ids = {member["ref"] for member in relation.get("members", []) if member.get("type") == "way"}
    ways = {item["id"]: item for item in elements if item.get("type") == "way"}
    nodes = {item["id"]: item for item in elements if item.get("type") == "node"}
    if not member_way_ids or not member_way_ids.issubset(ways):
        raise ValueError("full relation response is missing member ways")
    if any(node_id not in nodes for wid in member_way_ids for node_id in ways[wid].get("nodes", [])):
        raise ValueError("full relation response is missing way nodes")

    route_ways = {wid: ways[wid] for wid in member_way_ids}
    main_ways = {
        wid: way for wid, way in route_ways.items()
        if way.get("tags", {}).get("railway") == "rail"
        and not way.get("tags", {}).get("service")
    }
    if not main_ways:
        raise ValueError("relation has no main-track ways")
    bad_tags = {
        wid: {key: main_ways[wid].get("tags", {}).get(key) for key in ("usage", "ref", "oneway")}
        for wid in main_ways
        if not (main_ways[wid].get("tags", {}).get("usage") == "main"
                and main_ways[wid].get("tags", {}).get("ref") == "JY"
                and main_ways[wid].get("tags", {}).get("oneway") == "yes")
    }
    if bad_tags:
        raise ValueError(f"main-track way tags changed; review required: {list(bad_tags.items())[:5]}")

    outgoing: dict[int, list[int]] = collections.defaultdict(list)
    incoming: dict[int, list[int]] = collections.defaultdict(list)
    undirected: dict[int, set[int]] = collections.defaultdict(set)
    for way_id, way in main_ways.items():
        refs = way.get("nodes", [])
        if len(refs) < 2:
            raise ValueError(f"way {way_id} has fewer than two nodes")
        start, end = refs[0], refs[-1]
        outgoing[start].append(way_id)
        incoming[end].append(way_id)
        undirected[start].add(way_id)
        undirected[end].add(way_id)

    components: list[set[int]] = []
    unseen = set(main_ways)
    while unseen:
        first = min(unseen)
        component: set[int] = set()
        stack = [first]
        while stack:
            way_id = stack.pop()
            if way_id in component:
                continue
            component.add(way_id)
            unseen.discard(way_id)
            way = main_ways[way_id]
            for endpoint in (way["nodes"][0], way["nodes"][-1]):
                stack.extend(undirected[endpoint] - component)
        components.append(component)

    if len(components) != 2:
        raise ValueError(f"expected exactly two main-track components, got {len(components)}")

    app_lines = json.loads(lines_path.read_text(encoding="utf-8"))
    app_route = next((route for route in app_lines if route.get("id") == "x9042"), None)
    if not app_route or app_route.get("company") != "東日本旅客鉄道" or app_route.get("line") != "山手線":
        raise ValueError("project route x9042 identity changed")
    app_stations = {station.get("name"): station for station in app_route.get("stations", [])}
    if len(app_stations) != 30 or set(app_stations) != set(OFFICIAL_NAME_BY_CODE.values()):
        raise ValueError("x9042 no longer contains exactly the 30 official Yamanote stations")

    built_components = []
    component_station_orders = []
    all_offsets = []
    for component in components:
        endpoints = {main_ways[way_id]["nodes"][edge] for way_id in component for edge in (0, -1)}
        endpoint_degrees = {
            vertex: (
                sum(way_id in component for way_id in outgoing[vertex]),
                sum(way_id in component for way_id in incoming[vertex]),
            )
            for vertex in endpoints
        }
        if any(degree != (1, 1) for degree in endpoint_degrees.values()):
            raise ValueError("main-track component is not a unique directed cycle")

        start_node = min(endpoints)
        current_node = start_node
        way_order: list[int] = []
        path_node_ids: list[int] = []
        stop_by_code: dict[str, dict] = {}
        while True:
            next_ways = [way_id for way_id in outgoing[current_node] if way_id in component]
            if len(next_ways) != 1:
                raise ValueError("directed cycle has a missing or ambiguous next way")
            way_id = next_ways[0]
            if way_id in way_order:
                raise ValueError("directed traversal repeats before closing")
            way = main_ways[way_id]
            refs = way["nodes"]
            if refs[0] != current_node:
                raise ValueError(f"one-way orientation mismatch at way {way_id}")
            if path_node_ids and path_node_ids[-1] != refs[0]:
                raise ValueError(f"way {way_id} does not share the previous endpoint")
            way_order.append(way_id)
            path_node_ids.extend(refs if not path_node_ids else refs[1:])

            for node_id in refs:
                node_tags = nodes[node_id].get("tags", {})
                code = node_tags.get("ref", "")
                if node_tags.get("railway") != "stop" or code not in OFFICIAL_NAME_BY_CODE:
                    continue
                name = node_tags.get("name:ja") or node_tags.get("name")
                if name != OFFICIAL_NAME_BY_CODE[code]:
                    raise ValueError(f"OSM station code/name mismatch: {code} {name!r}")
                existing = stop_by_code.get(code)
                if existing and existing["nodeId"] != node_id:
                    raise ValueError(f"more than one distinct {code} stop node on one loop")
                stop_by_code[code] = {"nodeId": node_id, "name": name}

            current_node = refs[-1]
            if current_node == start_node:
                break
            if len(way_order) > len(component):
                raise ValueError("directed traversal exceeded component size")

        if set(way_order) != component:
            raise ValueError("directed cycle did not traverse every main-track way exactly once")
        if path_node_ids[0] != path_node_ids[-1]:
            raise ValueError("main-track path is not closed at the original OSM node")
        missing = sorted(set(FORWARD_CODES) - set(stop_by_code))
        if missing or len(stop_by_code) != 30:
            raise ValueError(f"loop lacks one unique stop node for each official station: {missing}")

        codes_in_direction = []
        seen_codes = set()
        for node_id in path_node_ids:
            node_tags = nodes[node_id].get("tags", {})
            code = node_tags.get("ref", "")
            if node_tags.get("railway") == "stop" and code in OFFICIAL_NAME_BY_CODE and code not in seen_codes:
                codes_in_direction.append(code)
                seen_codes.add(code)
        start_index = codes_in_direction.index("JY01")
        normalized_codes = codes_in_direction[start_index:] + codes_in_direction[:start_index]
        if normalized_codes not in (FORWARD_CODES, REVERSE_CODES):
            raise ValueError(f"station order is not an official cyclic order: {normalized_codes}")
        component_station_orders.append(normalized_codes)

        # Use every original node in each way, in its OSM one-way direction.
        coordinates = [[nodes[node_id]["lon"], nodes[node_id]["lat"]] for node_id in path_node_ids]
        for code, stop in stop_by_code.items():
            node = nodes[stop["nodeId"]]
            station = app_stations[stop["name"]]
            offset = haversine_m((node["lon"], node["lat"]), (station["lng"], station["lat"]))
            all_offsets.append((code, offset))
            stop["distanceToProjectStationMeters"] = round(offset, 1)
            stop["coordinates"] = [node["lon"], node["lat"]]
        length_m = sum(haversine_m(a, b) for a, b in zip(coordinates, coordinates[1:]))
        built_components.append({
            "coordinates": coordinates,
            "osmWayIds": way_order,
            "stationCodeOrder": normalized_codes,
            "stationMatches": [
                {"code": code, **stop_by_code[code]}
                for code in normalized_codes
            ],
            "lengthMeters": round(length_m, 1),
        })

    if {tuple(component["stationCodeOrder"]) for component in built_components} != {tuple(FORWARD_CODES), tuple(REVERSE_CODES)}:
        raise ValueError("the two track loops do not follow the official order in opposite directions")

    built_components.sort(key=lambda item: item["stationCodeOrder"] != FORWARD_CODES)
    coordinates = [component["coordinates"] for component in built_components]
    all_points = [point for part in coordinates for point in part]
    bbox = [
        min(point[0] for point in all_points), min(point[1] for point in all_points),
        max(point[0] for point in all_points), max(point[1] for point in all_points),
    ]
    source_metadata = {
        "source": "OpenStreetMap relation 5376382; contributory track data, not an official measured alignment",
        "sourceUrl": SOURCE_URL,
        "relationId": RELATION_ID,
        "relationVersion": relation.get("version"),
        "relationTimestamp": relation.get("timestamp"),
        "sourceWayCounts": [len(component["osmWayIds"]) for component in built_components],
        "sourceWayIds": [component["osmWayIds"] for component in built_components],
        "stationCodeOrders": [component["stationCodeOrder"] for component in built_components],
        "stationMatches": [component["stationMatches"] for component in built_components],
        "componentLengthsMeters": [component["lengthMeters"] for component in built_components],
        "excludedRailwayServiceWays": sum(
            way.get("tags", {}).get("railway") == "rail" and bool(way.get("tags", {}).get("service"))
            for way in route_ways.values()
        ),
        "geometryMethod": "Original ordered OSM way node coordinates only; adjacent ways share exact OSM endpoint node IDs; no interpolation, smoothing, or gap bridging.",
        "attribution": ATTRIBUTION,
        "license": "ODbL-1.0",
        "licenseUrl": ODBL_URL,
    }
    feature = {
        "type": "Feature",
        "id": "x9042",
        "bbox": bbox,
        "properties": {
            "routeId": "x9042",
            "company": "東日本旅客鉄道",
            "line": "山手線",
            "confidence": "verified",
            "geometrySource": "OpenStreetMap",
            **source_metadata,
        },
        "geometry": {"type": "MultiLineString", "coordinates": coordinates},
    }
    collection = {
        "type": "FeatureCollection",
        "name": "Yamanote Line OSM-derived geometry",
        "bbox": bbox,
        "license": "ODbL-1.0",
        "licenseUrl": ODBL_URL,
        "attribution": ATTRIBUTION,
        "features": [feature],
    }
    report = {
        "relation": RELATION_ID,
        "version": relation.get("version"),
        "relationTimestamp": relation.get("timestamp"),
        "relationMemberWays": len(member_way_ids),
        "mainTrackWays": len(main_ways),
        "excludedServiceWays": source_metadata["excludedRailwayServiceWays"],
        "componentWayCounts": source_metadata["sourceWayCounts"],
        "stationCodeOrders": source_metadata["stationCodeOrders"],
        "stationCountPerLoop": [len(component["stationMatches"]) for component in built_components],
        "stationOffsetMedianMeters": round(sorted(offset for _, offset in all_offsets)[len(all_offsets) // 2], 1),
        "stationOffsetMaximumMeters": round(max(offset for _, offset in all_offsets), 1),
        "stationOffsetOver100m": [
            {"code": code, "meters": round(offset, 1)}
            for code, offset in all_offsets if offset > 100
        ],
        "loopLengthsMeters": source_metadata["componentLengthsMeters"],
        "bbox": bbox,
    }
    return collection, report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=pathlib.Path, help="local OSM /api/0.6/relation/5376382/full.json snapshot; omit to fetch the current relation")
    parser.add_argument("--lines", type=pathlib.Path, default=pathlib.Path("data/lines.json"), help="project route identities (default: data/lines.json)")
    parser.add_argument("--output", type=pathlib.Path, default=pathlib.Path("data/osm-derived/yamanote-loop.geojson"), help="output/check asset path")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--write", action="store_true", help="write the verified ODbL asset")
    mode.add_argument("--check", action="store_true", help="compare the existing asset geometry and provenance to the source snapshot")
    args = parser.parse_args()

    try:
        source = load_source(args.source)
        asset, report = build_asset(source, args.lines)
        if args.check:
            existing = json.loads(args.output.read_text(encoding="utf-8"))
            expected_feature = asset["features"][0]
            actual_feature = existing["features"][0]
            for key in ("type", "name", "license", "licenseUrl", "attribution"):
                if existing.get(key) != asset.get(key):
                    raise ValueError(f"asset top-level metadata differs for {key}")
            for key in ("id", "bbox", "properties", "geometry"):
                if actual_feature.get(key) != expected_feature.get(key):
                    raise ValueError(f"existing asset differs from checked OSM source in feature {key}")
        else:
            args.output.parent.mkdir(parents=True, exist_ok=True)
            args.output.write_text(json.dumps(asset, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        print(f"{'CHECKED' if args.check else 'WROTE'} {args.output}")
        return 0
    except (OSError, ValueError, StopIteration, KeyError) as error:
        print(f"ERROR: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
