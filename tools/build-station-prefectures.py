#!/usr/bin/env python3
"""Build prefecture lookup and compact GPS polygons, without runtime dependencies.

Requirements (build only): Python 3, Node.js, shapely==2.2.0, pyproj==3.8.0.
Run from any directory: python3 tools/build-station-prefectures.py
The pinned 71 MB source is cached outside the repository; --source supports offline
regeneration. Runtime boundaries are approximate; the station lookup uses the
full-resolution source, not the simplified runtime polygons.
"""
import argparse
import collections
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import urllib.request

from pyproj import Geod
from shapely.geometry import Point, Polygon, shape
from shapely.ops import nearest_points
from shapely.prepared import prep

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'route-map'
COMMIT = '513fb852832c99470e16b95a30ddd68bf3469dc0'
URL = f'https://raw.githubusercontent.com/piuccio/open-data-jp-prefectures-geojson/{COMMIT}/output/prefectures.geojson'
SHA256 = 'c12ec2656d13fe9c59237e742274fbc072e6b4a540de3cc41d432042aef7bace'
NAMES = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split()
CODES = {name: f'{i:02d}' for i, name in enumerate(NAMES, 1)}
GEOD = Geod(ellps='GRS80')
# Degrees, about 170–220 m across Japan. Five decimal places keep ~1 m precision.
RUNTIME_TOLERANCE = .002
# Drop only tiny rocks/slivers below 0.001 km²; retain 9,962 island components.
MIN_AREA_M2 = 1000


def components(geometry):
    return list(geometry.geoms) if geometry.geom_type == 'MultiPolygon' else [geometry]


def area(polygon):
    return abs(GEOD.geometry_area_perimeter(polygon)[0])


def distance_m(a, b):
    return GEOD.inv(a.x, a.y, b.x, b.y)[2]


def load_points():
    # Reuse the exact production grouping and identity rules, not a Python clone.
    js = """
import fs from 'node:fs';
import {buildMapData} from './route-map/map-data.js';
const root='./data/';
console.log(JSON.stringify(buildMapData(JSON.parse(fs.readFileSync(root+'lines.json')),
 JSON.parse(fs.readFileSync(root+'stations.json'))).points));
"""
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', js], cwd=ROOT))


def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':'), sort_keys=True) + '\n')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source', type=Path, default=Path(tempfile.gettempdir()) / 'tripnote-prefecture-build/prefectures.geojson')
    args = parser.parse_args()
    if not args.source.exists():
        args.source.parent.mkdir(parents=True, exist_ok=True)
        print('Downloading pinned high-resolution source...', flush=True)
        urllib.request.urlretrieve(URL, args.source)
    raw = args.source.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == SHA256, 'Unexpected source checksum'
    features = json.loads(raw)['features']
    geometries = {CODES[f['properties']['P']]: shape(f['geometry']) for f in features}
    assert set(geometries) == set(CODES.values())
    prepared = {code: prep(geometry) for code, geometry in geometries.items()}
    points = load_points()
    mapping = {}
    coastal = []
    for station in points:
        point = Point(station['lng'], station['lat'])
        matches = [code for code, geometry in prepared.items() if geometry.covers(point)]
        if len(matches) == 1:
            mapping[station['id']] = matches[0]
        elif not matches:
            # Accept only a tiny coastal discrepancy, with no competing prefecture.
            nearest = sorted((distance_m(point, nearest_points(point, geometry)[1]), code)
                             for code, geometry in geometries.items())
            if nearest[0][0] <= 10 and nearest[1][0] >= 1000:
                mapping[station['id']] = nearest[0][1]
                coastal.append({'id': station['id'], 'name': station['name'],
                                'code': nearest[0][1], 'distanceMeters': round(nearest[0][0], 2)})
            else:
                raise ValueError(f'Unresolved coordinate: {station}; nearest: {nearest[:2]}')
        else:
            raise ValueError(f'Ambiguous border station: {station}; matches: {matches}')
    assert len(mapping) == len(points)
    assert set(mapping.values()) == set(CODES.values()), 'Missing prefecture coverage'
    anchors = {'札幌': '01', '青森': '02', '仙台': '04', '東京': '13', '新宿': '13',
               '横浜': '14', '名古屋': '23', '京都': '26', '大阪': '27', '広島': '34',
               '博多': '40', '鹿児島中央': '46', '那覇空港': '47', '小和田': '22', '町田': '13'}
    for name, expected in anchors.items():
        candidates = [p for p in points if p['name'] == name]
        assert candidates, f'Missing anchor: {name}'
        assert all(mapping[p['id']] == expected for p in candidates), name

    bounds = {}
    runtime_geometries = {}
    count = 0
    for code, geometry in geometries.items():
        polygons = []
        for polygon in components(geometry):
            if area(Polygon(polygon.exterior)) < MIN_AREA_M2:
                continue
            holes = [ring for ring in polygon.interiors if area(Polygon(ring)) >= MIN_AREA_M2]
            simplified = Polygon(polygon.exterior, holes).simplify(RUNTIME_TOLERANCE, preserve_topology=True)
            rings = [[[round(x, 5), round(y, 5)] for x, y in ring.coords]
                     for ring in [simplified.exterior, *simplified.interiors]]
            # Quantization can collapse very narrow slivers. Reject empty rings.
            if len(set(map(tuple, rings[0]))) < 3:
                continue
            polygons.append(rings)
        bounds[code] = polygons
        runtime_geometries[code] = [Polygon(rings[0], rings[1:]) for rings in polygons]
        count += len(polygons)
    assert set(bounds) == set(CODES.values()) and all(bounds.values())
    # Far from trains, inhabited remote islands, and clear points outside Japan.
    gps_anchors = [
        ('Hokkaido east interior', 43.5, 144.5, '01'),
        ('Rishiri', 45.183, 141.242, '01'), ('Rebun', 45.416, 141.037, '01'),
        ('Hachijojima', 33.114, 139.790, '13'), ('Chichijima', 27.095, 142.191, '13'),
        ('Hahajima', 26.643, 142.162, '13'), ('Tsushima', 34.202, 129.289, '42'),
        ('Fukue', 32.696, 128.840, '42'), ('Amami', 28.377, 129.493, '46'),
        ('Tokunoshima', 27.786, 128.948, '46'), ('Ishigaki', 24.353, 124.158, '47'),
        ('Iriomote', 24.367, 123.807, '47'), ('Yonaguni', 24.465, 123.005, '47'),
        ('Minamidaito', 25.828, 131.231, '47'), ('Taipei', 25.033, 121.565, None),
        ('Seoul', 37.566, 126.978, None), ('Pacific Ocean', 30, 145, None)]
    for name, lat, lng, expected in gps_anchors:
        matches = [code for code, polygons in runtime_geometries.items()
                   if any(p.covers(Point(lng, lat)) for p in polygons)]
        assert matches == ([expected] if expected else []), (name, matches, expected)
    write_json(OUTPUT / 'station-prefectures.json', mapping)
    write_json(OUTPUT / 'pref-bounds.json', bounds)
    print(json.dumps({'stations': len(mapping), 'prefectures': len(set(mapping.values())),
                      'coastalExceptions': coastal, 'runtimePolygons': count,
                      'runtimeBytes': (OUTPUT / 'pref-bounds.json').stat().st_size,
                      'counts': dict(sorted(collections.Counter(mapping.values()).items()))}, ensure_ascii=False))


if __name__ == '__main__':
    main()
