import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import type {RailRoute} from '../src/core.ts';
import {newCustomLeg} from '../src/custom-journey.ts';
import {journeyNetwork} from '../src/journey.ts';
import {applyMapBoarding,mapLegChoices,mapNetworkChoices,mapRouteChoices} from '../src/map-context.ts';

const routes:RailRoute[]=JSON.parse(readFileSync(new URL('../public/rail-data.json',import.meta.url),'utf8'));
const describe=(line:RailRoute)=>line.name;
const line=routes.find(r=>r.id==='x9042')!;

test('map catalogue covers every Japanese occurrence, no HK and no station-name merge',()=>{
  const choices=mapRouteChoices(routes,describe);
  assert.equal(choices.length,9723);
  assert.equal(new Set(choices.map(x=>x.id)).size,choices.length);
  const stations=choices.filter(x=>x.stop.name==='京橋');
  const tokyo=stations.find(x=>x.routeId==='x9022')!;
  assert.ok(tokyo);
  assert.ok(stations.some(x=>Math.abs(x.stop.lng!-tokyo.stop.lng!)>1));
  assert.ok(choices.every(x=>!x.routeId.startsWith('hk-')));
});

test('per-leg destination map excludes the selected boarding occurrence',()=>{
  const selection={...newCustomLeg(),routeId:line.id};
  assert.equal(mapLegChoices(line,selection,'to',describe).length,0);
  assert.equal(mapLegChoices(line,selection,'from',describe).length,30);
  const choices=mapLegChoices(line,{...selection,from:4,direction:-1},'to',describe);
  assert.equal(choices.length,29);
  assert.ok(choices.every(x=>x.routeId===line.id&&x.index!==4));
  assert.equal(mapLegChoices(line,{...selection,routeId:'wrong'},'from',describe).length,0);
});

test('automatic map uses planner station identity and excludes the opposite endpoint',()=>{
  const network=journeyNetwork(routes);
  const transfer=network.stations.find(x=>x.stop.name==='新橋'&&x.members.length>1)!;
  const choices=mapNetworkChoices(network.stations,transfer.id,describe);
  assert.equal(choices.length,212);
  assert.ok(choices.every(x=>x.id!==transfer.id&&network.station(x.id)?.id===x.id));
  assert.ok(!choices.some(x=>x.id.startsWith('p1188:')));
});

test('a confirmed map boarding updates the right route, not an old destination or draft',()=>{
  const selected={...newCustomLeg(),routeId:line.id,from:0,to:3,direction:-1 as const};
  const choices=mapRouteChoices(routes,describe);
  const next=applyMapBoarding(selected,choices.find(x=>x.id==='x9042:4')!);
  assert.deepEqual(next,{...selected,from:4});
  assert.equal(applyMapBoarding(selected,choices.find(x=>x.id==='x9042:3')!).to,-1);
  const changed=applyMapBoarding(selected,choices.find(x=>x.id==='x9022:9')!);
  assert.deepEqual(changed,{routeId:'x9022',from:9,to:-1,direction:1});
  assert.equal(selected.from,0);
});
