import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8');
const html = read('./line-browser.html');
const css = read('./route-map.css');

test('line browser keeps accessible compact return and manual station selection', () => {
  assert.match(html, /<link[^>]*rel="stylesheet"[^>]*href="\.\/route-map\.css(?:\?[^"\s]*)?"/);
  assert.match(html, /class="back-link"[^>]*aria-label="返回終點提醒器"[^>]*>←<\/a>/);
  for (const id of ['station-search', 'category-filter', 'company-filter', 'line-filter', 'station-sequence', 'origin-select', 'destination-select', 'swap-stations', 'apply-destination']) {
    assert.match(html, new RegExp(`id="${id}"`), `${id} remains available`);
  }
  assert.match(html, /資料取自日本國土交通省.*CC BY 4\.0/);
  assert.match(css, /:root\s*\{\s*font-size:\s*18px/);
  assert.match(css, /\.station-stop button\s*\{\s*font-size:\s*1\.05rem/);
  assert.match(css, /\.back-link\s*\{[^}]*display:\s*inline-grid[^}]*width:\s*2\.8rem/);
});

test('standalone, embedded and advanced map entry points do not expose photo or ticket reading', () => {
  for (const name of ['./index.html', './lite-picker.html', './line-browser.html', './route-map.js', './map-picker.js', './lite-picker.js', './advanced-dialog.js', './route-map.css', './map-picker.css']) {
    assert.doesNotMatch(read(name), /RailMapPhoto|RailPhotoOCR|photo-recognizer|photo-ocr-engine|ticket-parser|Gemini|gemini|photo-camera|photo-library|photo-picker|ticket-warning|type="file"|capture="environment"/, name);
  }
});
