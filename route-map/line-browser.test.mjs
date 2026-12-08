import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('./line-browser.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('./route-map.css', import.meta.url), 'utf8');

test('line browser keeps accessible compact return and its local photo/search flow', () => {
  assert.match(html, /<link[^>]*rel="stylesheet"[^>]*href="\.\/route-map\.css(?:\?[^"\s]*)?"/);
  assert.match(html, /class="back-link"[^>]*aria-label="返回終點提醒器"[^>]*>←<\/a>/);
  for (const id of ['photo-camera-button', 'photo-library-button', 'photo-status', 'photo-results', 'station-search', 'category-filter', 'company-filter', 'line-filter', 'station-sequence', 'origin-select', 'destination-select']) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} remains available`);
  }
  assert.match(html, /拍攝或選取售票機路線圖；相片在此裝置辨識，不會上傳/);
  assert.match(html, /資料取自日本國土交通省.*CC BY 4\.0/);
  assert.match(css, /:root\s*\{\s*font-size:\s*18px/);
  assert.match(css, /\.station-stop button\s*\{\s*font-size:\s*1\.05rem/);
  assert.match(css, /\.back-link\s*\{[^}]*display:\s*inline-grid[^}]*width:\s*2\.8rem/);
});
