import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {journeyNetwork,journeyDemo,journeyMap} from '../src/journey.ts';
import {routeStrip,stopProgress} from '../src/route-strip.ts';
import {locationPoints} from '../src/location-session.ts';
import type {RailRoute} from '../src/core.ts';

const routes: RailRoute[]=JSON.parse(readFileSync(new URL('../public/rail-data.json',import.meta.url),'utf8'));
const network=journeyNetwork(routes);
const station=(line:string,name:string)=>network.stations.find(s=>s.stop.name===name&&s.lines.some(r=>r.id===line))!;
test('東京示範：經確認嘅新橋轉車，保留中途站同終點，逆向亦可行',()=>{
 const route=journeyDemo(network)!;
 assert.deepEqual(route.legs.map(x=>x.line.id),['x9042','x9022']);
 assert.deepEqual(journeyMap(route).stops.map(s=>s.name),['田町','浜松町','新橋','銀座','京橋']);
 assert.deepEqual(journeyMap(route).offsets,[0,2]);
 assert.equal(journeyMap(route).transfers[2],'轉 銀座線');
 assert.equal(route.legs[0].draft.direction,-1);
 assert.equal(route.hops,4);
 const reverse=network.plan(route.to.id,route.from.id)!;
 assert.deepEqual(journeyMap(reverse).stops.map(s=>s.name),['京橋','銀座','新橋','浜松町','田町']);
 for(const leg of [...route.legs,...reverse.legs])assert.ok(locationPoints(leg.line,leg.draft));
});
test('直接路線、另一條線、轉車交匯選站同無效起終點',()=>{
 const kyobashi=station('x9022','京橋'), ginza=station('x9022','銀座'), tokyo=station('x9023','東京');
 assert.deepEqual(ginza.lines.map(r=>r.id),['x9022','x9023']);
 assert.equal(network.plan(kyobashi.id,ginza.id)?.legs.length,1);
 assert.deepEqual(network.plan(tokyo.id,kyobashi.id)?.legs.map(r=>r.line.id),['x9023','x9022']);
 assert.equal(network.plan(ginza.id,ginza.id),undefined);
 assert.equal(network.plan('bad',tokyo.id),undefined);
 assert.equal(network.stations.some(s=>s.lines.some(r=>r.region!=='jp')),false);
});
test('由換乘通道其中一邊出發時，不會為製造首段而折回起點',()=>{
 const from=station('x9023','国会議事堂前'),to=station('x9022','虎ノ門');
 const plan=network.plan(from.id,to.id)!;
 assert.ok(plan);
 assert.ok(plan.legs.every(leg=>locationPoints(leg.line,leg.draft)));
 assert.equal(journeyMap(plan).stops.filter(s=>s.name===from.stop.name).length,1);
});
test('兩個同名站如果冇核實轉乘，不會被自動接線',()=>{
 const r=journeyNetwork([
  {id:'x9042',region:'jp',name:'甲',operator:'甲',stops:[{name:'甲站'},{name:'同名站'}]},
  {id:'x9022',region:'jp',name:'乙',operator:'乙',stops:[{name:'同名站'},{name:'乙站'}]},
 ]);
 assert.equal(r.stations.filter(s=>s.stop.name==='同名站').length,2);
 assert.equal(r.plan('x9042:0','x9022:1'),undefined);
});
test('轉車標示與終點分開，未開始下段不可把下一段報成下一站',()=>{
 const trip=journeyDemo(network)!, map=journeyMap(trip);
 const html=routeStrip(map.stops,{index:2,signal:'confirmed'},s=>s.name,()=>'',{transfers:map.transfers,firstLine:'山手線',activeEnd:2});
 assert.match(html,/data-progress="here" data-transfer="true" aria-current="location"/);
 assert.doesNotMatch(html,/沿線下一站/);
 assert.match(html,/轉 銀座線/);
 assert.equal(stopProgress(2,{index:-1,signal:'waiting',pendingFrom:2}),'start');
});
