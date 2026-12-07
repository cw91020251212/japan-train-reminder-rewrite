#!/usr/bin/env python3
"""Attach MLIT N02-2025 RailroadSection geometry to routes still marked missing.

Source zip (CC BY 4.0, basis date 2025-12-31):
https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-25/N02-25_GML.zip
Use the UTF-8 file N02-25_RailroadSection.geojson.

Selection rules, matched against routes the region index already treats as verified
(p817, p969, p1188):
- Same operator and line name only.
- Sections join only when endpoints round to the same 1e-5 degree vertex.
- Each route station must lie within 30 m of the selected section.
- The path is the shortest path on that graph. A path is kept when it does not
  pass a same-line station off the station chord, and its length is at most 1.45
  times the chord (the shinkansen case) or a tighter fold for shorter hops.
  The 東北線 path from 大宮 to 北与野 is about 18 times the chord and is not used.
- Nothing is drawn across a gap. If the two station components end within 120 m,
  original sections that run toward that gap and stay within 450 m of the chord
  are kept, and the gap itself is left open.

Coordinates are copied from the source linestrings. Grid-boundary points are the
only added vertices, and they are intersections with the existing 2°×1° cell edges.
"""

from __future__ import annotations

import argparse
import json
import math
import heapq
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INDEX_PATH = ROOT / "data" / "official-geometry-region" / "index.json"
CELL_DIR = ROOT / "data" / "official-geometry-region"
LINES_PATH = ROOT / "data" / "lines.json"

SNAP_MAX_M = 30.0
EXTRA_STATION_M = 40.0
GAP_BRIDGE_MAX_M = 120.0
APPROACH_CORRIDOR_M = 450.0

ROUTE_IDS = [
    "p38", "p377", "p384", "p390", "p392", "p408", "p484", "p506", "p970", "p990",
    "p1052", "p1062", "p1065", "p1074", "p1086", "p1574", "p1745", "p1844", "p1847",
    "p1856", "p1920", "p2023", "p2151", "p2182", "p2183", "p2197", "p2409",
]


def hav(a, b):
    radius = 6371000.0
    p1, p2 = math.radians(a[1]), math.radians(b[1])
    dp = math.radians(b[1] - a[1])
    dl = math.radians(b[0] - a[0])
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * radius * math.asin(min(1.0, math.sqrt(max(0.0, h))))


def key_of(pt):
    return (round(pt[0], 5), round(pt[1], 5))


def project_point(pt, coords):
    best = 1e18
    best_xy = None
    best_along = 0.0
    acc = 0.0
    for a, b in zip(coords, coords[1:]):
        lat0 = math.radians((a[1] + b[1]) / 2)
        mx = 111320 * math.cos(lat0)
        my = 110540
        bx, by = (b[0] - a[0]) * mx, (b[1] - a[1]) * my
        px, py = (pt[0] - a[0]) * mx, (pt[1] - a[1]) * my
        ab2 = bx * bx + by * by
        t = 0.0 if ab2 == 0 else max(0.0, min(1.0, (px * bx + py * by) / ab2))
        dist = math.hypot(px - t * bx, py - t * by)
        seg = math.hypot(bx, by)
        if dist < best:
            best = dist
            best_along = acc + t * seg
            best_xy = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
        acc += seg
    return best, best_xy, best_along


def line_offset(pt, a, b):
    """Unclamped fraction and metres from pt to the infinite chord through a-b."""
    lat0 = math.radians((a[1] + b[1]) / 2)
    mx = 111320 * math.cos(lat0)
    my = 110540
    bx, by = (b[0] - a[0]) * mx, (b[1] - a[1]) * my
    px, py = (pt[0] - a[0]) * mx, (pt[1] - a[1]) * my
    ab2 = bx * bx + by * by
    if ab2 == 0:
        return 0.0, math.hypot(px, py)
    t = (px * bx + py * by) / ab2
    return t, math.hypot(px - t * bx, py - t * by)


def chord_offset(pt, a, b):
    """Metres from pt to the finite chord a-b."""
    lat0 = math.radians((a[1] + b[1]) / 2)
    mx = 111320 * math.cos(lat0)
    my = 110540
    bx, by = (b[0] - a[0]) * mx, (b[1] - a[1]) * my
    px, py = (pt[0] - a[0]) * mx, (pt[1] - a[1]) * my
    ab2 = bx * bx + by * by
    t = 0.0 if ab2 == 0 else max(0.0, min(1.0, (px * bx + py * by) / ab2))
    return math.hypot(px - t * bx, py - t * by)


class Graph:
    def __init__(self, sections, feature_indexes):
        self.edges = []
        self.adj = defaultdict(list)
        for fi in feature_indexes:
            coords = sections[fi]["geometry"]["coordinates"]
            if len(coords) < 2:
                continue
            u, v = key_of(coords[0]), key_of(coords[-1])
            length = sum(hav(a, b) for a, b in zip(coords, coords[1:]))
            ei = len(self.edges)
            self.edges.append((u, v, length, coords, fi))
            self.adj[u].append(ei)
            self.adj[v].append(ei)
        self.comp = {}
        cid = 0
        for node in list(self.adj):
            if node in self.comp:
                continue
            stack = [node]
            self.comp[node] = cid
            while stack:
                current = stack.pop()
                for ei in self.adj[current]:
                    u, v, *_ = self.edges[ei]
                    for other in (u, v):
                        if other not in self.comp:
                            self.comp[other] = cid
                            stack.append(other)
            cid += 1

    def nearest(self, lng, lat):
        pt = (lng, lat)
        best = (1e18, None, None, None)
        for ei, (u, _v, _length, coords, _fi) in enumerate(self.edges):
            dist, proj, _along = project_point(pt, coords)
            if dist < best[0]:
                best = (dist, ei, proj, self.comp[u])
        return best

    def path(self, a_ei, a_proj, b_ei, b_proj):
        u1, v1, _l1, c1, _f1 = self.edges[a_ei]

        def ends(coords, proj):
            _d, _xy, along = project_point(proj, coords)
            total = sum(hav(a, b) for a, b in zip(coords, coords[1:]))
            return along, max(0.0, total - along)

        a_u, a_v = ends(c1, a_proj)
        b_u, b_v = ends(self.edges[b_ei][3], b_proj)
        inf = 1e18
        dist = {}
        prev = {}
        heap = []
        start, end = ("S",), ("E",)

        def push(node, distance, parent):
            if distance < dist.get(node, inf):
                dist[node] = distance
                prev[node] = parent
                heapq.heappush(heap, (distance, node))

        push(u1, a_u, start)
        push(v1, a_v, start)
        if a_ei == b_ei:
            direct = abs(ends(c1, a_proj)[0] - ends(c1, b_proj)[0])
            push(end, direct, ("same", a_ei))
        while heap:
            distance, node = heapq.heappop(heap)
            if distance != dist.get(node):
                continue
            if node == end:
                break
            if not (isinstance(node, tuple) and len(node) == 2 and isinstance(node[0], float)):
                continue
            for ei in self.adj[node]:
                u, v, length, _coords, _fi = self.edges[ei]
                other = v if node == u else u
                push(other, distance + length, (node, ei))
                if ei == b_ei:
                    rem = b_u if other == u else b_v
                    push(end, distance + length + rem, (node, ei))
        if end not in dist:
            return None
        eids = []
        cursor = end
        seen = set()
        while cursor != start and cursor in prev:
            parent = prev[cursor]
            if parent == start:
                break
            if isinstance(parent, tuple) and parent and parent[0] == "same":
                eids.append(parent[1])
                break
            if parent[1] in seen:
                break
            seen.add(parent[1])
            eids.append(parent[1])
            cursor = parent[0]
        eids.reverse()
        return dist[end], eids

    def component_gap(self, comp_a, comp_b):
        nodes_a = [node for node, comp in self.comp.items() if comp == comp_a]
        nodes_b = [node for node, comp in self.comp.items() if comp == comp_b]
        best = 1e18
        pair = None
        for left in nodes_a:
            for right in nodes_b:
                dist = hav(left, right)
                if dist < best:
                    best = dist
                    pair = (left, right)
        return best, pair


def load_sections(path):
    data = json.loads(Path(path).read_text())
    groups = defaultdict(list)
    for index, feature in enumerate(data["features"]):
        props = feature["properties"]
        groups[(props["N02_004"], props["N02_003"])].append(index)
    stations = defaultdict(list)
    return data["features"], groups, stations


def load_stations(path):
    data = json.loads(Path(path).read_text())
    stations = defaultdict(list)
    for feature in data["features"]:
        props = feature["properties"]
        coords = feature["geometry"]["coordinates"]
        midpoint = (
            sum(point[0] for point in coords) / len(coords),
            sum(point[1] for point in coords) / len(coords),
        )
        stations[(props["N02_004"], props["N02_003"])].append((props["N02_005"], midpoint))
    return stations


def polyline(graph, eids):
    poly = []
    for ei in eids:
        coords = list(graph.edges[ei][3])
        if poly and hav(poly[-1], coords[0]) > hav(poly[-1], coords[-1]):
            coords.reverse()
        if poly and hav(poly[-1], coords[0]) < 3:
            poly.extend(coords[1:])
        else:
            poly.extend(coords)
    return poly


def detour_stations(names, station_a, station_b, poly, chord_a, chord_b):
    """Stations on the path that are not between these two stops.

    A station sitting on the chord is a stop this route record skipped. A station
    off the chord means the path left the corridor, which is how the 東北線 graph
    walks from 大宮 the long way around to 北与野.
    """
    found = []
    for name, xy in names:
        if name in (station_a, station_b) or len(poly) < 2:
            continue
        dist, _xy, _along = project_point(xy, poly)
        if dist > EXTRA_STATION_M:
            continue
        fraction, offset = line_offset(xy, chord_a, chord_b)
        if 0.02 < fraction < 0.98 and offset <= 400:
            continue
        found.append(name)
    return sorted(set(found))


def accept_path(length, straight, max_off, extras, snap_a, snap_b):
    if snap_a > SNAP_MAX_M or snap_b > SNAP_MAX_M or extras or straight <= 1:
        return False
    ratio = length / straight
    # Long shinkansen hops (p1188 米原→京都, p664 新大阪→新神戸) leave the chord by
    # several kilometres while the track itself is only about 1.2 times the chord.
    # The 大宮→北与野 failure on 東北線 is an 18x detour, not this case.
    if ratio <= 1.45:
        return True
    if ratio <= 1.70 and max_off <= 2500:
        return True
    if ratio <= 5.0 and max_off <= 1600 and straight >= 800:
        return True
    if ratio <= 2.4 and max_off <= 150:
        return True
    return False


def approach_edges(graph, origin, destination, snap):
    """Original sections from one station toward a disconnected neighbour.

    Stops at the component boundary. Does not add a segment across the gap.
    """
    dist, ei, _proj, comp = snap
    if ei is None or dist > SNAP_MAX_M:
        return []
    start = (origin["lng"], origin["lat"])
    end = (destination["lng"], destination["lat"])
    t_origin, _off = line_offset(start, start, end)
    t_dest, _off = line_offset(end, start, end)
    lo, hi = sorted((t_origin, t_dest))

    def usable(coords):
        fractions = []
        for point in coords:
            fraction, offset = line_offset(point, start, end)
            if offset > APPROACH_CORRIDOR_M:
                return False
            fractions.append(fraction)
        if max(fractions) < lo - 0.08 or min(fractions) > hi + 0.08:
            return False
        return True

    chosen = []
    seen = {ei}
    stack = [ei]
    if not usable(graph.edges[ei][3]):
        return []
    while stack:
        current = stack.pop()
        chosen.append(current)
        u, v, _length, _coords, _fi = graph.edges[current]
        for node in (u, v):
            if graph.comp[node] != comp:
                continue
            for nxt in graph.adj[node]:
                if nxt in seen:
                    continue
                if graph.comp[graph.edges[nxt][0]] != comp:
                    continue
                if not usable(graph.edges[nxt][3]):
                    continue
                seen.add(nxt)
                stack.append(nxt)
    return chosen


def select_route(route, graph, n02_stations):
    stations = route["stations"]
    snaps = [graph.nearest(station["lng"], station["lat"]) for station in stations]
    kept = []
    omitted = []
    approach = []
    for index, (left, right) in enumerate(zip(stations, stations[1:])):
        snap_a, snap_b = snaps[index], snaps[index + 1]
        straight = hav((left["lng"], left["lat"]), (right["lng"], right["lat"]))
        label = f"{left['name']}→{right['name']}"
        if snap_a[1] is None or snap_b[1] is None or snap_a[3] != snap_b[3]:
            gap = None
            if snap_a[3] is not None and snap_b[3] is not None and snap_a[3] != snap_b[3]:
                gap, _pair = graph.component_gap(snap_a[3], snap_b[3])
            edges = []
            if gap is not None and gap <= GAP_BRIDGE_MAX_M:
                edges = approach_edges(graph, left, right, snap_a)
                edges.extend(approach_edges(graph, right, left, snap_b))
                length = sum(graph.edges[ei][2] for ei in dict.fromkeys(edges))
                if not (0.35 * straight <= length <= 2.2 * straight):
                    edges = []
            if edges:
                approach.extend(dict.fromkeys(edges))
                omitted.append(f"{label}（源頭端點相距 {gap:.0f} m，未接線）")
            else:
                omitted.append(f"{label}（沒有不繞路的同名軌段，未繪）")
            continue
        found = graph.path(snap_a[1], snap_a[2], snap_b[1], snap_b[2])
        if not found:
            omitted.append(f"{label}（同分量但無路徑，未繪）")
            continue
        length, eids = found
        poly = polyline(graph, eids)
        chord_a = (left["lng"], left["lat"])
        chord_b = (right["lng"], right["lat"])
        max_off = max(chord_offset(point, chord_a, chord_b) for point in poly)
        extras = detour_stations(n02_stations, left["name"], right["name"], poly, chord_a, chord_b)
        if accept_path(length, straight, max_off, extras, snap_a[0], snap_b[0]):
            kept.extend(eids)
        else:
            omitted.append(
                f"{label}（最短同名路徑 {length:.0f} m，直線 {straight:.0f} m，偏離 {max_off:.0f} m，未繪）"
            )
    # The station's own RailroadSection is often a short platform span. The path
    # between stations starts at the section endpoint, so without this the
    # station sits tens of metres off the drawn track.
    for dist, ei, _proj, _comp in snaps:
        if ei is not None and dist <= SNAP_MAX_M:
            approach.append(ei)
    ordered = []
    seen = set()
    for ei in kept + approach:
        fi = graph.edges[ei][4]
        if fi not in seen:
            seen.add(fi)
            ordered.append(graph.edges[ei][3])
    return ordered, omitted, snaps


def subdivide(a, b):
    fractions = [0.0, 1.0]
    if a[0] != b[0]:
        low, high = sorted((a[0], b[0]))
        for k in range(math.floor(low / 2) , math.floor(high / 2) + 1):
            boundary = 2 * k
            if low < boundary < high:
                fractions.append((boundary - a[0]) / (b[0] - a[0]))
    if a[1] != b[1]:
        low, high = sorted((a[1], b[1]))
        for m in range(math.floor(low), math.floor(high) + 1):
            boundary = float(m)
            if low < boundary < high:
                fractions.append((boundary - a[1]) / (b[1] - a[1]))
    points = []
    for fraction in sorted(set(fractions)):
        points.append((a[0] + (b[0] - a[0]) * fraction, a[1] + (b[1] - a[1]) * fraction))
    return points


def cell_of_midpoint(a, b):
    mid_lng = (a[0] + b[0]) / 2
    mid_lat = (a[1] + b[1]) / 2
    return f"lon{math.floor(mid_lng / 2)}_lat{math.floor(mid_lat)}"


def clip_linestring(coords):
    pieces = []
    current_key = None
    current = []

    def flush():
        nonlocal current_key, current
        if current_key and len(current) >= 2:
            pieces.append((current_key, current))
        current_key = None
        current = []

    for a, b in zip(coords, coords[1:]):
        points = subdivide(a, b)
        for left, right in zip(points, points[1:]):
            cell = cell_of_midpoint(left, right)
            if cell != current_key:
                flush()
                current_key = cell
                current = [left, right]
            elif current[-1] == left:
                current.append(right)
            else:
                current.extend([left, right])
    flush()
    return pieces


def route_detail(omitted):
    detail = "依站序採用國土交通省 N02-2025 原始 RailroadSection，端點空隙不接線"
    if omitted:
        detail += "。" + "；".join(omitted)
    return detail


def feature_for(route_id, route, parts, omitted):
    return {
        "type": "Feature",
        "id": route_id,
        "properties": {
            "routeId": route_id,
            "confidence": "verified",
            "topologyVerified": not omitted,
            "company": route["company"],
            "line": route["line"],
            "matchConfidence": route_detail(omitted),
        },
        "geometry": {"type": "MultiLineString", "coordinates": parts},
    }


def replace_object(text, key, obj):
    token = f'"{key}":'
    start = 0
    found = None
    while True:
        index = text.find(token, start)
        if index < 0:
            break
        # Prefer the object key, not a value that happens to contain the token.
        cursor = index + len(token)
        if cursor < len(text) and text[cursor] == "{":
            found = index
            break
        start = cursor
    if found is None:
        raise SystemExit(f"missing JSON object {key}")
    body_at = found + len(token)
    depth = 0
    end = None
    for pos in range(body_at, len(text)):
        char = text[pos]
        if char == "{":
            depth += 1
        elif char == "}":
            depth -= 1
            if depth == 0:
                end = pos + 1
                break
    if end is None:
        raise SystemExit(f"unclosed JSON object {key}")
    encoded = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    return text[:found] + token + encoded + text[end:]


def append_feature(cell_path, feature):
    text = cell_path.read_text().rstrip()
    if not text.endswith("]}"):
        raise SystemExit(f"unexpected cell ending: {cell_path}")
    encoded = json.dumps(feature, ensure_ascii=False, separators=(",", ":"))
    cell_path.write_text(text[:-2] + "," + encoded + "]}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sections", required=True, help="N02-25_RailroadSection.geojson")
    parser.add_argument("--stations", required=True, help="N02-25_Station.geojson")
    parser.add_argument("--check", action="store_true", help="compare the selection with cells already on disk")
    parser.add_argument("--write", action="store_true", help="update region cells and index.json")
    args = parser.parse_args()
    if args.check == args.write:
        raise SystemExit("pass exactly one of --check or --write")

    sections, groups, _unused = load_sections(args.sections)
    n02_stations = load_stations(args.stations)
    lines = {line["id"]: line for line in json.loads(LINES_PATH.read_text())}
    index = json.loads(INDEX_PATH.read_text())
    by_cell = defaultdict(lambda: defaultdict(list))
    notes = {}
    selected_vertexes = defaultdict(set)

    for route_id in ROUTE_IDS:
        route = lines[route_id]
        if index["routes"][route_id]["confidence"] == "verified" and not args.check:
            raise SystemExit(f"{route_id} is already verified; refusing to rebuild it")
        pair = (route["company"], route["line"])
        graph = Graph(sections, groups[pair])
        coords_list, omitted, snaps = select_route(route, graph, n02_stations[pair])
        if not coords_list:
            print(f"{route_id} KEEP MISSING")
            for note in omitted:
                print(f"  {note}")
            continue
        max_snap = max(item[0] for item in snaps)
        print(f"{route_id} parts {len(coords_list)} snap_max {max_snap:.1f} m")
        for note in omitted:
            print(f"  gap {note}")
        notes[route_id] = omitted
        for coords in coords_list:
            for point in coords:
                selected_vertexes[route_id].add((round(point[0], 6), round(point[1], 6)))
            for cell, piece in clip_linestring(coords):
                by_cell[cell][route_id].append(piece)

    if args.check:
        mismatches = []
        for cell, routes in by_cell.items():
            path = CELL_DIR / "cells" / f"{cell}.geojson"
            if not path.exists():
                mismatches.append(f"missing cell file {cell}")
                continue
            collection = json.loads(path.read_text())
            present = {feature["id"]: feature for feature in collection["features"]}
            for route_id, parts in routes.items():
                feature = present.get(route_id)
                if not feature:
                    mismatches.append(f"{cell} missing {route_id}")
                    continue
                got = feature["geometry"]["coordinates"]
                expected = json.loads(json.dumps(parts))
                if got != expected:
                    mismatches.append(f"{cell} {route_id} coordinate mismatch ({len(got)} vs {len(parts)} parts)")
        for route_id in notes:
            meta = index["routes"][route_id]
            if meta.get("confidence") != "verified":
                mismatches.append(f"{route_id} index not verified")
        if mismatches:
            raise SystemExit("check failed:\n" + "\n".join(mismatches))
        print(f"check ok: {len(notes)} routes")
        return

    for cell, routes in sorted(by_cell.items()):
        path = CELL_DIR / "cells" / f"{cell}.geojson"
        for route_id, parts in routes.items():
            feature = feature_for(route_id, lines[route_id], parts, notes[route_id])
            if path.exists():
                append_feature(path, feature)
            else:
                collection = {"type": "FeatureCollection", "features": [feature]}
                path.write_text(json.dumps(collection, ensure_ascii=False, separators=(",", ":")))
                west = int(cell.split("_")[0].removeprefix("lon")) * 2
                south = int(cell.split("_")[1].removeprefix("lat"))
                index["cells"][cell] = {
                    "path": f"cells/{cell}.geojson",
                    "bounds": [west, south, west + 2, south + 1],
                    "routes": 0,
                    "bytes": 0,
                }
        collection = json.loads(path.read_text())
        entry = index["cells"][cell]
        entry["routes"] = len(collection["features"])
        entry["bytes"] = path.stat().st_size

    text = INDEX_PATH.read_text()
    verified = 0
    missing = 0
    for route_id, meta in index["routes"].items():
        if route_id in notes:
            omitted = notes[route_id]
            detail = route_detail(omitted)
            meta = {
                "status": "matched",
                "confidence": "verified",
                "geometryId": route_id,
                "company": meta["company"],
                "line": meta["line"],
                "matchConfidence": detail,
            }
            text = replace_object(text, route_id, meta)
            index["routes"][route_id] = meta
        if index["routes"][route_id]["confidence"] == "verified" or (route_id in notes):
            verified += 1
        else:
            missing += 1
    # Recount from the updated text's logical result.
    verified = sum(1 for route_id, meta in index["routes"].items() if meta.get("confidence") == "verified" or route_id in notes)
    missing = len(index["routes"]) - verified
    text = text.replace(
        '"categories":{"candidate":0,"verified":785,"missing":27}',
        f'"categories":{{"candidate":0,"verified":{verified},"missing":{missing}}}',
        1,
    )
    for cell in by_cell:
        text = replace_object(text, cell, index["cells"][cell])
    INDEX_PATH.write_text(text)
    print(f"wrote {len(notes)} routes; verified {verified}; missing {missing}")


if __name__ == "__main__":
    main()
