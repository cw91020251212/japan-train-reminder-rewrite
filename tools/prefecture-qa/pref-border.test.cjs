#!/usr/bin/env node
'use strict';
// Local asset grounding for the mobile border QA; no geocoder/network fixtures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '../..');
const load = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const boundaries = load('route-map/pref-bounds.json');
const owners = load('route-map/station-prefectures.json');

function inRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i], [a, b] = ring[j];
    if ((y > point.lat) !== (b > point.lat) && point.lng < (a-x)*(point.lat-y)/(b-y)+x) inside = !inside;
  }
  return inside;
}
function inPrefecture(point, code) {
  return boundaries[code].some(rings => inRing(point, rings[0]) && !rings.slice(1).some(r => inRing(point, r)));
}
async function fixtures() {
  const source = fs.readFileSync(path.join(root, 'route-map/map-data.js'), 'utf8');
  const {buildMapData, distanceMeters} = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const points = buildMapData(load('data/lines.json'), load('data/stations.json')).points;
  const expected = [['蒲田','13'], ['六郷土手','13'], ['京急川崎','14'], ['県庁前','47']];
  const stations = expected.map(([name, code]) => {
    const rows = points.filter(p => p.name === name && owners[p.id] === code);
    assert.equal(rows.length, 1, `Expected one ${name} map point in ${code}`);
    return {...rows[0], prefCode:code};
  });
  return {stations, points:points.map(p => ({id:p.id,lat:p.lat,lng:p.lng})), sameNamed:points.filter(p => p.name === '県庁前').map(p => ({...p,prefCode:owners[p.id]})),
    crossingMetres:distanceMeters(stations[1], stations[2]), boundaries};
}
if (process.argv.includes('--fixtures')) {
  fixtures().then(data => console.log(JSON.stringify(data))).catch(error => {console.error(error);process.exitCode=1;});
} else {
  const test = require('node:test');
  test('border UI fixtures identify true owners on both sides of the Tama River', async () => {
    const {stations,crossingMetres} = await fixtures();
    for (const station of stations) {
      assert.ok(inPrefecture(station,station.prefCode), `${station.name} must be inside its local authoritative owner polygon`);
      if (station.prefCode !== '47') assert.ok(!inPrefecture(station,station.prefCode === '13'?'14':'13'), `${station.name} must not be assigned to the neighbouring prefecture`);
      assert.ok(station.ids.filter(id => owners[id]).every(id => owners[id] === station.prefCode), 'Known merged platform owners must agree');
    }
    assert.ok(crossingMetres > 500 && crossingMetres < 1500, 'Cross-border stations must be within a real mobile local view');
  });
  test('selected outline assets retain closed geographic rings and Okinawa islands', () => {
    assert.equal(Object.keys(boundaries).length,47);
    for (const code of ['13','14','47']) for (const polygon of boundaries[code]) for (const ring of polygon) {
      assert.ok(ring.length >= 4);
      assert.deepEqual(ring[0],ring.at(-1), `Unclosed ring in ${code}`);
      assert.ok(ring.every(([lng,lat]) => Number.isFinite(lng) && Number.isFinite(lat) && lng>=122 && lng<=154 && lat>=20 && lat<=46));
    }
    assert.ok(boundaries['13'].length > 1,'Tokyo must retain offshore islands, not just a bounding rectangle');
    assert.ok(boundaries['47'].length > 10,'Okinawa must retain multiple islands');
  });
  test('the same-named 県庁前 search fixture cannot silently resolve to another prefecture', async () => {
    const {sameNamed} = await fixtures();
    assert.ok(sameNamed.length > 3);
    assert.ok(new Set(sameNamed.map(p => p.prefCode)).size > 3);
    assert.equal(sameNamed.filter(p => p.prefCode === '47').length,1);
  });
  test('boundary UI ownership reads merged station IDs and never substitutes the selected area', async () => {
    const {pathToFileURL} = require('node:url');
    const {stationPrefectureCodes} = await import(pathToFileURL(path.join(root,'route-map/prefecture-outline.mjs')));
    const {stations} = await fixtures();
    for (const point of stations) assert.deepEqual(stationPrefectureCodes(point,owners),[point.prefCode]);
    assert.deepEqual(stationPrefectureCodes({id:'a',ids:['a','b']},{a:'13',b:['14','13']}),['13','14']);
    assert.deepEqual(stationPrefectureCodes({id:'missing'},owners),[]);
    assert.deepEqual(stationPrefectureCodes(null,owners),[]);
  });
}
