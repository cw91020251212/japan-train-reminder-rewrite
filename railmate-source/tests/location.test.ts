import {test} from 'node:test';
import assert from 'node:assert/strict';
import {StationTracker,meters,STALE_MS,stationText,secondaryText,type NamedPoint} from '../src/location.ts';
import {locationPoints} from '../src/location-session.ts';
import {newDraft,type RailRoute} from '../src/core.ts';

const [before,a,b,c,d,after] = ['Before','A','B','C','D','After'].map((name,i)=>({name,lat:35.6,lng:139.6+0.008*i}));
const route=[before,a,b,c,d,after], path=[a,b,c,d];
const start=1_700_000_000_000;
const tracker=()=>new StationTracker(path,route);
const fix=(s:NamedPoint, t:number, accuracy=14)=>({...s,at:start+t,accuracy});
const receive=(t:StationTracker,s:NamedPoint,seconds:number,accuracy=14)=>t.accept(fix(s,seconds*1000,accuracy),start+seconds*1000);

test('屏蔽不準確的定位，不會因時間推進而更改站點',()=>{
 const t=tracker();
 assert.equal(receive(t,a,1,451).signal,'weak');assert.equal(t.snapshot().index,-1);
 assert.equal(receive(t,a,3).signal,'confirmed');
 assert.ok(t.stale(start+2*STALE_MS));
 assert.equal(t.snapshot().signal,'unavailable');assert.equal(t.snapshot().index,0);
 assert.equal(receive(t,c,60).index,2);
});
test('需兩個相符的新位置才確認普通精度讀數',()=>{
 const t=tracker();
 assert.equal(receive(t,b,1,70).signal,'checking');
 assert.equal(receive(t,b,2,72).signal,'checking');
 const r=receive(t,b,3,70); assert.equal(r.signal,'confirmed');assert.equal(r.index,1);assert.equal(r.alert,'two');
});
test('中點附近不猜是哪一站，離所有站太遠不推進',()=>{
 const t=new StationTracker(path,route);receive(t,a,1);
 const midpoint={...b,lng:(b.lng+c.lng)/2};
 assert.equal(receive(t,{...midpoint,lat:midpoint.lat+.08},2).signal,'between');
 assert.equal(t.snapshot().index,0);
 const close={...b,lng:b.lng+.0015};
 const closeTracker=new StationTracker([b,close],[b,close]);
 assert.equal(receive(closeTracker,{...b,lng:(b.lng+close.lng)/2},3,35).signal,'ambiguous');
 assert.equal(closeTracker.snapshot().index,-1);
 assert.ok(meters(b,close)>100);
});
test('比較整個路線，選定範圍外和倒退的讀數不能更新進度',()=>{
 const t=tracker();
 assert.equal(receive(t,before,1).signal,'off-path');
 assert.equal(receive(t,c,2).alert,'one');
 assert.equal(receive(t,b,3).signal,'backwards');
 assert.equal(receive(t,after,4).signal,'off-path');
 assert.equal(t.snapshot().index,2);
 const reversed=new StationTracker([...path].reverse(),route);
 assert.equal(receive(reversed,c,1).index,1);assert.equal(receive(reversed,b,2).index,2);
});
test('每級提醒最多一次，沒有觀測到目的地就不補報到站',()=>{
 const t=tracker();
 assert.equal(receive(t,b,1).alert,'two');assert.equal(receive(t,b,2).alert,undefined);
 t.setSignal('paused');assert.equal(t.snapshot().index,1);
 assert.equal(receive(t,after,4).alert,undefined);
 assert.equal(receive(t,d,5).alert,'arrive');
 assert.equal(receive(t,d,6).alert,undefined);
});
test('過舊、重播、未來和無效座標都不觸發提醒或更新',()=>{
 const t=tracker();
 assert.equal(t.accept(fix(d,100),start+STALE_MS+1_000).index,-1);
 assert.equal(t.accept(fix(d,9_000),start+1_000).index,-1);
 assert.equal(t.accept(fix({...d,lat:NaN},7_000),start+7_000).index,-1);
 assert.equal(receive(t,a,10).index,0);
 assert.equal(t.accept(fix(d,10_000),start+11_000).index,0);
});
test('有中文名就先顯示中文，原名與英文可對照；無中文用已知英文字樣',()=>{
 const stop={name:'有楽町',english:'Yurakucho',zh:'有樂町'};
 assert.equal(stationText(stop),'有樂町');assert.equal(secondaryText(stop),'有楽町 · Yurakucho');
 assert.equal(stationText({name:'東京',english:'Tokyo'}),'東京');
 assert.equal(stationText({name:'たまプラーザ',english:'Tama Plaza'}),'Tama Plaza');
});
test('只有日本和完整有效路線座標可開始定位',()=>{
 const line:RailRoute={id:'x',region:'jp',operator:'Test',name:'Test',stops:route};
 assert.deepEqual(locationPoints(line,{...newDraft(),from:2,to:4})?.stops,[b,c,d]);
 assert.equal(locationPoints({...line,stops:[{name:'No coordinate'},...path]},{...newDraft(),from:1,to:3}),undefined);
 assert.equal(locationPoints({...line,region:'hk'},{...newDraft('hk'),from:2,to:4}),undefined);
});
