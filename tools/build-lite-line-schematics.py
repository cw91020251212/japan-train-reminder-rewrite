#!/usr/bin/env python3
"""Build a compact, non-geographic station-order catalog for the lite picker.

Each displayed connection is derived from one ordered `lines.json` path and is
retained only when every lite-picker route membership can be matched exactly to
one path stop by path ID, operator, line, line index, station name, and station
identity ID. No coordinates or track geometry are emitted.
"""
from __future__ import annotations

import json
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"


def route_label(route: dict) -> str:
    return f"{route.get('company', '')} · {route.get('line', '')}"


def station_key(path_id: str, index: int, company: str, line: str) -> tuple[str, int, str, str]:
    return path_id, index, company, line


def main() -> None:
    lite = json.loads((DATA / "lite-stations.json").read_text(encoding="utf-8"))
    lines = json.loads((DATA / "lines.json").read_text(encoding="utf-8"))
    station_rows = json.loads((DATA / "stations.json").read_text(encoding="utf-8"))

    rows_by_station: dict[tuple[str, int, str, str], list[dict]] = defaultdict(list)
    for row in station_rows:
        if row.get("pathId") is None or row.get("lineIndex") is None:
            continue
        key = station_key(
            str(row["pathId"]), int(row["lineIndex"]),
            str(row.get("company", "")), str(row.get("line", "")),
        )
        rows_by_station[key].append(row)

    lines_by_label: dict[str, list[dict]] = defaultdict(list)
    for route in lines:
        if route.get("id") is None or not isinstance(route.get("stations"), list):
            continue
        lines_by_label[route_label(route)].append(route)

    paths_by_route_index: list[list[dict]] = []
    for index, label in enumerate(lite["routes"]):
        candidates = lines_by_label.get(label, [])
        if not candidates:
            raise ValueError(f"Route label {index} has no ordered source path: {label}")
        paths = []
        seen_path_ids = set()
        for route in candidates:
            path_id = str(route["id"])
            if path_id in seen_path_ids:
                raise ValueError(f"Duplicate path ID {path_id} for route label {label}")
            seen_path_ids.add(path_id)
            stops = []
            for line_index, source_stop in enumerate(route["stations"]):
                name = str(source_stop.get("name", ""))
                rows = rows_by_station.get(station_key(
                    path_id, line_index, str(route.get("company", "")), str(route.get("line", ""))
                ), [])
                matching_rows = [row for row in rows if str(row.get("name", "")) == name]
                ids = sorted({str(row["id"]) for row in matching_rows if row.get("id") is not None})
                stops.append({
                    "name": name,
                    "ids": ids,
                })
            paths.append({"id": path_id, "stops": stops})
        paths_by_route_index.append(paths)

    # Prove every station-to-route membership used by the light station picker
    # resolves to one and only one ordered stop identity before emitting a path.
    retained_path_ids: list[set[str]] = [set() for _ in lite["routes"]]
    checked_memberships = 0
    for point in lite["points"]:
        point_ids = {str(value) for value in (point[5] or [])}
        point_name = str(point[1])
        for route_index in point[6] or []:
            route_index = int(route_index)
            if not 0 <= route_index < len(paths_by_route_index):
                raise ValueError(f"Invalid route index {route_index} on point {point[0]}")
            matches = []
            for path in paths_by_route_index[route_index]:
                for stop_index, stop in enumerate(path["stops"]):
                    if stop["name"] == point_name and point_ids.intersection(stop["ids"]):
                        matches.append((path["id"], stop_index))
            if len(matches) != 1:
                raise ValueError(
                    f"Expected one exact ordered stop for {point[0]} / {point_name} "
                    f"on route {route_index}; found {matches}"
                )
            retained_path_ids[route_index].add(matches[0][0])
            checked_memberships += 1

    output_routes = []
    for route_index, label in enumerate(lite["routes"]):
        retained = [path for path in paths_by_route_index[route_index]
                    if path["id"] in retained_path_ids[route_index] and len(path["stops"]) >= 2]
        output_routes.append({"label": label, "paths": retained})

    output = {"schema": 1, "routes": output_routes}
    target = DATA / "lite-line-schematics.json"
    target.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    path_count = sum(len(route["paths"]) for route in output_routes)
    stop_count = sum(len(path["stops"]) for route in output_routes for path in route["paths"])
    print(f"Wrote {target.relative_to(ROOT)}: {len(output_routes)} route labels, "
          f"{path_count} verified path sequences, {stop_count} ordered stops, "
          f"{checked_memberships} exact station memberships; {target.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
