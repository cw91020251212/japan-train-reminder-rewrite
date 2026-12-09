#!/usr/bin/env node
/** Local accuracy benchmark. SYNTHETIC rides, NOT GPS field observations.
 * Usage: node tools/journey-live-replay.mjs [--out /tmp/jtr-live/validation]
 * Optional: --ui-evidence /path/to/parent-public-ui-qa.json (copied verbatim;
 * this benchmark never performs or asserts public-UI reacquisition).
 * Truth is independent piecewise accelerated motion + unknown dwell/delays on
 * certified curved N02 source, not matcher.advance or estimator output.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const args=process.argv.slice(2), option=k=>{const i=args.indexOf(k);return i<0?null:args[i+1];};
const out=path.resolve(option('--out')||'/tmp/jtr-live/validation');
fs.mkdirSync(out,{recursive:true});
const json=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const modules=['journey-track.js','journey-live-match.js','journey-live-timetable.js','journey-live-estimate.js'];
const context=vm.createContext({window:{},console});
const fingerprints={};
for(const name of modules){const text=fs.readFileSync(path.join(root,name),'utf8');fingerprints[name]=hash(text);vm.runInContext(text,context,{filename:name});}
const W=context.window, lines=json('data/lines.json'), catalog=json('data/stations.json');
const timing=json('data/chuo-service/jr-east-stopping-pattern-evidence.json');
const corridor=json('data/chuo-service/chuo-tokyo-mitaka-n02.geojson');
const M=111195, radians=Math.PI/180;
const geoDistance=(a,b)=>Math.hypot((b.lng-a.lng)*Math.cos((a.lat+b.lat)*radians/2),b.lat-a.lat)*M;
const quantile=(a,p)=>{if(!a.length)return null;const b=[...a].sort((x,y)=>x-y),u=(b.length-1)*p,k=Math.floor(u);return b[k]+(b[Math.ceil(u)]-b[k])*(u-k);};
const round=x=>x==null?null:Math.round(x*10)/10;
function metric(values){return {n:values.length,medianM:round(quantile(values,.5)),p90M:round(quantile(values,.9)),maxM:round(Math.max(...values))};}
function geometry(trace,origin){
  const cosine=Math.cos(origin.lat*radians),xy=p=>[(p.lng-origin.lng)*M*cosine,(p.lat-origin.lat)*M];
  const edges=[],intervals=[];let total=0,discontinuity=0,previous=null;
  for(let i=0;i<trace.pieces.length;i++){
    const piece=trace.pieces[i];assert.equal(piece.kind,'track','Synthetic truth may not use uncertified guides');
    const start=total;const points=piece.coords.map(([lat,lng])=>({lat,lng}));
    if(previous)discontinuity=Math.max(discontinuity,geoDistance(previous,points[0]));
    for(let j=1;j<points.length;j++){
      const a=points[j-1],b=points[j],A=xy(a),B=xy(b),length=Math.hypot(B[0]-A[0],B[1]-A[1]);
      if(length>0){edges.push({a,b,A,B,length,start:total,from:piece.fromIndex,to:piece.toIndex});total+=length;}
    }
    intervals.push({from:piece.fromIndex,to:piece.toIndex,start,end:total,points});previous=points.at(-1);
  }
  assert.ok(discontinuity<.05,'Source pieces must connect without invented bridge');
  function point(s){s=Math.max(0,Math.min(total,s));const e=edges.find(e=>s<=e.start+e.length)||edges.at(-1),u=(s-e.start)/e.length;return {lat:e.a.lat+(e.b.lat-e.a.lat)*u,lng:e.a.lng+(e.b.lng-e.a.lng)*u};}
  function project(p){const P=xy(p);let best=null;for(const e of edges){const dx=e.B[0]-e.A[0],dy=e.B[1]-e.A[1],u=Math.max(0,Math.min(1,((P[0]-e.A[0])*dx+(P[1]-e.A[1])*dy)/(e.length**2))),d=Math.hypot(P[0]-e.A[0]-u*dx,P[1]-e.A[1]-u*dy);if(!best||d<best.residual)best={s:e.start+u*e.length,residual:d,from:e.from,to:e.to};}return best;}
  function interval(s){return intervals.find(i=>s<i.end-.01)||intervals.at(-1);}
  function chordDeviation(i){const A=xy(i.points[0]),B=xy(i.points.at(-1)),dx=B[0]-A[0],dy=B[1]-A[1];return Math.max(...i.points.map(p=>{const P=xy(p),u=Math.max(0,Math.min(1,((P[0]-A[0])*dx+(P[1]-A[1])*dy)/(dx*dx+dy*dy)));return Math.hypot(P[0]-A[0]-u*dx,P[1]-A[1]-u*dy);}));}
  return {edges,intervals,total,point,project,interval,discontinuity,chordDeviation};
}
// Integral of trapezoidal speed: acceleration/deceleration occupy 16/21%
// of RUNNING time. This differs from the production constant-speed model.
function motion(u){const a=.16,b=.21,normal=1-(a+b)/2;u=Math.max(0,Math.min(1,u));if(u<a)return u*u/(2*a*normal);if(u<=1-b)return (u-a/2)/normal;const v=1-u;return 1-v*v/(2*b*normal);}
function simulation(g,seconds,profile){
  let time=0;const phases=[];
  g.intervals.forEach((interval,i)=>{
    const dwell=24+((i*17+profile.seed*11)%23)+(profile.kind==='long-delay'&&i===5?75:0);
    const variation=1+.09*Math.sin((i+1)*1.71+profile.seed)+.035*Math.cos(i*.63+profile.seed);
    const running=Math.max(50,(seconds[i]-dwell)*variation);
    const hold=profile.kind==='long-delay'&&i===4?240:0;
    const holdAt=running*.65;
    const phase={...interval,departure:time,running,dwell,hold,holdAt,arrival:time+running+hold};
    phase.nextDeparture=phase.arrival+dwell;phases.push(phase);time=phase.nextDeparture;
  });
  function truth(t){
    if(t<=0)return {s:0,interval:0,phase:'initial'};
    for(const p of phases){if(t<p.arrival){const raw=t-p.departure;const elapsed=p.hold&&raw>p.holdAt?Math.max(p.holdAt,raw-p.hold):raw;return {s:p.start+(p.end-p.start)*motion(elapsed/p.running),interval:p.from,phase:p.hold&&raw>=p.holdAt&&raw<p.holdAt+p.hold?'unexpected-hold':'moving'};}
      if(t<p.nextDeparture)return {s:p.end,interval:Math.min(p.to,phases.length-1),phase:'station-dwell'};}
    return {s:g.total,interval:phases.length-1,phase:'terminal'};
  }
  return {phases,truth,totalSeconds:time};
}
function summarize(rows){
  const estimated=rows.filter(r=>r.estimate!==null),success=estimated.filter(r=>r.estimate.errorM<r.baseline.errorM).length;
  const effective=rows.map(r=>r.estimate||r.baseline);
  return {samples:rows.length,estimates:estimated.length,abstentions:rows.length-estimated.length,coveragePct:round(100*estimated.length/rows.length),baseline:metric(rows.map(r=>r.baseline.errorM)),estimateWhenAvailable:metric(estimated.map(r=>r.estimate.errorM)),pairedBaselineWhenEstimated:metric(estimated.map(r=>r.baseline.errorM)),effectiveEstimateOrUnmodifiedHold:metric(effective.map(r=>r.errorM)),alongRoute:{baseline:metric(rows.map(r=>r.baseline.alongErrorM)),estimateWhenAvailable:metric(estimated.map(r=>r.estimate.alongErrorM))},improvementRateWhenEstimatedPct:round(100*success/estimated.length),correctIntervalWhenEstimatedPct:round(100*estimated.filter(r=>r.estimate.intervalError===0).length/estimated.length),withinOneIntervalWhenEstimatedPct:round(100*estimated.filter(r=>r.estimate.intervalError<=1).length/estimated.length),baselineCorrectIntervalPct:round(100*rows.filter(r=>r.baseline.intervalError===0).length/rows.length),baselineWithinOneIntervalPct:round(100*rows.filter(r=>r.baseline.intervalError<=1).length/rows.length)};
}
const profiles=[{id:'weekday-variable-running-and-dwell',pattern:'weekday',seed:13,kind:'typical'},{id:'holiday-variable-running-and-dwell',pattern:'holiday',seed:29,kind:'typical'},{id:'weekday-unannounced-240s-hold-plus-75s-extra-dwell',pattern:'weekday',seed:47,kind:'long-delay'}];
const rows=[],routes={},profileResults=[];
for(const profile of profiles){
  const id=`jre-chuo-rapid-${profile.pattern}-tokyo-mitaka`,line=lines.find(l=>l.id===id);assert.ok(line);
  const stops=line.stations.map((s,i)=>({...catalog.find(c=>c.id===`${id}:stop:${String(i).padStart(2,'0')}`),...s,legIndex:0}));
  const leg={pathId:id,company:line.company,line:line.line,direction:'forward',stops};
  const journey={stops,legs:[leg],scheduleMonth:'2026-12'};
  const trace=await W.JTRJourneyTrack.trace(leg,async p=>json(p));assert.equal(trace.complete,true);
  const g=geometry(trace,stops[0]),matcher=W.JTRLiveMatch.create(journey,[trace]);
  const estimator=W.JTRLiveEstimate.create(journey,matcher);
  const evidence=timing.patterns.find(p=>profile.pattern==='weekday'?p.calendar==='weekday':p.calendar==='saturday-sunday-japanese-holiday');
  const published=evidence.cells.filter(c=>/^\d{4}$/.test(c.value));assert.equal(published.length,stops.length);
  assert.deepEqual(published.map(c=>c.catalogName),stops.map(s=>s.name));
  const stamp=c=>(Number(c.value.slice(0,2))*60+Number(c.value.slice(2)))*60;
  const durations=published.slice(1).map((c,i)=>stamp(c)-stamp(published[i]));
  const epoch=Date.parse(profile.pattern==='weekday'?'2026-12-09T10:00:00+09:00':'2026-12-12T10:07:00+09:00');
  durations.forEach((s,i)=>assert.equal(W.JTRLiveTimetable.duration(journey,{leg:0,from:i,to:i+1},epoch),s,'Saved official evidence must agree with production lookup'));
  const sim=simulation(g,durations,profile),anchors=[];
  sim.phases.forEach(p=>{
    for(const fraction of [.25,.5,.6,.75,.9]){let time=p.departure+p.running*fraction;if(p.hold&&p.running*fraction>p.holdAt)time+=p.hold;if(time>=63)anchors.push({time,interval:p.from,fraction,phase:'moving'});}
    const time=p.arrival+p.dwell*.6;if(time>=63)anchors.push({time,interval:p.to,fraction:null,phase:'station-dwell'});
  });
  if(profile.kind==='long-delay'){const p=sim.phases[4];anchors.push({time:p.departure+p.holdAt-5,interval:4,fraction:null,phase:'five-seconds-before-unknown-stop'});}
  const profileRows=[];let anchorId=0,matchResiduals=[],noise=[];
  for(const anchor of anchors){
    const recent=Array.from({length:8},(_,n)=>{
      const t=anchor.time-(7-n)*9,truth=sim.truth(t),p=g.point(truth.s),angle=(anchorId*17+n*37+profile.seed)*1.19;
      const east=10*Math.sin(angle),north=10*Math.cos(angle*1.37);
      const fix=Object.freeze({lat:p.lat+north/M,lng:p.lng+east/(M*Math.cos(p.lat*radians)),accuracy:15,ts:epoch+t*1000,source:'gps'});
      noise.push(geoDistance(p,fix));return fix;
    });
    Object.freeze(recent);
    const last=recent.at(-1),baselineProjection=g.project(last),baselinePoint=g.point(baselineProjection.s);
    const state=Object.freeze({active:true,key:id,status:'stale',fix:null,lastKnown:last,recent});
    const before=JSON.stringify(state);
    const anchorMatch=matcher.locate(last),anchorProgress=matcher.progress(last);
    for(let gap=5;gap<=300;gap+=5){
      // Entire gap is withheld. No truth, delay, dwell or future fixes are supplied.
      const now=last.ts+gap*1000,result=estimator.estimate(state,now),truth=sim.truth(anchor.time+gap),truthPoint=g.point(truth.s);
      const score=(point,s)=>({errorM:geoDistance(point,truthPoint),alongErrorM:Math.abs(s-truth.s),intervalError:Math.abs(g.interval(s).from-truth.interval),s,lat:point.lat,lng:point.lng});
      let estimate=null;
      if(result){const projection=g.project(result);matchResiduals.push(projection.residual);estimate={...score(result,projection.s),source:result.source,from:result.from,to:result.to,long:!!result.long,sourceResidualM:projection.residual};assert.ok(projection.residual<.05,'Estimated coordinate must stay on real source path');}
      const row={profile:profile.id,anchor:anchorId,anchorTimeS:anchor.time,anchorStationInterval:anchor.interval,anchorFraction:anchor.fraction,anchorPhase:anchor.phase,anchorClassification:anchorMatch.kind,anchorProgressAvailable:!!anchorProgress,gapS:gap,truth:{...truth,...truthPoint},baseline:score(baselinePoint,baselineProjection.s),estimate};
      rows.push(row);profileRows.push(row);
    }
    assert.equal(JSON.stringify(state),before,'Estimator must not modify supplied native-like history');anchorId++;
  }
  routes[id]={pathId:id,complete:trace.complete,pieces:trace.pieces.length,edgeCount:g.edges.length,lengthM:round(g.total),maxPieceEndpointGapM:g.discontinuity,maxIntervalCurveDeviationFromEndpointChordM:round(Math.max(...g.intervals.map(g.chordDeviation))),estimatedPositionMaxSourceResidualM:Math.max(...matchResiduals),noiseRadialMedianM:round(quantile(noise,.5)),noiseRadialP90M:round(quantile(noise,.9)),geometrySource:'MLIT N02-2025 RailroadSection',license:'CC-BY-4.0',sourceUrl:'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html'};
  profileResults.push({id:profile.id,synthetic:true,seed:profile.seed,anchors:anchorId,runSeconds:round(sim.totalSeconds),publishedTrainNumber:evidence.trainNumber,officialTimetableUrl:evidence.url,unknownToEstimator:{runningTimeVariation:'1 + .09*sin((i+1)*1.71+seed) + .035*cos(i*.63+seed)',dwellSeconds:'24 + ((i*17+seed*11) % 23)',motion:'integrated trapezoidal speed, acceleration 16%, deceleration 21% of running time',additionalDelay:profile.kind==='long-delay'?'240s mid-interval stop at 65% of running time, interval 4; extra 75s dwell after interval 5':'none'},aggregate:summarize(profileRows),horizons:[30,90,180,300].map(gapS=>({gapS,...summarize(profileRows.filter(r=>r.gapS===gapS))})),worstFailures:profileRows.filter(r=>r.estimate).sort((a,b)=>(b.estimate.errorM-b.baseline.errorM)-(a.estimate.errorM-a.baseline.errorM)).slice(0,5)});
}
const current={};for(const name of modules)current[name]=hash(fs.readFileSync(path.join(root,name),'utf8'));
const changedDuringRun=modules.filter(name=>current[name]!==fingerprints[name]);
const typicalRows=rows.filter(r=>!r.profile.includes('unannounced'));
const summary={schemaVersion:1,generatedAt:new Date().toISOString(),classification:'DETERMINISTIC HELD-OUT SYNTHETIC SIMULATION; NOT ACTUAL GPS FIELD OBSERVATIONS',sourceScope:'Actual certified curved Tokyo-to-Mitaka N02 corridor and recorded published JR East December 2026 sample departure columns. No new web-source verification in this benchmark.',productionModuleSha256:fingerprints,moduleChangesDuringRun:changedDuringRun,method:{history:'8 native-like synthetic fixes, 9 seconds apart; deterministic approximately 10m noise, reported accuracy 15m',state:'active:true, status:stale, fix:null, recent and lastKnown only',truth:'Independent curve interpolation and trapezoidal motion; variation, station dwell and unannounced delays withheld from estimator',baseline:'Fair hold at independently projected last observed distance along certified geography. No speed, future information, or baseline tuning.',samples:'Each anchor evaluated every 5s during one withheld 300s gap. Horizon summaries at 30/90/180/300s. Samples overlap and are correlated, not independent field rides.',errors:'Local geographic horizontal metres (latitude-adjusted equirectangular distance), plus route-distance error; interpolated quantiles (n-1)*p',intervalMetric:'Correct interval uses independent geometry projected from distance, including outgoing interval during dwell; within-one means absolute interval-index difference <=1, not surveyed platform proximity.',abstentions:'Reported explicitly. Effective metric uses original baseline for null estimates; paired baseline uses precisely the same estimated subset.'},geometry:routes,typicalAggregate:summarize(typicalRows),allAggregate:summarize(rows),profiles:profileResults,publicUiReacquisition:{status:option('--ui-evidence')?'parent-evidence-attached-unvalidated':'pending-parent-public-ui-QA',performedByThisBenchmark:false,evidence:option('--ui-evidence')?JSON.parse(fs.readFileSync(option('--ui-evidence'),'utf8')):null},limitations:['All ride observations and held-out truth are synthetic; no field train identity, live timetable or measured tunnel GPS is available.','Truth and estimator share a recorded timetable scale and certified spatial corridor; motion law and unknown delay profiles are independent, but this is not a calibration-free population accuracy estimate.','N02 corridor is not an individual railway-track/platform survey; source-coordinate uncertainty is not included in synthetic positioning errors.','Representative published departure-to-departure times include dwell/regulating waits; unknown actual stops and delays can make extrapolation worse than holding the last fix.','Benchmark tests production estimator and matching directly, not feed acceptance, alerts, visual animation, OS background behavior or public UI reacquisition.']};
fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2)+'\n');
fs.writeFileSync(path.join(out,'samples.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n');
fs.writeFileSync(path.join(out,'source-provenance.json'),JSON.stringify({moduleSha256:fingerprints,dataSha256:Object.fromEntries(['data/lines.json','data/stations.json','data/chuo-service/chuo-tokyo-mitaka-n02.geojson','data/chuo-service/jr-east-stopping-pattern-evidence.json'].map(p=>[p,hash(fs.readFileSync(path.join(root,p)))])),certifiedGeometryProperties:corridor.features.map(f=>f.properties),recordedTimetableEvidence:timing},null,2)+'\n');
console.log(JSON.stringify({summaryFile:path.join(out,'summary.json'),samplesFile:path.join(out,'samples.jsonl'),moduleChangesDuringRun:changedDuringRun,typicalAggregate:summary.typicalAggregate,profiles:profileResults.map(p=>({id:p.id,anchors:p.anchors,horizons:p.horizons,worstFailure:p.worstFailures[0]})),publicUiReacquisition:summary.publicUiReacquisition},null,2));
if(changedDuringRun.length)process.exitCode=2;
