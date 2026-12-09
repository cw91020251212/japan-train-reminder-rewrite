import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const prefix = '/japan-train-reminder-rewrite/';
function versionedAsset(urlPattern) {
  const urls = new Set([...html.matchAll(urlPattern)].map((match) => match[1]));
  assert.equal(urls.size, 1, 'Expected one deployed URL for this asset');
  const asset = new URL([...urls][0], `https://example.test${prefix}`);
  assert.equal(asset.origin, 'https://example.test');
  assert.ok(asset.pathname.startsWith(prefix), 'Deploy under the original Pages base path');
  assert.match(asset.searchParams.get('v') ?? '', /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/);
  return readFileSync(new URL(`../${asset.pathname.slice(prefix.length)}`, import.meta.url), 'utf8');
}
const js = versionedAsset(/\bsrc="([^"]+\/_next\/static\/chunks\/app\/page-[^"/?]+-lite-map-v1\.js(?:\?[^"<>]*)?)"/g);
const css = versionedAsset(/\bhref="([^"]+\/_next\/static\/css\/[^"/?]+-scroll-chain-v1\.css(?:\?[^"<>]*)?)"/g);
const override = versionedAsset(/\bhref="([^"]+\/original-readability\.css(?:\?[^"<>]*)?)"/g);

// Region Back is navigation, not the destructive stop-reminder action.
assert.match(html, /data-place="jp"><strong>日本<\/strong>/);
assert.match(html, /data-place="hk"><strong>香港<\/strong>/);
assert.doesNotMatch(js, /jtrSimpleFirstEntry|jtrSimpleEntry/);
assert.match(js, /!jtrBookmarkUsedV1\.current&&jtrIsJPMapBookmarkV1\(\)/);
assert.match(js, /p\.get\("open"\)==="jp-map"&&p\.get\("railmap_apply"\)!=="1"/);
assert.match(js, /className:"place-switch",onClick:\(\)=>\{window\.JTRHistory\?window\.JTRHistory\.back\(\)/);
assert.match(js, /"data-jtr-japan":"mounted"/);
assert.match(js, /"返回上一頁":"返回地區選擇",children:"‹ 返回"/);

// The map modal has one named back control, while message-origin/source validation and commands remain.
assert.equal((js.match(/station-map-close/g) || []).length, 1);
assert.match(js, /aria-label":"返回選站"/);
assert.match(js, /e\.origin!==window\.location\.origin/);
assert.match(js, /jtr-map-fullscreen/);
assert.match(js, /jtr-map-close/);
assert.match(js, /allow:"geolocation 'self'"/);

// User-requested escape hatches and ticket-photo capture remain reachable; controls stay tappable.
assert.match(js, /data-map-open":"on"/);
assert.match(js, /children:"沿線揀站"/);
assert.match(js, /data-photo-open":"on"/);
assert.match(js, /accept:"image\/\*"/);
assert.match(css, /\.place-switch\{width:44px;height:44px;min-height:44px/);
assert.match(css, /\.station-map-close\{width:44px;height:44px;min-height:44px/);
assert.match(override, /\.app \.map-free \{\s*width: 100%; min-height: 52px/);

// Only fullscreen receives app-level pinch; inline swipes scroll the journey.
const diagramStyle = versionedAsset(/\bhref="([^"]*jp-diagram-reader\.css(?:\?[^"<>]*)?)"/g);
assert.match(diagramStyle, /\.auto-route-diagram:not\(\.is-expanded\)\s*>\s*\.auto-route-viewport\s*\{[^}]*height:\s*auto[^}]*overflow-y:\s*hidden/);
assert.match(js, /onTouchStart:f\?b:void 0,onTouchMove:f\?N:void 0/);
assert.match(js, /單指上下掃可捲動行程/);
console.log('PASS japan-entry.test.mjs: referenced assets, entry controls, inline/fullscreen gestures, and map invariants');
