# Railway data provenance and limitations

`public/rail-data.json` is a compact, static station-order catalogue. It is not a timetable, realtime feed, fare database, geographic map, or guarantee that every train calls at every stored stop.

## Exact carried-over source

Repository: <https://github.com/cw91020251212/japan-train-reminder-rewrite>

Pinned revision: `8c59af5f8bf602b6c0b9582ffd3cf5c00478598d` (short reference `8c59af5`). The import uses only `data/lines.json` and `hk/mtr-network.js` from the read-only local clone, normally `/tmp/legacy-rail`. The generator verifies both the revision and the exact committed contents of these two input files.

## Japan: MLIT attribution

Source attribution carried over from the legacy repository's `data/README.md`: Ministry of Land, Infrastructure, Transport and Tourism of Japan (国土交通省; MLIT), National Land Numerical Information Railway Data 2025, reference date **2025-12-31**, retrieved by the legacy project **2026-11-24**, **Creative Commons Attribution 4.0 International (CC BY 4.0)**.

Dataset reference: <https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html>

Licence: <https://creativecommons.org/licenses/by/4.0/>

This attribution and these dates are the legacy project's recorded provenance, not a claim that this importer independently downloaded or verified the upstream MLIT release. The legacy dataset is already an adaptation of the original MLIT product. Railmate further adapts it by retaining only each valid two-or-more-stop path's original ID, operator/company, line name and ordered station names; adding curated Traditional Chinese/English search aliases, presentation colors and endpoint subtitles; and marking `x9042` as a loop. This is not an original MLIT product, and MLIT does not endorse Railmate.

All **812** qualifying Japanese source paths are retained independently, including short fragments and paths with the same company/line label. No fragments are joined, stations reordered or stop names deduplicated. All **9,723** Japanese stop occurrences retain their source order. The complete 30-stop `x9042` Yamanote entry coexists with the original `p1529` and `p1531` fragments; those fragments are not treated as loops. `x9042` starts Tokyo → Yurakucho → Shimbashi → Shinagawa → Shibuya → Shinjuku → Ikebukuro → Ueno → Kanda, with the loop closure Kanda → Tokyo. This source order is clockwise / 外回り; its reverse is counterclockwise / 内回り. A consumer must add loop closure only when `loop` is true.

### No geometry or OSM asset copied

The output contains **no latitude, longitude, vertices, GeoJSON, track polylines, or other geometry**. The generator does not read the legacy project's OpenStreetMap-derived geometry assets or geometry indexes. No OSM geometry is copied. Adjacent entries indicate only the next/previous stop in an individual stored path, not a verified geographic alignment.

## Hong Kong: carried-over reference

The **10** existing reference route lines in `hk/mtr-network.js` are carried over for the user-authorized redesign. Operator labels are `港鐵`; region is `hk`. Third-party licensing and official MTR endorsement are not asserted. Source station names and source line names are retained; English station names, route aliases, branch labels and presentation colors are curated additions. Coordinates, neighbor graphs and official journey-planner IDs are not copied.

The ten lines become **12 separate selectable paths**:

- East Rail: `hk-EAL-LOW` (Admiralty → Lo Wu) and `hk-EAL-LMC` (Admiralty → Lok Ma Chau), each sharing the normal trunk to Sheung Shui. There is no Lo Wu → Lok Ma Chau adjacency. Racecourse (`RAC`, 馬場) is omitted from these normal-service paths; this catalogue does not represent event-day Racecourse services.
- Tseung Kwan O: `hk-TKL` (North Point → Po Lam) and `hk-TKL-LHP` (Tseung Kwan O → LOHAS Park). Both retain the same line name and route-search aliases, with explicit branch tags. The LOHAS Park branch is not appended to the Po Lam path; there is no LOHAS Park → Hang Hau adjacency.
- Eight other lines retain their stored station order: `hk-TML`, `hk-TWL`, `hk-KTL`, `hk-ISL`, `hk-TCL`, `hk-AEL`, `hk-SIL`, `hk-DRL`.

The carried-over Hong Kong catalogue is **not realtime** and is not a statement of current service operation, disruptions, departure times or future network openings. Source branch arrays are corrected into explicit paths rather than using the legacy neighbor graph, which includes phantom cross-branch connections.

## Identities and search

JSON is an array of route records with `id`, `region`, `name`, `operator`, ordered `stops`, and optional `aliases`, `loop`, `color`, `tag`, `subtitle`. Each stop has `name` and optionally `aliases`. Stable stop-occurrence identity is **route ID plus zero-based stop index**, e.g. `x9042:0` or `hk-TWL:15`; these keys are derived by consumers rather than adding a field outside the compact schema. The same station name in two paths never implies an identical stop occurrence or permission to join those paths. Hong Kong source station codes are included as search aliases, not globally interchangeable stop identities.

Search aliases supplement, never replace, original Japanese and Traditional Chinese names. English examples include `JR Yamanote Line`, `Tokaido Shinkansen`, `Tokyo Metro Ginza Line`, `MTR Tsuen Wan Line`, `MTR Island Line`, and `MTR Tuen Ma Line`. Curated Traditional Chinese aliases include 澀谷, 橫濱, 新橫濱, 廣島, 大阪環狀線, 丸之內線 and 淺草線. Alias coverage is intentionally selective, not a full translation or romanization database; generic aliases such as JR or Shinkansen can match several separate paths.

## Reproduce and validate

From the project directory, using Python 3.9 or later and the exact pinned legacy clone:

```sh
python3 scripts/import-rail-data.py --source /tmp/legacy-rail
```

The stdlib-only importer performs no network access and deterministically writes UTF-8 compact JSON with a trailing newline. It validates route-ID uniqueness, the compact field whitelist, two-or-more-stop paths, safe Hong Kong branch adjacency, the ten reference line codes, and the unique Yamanote loop flag, then prints counts, byte size and SHA-256. An optional `--output PATH` supports comparison without replacing the delivered file.

Useful route IDs: Yamanote complete loop `x9042`; Tokaido Shinkansen `p1188`; Tohoku Shinkansen `p1911`; Sanyo Shinkansen fragments `p663`, `p664`; Hokuriku Shinkansen fragments `p2107`, `p2461`; Ginza `x9022`; Tsuen Wan `hk-TWL`; Island `hk-ISL`; Tuen Ma `hk-TML`.
