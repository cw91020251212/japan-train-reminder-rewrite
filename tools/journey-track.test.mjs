import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const context={window:{}};
vm.runInNewContext(await readFile(new URL('journey-track.js',root),'utf8'),context);
const trace=(leg,load)=>context.window.JTRJourneyTrack.trace(leg,load).then(r=>JSON.parse(JSON.stringify(r)));
const load=async path=>JSON.parse(await readFile(new URL(path,root),'utf8'));
const lines=await load('data/lines.json');
const stations=await load('data/stations.json');
function real(id,from,to){
 const line=lines.find(l=>l.id===id),a=line.stations.findIndex(s=>s.name===from),b=line.stations.findIndex(s=>s.name===to);
 const stops=line.stations.slice(Math.min(a,b),Math.max(a,b)+1).map(s=>({...s,id:stations.find(r=>r.pathId===id&&r.name===s.name)?.id}));
 if(a>b)stops.reverse();
 return {pathId:id,company:line.company,line:line.line,stops};
}
const distance=(a,b)=>Math.hypot((a[0]-b[0])*111195,(a[1]-b[1])*111195*Math.cos(a[0]*Math.PI/180));
const length=p=>p.coords.slice(1).reduce((n,c,i)=>n+distance(p.coords[i],c),0);
function assertGuides(r,leg){for(const p of r.pieces.filter(p=>p.kind==='guide')){assert.equal(p.dashArray,'6 6');if(p.reason!=='source-gap')assert.deepEqual(p.coords,[leg.stops[p.fromIndex],leg.stops[p.toIndex]].map(s=>[s.lat,s.lng]));else assert.ok(length(p)<=p.lengthMeters+.05);}}
for(const [id,a,b] of [['x9042','神田','秋葉原'],['x9021','秋葉原','広尾'],['x9028','湯島','霞ヶ関']]) {
 test(`real ${a}→${b}: clipped geographic track in ridden order`,async()=>{
  const leg=real(id,a,b),r=await trace(leg,load);
  assert.ok(r.pieces.some(p=>p.kind==='track'));
  assertGuides(r,leg);
  for(const p of r.pieces){assert.ok(p.toIndex===p.fromIndex+1);assert.ok(length(p)<distance([leg.stops[p.fromIndex].lat,leg.stops[p.fromIndex].lng],[leg.stops[p.toIndex].lat,leg.stops[p.toIndex].lng])*3+301);}
  if(id==='x9042'){assert.equal(r.complete,true);assert.equal(r.pieces.length,1);assert.ok(length(r.pieces[0])<1000);assert.equal(r.pieces[0].license,'ODbL-1.0');assert.match(r.pieces[0].attribution,/OpenStreetMap/);assert.ok(r.pieces[0].coords.length>5);}
  const reverse=await trace({...leg,stops:[...leg.stops].reverse()},load);
  assert.ok(reverse.pieces.some(p=>p.kind==='track'));assertGuides(reverse,{...leg,stops:[...leg.stops].reverse()});
 });
}
function fixture(coords,{confidence='verified',topologyVerified=true,company='test',line='test'}={}) {
 const entry={status:'matched',confidence:'verified',geometryId:'p',company:'test',line:'test'};
 const index={schemaVersion:1,routes:{p:entry},cells:{one:{path:'cells/lon69_lat35.geojson',bounds:[138,35,140,36]}}};
 const collection={features:[{id:'p',properties:{routeId:'p',company,line,confidence,topologyVerified},geometry:{type:'MultiLineString',coordinates:coords.map(c=>c.map(([lat,lng])=>[lng,lat]))}}]};
 return async p=>p.endsWith('index.json')?index:p.includes('cells/')?collection:null;
}
const stop=(lat,lng,name='s')=>({lat,lng,name});
const leg=stops=>({pathId:'p',company:'test',line:'test',stops});
test('loop wrap and reverse draw the short ridden arc, not ring remainder',async()=>{
 const coords=[[35.5,139.5],[35.5,139.51],[35.51,139.51],[35.51,139.5],[35.5,139.5]],loader=fixture([coords]);
 for(const stops of [[stop(35.501,139.5),stop(35.5,139.501)],[stop(35.5,139.501),stop(35.501,139.5)]]){
  const r=await trace(leg(stops),loader);assert.equal(r.complete,true);assert.equal(r.pieces.length,1);assert.ok(length(r.pieces[0])<250);
  assert.ok(distance(r.pieces[0].coords[0],[stops[0].lat,stops[0].lng])<.01);
 }
});
test('stop order can intentionally traverse a long loop without drawing unchosen remainder',async()=>{
 const coords=[[35.5,139.5],[35.5,139.51],[35.51,139.51],[35.51,139.5],[35.5,139.5]];
 const r=await trace(leg(coords.slice(0,4).map(p=>stop(...p))),fixture([coords]));assert.equal(r.complete,true);assert.equal(r.pieces.length,3);assert.ok(r.pieces.every(p=>p.kind==='track'));
});
test('branch junction is conservative and never paints a spur',async()=>{
 const l=leg([stop(35.5,139.5),stop(35.5,139.51)]),r=await trace(l,fixture([[[35.5,139.5],[35.5,139.505],[35.5,139.51]],[[35.5,139.505],[35.51,139.505]]]));
 assert.equal(r.pieces.length,1);assert.equal(r.pieces[0].kind,'guide');assertGuides(r,l);
});
test('unrealistic detour rejected',async()=>{
 const l=leg([stop(35.5,139.5),stop(35.5,139.501)]),r=await trace(l,fixture([[[35.5,139.5],[35.6,139.5],[35.6,139.501],[35.5,139.501]]]));assert.equal(r.pieces[0].kind,'guide');assertGuides(r,l);
});
test('a real 1cm gap is not bridged by solid geometry',async()=>{
 const l=leg([stop(35.5,139.5),stop(35.5,139.51)]),r=await trace(l,fixture([[[35.5,139.5],[35.5,139.505]],[[35.5,139.50500012],[35.5,139.51]]]));assert.ok(r.pieces.every(p=>p.kind==='guide'));
});
test('offline station fallback needs no geometry',async()=>{
 const l=leg([stop(35.5,139.5),stop(35.501,139.501),stop(35.502,139.502)]),r=await trace(l,async()=>{throw Error('offline');});assert.equal(r.complete,false);assert.equal(r.pieces.length,2);assert.ok(r.pieces.every(p=>p.kind==='guide'));assertGuides(r,l);
});
test('wrong line/company, uncertified feature, and far endpoints cannot authorize track',async()=>{
 for(const options of [{company:'wrong'},{line:'wrong'},{topologyVerified:false},{confidence:'candidate'}]){
  const r=await trace(leg([stop(35.5,139.5),stop(35.5,139.51)]),fixture([[[35.5,139.5],[35.5,139.51]]],options));assert.ok(r.pieces.every(p=>p.kind==='guide'));
 }
 const r=await trace(leg([stop(35.51,139.5),stop(35.51,139.51)]),fixture([[[35.5,139.5],[35.5,139.51]]]));assert.ok(r.pieces.every(p=>p.kind==='guide'));
});
test('malformed geometry and invalid stops are not joined across',async()=>{
 const l=leg([stop(35.5,139.5),{name:'missing'},stop(35.5,139.51)]),r=await trace(l,fixture([[[35.5,139.5],[35.5,139.51]]]));assert.equal(r.pieces.length,0);assert.equal(r.warnings.length,2);assert.equal(r.complete,false);
 const x=await trace(leg([stop(35.5,139.5),stop(35.5,139.51)]),fixture([[[35.5,139.5],[NaN,139.505],[35.5,139.51]]]));assert.equal(x.pieces[0].kind,'guide');
});
test('legacy manifest alone cannot authorize solid track',async()=>{
 const l=real('x9028','湯島','霞ヶ関'),r=await trace(l,async p=>p.includes('official-geometry-region')?null:load(p));assert.ok(r.pieces.every(p=>p.kind==='guide'));assertGuides(r,l);
});

test('nearly equal ring arcs are unverifiable without intermediate stops',async()=>{
 const coords=[[35.5,139.5],[35.5,139.51],[35.51,139.51],[35.51,139.5],[35.5,139.5]];
 const r=await trace(leg([stop(35.5,139.5),stop(35.51,139.51)]),fixture([coords]));assert.equal(r.pieces[0].kind,'guide');
});
test('partial certified coverage emits dashed gaps only, not a full-pair chord',async()=>{
 const l=real('x9021','秋葉原','小伝馬町'),r=await trace(l,load);
 assert.ok(r.pieces.some(p=>p.kind==='track'));assert.ok(r.pieces.some(p=>p.kind==='guide'));
 for(let i=1;i<r.pieces.length;i++)assert.ok(distance(r.pieces[i-1].coords.at(-1),r.pieces[i].coords[0])<.001);
 const exact=l.stops.map(s=>[s.lat,s.lng]);assert.ok(!r.pieces.some(p=>p.kind==='guide'&&JSON.stringify(p.coords)===JSON.stringify(exact)));
});
test('Chuo registry fails closed without exact licensed source metadata',async()=>{
 const l={pathId:'jre-chuo-rapid-weekday-tokyo-mitaka',company:'東日本旅客鉄道',line:'中央線快速（平日）',stops:[stop(35.5,139.5),stop(35.5,139.51)]};
 const f={properties:{routeId:l.pathId,company:l.company,line:l.line,confidence:'verified',topologyVerified:true,geometrySource:'MLIT N02-2025 RailroadSection',license:'CC-BY-4.0',sourceUrl:'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html'},geometry:{type:'LineString',coordinates:[[139.5,35.5],[139.51,35.5]]}};
 const loader=async p=>p==='data/chuo-service/chuo-tokyo-mitaka-n02.geojson'?{features:[f]}:null;
 assert.equal((await trace(l,loader)).complete,true);
 delete f.properties.sourceUrl;assert.ok((await trace(l,loader)).pieces.every(p=>p.kind==='guide'));
});
