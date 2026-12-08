import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newDraft,routeSearch,routeSlice,type RailRoute} from '../src/core.ts';
const routes: RailRoute[] = JSON.parse(readFileSync(new URL('../public/rail-data.json',import.meta.url),'utf8'));
const get = (id: string) => routes.find(r=>r.id===id)!;

test('日本及香港站序完整載入，路段 ID 唯一且各站有名稱',()=>{
 assert.equal(routes.filter(r=>r.region==='jp').length,812);
 assert.equal(routes.filter(r=>r.region==='hk').length,12);
 assert.equal(new Set(routes.map(r=>r.id)).size,routes.length);
 assert.ok(routes.every(r=>r.stops.length>1 && r.stops.every(s=>s.name.trim())));
});
test('香港東鐵及將軍澳分支無虛構鄰接',()=>{
 const low=get('hk-EAL-LOW'),lmc=get('hk-EAL-LMC'),tkl=get('hk-TKL'),lhp=get('hk-TKL-LHP');
 assert.equal(low.stops.at(-1)?.name,'羅湖'); assert.ok(!low.stops.some(s=>s.name==='落馬洲'));
 assert.equal(lmc.stops.at(-1)?.name,'落馬洲'); assert.ok(!lmc.stops.some(s=>s.name==='羅湖'));
 assert.equal(tkl.stops.at(-1)?.name,'寶琳'); assert.ok(!tkl.stops.some(s=>s.name==='康城'));
 assert.deepEqual(lhp.stops.map(s=>s.name),['將軍澳','康城']);
});
test('山手線保留環線，東京可沿兩個方向出發',()=>{
 const line=get('x9042'); assert.ok(line.loop); assert.equal(line.stops.length,30);
 assert.equal(routeSlice(line,{...newDraft(),from:0,to:line.stops.length-1,direction:-1})[1].name,'神田');
 assert.equal(line.stops[1].name,'有楽町');
});
test('常用兩地路線可用日中英站名查詢',()=>{
 assert.ok(routeSearch(get('x9042'),'Tokyo 澀谷'));
 assert.ok(routeSearch(get('hk-TWL'),'Tsuen Wan'));
 assert.ok(routeSearch(get('p1188'),'東海道 京都'));
});
test('所有日本路段有完整站點座標，並保留示範站的中英文對照',()=>{
 const jp=routes.filter(r=>r.region==='jp').flatMap(r=>r.stops);
 assert.equal(jp.length,9723);
 assert.ok(jp.every(s=>Number.isFinite(s.lat) && Number.isFinite(s.lng) && s.lat!>=24 && s.lat!<=46 && s.lng!>=122 && s.lng!<=149));
 assert.equal(get('x9042').stops[1].zh,'有樂町');
 assert.equal(get('x9042').stops[1].english,'Yurakucho');
 assert.ok(routes.filter(r=>r.region==='hk').every(r=>r.stops.every(s=>s.lat===undefined && s.lng===undefined)));
});
