import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync, mkdtempSync, writeFileSync, rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('journey-live-feed.js', root), 'utf8');
const bundlePath = '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js';
const bundle = readFileSync(new URL(bundlePath, root), 'utf8');
const copy = x => JSON.parse(JSON.stringify(x));
function setup() {
  let now = 1000000;
  const ctx = vm.createContext({window:{}, Date:{now:()=>now}});
  vm.runInContext(source, ctx);
  return {ctx, feed:ctx.window.JTRLiveFeed, p:ctx.window.__JTRLiveFeedV1, time:n=>now=n, now:()=>now};
}
const position = (ts, overrides={}) => ({lat:35,lng:139,accuracy:20,ts,...overrides});
test('public contract, immutable copies, subscribe/unsubscribe and idempotent install', () => {
  const {ctx,feed,p,now}=setup();
  assert.deepEqual(copy(feed.get()),{active:false,key:'',status:'idle',fix:null,recent:[],lastKnown:null});
  const events=[];const {subscribe}=feed;const unsub=subscribe(s=>events.push(s));
  feed.subscribe(()=>{throw Error('observer');});
  const token=p.begin('exact->key');const input=position(now());p.fix(token,input,true);input.lat=0;
  assert.equal(feed.get().fix.lat,35);assert.ok(Object.isFrozen(feed.get()));
  assert.ok(Object.isFrozen(feed.get().recent));assert.ok(Object.isFrozen(feed.get().recent[0]));
  assert.ok(Object.isFrozen(feed.get().fix));assert.equal(events.length,3);
  unsub();p.stop(token);assert.equal(events.length,3);
  vm.runInContext(source,ctx);assert.equal(ctx.window.JTRLiveFeed,feed);
});
test('weak, stale and errors invalidate current fix but retain only bounded recent evidence', () => {
  const {feed,p,time,now}=setup();const token=p.begin('ride');
  for(let i=0;i<10;i++){time(1000000+i*1000);p.fix(token,position(now()),true);}
  assert.equal(feed.get().recent.length,8);
  p.fix(token,position(now()+1,{accuracy:600}),false);assert.equal(feed.get().status,'weak');
  assert.equal(feed.get().fix,null);assert.equal(feed.get().recent.length,8);
  p.error(token,2);assert.equal(feed.get().status,'error');assert.equal(feed.get().recent.length,8);
  time(now()+1000);p.fix(token,position(now()),true);
  time(now()+15000);assert.equal(feed.get().status,'fix');
  time(now()+1);assert.equal(feed.get().status,'stale');assert.equal(feed.get().fix,null);
  assert.equal(feed.get().recent.length,8);
  time(now()+3600000);assert.equal(feed.get().recent.length,8);assert.ok(feed.get().lastKnown);
  p.fix(token,position(now()),true);assert.equal(feed.get().recent.length,1);
});
test('session/key changes and denial cannot leak fixes or recent history; old tokens excluded', () => {
  const {feed,p,now}=setup();let old=p.begin('a');p.fix(old,position(now()),true);
  p.stop(old);assert.equal(feed.get().recent.length,0);
  const current=p.begin('a');p.fix(old,position(now()+1),true);assert.equal(feed.get().status,'waiting');
  p.fix(current,position(now()),true);p.select('b');assert.equal(feed.get().recent.length,0);
  p.error(current,1);assert.equal(feed.get().key,'b');assert.equal(feed.get().status,'idle');
  old=p.begin('b');p.fix(old,position(now()),true);p.error(old,1);
  assert.equal(feed.get().status,'denied');assert.equal(feed.get().active,false);
  assert.equal(feed.get().recent.length,0);p.stop(old);assert.equal(feed.get().status,'denied');
  p.fix(old,position(now()+1),true);assert.equal(feed.get().fix,null);
});
test('invalid/future/old/out-of-order/unaccepted positions do not become live or historical', () => {
  const {feed,p,now}=setup();const token=p.begin('ride');
  for (const pos of [position(now(),{lat:NaN}),position(now(),{lng:181}),position(now(),{accuracy:-1}),position(now()+1001)]) {
    p.fix(token,pos,true);assert.equal(feed.get().fix,null);assert.equal(feed.get().recent.length,0);
  }
  p.fix(token,position(now()-15001),true);assert.equal(feed.get().status,'stale');
  p.fix(token,position(now()),false);assert.equal(feed.get().status,'weak');
  p.fix(token,position(now()),true);p.fix(token,position(now()-1),true);
  p.fix(token,position(now(),{lat:35.5}),true);
  assert.equal(feed.get().status,'fix');assert.equal(feed.get().fix.ts,now());
  assert.notEqual(feed.get().fix.lat,35.5);assert.equal(feed.get().recent.length,1);
});
function between(s,a,b){return s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));}
function trackerHarness({itinerary=null,direct='direct:key'}={}) {
  const env=setup(), {ctx}=env;const watches=[],cleared=[];let ticks;
  Object.assign(ctx,{
    document:{visibilityState:'visible'},navigator:{geolocation:{
      watchPosition:(success,error,options)=>{watches.push({success,error,options});return watches.length;},
      clearWatch:id=>cleared.push(id)
    }},nv:itinerary,nK:{option:{key:direct}},
    tn:{current:0},n6:{current:null},te:{current:null},jtrLiveSessionV1:{current:null},
    jtrQuickPendingV1:{current:null},jtrSimpleProposalPendingV1:{current:null},
    tD:{current:null},tP:{current:9},tK:{current:'destination'},ta:{current:null},tl:{current:'idle'},
    eJ:()=>{},eX:()=>{},eq:()=>{},eO:()=>{},eI:()=>{},eN:()=>{},eC:()=>{},e$:()=>{},tq:()=>{},t0:()=>{},
  });
  ctx.window.setInterval=cb=>{ticks=cb;return 1;};ctx.window.clearInterval=()=>{};
  const geometry=between(bundle,'function f(','var j=t(2257)');
  const tracker=between(bundle,'function et(','function ei(');
  vm.runInContext(geometry+tracker+'function Y(e){return e.here??e.cleared??e.frontier}function ee(e){return e!=="hidden"}',ctx);
  ctx.tt={current:ctx.et()};
  ctx.tJ=result=>{ctx.tt.current=result.state;if(result.state.arrived)ctx.t_();};
  for(const [a,b] of [['function tU(','function t_('],['function t_(','function tJ('],['function tZ(','function tY('],['function tX(','function tQ('],['function tQ(','function t0(']])
    vm.runInContext(between(bundle,a,b),ctx);
  const line={stations:Array.from({length:10},(_,i)=>({lat:35,lng:139+i*.01,name:String(i)})),chainageM:Array.from({length:10},(_,i)=>i*912),radiusM:Array(10).fill(100),gapSeconds:Array(9).fill(180)};
  ctx.tD.current=line;
  function fix(index,accuracy=20){const p=line.stations[index];watches.at(-1).success({coords:{latitude:p.lat,longitude:p.lng,accuracy},timestamp:env.now()});}
  return {...env,watches,cleared,line,fix,tick:()=>ticks()};
}
test('actual watch uses one original watch/options, whole itinerary key; accepts first precise route fix and corroborates implausible relocation', () => {
  const h=trackerHarness({itinerary:{key:'whole:itinerary'}});h.ctx.tX(false);
  assert.equal(h.watches.length,1);assert.deepEqual(copy(h.watches[0].options),{enableHighAccuracy:true,maximumAge:5000,timeout:15000});
  assert.equal(h.feed.get().key,'whole:itinerary');h.fix(0,600);assert.equal(h.feed.get().status,'weak');
  h.time(h.now()+1000);h.fix(5);assert.equal(h.feed.get().status,'fix');assert.equal(h.feed.get().recent.length,1);
  h.time(h.now()+1000);h.fix(0);assert.equal(h.feed.get().status,'rechecking');assert.equal(h.feed.get().recent.length,0);
  h.time(h.now()+2000);h.fix(0);assert.equal(h.feed.get().status,'fix');assert.equal(h.feed.get().recent.length,1);
  h.time(h.now()+15000);h.fix(1);assert.equal(h.feed.get().recent.length,2);
  h.time(h.now()+15001);h.tick();assert.equal(h.feed.get().status,'stale');assert.equal(h.feed.get().fix,null);
});
test('actual stop/resume excludes old callbacks; recovered tracker anchors never count as feed fixes', () => {
  const h=trackerHarness();h.ctx.tX(false);h.fix(0);const old=h.watches[0];
  h.ctx.t_();assert.equal(h.feed.get().recent.length,0);assert.deepEqual(h.cleared,[1]);
  h.ctx.tX(true);assert.equal(h.watches.length,2);assert.equal(h.feed.get().status,'waiting');
  assert.equal(h.feed.get().recent.length,0);assert.equal(h.feed.get().fix,null);
  const pending={key:'test:active'};h.ctx.jtrQuickPendingV1.current=pending;h.ctx.jtrSimpleProposalPendingV1.current=pending;
  old.success({coords:{latitude:35,longitude:139,accuracy:20},timestamp:h.now()});old.error({code:1});
  assert.equal(h.feed.get().status,'waiting');h.time(h.now()+1000);h.fix(0);assert.equal(h.feed.get().status,'fix');
  h.watches[1].error({code:2});assert.equal(h.feed.get().status,'error');assert.equal(h.feed.get().fix,null);
  assert.equal(h.ctx.jtrQuickPendingV1.current,pending);assert.equal(h.ctx.jtrSimpleProposalPendingV1.current,pending);
  h.watches[1].error({code:1});assert.equal(h.feed.get().status,'denied');assert.equal(h.feed.get().recent.length,0);
  assert.equal(h.ctx.jtrQuickPendingV1.current,null);assert.equal(h.ctx.jtrSimpleProposalPendingV1.current,null);
  assert.equal(h.feed.get().active,false);assert.deepEqual(h.cleared,[1,2]);
});
test('actual direct start before React render uses passed option key; background callbacks not published', () => {
  const h=trackerHarness();h.ctx.tX(false,{line:h.line,destinationIndex:9,option:{key:'passed:option'}});
  assert.equal(h.feed.get().key,'passed:option');h.ctx.document.visibilityState='hidden';h.fix(0);
  assert.equal(h.feed.get().fix,null);assert.equal(h.feed.get().recent.length,0);
});
test('patch is idempotent, fails closed and leaves tracker and alert function byte-identical', () => {
  const cwd=new URL('../',import.meta.url).pathname;
  const base=execFileSync('git',['show',`68bd99b986a2813aa920df9a8310574c6e019a06:${bundlePath}`],{cwd,encoding:'utf8'});
  assert.equal(between(base,'function tJ(','function tZ('),between(bundle,'function tJ(','function tZ('));
  assert.equal(between(base,'function et(','function ei('),between(bundle,'function et(','function ei('));
  assert.equal(between(base,'function tZ(','function tY('),between(bundle,'function tZ(','function tY('));
  assert.equal((bundle.match(/navigator\.geolocation\.watchPosition/g)||[]).length,(base.match(/navigator\.geolocation\.watchPosition/g)||[]).length);
  assert.doesNotMatch(source,/navigator|localStorage|sessionStorage|fetch\(|setInterval\(|setTimeout\(/);
  const dir=mkdtempSync(join(tmpdir(),'jtr-feed-'));
  try{
    const path=join(dir,'bundle.js');writeFileSync(path,base);
    // Each release layers on the previous one. Rebuild the whole shipped host
    // without weakening either the earlier feed bridge or its idempotence check.
    const patches=['patch_live_location.py','patch_map_quick_access.py','patch_jp_map_bookmark.py','patch_simple_journey.py','patch_ticket_review.py','patch_ticket_fare.py','patch_ticket_action.py'];
    for(const patch of patches){
      execFileSync('python3',[`tools/${patch}`,path],{cwd});const once=readFileSync(path,'utf8');
      execFileSync('python3',[`tools/${patch}`,path],{cwd});assert.equal(readFileSync(path,'utf8'),once);
    }
    assert.equal(readFileSync(path,'utf8'),bundle);
    execFileSync('python3',['tools/patch_journey_map_payload.py',path],{cwd});
    writeFileSync(path,'invalid bundle');assert.throws(()=>execFileSync('python3',['tools/patch_live_location.py',path],{cwd,stdio:'pipe'}));
    assert.equal(readFileSync(path,'utf8'),'invalid bundle');
  }finally{rmSync(dir,{recursive:true,force:true});}
});

test('precise display path is independent of alerts and accepts first off-route/between-station native fix', () => {
  const {feed,p,now,time}=setup();const token=p.begin('ride');
  p.fix(token,position(now(),{lat:36,source:'gps'}),false,now(),true);
  assert.equal(feed.get().status,'fix');assert.equal(feed.get().fix.lat,36);
  assert.equal(feed.get().fix.source,'gps');assert.equal(feed.get().lastKnown.ts,now());
  time(now()+1000);p.fix(token,position(now(),{lat:36.0005,accuracy:65,source:'gps'}),false,now(),true);
  assert.equal(feed.get().status,'fix');assert.equal(feed.get().recent.length,2);
  time(now()+1000);p.fix(token,position(now(),{lat:36,accuracy:66,source:'gps'}),false,now(),true);
  assert.equal(feed.get().status,'weak');assert.equal(feed.get().recent.length,2);
});
test('hidden, synthetic, predicted and tracker-derived fixes cannot enter precise path or accepted path', () => {
  const {feed,p,now}=setup();const token=p.begin('ride');
  p.fix(token,position(now(),{source:'gps'}),true,now(),false);
  assert.equal(feed.get().fix,null);
  for(const overrides of [{source:'predicted'},{source:'tracker'},{source:'gps',predicted:true},{source:'gps',synthetic:true},{source:'gps',estimated:true}]) {
    p.fix(token,position(now(),overrides),true,now(),true);
    assert.equal(feed.get().fix,null);assert.equal(feed.get().lastKnown,null);
  }
  p.fix(token,position(now()),false,now(),true);assert.equal(feed.get().fix,null);
});
test('single impossible jump clears moving history; two-second consistent precise corroboration relocates without old velocity', () => {
  const {feed,p,now,time}=setup();const token=p.begin('ride');
  const native=(lat=35)=>position(now(),{lat,source:'gps'});
  p.fix(token,native(),false,now(),true);
  time(now()+1000);p.fix(token,native(35.0004),false,now(),true);
  const last=feed.get().lastKnown;
  time(now()+1000);p.fix(token,native(36),true,now(),true);
  assert.equal(feed.get().status,'rechecking');assert.equal(feed.get().fix,null);
  assert.equal(feed.get().recent.length,0);assert.equal(feed.get().lastKnown,last);
  p.error(token,2);assert.equal(feed.get().status,'rechecking');
  time(now()+1000);p.fix(token,native(36.0002),false,now(),true);
  assert.equal(feed.get().status,'rechecking');assert.equal(feed.get().recent.length,0);
  p.fix(token,native(36.0002),false,now(),true);assert.equal(feed.get().status,'rechecking');
  time(now()+1000);p.fix(token,native(36.0004),false,now(),true);
  assert.equal(feed.get().status,'fix');assert.equal(feed.get().recent.length,1);
  assert.equal(feed.get().lastKnown.lat,36.0004);
});
test('plausible long-outage reacquisition is immediate; isolated outlier can return immediately to plausible old path', () => {
  const {feed,p,now,time}=setup();const token=p.begin('ride');
  const fix=lat=>p.fix(token,position(now(),{lat,source:'gps'}),false,now(),true);
  fix(35);time(now()+1000);fix(35.0004);time(now()+1000);fix(36);
  assert.equal(feed.get().status,'rechecking');time(now()+1000);fix(35.0008);
  assert.equal(feed.get().status,'fix');assert.equal(feed.get().recent.length,1);
  time(now()+11*60000);fix(35.2);assert.equal(feed.get().status,'fix');assert.equal(feed.get().recent.length,2);
  time(now()+4*3600000);assert.equal(feed.get().status,'stale');assert.equal(feed.get().recent.length,2);
  assert.equal(feed.get().lastKnown.lat,35.2);p.stop(token);
  assert.equal(feed.get().lastKnown,null);assert.equal(feed.get().recent.length,0);
});
test('actual watcher publishes original precise coordinates even when alert tracker rejects off-route/between-station fix', () => {
  const h=trackerHarness();h.ctx.tX(false);h.fix(0);
  h.time(h.now()+20000);
  h.watches[0].success({coords:{latitude:35.005,longitude:139.005,accuracy:30},timestamp:h.now()});
  assert.equal(h.feed.get().status,'fix');assert.equal(h.feed.get().fix.lat,35.005);
  assert.equal(h.feed.get().fix.lng,139.005);assert.equal(h.feed.get().fix.ts,h.now());
  assert.notEqual(h.ctx.tt.current.lastFixAtMs,h.now());
  h.ctx.document.visibilityState='hidden';h.time(h.now()+1000);h.fix(1);
  assert.equal(h.feed.get().fix,null);assert.equal(h.feed.get().lastKnown.lat,35.005);
});
test('history uses latest accepted measurement window, lastKnown clears on every ride invalidation', () => {
  const {feed,p,now,time}=setup();let token=p.begin('ride');
  for(let i=0;i<3;i++){p.fix(token,position(now()),true);time(now()+6*60000);}
  assert.equal(feed.get().recent.length,3);time(now()+1);p.fix(token,position(now()),true);
  assert.equal(feed.get().recent.length,2);
  p.error(token,1);assert.equal(feed.get().lastKnown,null);
  token=p.begin('ride');p.fix(token,position(now()),true);p.select('new');assert.equal(feed.get().lastKnown,null);
  token=p.begin('new');p.fix(token,position(now()),true);p.begin('new');assert.equal(feed.get().lastKnown,null);
});

test('direct proposed and applied map payloads share the exact option key used by original watcher', () => {
  const h=trackerHarness();
  h.ctx.eI=new Map();h.ctx.e5=row=>({lat:row.lat,lng:row.lng});h.ctx.eu=()=> '#123456';
  vm.runInContext(between(bundle,'function jtrJourneyMapLegsV1(','function jtrOpenJourneyMapV1('),h.ctx);
  const rows=h.line.stations.map((station,i)=>({...station,id:`p:${i}`,pathId:'p',company:'rail',line:'line',lineIndex:i}));
  const option={key:'direct:exact/key',rows,baseLine:h.line};
  for(const proposed of [true,false]) {
    const journey=h.ctx.jtrDirectJourneyMapV1(option,rows,proposed);
    assert.equal(journey.key,option.key);assert.equal(journey.proposed,proposed);
  }
  h.ctx.eI=()=>{}; // Restore tracker setter after testing module-scope station map.
  h.ctx.tX(false,{line:h.line,destinationIndex:9,option});
  assert.equal(h.feed.get().key,option.key);
});
test('patch rejects malformed installed bridges without writing and safely migrates the previous callback', () => {
  const cwd=new URL('../',import.meta.url).pathname;const dir=mkdtempSync(join(tmpdir(),'jtr-feed-'));
  try {
    const path=join(dir,'bundle.js');
    for(const malformed of [bundle+'\n/* JTR_ORIGINAL_WATCH_BRIDGE_END_V1 */',bundle.replace('jtrPreviousGoodV1=tt.current.lastGood','jtrPreviousGoodV1=broken')]) {
      writeFileSync(path,malformed);
      assert.throws(()=>execFileSync('python3',['tools/patch_live_location.py',path],{cwd,stdio:'pipe'}));
      assert.equal(readFileSync(path,'utf8'),malformed);
    }
    const legacy=bundle.replace('ts:n.timestamp,source:"gps"','ts:n.timestamp').replace(',Date.now(),document.visibilityState==="visible")}',' )}').replace('jtrPreviousGoodV1 )}','jtrPreviousGoodV1)}');
    assert.notEqual(legacy,bundle);writeFileSync(path,legacy);
    execFileSync('python3',['tools/patch_live_location.py',path],{cwd,stdio:'pipe'});
    assert.equal(readFileSync(path,'utf8'),bundle);
  } finally {rmSync(dir,{recursive:true,force:true});}
});
