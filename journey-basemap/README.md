# Journey geographic basemap

Load `journey-basemap.js` after Leaflet, then call:

```js
const background = window.JTRJourneyBasemap.add(map, {
  onReady(info) { /* first real geographic tile rendered */ },
  onError(error) { /* show error.notice in the parent's existing notice area */ }
});
```

The return value is a Leaflet GridLayer, already added to the map. Remove it with `map.removeLayer(background)`. `background.status` is `loading`, `online`, or `fallback`. The helper never invokes geolocation and adds no controls or other UI. It retains Leaflet's existing attribution control.

`onReady` runs once, after real geographic pixels are painted in the visible part of a connected tile. Its argument contains `mode`, `scope`, `source`, and `layer`. `onError` receives an Error with `code` (`SOURCE_UNAVAILABLE` or `TILE_UNAVAILABLE`), `mode`, `scope`, and a plain `notice`. Notices are throttled to one per 15 seconds. A tile failure does not remove successfully loaded geography. The parent must visibly display the notice: the helper deliberately does not create a separate UI.

The online source is OpenFreeMap's public planet TileJSON, `https://tiles.openfreemap.org/planet`. It supplies worldwide bounds, including nationwide Japan, with native vector zooms 0–14. The helper supports display zooms through 20 by Leaflet overzooming. This is a custom low-contrast Canvas renderer, not a standard raster style. At low zooms, small roads are omitted; no road names are drawn. Public service availability is not guaranteed. No API key, paid endpoint, telemetry, fonts, sprites, or remote executable code is used.

Only water, waterway, selected natural landcover/landuse, park polygons and positively allowlisted motor roads are rendered. Allowed road classes are motorway, trunk, primary, secondary, tertiary, minor and service. Rail/transit/platform subclasses are also explicitly rejected. Every label layer, POI, station, ferry, busway, aerialway, rail class and unknown transportation class is ignored. There are no text or symbol drawing calls. Unavailable tiles show a subtle neutral tile-coordinate grid; this is not geographic map data. There is no local Tokyo or nationwide offline geographic fallback bundled.

The decoder is a 9.8 KB locally vendored bundle of `pbf` 5.2.1, `@mapbox/vector-tile` 3.0.0, and `@mapbox/point-geometry` 1.1.0. Their BSD licenses and copyright notices are retained in `THIRD-PARTY-LICENSES.txt`. It was bundled with esbuild from an entry importing PbfReader and VectorTile, exposing `window.JTRVectorTileDecode`.

OpenFreeMap's software license is MIT. Map data is OpenStreetMap under ODbL, with OpenMapTiles attribution. This implementation uses its own style, not a copied provider style. Visible attribution credits OpenFreeMap, OpenMapTiles and OpenStreetMap with source links. If the parent disables Leaflet attribution, it must supply equivalent visible attribution itself.

Provider and schema references: [OpenFreeMap quick start](https://openfreemap.org/quick_start/), [provider licenses](https://github.com/hyperknot/openfreemap/blob/main/LICENSE.md), [OpenMapTiles schema](https://openmaptiles.org/schema/), and [OpenStreetMap copyright](https://www.openstreetmap.org/copyright).
