東京→三鷹 is now a real direct JR中央線快速 itinerary in the original planner and map selector. Two separate service patterns preserve the weekday and Saturday/holiday stopping differences. The addition keeps all original catalog rows unchanged.

## Explicit service patterns

`jre-chuo-rapid-weekday-tokyo-mitaka` is labeled `中央線快速（平日・東京〜三鷹区間）`. Its order is 東京 → 神田 → 御茶ノ水 → 四ツ谷 → 新宿 → 中野 → 高円寺 → 阿佐ヶ谷 → 荻窪 → 西荻窪 → 吉祥寺 → 三鷹. JR East's December 2026 weekday table shows this pattern in rapid train 1041T. [1]

`jre-chuo-rapid-holiday-tokyo-mitaka` is labeled `中央線快速（土休日・東京〜三鷹区間）`. Its order is 東京 → 神田 → 御茶ノ水 → 四ツ谷 → 新宿 → 中野 → 荻窪 → 吉祥寺 → 三鷹. JR East's Saturday/holiday table shows this pattern in rapid train 1085T, with `レ` at 高円寺, 阿佐ケ谷, and 西荻窪. [2]

The supplemental catalog uses the existing canonical spelling 阿佐ヶ谷; the evidence preserves JR East's 阿佐ケ谷 spelling. An independent stopping-pattern description corroborates both orders. [3] No 中央・総武線 local-only stops are inserted between 御茶ノ水 and 三鷹.

These labels describe the Tokyo–Mitaka portion of a rapid service. They do not claim Mitaka is the train's terminus. The UI offers both patterns explicitly; it does not choose by date, check Japanese holidays, or query a live timetable. Normal planner nominal interstop durations remain unchanged. The optional `journey-live-timetable.js` uses the saved train-column times only as representative duration examples, subject to the checks below.

Each supplemental station inherits its original `grade`, `reason`, and `rideable` fields unchanged. Matching requires the exact N02 station code, operator, source line, and canonical name. `classificationSourceId` records the original identity. Tokyo and Nakano retain their original C/short classification; other stations retain their original auto/dense/parallel classifications. No GPS confidence is raised. The original reminder gate remains unchanged and offers the normal warning for both complete service patterns. User-confirmed custom-stop choices remain supported.

## Cached timetable duration examples

The original sample cells were checked against the official columns on 2026-12-09. Weekday rapid 1041T departs Tokyo at 10:00 and Mitaka at 10:36. Holiday rapid 1085T departs Tokyo at 10:07 and Mitaka at 10:37. Every saved timed cell is marked `発` in the official table. Differences therefore include destination dwell or regulating waits, as well as intermediate stops. They are departure-to-departure examples, not arrival times or pure running times. [1] [2]

`window.JTRLiveTimetable.duration(j, progress, nowMs = Date.now())` returns seconds or `null`. `progress.leg` indexes `j.legs`; `progress.from` and `progress.to` index the logical `j.stops`. The selected leg must have an exact supported path ID, company and line label. Its station IDs and order must match the saved forward pattern. A forward sub-trip or ordered custom subset uses the difference from the same sample column. Reverse direction, another service, reordered identities and intervals crossing unsupported legs return `null`. Within a mixed journey, only a wholly identified supported-leg interval can return a value. Merged transfers use their exact platform identities.

Applicability is restricted to December 2026 in Japan time, independently of the browser timezone. The Cabinet Office lists no national holidays that month. Saturdays and Sundays use the holiday pattern; other dates use the weekday pattern except December 30–31. JR East explicitly assigns holiday operation from December 30 through January 3. January remains outside this cache. The lookup rejects an incompatible selected pattern instead of changing the itinerary. These checks describe the verified publication and calendar, not a guarantee that a train is running without disruption. [7] [8]

`speed(j, progress, nowMs)` divides the representative seconds into caller-supplied `segmentLength` in metres, or `endMetres - startMetres`. It returns `null` without a positive finite distance. The module never uses straight station chords to invent a running speed. The caller must supply a measured in-motion or already-between trip anchor and prefer measured speed. A short estimate may stop at the next station. A longer caller-owned scheduled model may step into another verified adjacent interval of the same leg after consuming the station-to-station representative time. This remains estimated progress: it never declares observed arrival or jumps a transfer. One fix at a station does not authorize an estimate. `duration` itself is only a lookup; it does not assert motion. `evidence(j, progress, nowMs)` exposes frozen cached pair provenance, including the sample train number, times, official URL, source month and `live: false`.

The module makes no network, GPS, DOM, storage or timer calls. It does not identify the rider's actual train or select the sample based on the current time of day. Run `node --test tools/journey-live-timetable.test.mjs` for the isolated suite, including every forward pair, all forward sub-trips, custom logical subsets, calendar boundaries, exact identities and unsupported mixed-leg intervals.

## Coordinate and corridor licensing

Station positions are arithmetic means of source N02-2025 Station LineString vertices, rounded to six decimal places. Each position records its precise source feature index and N02 station code in `station-coordinate-evidence.json`. Source station geometry and source-file SHA-256 values are retained in `n02-station-source.geojson`. N02 uses JGD2011 geographic coordinates and is licensed CC BY 4.0. [4] [5]

Tokyo has no N02 Station record labeled 中央線. Its coordinate is the main-terminal position derived from 東北線 Station feature 7855, code 003766: longitude 139.766685, latitude 35.680965. It represents the station complex, not a surveyed location on the particular elevated rapid platform. All other selected source station records are labeled 中央線. 中野 has several platform-line features; the selected feature 7498 and its exact coordinates are recorded explicitly.

`chuo-tokyo-mitaka-n02.geojson` contains one exact route-ID feature per service, matching the `journey-track.js` contract. Both use the same connected physical corridor. The corridor contains 264 original N02 vertices. Its source consists of bounded JR East 中央線, 東北線, and 東海道線 RailroadSection features. Physical N02 line names and marketed service names differ around Tokyo. This is a mapped railway corridor, not an individual-track or platform survey.

The builder follows source-vertex graph edges through the ordered station locations. Station-to-nearest-original-vertex offsets are recorded per station; the maximum is 124.36 metres. Every drawn edge comes from the selected source graph. No station chord, smoothing, interpolated connector, or gap bridge is added. `n02-railroadsection-source.geojson` retains the original source sections and their source-file SHA-256.

Attribution for the coordinate and geometry adaptations: 国土交通省「国土数値情報 鉄道データ N02-2025」, reference date 2025-12-31, adapted by selecting station positions and an ordered connected corridor. Redistribute these adapted N02 assets under CC BY 4.0 with attribution and notice of modification. [4] [5] JR East is the source for timetable facts; this document does not apply the N02 license to JR East's website.

## Original-app integration

The builder appends two real entries to `data/lines.json` and 21 exact identities to `data/stations.json`. Identity format is `<servicePathId>:stop:NN`. The live lightweight index adds these IDs and their explicit service memberships to actual station points. `data/lite-line-schematics.json` is regenerated with the existing strict identity/order builder.

The geographic selector receives the same licensed corridor in `data/official-geometry-region/index.json` and `cells/lon69_lat35.geojson`. This lets the real map offer and highlight the supplemental services without a special fixture or route override.

`chuo-service-supplement.js` supplies the same service records to the statically bundled planner. Load it synchronously before the app chunks. `tools/patch_chuo_catalog.py` adds an idempotent `JTR_CHUO_CATALOG_V1` hook before the planner's catalog maps, route maps, and name-search caches initialize. It preserves the host journey integration markers and refuses ambiguous or concurrently changed inputs. The host coordinator added the entry-HTML script tag; the Chuo subtask did not edit HTML.

## Reproduction and checks

Initial source extraction uses the official N02-2025 ZIP. [6] Unzip it and run:

```sh
python3 tools/build_chuo_service.py --n02-directory /path/to/N02-25_GML
python3 tools/build-lite-line-schematics.py
python3 tools/patch_chuo_catalog.py
```

Saved source subsets support network-free regeneration. All nine generated catalog, geometry, and supplement files pass a byte-identical rebuild check:

```sh
python3 tools/build_chuo_service.py --check
node tools/chuo-service.test.mjs
node --test route-map/tests/selection-identity.test.mjs
BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/ python3 tools/chuo-service.browser.py
```

The Node suite passes all 204 distinct ordered station pairs within the two supplemental patterns. It executes the current compiled planner initialization, actual direct-plan closure, leg slicing, and compiled selection validator. It also verifies service labels, prohibited local-only stops, original N02 vertices, and complete solid journey-track output in both directions and for tested sub-trips.

The focused browser test uses the original UI and real fetched catalog. At 390 pixels wide, explicit Tokyo/Mitaka selection produces one direct leg with 12 weekday stops or 9 holiday stops. The full-journey map draws 11 weekday or 8 holiday solid source pieces. Opening or closing this map makes no GPS request. Both patterns show the original warning and allow reminder start. The test chooses a genuine custom-stop subset, retains user-confirmed stop proof, and starts the original reminder with exactly one simulated GPS watcher. Opening and closing the active journey map preserves that watcher and the reminder state. No real device location is used. Evidence is saved to `/tmp/chuo-service-ui-evidence/evidence.json` with screenshots beside it. The separate wider journey-map test timed out checking basemap street pixels; basemap rendering is outside this focused service-data pass.

## References

[1]: https://timetables.jreast.co.jp/2612/timetable-v/658d1.html "JR East December 2026 Chuo rapid down weekday timetable"
[2]: https://timetables.jreast.co.jp/2612/timetable-v/658d2.html "JR East December 2026 Chuo rapid down Saturday and holiday timetable"
[3]: https://www.chuosen.jp/trains/rapid/ "Chuosen.jp rapid stopping patterns"
[4]: https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html "MLIT N02 2025 railway dataset metadata and license"
[5]: https://creativecommons.org/licenses/by/4.0/ "Creative Commons Attribution 4.0 International"
[6]: https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-25/N02-25_GML.zip "Official MLIT N02 2025 source ZIP"
[7]: https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html "Cabinet Office 2026 national holiday calendar"
[8]: https://www.jreast.co.jp/press/2026/20261022_ho.pdf "JR East winter 2026 extra trains and year-end holiday operation notice"
