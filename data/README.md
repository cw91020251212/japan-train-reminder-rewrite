# Railway dataset provenance

This JSON is recovered from the public bundle currently served by the Japan Train Reminder site. Its displayed source attribution is the Ministry of Land, Infrastructure, Transport and Tourism of Japan (国土交通省), National Land Numerical Information Railway Data 2025, reference date 2025-12-31, retrieved 2026-11-24, CC BY 4.0: https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html. The deployed app says it derives station positions from platform-line midpoints and joins line segments into polylines; this is an adaptation, not an MLIT original product.

`lines.json` provides path IDs, operator/company, line and ordered station entries. `stations.json` provides named station candidates with path IDs, operator/company, line, line index and rideability classification. A station name alone is not an identity; for map selection keep the route path ID plus station order and operator/line context. A route diagram does not verify ticket validity or fare-zone reachability. Preserve the source attribution when redistributing the data.

## Yamanote map identity supplement

The local rewrite adds map identities for the 13 previously unrepresented Yamanote entries (`x9042`, indexes 0–5 and 23–29) in both `data/n02-catalog.json` and `public/data/stations.json`. Each row is derived one-to-one from the existing `lines.json` station at the exact `pathId=x9042` and `lineIndex`; its name and coordinates are not inferred from a same-name station or nearest point. The new local IDs use the `x9042:map-index:NN` namespace. They remain grade B / `dense` with `rideable: false`, so they are selectable on the map but are not treated as automatically reliable GPS reminder points.

No track vertices or station-to-station lines were added. The official-geometry manifest still marks `x9042` as `missing`; the map renderer continues to omit this line from track drawing and display the missing-geometry notice while preserving the 30-stop order.