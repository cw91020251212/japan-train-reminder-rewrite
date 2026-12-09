import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../journey-live-estimate.js',import.meta.url),'utf8'),T=1796788800000;
const f=(metres,ago=0,more={})=>({lat:35,lng:139,ts:T-ago*1000,accuracy:10,metres,...more});
const meta=(metres,idx)=>({lat:35,lng:139+metres/100000,leg:0,from:idx,to:idx+1,component:0,startMetres:idx*1500,endMetres:(idx+1)*1500,metres});
function build(duration=100){const window={JTRLiveTimetable:{duration:()=>duration}};vm.runInNewContext(source,{window});const matcher={progress:p=>p.invalid?null:{...meta(p.metres,Math.floor(p.metres/1500)),component:p.component??0,guide:p.guide},locate:p=>({kind:p.kind??'between'}),advance:(a,d)=>a.metres+d<=6000?{...a,metres:a.metres+d,lng:139+(a.metres+d)/100000}:null,next:a=>a.to>=4?null:meta(a.endMetres,a.to)};return window.JTRLiveEstimate.create({stops:[0,1,2,3,4]},matcher);}
const state=(status,...recent)=>({active:true,status,recent,fix:status==='fix'?recent.at(-1):null});
test('recent motion alone gives a measured-speed estimate, never changes original GPS',()=>{const history=[f(300,10),f(500)],s=Object.freeze(state('weak',...history));Object.freeze(s.recent);const r=build(null).estimate(s,T+5000);assert.equal(r.source,'speed');assert.equal(r.lng,139.006);assert.equal(s.recent[1].lng,139);});
test('stationary, reverse, no permission or no anchor never invents a moving train',()=>{for(const s of [state('weak'),state('weak',f(600,10),f(599)),state('error',f(650,10),f(500)),state('weak',f(300,12),f(301,7),f(300)),state('weak',f(1500,0,{kind:'near'})),state('weak',f(111,0,{invalid:true})),state('denied',f(500)),{...state('weak',f(500)),active:false}])assert.equal(build().estimate(s,T+6000),null);});
test('representative schedule needs already-between anchor; guide alone cannot borrow timetable',()=>{assert.equal(build().estimate(state('weak',f(400)),T+10000).source,'timetable');assert.equal(build(null).estimate(state('weak',f(400)),T+10000),null);assert.equal(build().estimate(state('weak',f(400,0,{guide:true})),T+10000),null);});
test('recent measurement dominates fresh signal; confidence transition stays monotone',()=>{const s=state('fix',f(450,10),f(650));assert.equal(build().estimate(s,T+11999),null);const e=build();let x=139;for(let t=12;t<=125;t++){const r=e.estimate(s,T+t*1000);assert.ok(r.lng>=x);x=r.lng;}assert.ok(x>139.015);});
test('no clock expiry: coast through multiple stations then hold at the current leg boundary',()=>{const s=state('stale',f(200,10),f(400));for(const d of [100,null]){const e=build(d);const a=e.estimate(s,T+190000),b=e.estimate(s,T+400000),end=e.estimate(s,T+3600000);assert.ok(a.from>=1);assert.ok(b.lng>a.lng);assert.equal(end.to,4);assert.ok(end.atLimit);assert.equal(end.lng,b.lng);}});
test('do not derive speed across route components',()=>assert.equal(build(null).estimate(state('weak',f(20,5,{component:2}),f(400)),T+5000),null));

test('a coarse 300m fix cannot seed a precise tunnel forecast',()=>assert.equal(build().estimate(state('weak',f(150,8),f(430,0,{accuracy:300})),T+12000),null));
