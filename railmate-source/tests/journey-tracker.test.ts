import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {newDraft,type RailRoute} from '../src/core.ts';
import {journeyDemo,journeyMap,journeyNetwork,type JourneyPlan} from '../src/journey.ts';
import {JourneyTracker} from '../src/journey-tracker.ts';
import {type NamedPoint} from '../src/location.ts';
import {stopTags} from '../src/route-strip.ts';

const routes:RailRoute[]=JSON.parse(readFileSync(new URL('../public/rail-data.json',import.meta.url),'utf8'));
const trip=journeyDemo(journeyNetwork(routes))!;
function simulate(plan=trip){
  const map=journeyMap(plan), tracker=new JourneyTracker(plan,map.offsets);
  let t=1_000;
  const at=(leg:number,n:number,accuracy=15,step=2_000)=>{
    t+=step;
    return tracker.accept({...plan.legs[leg].stops[n] as NamedPoint,accuracy,at:t},t);
  };
  return {map,tracker,at,now:()=>t};
}
test('轉車共用站不證明下一段，兩次可靠位置先自動更新，提示只出一次',()=>{
 const {tracker,at}=simulate();
 assert.equal(at(0,0).index,0);
 assert.equal(at(0,1).alert,'one');
 assert.equal(at(0,2).alert,'arrive');
 assert.equal(tracker.awaitingTransfer,true);
 at(1,0); assert.equal(tracker.leg,0); assert.equal(tracker.awaitingTransfer,true);
 assert.equal(at(1,1,300).signal,'weak'); assert.equal(tracker.leg,0);
 assert.equal(at(1,1).signal,'checking'); assert.equal(tracker.leg,0);
 assert.equal(at(1,1,15,0).signal,'checking'); assert.equal(tracker.leg,0);
 assert.equal(at(1,1,15,300).signal,'checking'); assert.equal(tracker.leg,0);
 assert.equal(at(1,1).alert,'one'); assert.equal(tracker.leg,1);
 assert.equal(at(1,2).alert,'arrive');
 assert.equal(at(1,2).alert,undefined);
 assert.deepEqual([...tracker.observed],[0,1,2,3,4]);
});
test('漏收轉車站讀數時可喺下一線恢復，唔補發虛假轉車通知',()=>{
 const {tracker,at}=simulate();
 at(0,0); at(0,1);
 assert.equal(at(1,2).signal,'checking');
 assert.equal(at(1,2).alert,'arrive');
 assert.equal(tracker.leg,1);
 assert.equal(tracker.missedTransfer?.name,'新橋');
 assert.deepEqual([...tracker.observed],[0,1,4]);
 assert.equal(stopTags(2,5,{...tracker.snapshot(),index:4,observed:tracker.observed}),'定位未確認');
});
test('舊讀數、暫停同訊號逾時不會累積作為轉車證據',()=>{
 const {tracker,at,now}=simulate();
 at(0,0);at(0,2);
 at(1,1);tracker.setSignal('paused');
 assert.equal(at(1,1).signal,'checking');
 assert.equal(tracker.stale(now()+23_000),true);
 assert.equal(tracker.snapshot().signal,'unavailable');
 const stale={...trip.legs[1].stops[1] as NamedPoint,accuracy:10,at:now()-1};
 assert.equal(tracker.accept(stale,now()).signal,'unavailable');
 assert.equal(at(1,1,15,24_000).signal,'checking');
 assert.equal(tracker.leg,0);
 assert.equal(at(1,1).signal,'confirmed');
});
function customPlan(sharedRival=false):JourneyPlan {
 const point=(name:string,lat:number,lng=135):NamedPoint=>({name,lat,lng});
 const first=[point('起點',34),point('轉車甲',34.01),point('舊線其他站',34.01,135.006)];
 const second=[point('轉車乙',34.0106),point('第二線中途',34.01,sharedRival?135.006:135.015),point('轉車丙',34.02,135.02)];
 const third=[point('轉車丁',34.02,sharedRival?135.024:135.0205),point('中途',34.025,135.035),point('終點',34.03,135.045)];
 const legs=[first,second,third].map((stops,n)=>{
  const line:RailRoute={id:`test${n}`,operator:'Test',region:'jp',name:`第${n+1}線`,stops};
  const selected=n===0?stops.slice(0,2):stops;
  return {line,stops:selected,draft:{...newDraft(),routeId:line.id,from:0,to:selected.length-1}};
 });
 const entry=(n:number,idx:number)=>({id:`${n}:${idx}`,stop:legs[n].stops[idx],lines:[legs[n].line],members:[`${n}:${idx}`]});
 return {legs,from:entry(0,0),to:entry(2,2),hops:5};
}
test('不同名轉乘連續兩次，行走到下一段上車站不會觸發切換',()=>{
 const {tracker,at,map}=simulate(customPlan());
 assert.deepEqual(map.offsets,[0,2,5]);
 at(0,0);assert.equal(at(0,1).alert,'arrive');
 at(1,0);at(1,0);assert.equal(tracker.leg,0);
 at(1,1);assert.equal(at(1,1).alert,'one');
 assert.equal(tracker.leg,1);assert.equal(at(1,2).alert,'arrive');
 at(2,0);at(2,0);assert.equal(tracker.leg,1);
 at(2,1);assert.equal(at(2,1).alert,'one');
 assert.equal(tracker.leg,2);assert.equal(at(2,2).alert,'arrive');
 assert.deepEqual([...tracker.observed],[0,1,3,4,6,7]);
});
test('下一線近舊線站時不自動切換，等可分辨位置',()=>{
 const {tracker,at}=simulate(customPlan(true));
 at(0,0);at(0,1);at(1,1);at(1,1);
 assert.equal(tracker.leg,0);
 assert.equal(at(1,2).signal,'checking');
 assert.equal(at(1,2).alert,'arrive');assert.equal(tracker.leg,1);
});

test('第一段冇收到定位，新的可靠讀數可以恢復全程終點提醒',()=>{
 const {tracker,at}=simulate();
 assert.equal(at(1,0).index,-1);
 assert.equal(tracker.leg,0);
 assert.equal(at(1,2).signal,'checking');
 assert.equal(at(1,2).alert,'arrive');
 assert.equal(tracker.leg,1);
 assert.equal(tracker.missedTransfer?.name,'新橋');
 assert.deepEqual([...tracker.observed],[4]);
});
