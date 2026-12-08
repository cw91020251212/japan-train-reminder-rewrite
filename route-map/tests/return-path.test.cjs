const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
for (const file of ['map-picker.js', 'route-map.js', 'lite-picker.js']) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  assert.match(
    source,
    /new URL\('\.\.\/\?railmap_apply=1', location\.href\)\.href/,
    `${file} must return to the site root relative to the GitHub Pages project path`,
  );
  assert.doesNotMatch(source, /(?:window\.)?location\.assign\('\/\?railmap_apply=1'\)/,
    `${file} must not navigate to the domain root`);
}
console.log('standalone station-picker return paths: 3 assertions passed');
