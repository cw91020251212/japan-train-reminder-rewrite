import {test} from 'node:test';
import assert from 'node:assert/strict';
import {countdown, estimate, isDraft, isTrip, newDraft, nextClockTime, pendingOutcome, routeSearch, routeSlice, stateAt, stationChoices, timedLabel, type Draft, type RailRoute, type Trip} from '../src/core.ts';
const route: RailRoute = {id:'test',region:'jp',name:'Test Line',operator:'JR',stops:['東京','神田','秋葉原','上野'].map(name=>({name,aliases:name==='東京'?['Tokyo']:[]}))};
const d:Draft = {...newDraft(),routeId:route.id,from:0,to:3,minutes:'18',lead:2};
const now=Date.parse('2026-12-08T15:55:00Z');

test('日本時間跨日，不套用裝置時區',()=>{const t=nextClockTime('01:00',now,'jp'); assert.equal(t,Date.parse('2026-12-08T16:00:00Z'));assert.equal(timedLabel(t!,now,'jp'),'01:00');});
test('香港已過鐘點明確標翌日；拒絕非法時間',()=>{const t=nextClockTime('23:40',now,'hk');assert.equal(timedLabel(t!,now,'hk'),'翌日 23:40');assert.equal(nextClockTime('24:00',now,'hk'),null);});
test('提醒早過到站且防止設定在過去',()=>{assert.deepEqual(estimate(d,now),{arrival:now+18*60000,alertAt:now+16*60000});assert.ok('error' in estimate({...d,minutes:'2'},now));assert.ok('error' in estimate({...d,minutes:'1.5'},now));assert.ok('error' in estimate({...d,minutes:'7200'},now));});
test('方向倒轉、同名身分用站序、不可同一站',()=>{assert.deepEqual(routeSlice(route,{...d,from:3,to:1}).map(s=>s.name),['上野','秋葉原','神田']);assert.deepEqual(routeSlice(route,{...d,from:2,to:2}),[]);assert.deepEqual(stationChoices(route,2,1),[0,1,3]);});
test('環線按方向繞越首尾，不猜另一個路段',()=>{const loop={...route,loop:true}; assert.deepEqual(routeSlice(loop,{...d,from:0,to:3,direction:-1}).map(s=>s.name),['東京','上野']);assert.deepEqual(stationChoices(loop,0,-1),[3,2,1]);});
test('可用站名、別名和路線搜尋',()=>{assert.ok(routeSearch(route,'JR Tokyo')); assert.ok(routeSearch(route,'東京'));assert.ok(!routeSearch(route,'大阪'));});
test('復原前景倒數要區分過期與已提示，倒數不成負數',()=>{const t:Trip={id:'t',draft:d,startedAt:now,alertAt:now+1000,arrival:now+2000};assert.equal(stateAt(t,now),'waiting');assert.equal(stateAt(t,now+1000),'due');assert.equal(stateAt(t,now+46001),'late');assert.equal(stateAt({...t,result:'missed'},now),'missed');assert.equal(countdown(-1),'00:00');assert.equal(countdown(3601000),'1:00:01');});
test('可讀取有效的本機行程，拒絕無效或遺失欄位',()=>{assert.ok(isDraft(d));assert.ok(!isDraft({...d,region:'bad'}));assert.ok(isTrip({id:'a',draft:d,startedAt:0,arrival:120,alertAt:20}));assert.ok(!isTrip({id:'a',draft:d,startedAt:0,arrival:10,alertAt:20}));});
test('鎖屏或背景到期不冒稱送達，回到前景分辨補提示與過期',()=>{
 const t:Trip={id:'t',draft:d,startedAt:now,alertAt:now+1000,arrival:now+60000};
 assert.equal(pendingOutcome(t,now+500,true,now),undefined);
 assert.equal(pendingOutcome(t,now+1000,true,now),undefined);
 assert.equal(pendingOutcome(t,now+8000,false,now),'shown');
 assert.equal(pendingOutcome(t,now+17000,false,now),'missed');
 assert.equal(pendingOutcome(t,now+50000,false,0),'missed');
 assert.equal(pendingOutcome({...t,result:'shown'},now+50000,false,0),undefined);
});
