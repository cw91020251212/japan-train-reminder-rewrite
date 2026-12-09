import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const root=new URL('../',import.meta.url),context={window:{}};
vm.runInNewContext(await readFile(new URL('journey-live-match.js',root),'utf8'),context);
vm.runInNewContext(await readFile(new URL('journey-track.js',root),'utf8'),context);
const plain=x=>JSON.parse(JSON.stringify(x));
const create=(j,t)=>context.window.JTRLiveMatch.create(j,t);
const origin=[35.5,139.5],M=111195,c=Math.cos(origin[0]*Math.PI/180);
const ll=(x,y)=>[origin[0]+y/M,origin[1]+x/(M*c)];
const stop=(id,x,y,legIndex=0,extra={})=>({id,lat:ll(x,y)[0],lng:ll(x,y)[1],legIndex,...extra});
const fix=(x,y,accuracy=10)=>({lat:ll(x,y)[0],lng:ll(x,y)[1],accuracy,ts:123});
const piece=(fromIndex,toIndex,points,kind='track')=>({fromIndex,toIndex,kind,coords:points.map(p=>ll(...p))});
function fixture(stops,pieces){return create({stops,legs:[{stops}],index:0},[{pieces}]);}
const classify=(m,f,h)=>plain(m.locate(f,h));
test('curved track, not station chord, classifies with no raw-fix mutation',()=>{
 const m=fixture([stop('a',0,0),stop('b',1000,0)],[piece(0,1,[[0,0],[200,250],[500,300],[800,250],[1000,0]])]);
 const f=Object.freeze(fix(500,320));assert.deepEqual(classify(m,f),{kind:'between',from:0,to:1});
 assert.deepEqual(classify(m,fix(500,0)),{kind:'offroute'});
 assert.deepEqual(classify(m,fix(0,0)),{kind:'near',index:0});
 assert.equal(f.lat,ll(500,320)[0]);assert.deepEqual(classify(m,fix(500,1000)),{kind:'offroute'});
 assert.deepEqual(classify(m,fix(500,430)),{kind:'uncertain'});
});
test('reverse order indices remain logical ridden order',()=>{
 const m=fixture([stop('b',1000,0),stop('a',0,0)],[piece(0,1,[[1000,0],[500,300],[0,0]])]);
 assert.deepEqual(classify(m,fix(500,300)),{kind:'between',from:0,to:1});
 assert.deepEqual(classify(m,fix(0,0)),{kind:'near',index:1});
});
test('nearby unrelated station does not become a logical station',()=>{
 const m=fixture([stop('a',0,0),stop('b',1000,0)],[piece(0,1,[[0,0],[1000,0]])]);
 assert.deepEqual(classify(m,fix(500,30)),{kind:'between',from:0,to:1});
 assert.deepEqual(classify(m,fix(500,500)),{kind:'offroute'});
});
test('parallel ridden intervals are ambiguous; hints only break plausible ties',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0),stop('c',1000,40),stop('d',0,40)];
 const m=fixture(stops,[piece(0,1,[[0,0],[1000,0]]),piece(1,2,[[1000,0],[1000,40]]),piece(2,3,[[1000,40],[0,40]])]);
 assert.deepEqual(classify(m,fix(500,20)),{kind:'uncertain'});
 assert.deepEqual(classify(m,fix(500,20),{from:2,to:3}),{kind:'between',from:2,to:3});
 assert.deepEqual(classify(m,fix(500,500),{from:0,to:1}),{kind:'offroute'});
});
test('absent and malformed coverage never invent between; explicit short guides are labelled',()=>{
 for(const pieces of [[],[{...piece(0,1,[[0,0],[1000,0]]),coords:[[35.5,139.5],[NaN,139.51]]}]]){
  const m=fixture([stop('a',0,0),stop('b',1000,0)],pieces);
  assert.deepEqual(classify(m,fix(500,0)),{kind:'uncertain'});
  assert.deepEqual(classify(m,fix(0,0)),{kind:'near',index:0});
  assert.deepEqual(classify(m,fix(500,5000)),{kind:'offroute'});
 }
 const m=fixture([stop('a',0,0),stop('b',1000,0)],[piece(0,1,[[0,0],[400,0]]),piece(0,1,[[400,0],[600,0]],'guide'),piece(0,1,[[600,0],[1000,0]])]);
 assert.deepEqual(classify(m,fix(200,0)),{kind:'between',from:0,to:1});
 assert.deepEqual(classify(m,fix(500,0)),{kind:'between',from:0,to:1,guide:true});
});
test('a missing parallel interval remains uncertain even beside verified track',()=>{
 const m=fixture([stop('a',0,0),stop('b',1000,0),stop('c',1000,50),stop('d',0,50)],[piece(0,1,[[0,0],[1000,0]]),piece(1,2,[[1000,0],[1000,50]])]);
 assert.deepEqual(classify(m,fix(500,0)),{kind:'uncertain'});
});
test('distinct transfer platforms retain indices; foot section is not track',()=>{
 const stops=[stop('a',0,0,0),stop('b1',1000,0,0),stop('b2',1400,0,1),stop('c',2400,0,1)];
 const m=create({stops,legs:[{stops:stops.slice(0,2)},{stops:stops.slice(2)}]},[{pieces:[piece(0,1,[[0,0],[1000,0]])]},{pieces:[piece(0,1,[[1400,0],[2400,0]])]}]);
 assert.deepEqual(classify(m,fix(1200,0)),{kind:'uncertain'});
 assert.deepEqual(classify(m,fix(1000,0)),{kind:'near',index:1});
 assert.deepEqual(classify(m,fix(1400,0)),{kind:'near',index:2});
 assert.deepEqual(classify(m,fix(2100,0)),{kind:'between',from:2,to:3});
});
test('reunified transfer uses explicit incoming identity alias',()=>{
 const a=stop('a',0,0),incoming=stop('b1',1000,0),b=stop('b2',1000,0,1,{transfer:{from:{id:'b1'},to:{id:'b2'}}}),c=stop('c',2000,0,1);
 const m=create({stops:[a,b,c],legs:[{stops:[a,incoming]},{stops:[b,c]}]},[{pieces:[piece(0,1,[[0,0],[1000,0]])]},{pieces:[piece(0,1,[[1000,0],[2000,0]])]}]);
 assert.deepEqual(classify(m,fix(500,0)),{kind:'between',from:0,to:1});
 assert.deepEqual(classify(m,fix(1500,0)),{kind:'between',from:1,to:2});
 assert.deepEqual(classify(m,fix(1000,0)),{kind:'near',index:1});
});
test('ordered duplicate re-visit requires occurrence hint, not journey selection',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0),stop('a',0,0)];
 const m=create({stops,legs:[{stops}],index:2},[{pieces:[piece(0,1,[[0,0],[1000,0]]),piece(1,2,[[1000,0],[0,0]])]}]);
 assert.deepEqual(classify(m,fix(0,0)),{kind:'uncertain'});
 assert.deepEqual(classify(m,fix(0,0),{index:2}),{kind:'near',index:2});
 assert.deepEqual(classify(m,fix(500,0)),{kind:'uncertain'});
 assert.deepEqual(classify(m,fix(500,0),{from:1,to:2}),{kind:'between',from:1,to:2});
});
test('nonincident track crossing a near stop rejects a station guess',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0),stop('c',0,-1000),stop('d',0,1000)];
 const m=fixture(stops,[piece(0,1,[[0,0],[1000,0]]),piece(1,2,[[1000,0],[1000,-1000],[0,-1000]]),piece(2,3,[[0,-1000],[0,1000]])]);
 assert.deepEqual(classify(m,fix(0,0)),{kind:'uncertain'});
});
test('custom logical stop subset maps several raw pairs into one logical interval',()=>{
 const all=[stop('a',0,0),stop('b',500,100),stop('c',1000,0)];
 const m=create({stops:[all[0],all[2]],legs:[{stops:all}]},[{pieces:[piece(0,1,[[0,0],[500,100]]),piece(1,2,[[500,100],[1000,0]])]}]);
 assert.deepEqual(classify(m,fix(500,100)),{kind:'between',from:0,to:1});
});
test('invalid coordinates and unreasonable accuracy do not force matches',()=>{
 const m=fixture([stop('a',0,0),stop('b',1000,0)],[piece(0,1,[[0,0],[1000,0]])]);
 for(const accuracy of [10000,-50,NaN,Infinity,undefined])assert.deepEqual(classify(m,fix(500,500,accuracy)),{kind:'offroute'});
 for(const f of [null,{lat:NaN,lng:139},{lat:91,lng:139},{lat:35,lng:181}])assert.deepEqual(classify(m,f),{kind:'uncertain'});
});
test('snapshot caches geometry and does not depend on subsequent source mutations',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0)],p=piece(0,1,[[0,0],[1000,0]]),m=fixture(stops,[p]);
 stops[0].lat=0;p.coords.length=0;
 assert.deepEqual(classify(m,fix(500,0)),{kind:'between',from:0,to:1});
});
test('real Kanda–Akihabara raw trace works forward and reverse without network',async()=>{
 const load=async path=>JSON.parse(await readFile(new URL(path,root),'utf8'));
 const lines=await load('data/lines.json'),stations=await load('data/stations.json'),line=lines.find(l=>l.id==='x9042');
 const a=line.stations.findIndex(s=>s.name==='神田'),b=line.stations.findIndex(s=>s.name==='秋葉原');
 const source=line.stations.slice(Math.min(a,b),Math.max(a,b)+1).map(s=>({...s,id:stations.find(r=>r.pathId==='x9042'&&r.name===s.name)?.id,legIndex:0}));
 for(const stops of [source,[...source].reverse()]){
  const leg={pathId:line.id,company:line.company,line:line.line,stops},r=await context.window.JTRJourneyTrack.trace(leg,load),m=create({stops,legs:[leg]},[r]);
  const p=r.pieces.find(p=>p.kind==='track'),mid=p.coords[Math.floor(p.coords.length/2)];
  assert.deepEqual(classify(m,{lat:mid[0],lng:mid[1],accuracy:10}),{kind:'between',from:0,to:1});
 }
});
test('progress exposes measured curved distance and interval bounds; advance follows curve',()=>{
 const m=fixture([stop('a',0,0),stop('b',1000,0)],[piece(0,1,[[0,0],[500,300],[1000,0]])]);
 const a=plain(m.progress(fix(250,150))),b=plain(m.progress(fix(500,300)));
 assert.equal(a.leg,0);assert.equal(a.from,0);assert.equal(a.to,1);assert.equal(a.startMetres,0);
 assert.ok(a.endMetres>1160&&a.endMetres<1170);assert.ok(b.metres>a.metres);
 const predicted=plain(m.advance(a,b.metres-a.metres));
 assert.equal(predicted.kind,'between');assert.ok(Math.abs(predicted.lat-ll(500,300)[0])<1e-7);
 assert.ok(Math.abs(predicted.lng-ll(500,300)[1])<1e-7);
 assert.equal(m.advance(a,10000),null);assert.equal(m.advance(a,-1),null);
 assert.equal(m.progress(fix(500,1000)),null);
});
test('near progress uses outgoing interval at intermediate station and incoming at terminus',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0),stop('c',2000,0)];
 const m=fixture(stops,[piece(0,1,[[0,0],[1000,0]]),piece(1,2,[[1000,0],[2000,0]])]);
 const a=plain(m.progress(fix(0,0))),b=plain(m.progress(fix(1000,0))),c=plain(m.progress(fix(2000,0)));
 assert.equal(a.from,0);assert.equal(a.metres,0);assert.equal(b.from,1);assert.equal(b.to,2);
 assert.ok(Math.abs(b.metres-1000)<.01);assert.ok(Math.abs(b.startMetres-1000)<.01);
 assert.equal(c.from,1);assert.equal(c.to,2);assert.ok(Math.abs(c.metres-2000)<.01);
 const next=plain(m.advance(a,1500));assert.equal(next.from,1);assert.equal(next.to,2);
});
test('unmeasured gaps create distinct later components, and advance never crosses them',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0),stop('c',2000,0),stop('d',3000,0)];
 for(const middle of [[],[piece(1,2,[[1100,0],[2000,0]])]]){
  const m=fixture(stops,[piece(0,1,[[0,0],[1000,0]]),...middle,piece(2,3,[[2000,0],[3000,0]])]);
  const anchor=m.progress(fix(500,0));assert.ok(anchor);
  assert.equal(m.advance(anchor,1000),null);
  const later=m.progress(fix(2500,0));assert.ok(later);assert.notEqual(later.component,anchor.component);
  assert.ok(m.advance(later,100));
 }
});
test('advance does not cross a merged or distinct transfer and resets leg measure',()=>{
 for(const merged of [false,true]){
  const a=stop('a',0,0),incoming=stop('b1',1000,0),b=stop('b2',merged?1000:1400,0,1,merged?{transfer:{from:{id:'b1'},to:{id:'b2'}}}:{}),c=stop('c',2400,0,1);
  const m=create({stops:merged?[a,b,c]:[a,incoming,b,c],legs:[{stops:[a,incoming]},{stops:[b,c]}]},[{pieces:[piece(0,1,[[0,0],[1000,0]])]},{pieces:[piece(0,1,[[merged?1000:1400,0],[2400,0]])]}]);
  const anchor=m.progress(fix(500,0));assert.ok(anchor);assert.equal(m.advance(anchor,600),null);
  const outgoing=plain(m.progress(fix(2000,0)));assert.equal(outgoing.leg,1);assert.equal(outgoing.startMetres,0);
 }
});
test('ambiguous crossings and repeated geometry have no progress or blind advancement',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0),stop('a',0,0)];
 const m=fixture(stops,[piece(0,1,[[0,0],[1000,0]]),piece(1,2,[[1000,0],[0,0]])]);
 assert.equal(m.progress(fix(500,0)),null);
 const anchor=m.progress(fix(500,0),{from:0,to:1});assert.ok(anchor);assert.equal(m.advance(anchor,100),null);
});
test('unique explicit short guides support measured approximate progress and advancement',()=>{
 const m=fixture([stop('a',0,0),stop('b',1000,0)],[piece(0,1,[[0,0],[1000,0]],'guide')]);
 assert.deepEqual(classify(m,fix(500,35)),{kind:'between',from:0,to:1,guide:true});
 assert.deepEqual(classify(m,fix(500,100)),{kind:'uncertain'});
 const a=plain(m.progress(fix(200,20))),b=plain(m.progress(fix(400,20)));
 assert.equal(a.guide,true);assert.equal(a.component,b.component);assert.ok(b.metres>a.metres);
 const predicted=plain(m.advance(b,200));assert.equal(predicted.guide,true);assert.equal(predicted.kind,'between');
 assert.ok(Math.abs(predicted.lng-ll(600,0)[1])<1e-7);
 const long=fixture([stop('a',0,0),stop('b',5000,0)],[piece(0,1,[[0,0],[5000,0]],'guide')]);
 assert.deepEqual(classify(long,fix(2500,0)),{kind:'uncertain'});assert.equal(long.progress(fix(2500,0)),null);
});
test('crossing explicit guides remain ambiguous and cannot force outage advancement',()=>{
 const stops=[stop('a',-1000,0),stop('b',1000,0),stop('c',0,-1000),stop('d',0,1000)];
 const m=fixture(stops,[piece(0,1,[[-1000,0],[1000,0]],'guide'),piece(1,2,[[1000,0],[0,-1000]],'guide'),piece(2,3,[[0,-1000],[0,1000]],'guide')]);
 assert.deepEqual(classify(m,fix(0,0)),{kind:'uncertain'});assert.equal(m.progress(fix(0,0)),null);
 const anchor=m.progress(fix(-500,0));assert.ok(anchor);assert.equal(m.advance(anchor,500),null);
});
test('next traverses only adjacent intervals of same leg, component and confidence',()=>{
 const stops=[stop('a',0,0),stop('b',1000,0),stop('c',2000,0)];
 const m=fixture(stops,[piece(0,1,[[0,0],[1000,0]]),piece(1,2,[[1000,0],[2000,0]])]);
 const anchor=m.progress(fix(500,0)),n=plain(m.next(anchor));
 assert.equal(n.from,1);assert.equal(n.to,2);assert.equal(n.component,anchor.component);assert.equal(n.kind,'near');assert.equal(n.index,1);
 assert.equal(m.next(n),null);
 const mixed=fixture(stops,[piece(0,1,[[0,0],[1000,0]],'guide'),piece(1,2,[[1000,0],[2000,0]])]);
 const first=mixed.progress(fix(500,0)),second=mixed.progress(fix(1500,0));
 assert.notEqual(first.component,second.component);assert.equal(mixed.next(first),null);assert.equal(mixed.advance(first,600),null);
});
test('incoming transfer coordinates alias a reunited logical station without moving raw GPS',()=>{
 const a=stop('a',0,0),incoming=stop('b1',1000,0),b=stop('b2',1400,0,1,{transfer:{from:{id:'b1'},to:{id:'b2'}}}),c=stop('c',2400,0,1);
 const m=create({stops:[a,b,c],legs:[{stops:[a,incoming]},{stops:[b,c]}]},[{pieces:[piece(0,1,[[0,0],[1000,0]])]},{pieces:[piece(0,1,[[1400,0],[2400,0]])]}]);
 assert.deepEqual(classify(m,fix(1000,0)),{kind:'near',index:1});
 assert.deepEqual(classify(m,fix(1400,0)),{kind:'near',index:1});
 assert.equal(m.progress(fix(1000,0)).leg,0);assert.equal(m.progress(fix(1400,0)).leg,1);
 assert.equal(m.next(m.progress(fix(500,0))),null);
});
