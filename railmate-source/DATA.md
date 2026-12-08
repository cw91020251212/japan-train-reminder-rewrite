# Railway data provenance and limitations

`public/rail-data.json` is a compact, static station-order catalogue with Japanese stop coordinate references. It is not a live location feed, timetable, realtime service feed, fare database, track map, or guarantee that every train calls at every stored stop. Coordinates describe stored source stop occurrences, not a device or train's current position.

## Exact carried-over source

Repository: <https://github.com/cw91020251212/japan-train-reminder-rewrite>

Pinned revision: `8c59af5f8bf602b6c0b9582ffd3cf5c00478598d` (short reference `8c59af5`). The import uses only `data/lines.json` and `hk/mtr-network.js` from the read-only local clone, normally `/tmp/legacy-rail`. The generator verifies both the revision and the exact committed contents of these two input files. The legacy root `/tmp/railmate-github/data/lines.json` was also checked byte-for-byte against `8c59af5:data/lines.json`; the pinned clone contains the identical file. Use a clone checked out at the pinned revision for reproduction, even if the development repository's HEAD has moved on.

## Japan: MLIT attribution

Source attribution carried over from the legacy repository's `data/README.md`: Ministry of Land, Infrastructure, Transport and Tourism of Japan (国土交通省; MLIT), National Land Numerical Information Railway Data 2025, reference date **2025-12-31**, retrieved by the legacy project **2026-11-24**, **Creative Commons Attribution 4.0 International (CC BY 4.0)**.

Dataset reference: <https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html>

Licence: <https://creativecommons.org/licenses/by/4.0/>

This attribution and these dates are the legacy project's recorded provenance, not a claim that this importer independently downloaded or verified the upstream MLIT release. The legacy dataset is already an adaptation of the original MLIT product. Railmate further adapts it by retaining each valid two-or-more-stop path's original ID, operator/company, line name, ordered station names and stop latitude/longitude; adding curated Traditional Chinese/English search aliases, selective optional display labels, presentation colors and endpoint subtitles; and marking `x9042` as a loop. This is not an original MLIT product, and MLIT does not endorse Railmate.

All **812** qualifying Japanese source paths are retained independently, including short fragments and paths with the same company/line label. No fragments are joined, stations reordered or stop names deduplicated. All **9,723** Japanese stop occurrences retain their source order. The complete 30-stop `x9042` Yamanote entry coexists with the original `p1529` and `p1531` fragments; those fragments are not treated as loops. `x9042` starts Tokyo → Yurakucho → Shimbashi → Shinagawa → Shibuya → Shinjuku → Ikebukuro → Ueno → Kanda, with the loop closure Kanda → Tokyo. This source order is clockwise / 外回り; its reverse is counterclockwise / 内回り. A consumer must add loop closure only when `loop` is true.

### Coordinate reference coverage; no track geometry or OSM asset copied

All **9,723 / 9,723 Japanese stop occurrences** have numeric `lat` and `lng`, copied without rounding or inference from the identical source path ID and zero-based stop index. Exact source stop-name equality and coordinate equality are checked for every occurrence; same-name stations are never used as coordinate lookups. The importer rejects missing, Boolean, nonnumeric, nonfinite or out-of-range values (`lat`: −90…90; `lng`: −180…180). Observed source bounds are latitude **26.193265…45.416163** and longitude **127.652285…145.58304**. These checks establish source fidelity and valid numeric ranges, not independently surveyed station accuracy or platform-level precision.

The output contains **no vertices, GeoJSON, track polylines, geometry indexes, or track alignment geometry**. Stop coordinates are the only geographic reference fields. The generator does not read the legacy project's OpenStreetMap-derived geometry assets or geometry indexes. No OSM geometry is copied. Adjacent entries indicate only the next/previous stop in an individual stored path, not a verified geographic alignment. None of the **134 Hong Kong stop occurrences** receives coordinates or new localization fields in this extension.

## Hong Kong: carried-over reference

The **10** existing reference route lines in `hk/mtr-network.js` are carried over for the user-authorized redesign. Operator labels are `港鐵`; region is `hk`. Third-party licensing and official MTR endorsement are not asserted. Source station names and source line names are retained; English station names, route aliases, branch labels and presentation colors are curated additions. Coordinates, neighbor graphs and official journey-planner IDs are not copied.

The ten lines become **12 separate selectable paths**:

- East Rail: `hk-EAL-LOW` (Admiralty → Lo Wu) and `hk-EAL-LMC` (Admiralty → Lok Ma Chau), each sharing the normal trunk to Sheung Shui. There is no Lo Wu → Lok Ma Chau adjacency. Racecourse (`RAC`, 馬場) is omitted from these normal-service paths; this catalogue does not represent event-day Racecourse services.
- Tseung Kwan O: `hk-TKL` (North Point → Po Lam) and `hk-TKL-LHP` (Tseung Kwan O → LOHAS Park). Both retain the same line name and route-search aliases, with explicit branch tags. The LOHAS Park branch is not appended to the Po Lam path; there is no LOHAS Park → Hang Hau adjacency.
- Eight other lines retain their stored station order: `hk-TML`, `hk-TWL`, `hk-KTL`, `hk-ISL`, `hk-TCL`, `hk-AEL`, `hk-SIL`, `hk-DRL`.

The carried-over Hong Kong catalogue is **not realtime** and is not a statement of current service operation, disruptions, departure times or future network openings. Source branch arrays are corrected into explicit paths rather than using the legacy neighbor graph, which includes phantom cross-branch connections.

## Identities and search

JSON is an array of route records with `id`, `region`, `name`, `operator`, ordered `stops`, and optional `aliases`, `loop`, `color`, `tag`, `subtitle`. Each stop has `name` and optionally `aliases`; Japanese stops additionally carry numeric `lat`/`lng` and may carry string `english`/`zh`. Stable stop-occurrence identity is **route ID plus zero-based stop index**, e.g. `x9042:0` or `hk-TWL:15`; these keys are derived by consumers rather than adding a field outside the compact schema. The same station name in two paths never implies an identical stop occurrence or permission to join those paths. Hong Kong source station codes are included as search aliases, not globally interchangeable stop identities. Existing route fields, IDs/order, source names, aliases and display labels remain unchanged.

Search aliases supplement, never replace, original Japanese and Traditional Chinese names. English examples include `JR Yamanote Line`, `Tokaido Shinkansen`, `Tokyo Metro Ginza Line`, `MTR Tsuen Wan Line`, `MTR Island Line`, and `MTR Tuen Ma Line`. Curated Traditional Chinese aliases include 澀谷, 橫濱, 新橫濱, 廣島, 大阪環狀線, 丸之內線 and 淺草線. Alias coverage is intentionally selective, not a full translation or romanization database; generic aliases such as JR or Shinkansen can match several separate paths.

### Selective localization and gaps

Optional `english` labels cover **331 stop occurrences / 100 distinct source names**; optional `zh` labels cover **102 occurrences / 34 distinct source names**. They reuse only names already present in the importer's curated `JP_STATIONS` dictionary, not machine translations, adjacent stops, station codes, or generic line/operator aliases. The first curated Latin station name is used where unambiguous. For 日本橋, the existing `Nihombashi` and `Nipponbashi` aliases are selected explicitly for the known Tokyo and Osaka path IDs respectively; other paths with that name would receive no English label. Chinese labels select existing Chinese variants, such as 澀谷 and 橫濱, excluding mixed Latin aliases such as 高輪Gateway. Unchanged Japanese kanji are not automatically relabeled as Chinese translations.

The complete Yamanote `x9042` has **30/30 English, 7/30 Chinese** labels; Ginza `x9022` has **19/19 English, 7/19 Chinese**; Tokaido Shinkansen `p1188` has **17/17 English, 4/17 Chinese**. Coverage elsewhere is intentionally incomplete. Missing labels mean no curated label is supplied, not that a station lacks an English or Chinese name. Consumers should fall back to the original `name`; these optional fields are not a full translation database or assertion of official multilingual signage. Existing aliases remain available independently of display labels.

## Reproduce and validate

From the project directory, using Python 3.9 or later and the exact pinned legacy clone:

```sh
python3 scripts/import-rail-data.py --source /tmp/legacy-rail
python3 scripts/import-rail-data.py --source /tmp/legacy-rail --output /tmp/rail-data-check.json
cmp public/rail-data.json /tmp/rail-data-check.json
```

The stdlib-only importer performs no network access and deterministically writes UTF-8 compact JSON with a trailing newline. It validates route-ID uniqueness, the compact field whitelist, two-or-more-stop paths, safe Hong Kong branch adjacency, the ten reference line codes, the unique Yamanote loop flag, Japanese source path/stop order, exact stop names/coordinates, coordinate types/ranges and membership of optional labels in the curated dictionary. It prints route, stop, coordinate and localization counts, byte size and SHA-256. An optional `--output PATH` supports comparison without replacing the delivered file.

Verified output: **824 routes** (812 JP, 12 HK), **9,857 stop occurrences** (9,723 JP, 134 HK), **673,616 bytes**, SHA-256 `ca92e1dfe39fa8537ee65cd47e9d7869d7e0bd9be9172846963c442f547d85ad`. Two independent runs produced identical bytes. Stripping only Japanese `lat`, `lng`, `english`, and `zh` fields reproduced the previous catalogue exactly; all Hong Kong records and existing route/stop fields were preserved. Negative validation checks rejected an altered name, an out-of-range latitude, nonfinite longitude, Boolean latitude, an in-range coordinate differing from the source, and an uncurated label.

Useful route IDs: Yamanote complete loop `x9042`; Tokaido Shinkansen `p1188`; Tohoku Shinkansen `p1911`; Sanyo Shinkansen fragments `p663`, `p664`; Hokuriku Shinkansen fragments `p2107`, `p2461`; Ginza `x9022`; Tsuen Wan `hk-TWL`; Island `hk-ISL`; Tuen Ma `hk-TML`.
