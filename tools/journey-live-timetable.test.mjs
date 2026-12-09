import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
const root=new URL('../',import.meta.url);
const read=p=>fs.readFileSync(new URL(p,root),'utf8');
const supplement=JSON.parse(read('data/chuo-service/supplement.json'));
const original=JSON.parse(read('data/chuo-service/jr-east-stopping-pattern-evidence.json'));
const script=read('journey-live-timetable.js');
const forbidden=()=>{throw new Error('Unexpected browser/network side effect');};
const window={};
const context=vm.createContext({window,fetch:forbidden,XMLHttpRequest:forbidden,document:new Proxy({},{get:forbidden}),navigator:new Proxy({},{get:forbidden}),setTimeout:forbidden,setInterval:forbidden});
vm.runInContext(script,context);
const api=window.JTRLiveTimetable;
const weekday=Date.parse('2026-12-09T10:00:00+09:00');
const holiday=Date.parse('2026-12-12T10:00:00+09:00');
function journey(pattern='weekday') {
  const line=supplement.lines.find(l=>l.servicePattern===(pattern==='holiday'?'saturday-sunday-japanese-holiday':pattern)) || supplement.lines.find(l=>l.id.includes(`-${pattern}-`));
  const stops=supplement.stations.filter(s=>s.pathId===line.id).map(s=>({...s,legIndex:0}));
  return {key:line.id,legs:[{pathId:line.id,company:line.company,line:line.line,stops:stops.map(s=>({...s}))}],stops,index:0};
}
const clone=v=>JSON.parse(JSON.stringify(v));
const seconds=t=>(Number(t.slice(0,2))*60+Number(t.slice(2)))*60;

test('network/DOM-free, frozen, idempotent public API',()=>{
  assert(api);assert(Object.isFrozen(api));
  assert.deepEqual(Object.keys(api),['duration','speed','evidence']);
  vm.runInContext(script,context);assert.equal(window.JTRLiveTimetable,api);
});
test('all 102 forward pairs match original official sample columns',()=>{
  let count=0;
  for(const pattern of ['weekday','holiday']) {
    const j=journey(pattern), now=pattern==='weekday'?weekday:holiday;
    const sample=original.patterns.find(s=>s.calendar===(pattern==='weekday'?'weekday':'saturday-sunday-japanese-holiday'));
    const values=sample.cells.filter(c=>c.value!=='レ');
    for(let from=0;from<j.stops.length;from++)for(let to=from+1;to<j.stops.length;to++) {
      const p={leg:0,from,to};
      assert.equal(api.duration(j,p,now),seconds(values[to].value)-seconds(values[from].value));
      const e=api.evidence(j,p,now);
      assert.equal(e.sourceUrl,sample.url);assert.equal(e.trainNumber,sample.trainNumber);
      assert.equal(e.fromId,j.stops[from].id);assert.equal(e.toId,j.stops[to].id);
      assert.equal(e.scheduleMonth,'2026-12');assert.equal(e.live,false);assert.equal(e.riderTrainIdentified,false);
      assert(Object.isFrozen(e));assert.equal(api.evidence(j,p,now),e,'pair provenance is cached');count++;
    }
  }
  assert.equal(count,102);
  assert.equal(api.duration(journey(),{leg:0,from:0,to:11},weekday),2160);
  assert.equal(api.duration(journey('holiday'),{leg:0,from:0,to:8},holiday),1800);
});
test('every forward ridden sub-trip maps local legs to logical stops',()=>{
  for(const pattern of ['weekday','holiday']) {
    const j=journey(pattern),now=pattern==='weekday'?weekday:holiday;
    for(let from=0;from<j.stops.length;from++)for(let to=from+1;to<j.stops.length;to++) {
      const sub=clone(j);sub.legs[0].stops=sub.legs[0].stops.slice(from,to+1);sub.stops=sub.stops.slice(from,to+1);
      assert.equal(api.duration(sub,{leg:0,from:0,to:to-from},now),api.duration(j,{leg:0,from,to},now));
    }
  }
});
test('custom logical subset keeps intervening published stops/dwell',()=>{
  const j=journey();j.stops=[j.stops[0],j.stops[5],j.stops[11]];
  assert.equal(api.duration(j,{leg:0,from:0,to:1},weekday),1140);
  assert.equal(api.duration(j,{leg:0,from:1,to:2},weekday),1020);
  j.legs[0].stops=j.stops.map(s=>({...s}));
  assert.equal(api.duration(j,{leg:0,from:0,to:2},weekday),2160);
});
test('speed requires caller distance; offsets and segmentLength are metres',()=>{
  const j=journey(),p={leg:0,from:0,to:1};
  assert.equal(api.speed(j,p,weekday),null);
  assert.equal(api.speed(j,{...p,segmentLength:1200},weekday),10);
  assert.equal(api.speed(j,{...p,startMetres:400,endMetres:1600},weekday),10);
  for(const segmentLength of [0,-1,NaN,Infinity,'1200'])assert.equal(api.speed(j,{...p,segmentLength},weekday),null);
  for(const offsets of [{startMetres:-1,endMetres:1200},{startMetres:10,endMetres:10},{startMetres:10,endMetres:9}])assert.equal(api.speed(j,{...p,...offsets},weekday),null);
});
test('Japan month/calendar boundaries and official Dec 30/31 holiday exception',()=>{
  const w=journey(),h=journey('holiday'),p={leg:0,from:0,to:1};
  for(const now of [Date.parse('2026-11-30T23:59:59+09:00'),Date.parse('2027-01-01T00:00:00+09:00'),NaN,Infinity,'2026-12-09']) {
    assert.equal(api.duration(w,p,now),null);assert.equal(api.duration(h,p,now),null);
  }
  assert.equal(api.duration(w,p,holiday),null);assert.equal(api.duration(h,p,weekday),null);
  assert.equal(api.duration(w,p,Date.parse('2026-11-30T15:00:00Z')),120,'JST Dec 1, not UTC Nov');
  for(const day of [30,31]) {
    const now=Date.parse(`2026-12-${day}T12:00:00+09:00`);
    assert.equal(api.duration(w,p,now),null);assert.equal(api.duration(h,p,now),120);
  }
});
test('reject reverse, malformed, unrelated source/pattern/identities and reordered stops',()=>{
  const p={leg:0,from:0,to:1};
  for(const mutate of [
    j=>j.legs[0].pathId='other-line',j=>j.legs[0].company='other-company',j=>j.legs[0].line='中央特快',
    j=>j.legs[0].sourceUrl='https://example.com',j=>j.legs[0].scheduleMonth='2027-01',j=>j.scheduleMonth='2026-11',
    j=>j.stops[0].source='https://example.com',j=>j.legs[0].servicePattern='holiday',
    j=>j.legs[0].direction='reverse',j=>j.legs[0].stops.reverse(),j=>j.stops.reverse(),
    j=>j.stops[0].id='same-name-other-platform',j=>j.stops[0].lineIndex=5,j=>j.stops[0].pathId='other-line',
    j=>j.legs[0].stops[5].id='unknown',j=>j.legs[0].stops[0].name='神田',
    j=>j.stops[1].legIndex=1,j=>j.legs[0].stops.splice(1,0,j.legs[0].stops[0])
  ]) {const j=journey();mutate(j);assert.equal(api.duration(j,p,weekday),null);}
  for(const bad of [{},null,{leg:0,from:0,to:0},{leg:0,from:1,to:0},{leg:0,from:-1,to:2},{leg:0,from:0,to:99},{leg:99,from:0,to:1},{leg:'0',from:0,to:1},{leg:0,from:0.1,to:1}])assert.equal(api.duration(journey(),bad,weekday),null);
  assert.equal(api.duration(null,p,weekday),null);
});
test('mixed journey supports only an identified supported leg, never cross-transfer or unsupported total',()=>{
  const j=journey(),unknown={id:'unknown',name:'Elsewhere',pathId:'other',company:'other',line:'other',legIndex:1};
  j.legs.push({pathId:'other',stops:[unknown]});j.stops.push(unknown);
  assert.equal(api.duration(j,{leg:0,from:0,to:11},weekday),2160);
  assert.equal(api.duration(j,{leg:0,from:0,to:12},weekday),null);
  assert.equal(api.duration(j,{leg:1,from:11,to:12},weekday),null);
  const endpoint=j.stops[11];j.stops[11]={...unknown,transfer:{from:endpoint,to:unknown}};
  assert.equal(api.duration(j,{leg:0,from:10,to:11},weekday),360,'merged transfer retains exact preceding platform');
  assert.equal(api.duration(j,{leg:0,from:10,to:12},weekday),null);
});
test('logical indices remain global when supported leg follows another leg',()=>{
  const j=journey();const other={id:'other',pathId:'other',legIndex:0};
  j.legs.unshift({pathId:'other',stops:[other]});j.stops=j.stops.map(s=>({...s,legIndex:1}));j.stops.unshift(other);
  assert.equal(api.duration(j,{leg:1,from:1,to:2},weekday),120);
  assert.equal(api.duration(j,{leg:1,from:0,to:2},weekday),null);
});
test('lookups do not mutate journey or progress',()=>{
  const j=journey(),p={leg:0,from:0,to:2,segmentLength:2400};
  const before=JSON.stringify([j,p]);api.duration(j,p,weekday);api.speed(j,p,weekday);api.evidence(j,p,weekday);
  assert.equal(JSON.stringify([j,p]),before);
});
