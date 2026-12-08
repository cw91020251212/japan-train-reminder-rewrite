import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const js = readFileSync(new URL('../_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../_next/static/css/cad505a5e67c3b4c-scroll-chain-v1.css', import.meta.url), 'utf8');

// Root region buttons remain static and unchanged; Japanese navigation retains its stop confirmation.
assert.match(html, /data-place="jp"><strong>日本<\/strong>/);
assert.match(html, /data-place="hk"><strong>香港<\/strong>/);
assert.match(js, /window\.confirm\("返回主頁會停止目前行程。要返回嗎？"\)&&n\(null\)/);
assert.match(js, /aria-label":"返回地區選擇",children:"‹"/);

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
assert.match(html, /japan-entry-map-20261208-b2/);
assert.match(html, /japan-entry-map-20261208-g2/);
console.log('PASS japan-entry.test.mjs: 16 invariant assertions');
