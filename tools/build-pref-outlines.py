#!/usr/bin/env python3
"""Build 47 lazy-loadable prefecture MultiPolygon coordinate arrays offline.

Build dependencies: Python 3, shapely==2.2.0, pyproj==3.8.0, Node.js for
existing station/route validation. Never downloads or changes other data.
"""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile

from shapely.geometry import LineString, MultiPolygon, Point, Polygon, shape

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'route-map/pref-outline'
HELPER = ROOT / 'tools/build-station-prefectures.py'
spec = importlib.util.spec_from_file_location('station_prefectures', HELPER)
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
TOLERANCES = (0.0001, 0.00012, 0.00015)
TARGET_BYTES = 1_500_000


def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':')) + '\n'


def coordinates(polygon, precision):
    return [[[round(x, precision), round(y, precision)] for x, y in ring.coords]
            for ring in [polygon.exterior, *polygon.interiors]]


def as_geometry(value):
    return MultiPolygon([Polygon(rings[0], rings[1:]) for rings in value])


def build(geometry, tolerance):
    result = []
    higher_precision = 0
    simplified_geometry = geometry.simplify(tolerance, preserve_topology=True)
    originals = base.components(geometry)
    simplified_polygons = base.components(simplified_geometry)
    assert len(originals) == len(simplified_polygons)
    for original, simplified in zip(originals, simplified_polygons):
        assert simplified.geom_type == 'Polygon' and not simplified.is_empty
        assert len(simplified.interiors) == len(original.interiors)
        # Preserve tiny islands and narrow holes rather than quantizing them away.
        for precision in (5, 6, 7, 8, None):
            rings = (coordinates(simplified, precision) if precision is not None else
                     [[[x, y] for x, y in ring.coords]
                      for ring in [simplified.exterior, *simplified.interiors]])
            candidate = Polygon(rings[0], rings[1:])
            if candidate.is_valid and candidate.area > 0:
                result.append(rings)
                higher_precision += precision != 5
                break
        else:
            raise ValueError('Cannot preserve source polygon')
    combined = as_geometry(result)
    if not combined.is_valid:
        # Close components can overlap after rounding. Retry the whole
        # prefecture with extra precision, without dropping islands.
        for precision in (6, 7, 8, None):
            result = [(coordinates(p, precision) if precision is not None else
                       [[[x, y] for x, y in ring.coords]
                        for ring in [p.exterior, *p.interiors]])
                      for p in simplified_polygons]
            combined = as_geometry(result)
            if combined.is_valid:
                break
        higher_precision = len(result)
    assert combined.is_valid, 'Invalid combined MultiPolygon'
    return result, combined, higher_precision


def validate_route(points, geometries, sources, lines, names, codes):
    stations = []
    for name, code in zip(names, codes):
        candidates = [p for p in points if p['name'] == name]
        assert len(candidates) == 1, (name, candidates)
        station = candidates[0]
        point = Point(station['lng'], station['lat'])
        assert sources[code].covers(point), (name, 'source')
        assert geometries[code].covers(point), (name, 'outline')
        stations.append(station)
    routes = [line for line in lines if all(name in [s['name'] for s in line['stations']]
                                          for name in names)]
    assert routes, names
    route = routes[0]
    indices = [[s['name'] for s in route['stations']].index(name) for name in names]
    assert abs(indices[0] - indices[1]) == 1, (names, indices)
    segment = LineString([(s['lng'], s['lat']) for s in stations])
    shifts = []
    for code in codes:
        full = segment.intersection(sources[code].boundary)
        display = segment.intersection(geometries[code].boundary)
        assert full.geom_type == 'Point' and display.geom_type == 'Point', (names, code)
        shift = base.distance_m(full, display)
        assert shift <= 25, (names, code, shift)
        shifts.append(round(shift, 2))
    return {'lineId': route['id'], 'line': route['line'], 'stations': names,
            'prefectures': codes, 'crossingShiftMeters': shifts}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path,
                        default=Path(tempfile.gettempdir()) / 'tripnote-prefecture-build/prefectures.geojson')
    parser.add_argument('--output', type=Path, default=OUTPUT)
    args = parser.parse_args()
    if not args.source.is_file():
        parser.error('Source is absent; provide --source /path/to/prefectures.geojson (no download performed).')
    raw = args.source.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == base.SHA256, 'Unexpected source checksum'
    features = json.loads(raw)['features']
    sources = {base.CODES[f['properties']['P']]: shape(f['geometry']) for f in features}
    assert len(features) == 47 and set(sources) == set(base.CODES.values())
    assert all(geometry.is_valid for geometry in sources.values())
    args.output.mkdir(parents=True, exist_ok=True)
    outlines, stats = {}, []
    for code in sorted(sources):
        source = sources[code]
        for tolerance in TOLERANCES:
            value, geometry, higher_precision = build(source, tolerance)
            payload = encode(value)
            if len(payload.encode('utf-8')) <= TARGET_BYTES:
                break
        assert len(payload.encode('utf-8')) <= TARGET_BYTES, (code, 'Size exceeds target')
        path = args.output / f'{code}.json'
        path.write_text(payload, encoding='utf-8')
        # Validate the serialized artifact, not just the pre-serialization shape.
        restored = json.loads(path.read_text(encoding='utf-8'))
        assert restored == value
        polygons = base.components(source)
        assert len(restored) == len(polygons)
        assert sum(len(rings) - 1 for rings in restored) == sum(len(p.interiors) for p in polygons)
        for rings in restored:
            for ring in rings:
                assert len(ring) >= 4 and ring[0] == ring[-1]
                assert len(set(map(tuple, ring))) >= 3
                assert all(len(pair) == 2 and -180 <= pair[0] <= 180 and -90 <= pair[1] <= 90
                           for pair in ring)
        assert as_geometry(restored).is_valid
        outlines[code] = geometry
        stats.append({'code': code, 'name': base.NAMES[int(code) - 1],
                      'bytes': path.stat().st_size, 'toleranceDegrees': tolerance,
                      'polygons': len(restored), 'holes': sum(len(r) - 1 for r in restored),
                      'higherPrecisionPolygons': higher_precision})
        print(f"{code} {stats[-1]['name']}: {path.stat().st_size:,} bytes; {tolerance} degrees", flush=True)
    assert {p.name for p in args.output.glob('*.json')} == {f'{i:02d}.json' for i in range(1, 48)}
    anchors = [('Hokkaido interior', 43.5, 144.5, '01'),
               ('Rishiri', 45.183, 141.242, '01'), ('Rebun', 45.416, 141.037, '01'),
               ('Hachijojima', 33.114, 139.790, '13'), ('Chichijima', 27.095, 142.191, '13'),
               ('Hahajima', 26.643, 142.162, '13'), ('Tsushima', 34.202, 129.289, '42'),
               ('Fukue', 32.696, 128.840, '42'), ('Amami', 28.377, 129.493, '46'),
               ('Tokunoshima', 27.786, 128.948, '46'), ('Ishigaki', 24.353, 124.158, '47'),
               ('Iriomote', 24.367, 123.807, '47'), ('Yonaguni', 24.465, 123.005, '47'),
               ('Minamidaito', 25.828, 131.231, '47'), ('Taipei', 25.033, 121.565, None),
               ('Seoul', 37.566, 126.978, None), ('Pacific Ocean', 30, 145, None)]
    for name, lat, lng, expected in anchors:
        matches = [code for code, geometry in outlines.items() if geometry.covers(Point(lng, lat))]
        assert matches == ([expected] if expected else []), (name, matches)
    points = base.load_points()
    lines = json.loads((ROOT / 'data/lines.json').read_text())
    examples = [validate_route(points, outlines, sources, lines, ['市振', '越中宮崎'], ['15', '16']),
                validate_route(points, outlines, sources, lines, ['小和田', '中井侍'], ['22', '20'])]
    total = sum(s['bytes'] for s in stats)
    largest = max(stats, key=lambda s: s['bytes'])
    component_count = sum(s['polygons'] for s in stats)
    hole_count = sum(s['holes'] for s in stats)
    special = ', '.join(f"{s['code']} ({s['name']}): {s['toleranceDegrees']}°" for s in stats
                        if s['toleranceDegrees'] != TOLERANCES[0]) or 'none'
    readme = f'''# Prefecture display outlines

`01.json` through `47.json` contain all 47 prefectures in zero-padded JIS code order. Each file is a bare GeoJSON MultiPolygon **coordinates array**, identical in nesting to `../pref-bounds.json[code]`: `[polygon, ...]`, with each polygon `[outerRing, ...holeRings]`. Each closed ring contains `[longitude, latitude]` pairs in geographic degrees. There is no Feature, geometry wrapper, or code key. Fetch only the visible prefectures from `route-map/pref-outline/{{code}}.json`.

These are display adaptations generated on 2026-12-10 from MLIT administrative-area data dated 2019-01-01 (N03-190101_GML), via Fabio Crisci's approximately 5-metre intermediate GeoJSON. Source attribution, Public Data License 1.0 terms, and the intermediate MIT notice are in [STATION-PREFECTURES-THIRD-PARTY-LICENSES.txt](../STATION-PREFECTURES-THIRD-PARTY-LICENSES.txt). Preserve that notice and this adaptation attribution when redistributing these files.

The pinned source commit is `{base.COMMIT}`; SHA-256 is `{base.SHA256}`. Topology-preserving Douglas–Peucker simplification uses 0.0001° (about 8–11 metres across Japan), increasing only when needed to keep a file under 1,500,000 bytes. Exceptions: {special}. Simplification preserves topology across each prefecture's components. Coordinates normally round to five decimal places; narrow islands, holes, or close components use extra decimal precision if rounding would invalidate them. No area threshold is applied: all {component_count:,} source polygon components and all {hole_count} holes are retained.

These outlines are approximate visual borders, not surveyed or exact current administrative boundaries. Source generalization, display simplification, GPS error, and changes since 2019 can affect border/coastal positions. Independently simplified adjacent prefectures may show metre-scale gaps or overlaps. Keep the existing full-source station-prefecture lookup for known station classification; these files do not replace the coarser GPS dataset.

All 47 serialized arrays pass closed-ring, coordinate-range, hole/component-count, and valid MultiPolygon checks. Remote-island anchors and outside-Japan points are checked. Adjacent route examples also pass: 市振 → 越中宮崎 (Niigata 15 → Toyama 16), and 小和田 → 中井侍 (Shizuoka 22 → Nagano 20). Their straight station-to-station segments cross the source and display borders; observed crossing shifts are {examples[0]['crossingShiftMeters']} metres and {examples[1]['crossingShiftMeters']} metres respectively. These segments test border geometry, not surveyed track alignments.

Total JSON size is {total:,} bytes. The largest file is `{largest['code']}.json` ({largest['name']}), {largest['bytes']:,} bytes. No browser-side geometry dependency is required.

Regenerate offline from the repository root:

```sh
python3 tools/build-pref-outlines.py --source /tmp/tripnote-prefecture-build/prefectures.geojson
```

Build-only requirements match the existing generator: Python 3, shapely==2.2.0, pyproj==3.8.0, and Node.js for production station/route checks. The helper `tools/build-station-prefectures.py` supplies the pinned source identity, prefecture names, and station grouping. No downloads are performed. `--output /path/to/folder` supports isolated regeneration.
'''
    (args.output / 'README.md').write_text(readme, encoding='utf-8')
    print(json.dumps({'output': str(args.output.resolve()), 'prefectures': stats,
                      'totalBytes': total, 'polygons': component_count, 'holes': hole_count,
                      'routeExamples': examples, 'geographicAnchors': len(anchors)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
