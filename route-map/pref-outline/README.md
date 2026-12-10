# Prefecture display outlines

`01.json` through `47.json` contain all 47 prefectures in zero-padded JIS code order. Each file is a bare GeoJSON MultiPolygon **coordinates array**, identical in nesting to `../pref-bounds.json[code]`: `[polygon, ...]`, with each polygon `[outerRing, ...holeRings]`. Each closed ring contains `[longitude, latitude]` pairs in geographic degrees. There is no Feature, geometry wrapper, or code key. Fetch only the visible prefectures from `route-map/pref-outline/{code}.json`.

These are display adaptations generated on 2026-12-10 from MLIT administrative-area data dated 2019-01-01 (N03-190101_GML), via Fabio Crisci's approximately 5-metre intermediate GeoJSON. Source attribution, Public Data License 1.0 terms, and the intermediate MIT notice are in [STATION-PREFECTURES-THIRD-PARTY-LICENSES.txt](../STATION-PREFECTURES-THIRD-PARTY-LICENSES.txt). Preserve that notice and this adaptation attribution when redistributing these files.

The pinned source commit is `513fb852832c99470e16b95a30ddd68bf3469dc0`; SHA-256 is `c12ec2656d13fe9c59237e742274fbc072e6b4a540de3cc41d432042aef7bace`. Topology-preserving Douglas–Peucker simplification uses 0.0001° (about 8–11 metres across Japan), increasing only when needed to keep a file under 1,500,000 bytes. Exceptions: 42 (長崎県): 0.00012°. Simplification preserves topology across each prefecture's components. Coordinates normally round to five decimal places; narrow islands, holes, or close components use extra decimal precision if rounding would invalidate them. No area threshold is applied: all 30,970 source polygon components and all 7 holes are retained.

These outlines are approximate visual borders, not surveyed or exact current administrative boundaries. Source generalization, display simplification, GPS error, and changes since 2019 can affect border/coastal positions. Independently simplified adjacent prefectures may show metre-scale gaps or overlaps. Keep the existing full-source station-prefecture lookup for known station classification; these files do not replace the coarser GPS dataset.

All 47 serialized arrays pass closed-ring, coordinate-range, hole/component-count, and valid MultiPolygon checks. Remote-island anchors and outside-Japan points are checked. Adjacent route examples also pass: 市振 → 越中宮崎 (Niigata 15 → Toyama 16), and 小和田 → 中井侍 (Shizuoka 22 → Nagano 20). Their straight station-to-station segments cross the source and display borders; observed crossing shifts are [0.58, 0.82] metres and [1.07, 1.16] metres respectively. These segments test border geometry, not surveyed track alignments.

Total JSON size is 15,971,866 bytes. The largest file is `42.json` (長崎県), 1,445,164 bytes. No browser-side geometry dependency is required.

Regenerate offline from the repository root:

```sh
python3 tools/build-pref-outlines.py --source /tmp/tripnote-prefecture-build/prefectures.geojson
```

Build-only requirements match the existing generator: Python 3, shapely==2.2.0, pyproj==3.8.0, and Node.js for production station/route checks. The helper `tools/build-station-prefectures.py` supplies the pinned source identity, prefecture names, and station grouping. No downloads are performed. `--output /path/to/folder` supports isolated regeneration.
