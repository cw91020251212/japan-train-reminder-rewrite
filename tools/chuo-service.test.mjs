import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {buildMapData, distanceMeters, routeStations} from '../route-map/map-data.js';
import {selectableCatalog,resolveSelection} from '../route-map/selection-identity.mjs';
const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const json=p=>JSON.parse(read(p));
const supplement=json('data/chuo-service/supplement.json');
const lines=json('data/lines.json'), rows=json('data/stations.json'), lite=json('data/lite-stations.json');
const lineIds=new Set(supplement.lines.map(l=>l.id));
const oldLines=lines.filter(l=>!lineIds.has(l.id)),oldRows=rows.filter(r=>!lineIds.has(r.pathId));
const sandbox={window:{},console,t:id=>id===1118?oldRows:id===7261?oldLines:id===2257?{lines:[],source:'',sourceUrl:''}:id===9248?{l:x=>x}:{}};
vm.createContext(sandbox);
vm.runInContext(read('chuo-service-supplement.js'),sandbox);
const api=sandbox.window.JTRChuoServiceSupplement;
assert.equal(api.mergeLines(api.mergeLines(oldLines)).length,lines.length);
assert.equal(api.mergeCatalog(api.mergeCatalog(oldRows)).length,rows.length);
// Execute the actual current compiled catalog initialization, geometry slicing,
// same-path leg builder and planner closure. No rewritten planner facsimile.
const host=read('_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js');
const start=host.indexOf('function f(e,n){'),end=host.indexOf('function eW(e){',start);
assert(start>=0&&end>start&&host.slice(start,end).includes('JTR_CHUO_CATALOG_V1'));
vm.runInContext(host.slice(start,end)+';globalThis.chuoCompiled={A,S,L,eT,eL};',sandbox);
const ps=host.indexOf('return function(e,n,t){let l=e.departureStation');
const pe=host.indexOf('}({...u,departureStation:',ps);
assert(ps>0&&pe>ps);
vm.runInContext('globalThis.chuoPlan=('+host.slice(ps+7,pe+1)+');',sandbox);
const compiled=sandbox.chuoCompiled;
const gs=host.indexOf('U=H?function(e,n){'),ge=host.indexOf('}(H,K.length>0?',gs);
assert(gs>0&&ge>gs);
vm.runInContext('globalThis.chuoStartGate=('+host.slice(gs+'U=H?'.length,ge+1)+');',sandbox);
const data=buildMapData(lines,rows),selectable=selectableCatalog(rows,lite);
const byId=new Map(rows.map(r=>[r.id,r]));
let pairs=0;
for(const line of supplement.lines){
  const route=data.routes.find(r=>r.id===line.id);assert(route);
  assert.equal(routeStations(data.points,route).length,line.stations.length);
  const rr=rows.filter(r=>r.pathId===line.id).sort((a,b)=>a.lineIndex-b.lineIndex);
  assert.equal(rr.length,line.stations.length);
  for(const row of rr){const prior=byId.get(row.classificationSourceId);assert(prior);for(const field of ['grade','reason','rideable'])assert.equal(row[field],prior[field]);}
  assert(line.vertices.length>100,'must have detailed source vertices');
  for(let i=0;i<rr.length;i++){
    const point=data.points.find(p=>p.ids.includes(rr[i].id));assert(point);
    const selected=resolveSelection(point,route,selectable);assert(selected);
    assert.equal(selected.id,rr[i].id);assert.equal(byId.get(selected.id).name,point.name);
    const bs=host.indexOf('function e2(e){'),be=host.indexOf('function e8(e){',bs);
    const validation={e1:selectable,A:id=>lines.find(l=>l.id===id),f:distanceMeters};vm.createContext(validation);vm.runInContext(host.slice(bs,be),validation);
    assert(validation.e3({origin:null,destination:selected}),'real compiled boundary must accept live map identity');
    for(let j=0;j<rr.length;j++){
      if(i===j)continue;
      const leg=compiled.eT(rr[i],rr[j],[line.id]);assert(leg,`${line.id}: ${i}→${j}`);
      const expected=line.stations.slice(Math.min(i,j),Math.max(i,j)+1).map(s=>s.name);if(j<i)expected.reverse();
      assert.deepEqual(Array.from(leg.rows,r=>r.name),expected);
      assert.deepEqual(Array.from(leg.line.stations,r=>r.name),expected);
      assert(leg.line.vertices.length>=2&&leg.line.chainageM.every((v,k,a)=>Number.isFinite(v)&&(!k||v>a[k-1])));
      const planned=sandbox.chuoPlan({departureStation:rr[i].name,arrivalStation:rr[j].name,trainName:null,ticketKind:'point-to-point'},rr[j].name,{originIds:[rr[i].id],destinationIds:[rr[j].id]});
      assert.equal(planned.reason,null);assert(planned.options.some(o=>o.origin.pathId===line.id&&o.destination.pathId===line.id));
      if(expected.length>=3){const option=planned.options.find(o=>o.origin.pathId===line.id&&o.destination.pathId===line.id);const gate=sandbox.chuoStartGate(option,{allStops:true});assert(gate&&gate.startMode!=='blocked');if(expected.length>=4){const selected=sandbox.chuoStartGate(option,{stopNames:[expected[0],expected[1],expected.at(-1)]});assert(selected&&selected.startMode!=='blocked');assert.equal(selected.stopProof,'user-confirmed');}}
      pairs++;
    }
  }
  const first=rr[0],last=rr.at(-1);assert.equal(first.name,'東京');assert.equal(last.name,'三鷹');
  assert(compiled.eT(first,last,[line.id]));
}
assert.deepEqual(supplement.lines[0].stations.map(s=>s.name),'東京 神田 御茶ノ水 四ツ谷 新宿 中野 高円寺 阿佐ヶ谷 荻窪 西荻窪 吉祥寺 三鷹'.split(' '));
assert.deepEqual(supplement.lines[1].stations.map(s=>s.name),'東京 神田 御茶ノ水 四ツ谷 新宿 中野 荻窪 吉祥寺 三鷹'.split(' '));
assert(!supplement.lines.some(l=>l.stations.some(s=>['水道橋','飯田橋','市ヶ谷','信濃町','千駄ヶ谷','代々木','大久保','東中野'].includes(s.name))));
const source=json('data/chuo-service/n02-railroadsection-source.geojson');
const sourceVertices=new Set(source.features.flatMap(f=>f.geometry.coordinates.map(v=>v.join(','))));
const asset=json('data/chuo-service/chuo-tokyo-mitaka-n02.geojson');
const edgeKey=(a,b)=>[a.join(','),b.join(',')].sort().join('|');
const sourceEdges=new Set(source.features.flatMap(f=>f.geometry.coordinates.slice(1).map((v,i)=>edgeKey(f.geometry.coordinates[i],v))));
for(const f of asset.features)for(let i=1;i<f.geometry.coordinates.length;i++)assert(sourceEdges.has(edgeKey(f.geometry.coordinates[i-1],f.geometry.coordinates[i])),'no fabricated chord between source vertices');
for(const f of asset.features){assert.equal(f.properties.license,'CC-BY-4.0');assert(f.geometry.coordinates.every(v=>sourceVertices.has(v.join(','))),'all corridor vertices must be original N02 vertices');}
vm.runInContext(read('journey-track.js'),sandbox);
const load=async p=>json(p);
for(const line of supplement.lines){
  const rr=rows.filter(r=>r.pathId===line.id).sort((a,b)=>a.lineIndex-b.lineIndex);
  const stops=line.stations.map((s,i)=>({...s,id:rr[i].id}));
  for(const ordered of [stops,stops.slice().reverse(),stops.slice(2,5)]){
    const result=await sandbox.window.JTRJourneyTrack.trace({pathId:line.id,company:line.company,line:line.line,stops:ordered},load);
    assert.equal(result.complete,true,JSON.stringify(result.warnings));
    assert(result.pieces.some(p=>p.kind==='track'));
    assert(!result.pieces.some(p=>p.kind==='guide'),JSON.stringify(result.warnings));
    console.log(line.id,ordered[0].name+'→'+ordered.at(-1).name,'complete:',result.complete,'pieces:',result.pieces.length);
  }
}
console.log(`Chuo service tests: ${pairs} ordered valid station pairs; live map identities, actual compiled direct planner, and complete licensed traces passed.`);
