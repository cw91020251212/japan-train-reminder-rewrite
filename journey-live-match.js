/* DOM/network-free GPS classification; raw fixes are NEVER moved or returned as
 * projected coordinates. create snapshots the selected itinerary + raw per-leg
 * JTRJourneyTrack.trace results. All output indices address journey.stops.
 *
 * Thresholds (metres): near=60+accuracy/2, track=45+accuracy, ambiguity margin
 * max(25,accuracy), offroute=200+accuracy. Accuracy only contributes in [0,100]
 * and is capped at 40; invalid/unreasonable values contribute a default 20.
 * Freshness/quality/speed/alerts/selection belong to the caller, not this module.
 * Explicit guides <=4km authorize only approximate between (guide:true),
 * within 40+min(accuracy,20)m and between their endpoints, with unique geometry.
 * Absent geometry and transfer walking chords are NEVER invented. Unknown
 * coverage keeps otherwise unmatched fixes inside a 3*air+300m detour ellipse
 * uncertain, but only a close competing corridor vetoes a positive match.
 * progress/advance/next expose internal path coordinates, never modify fixes.
 * Metres/startMetres/endMetres are within leg AND component. Components reset
 * at unmeasured gaps, disconnected geometry, transfers, or confidence changes.
 * Compare motion ONLY within equal leg/component; guides carry guide:true.
 *
 * Optional hints: {index} identifies a logical stop occurrence; {from,to}
 * identifies a logical interval; {legIndex} identifies a ridden leg. Hints only
 * break geometric ties among already plausible candidates, never force a match.
 * journey.index (UI selection) is deliberately ignored. No temporal state.
 */
(() => {
  'use strict';
  if (window.JTRLiveMatch) return;
  const valid = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180;
  const validLL = p => Array.isArray(p) && valid({lat:p[0],lng:p[1]});
  const M = 111195, CELL = 250;
  const uncertain = () => ({kind:'uncertain'});
  function create(journey, traces) {
    const input = Array.isArray(journey?.stops) ? journey.stops : [];
    const legs = Array.isArray(journey?.legs) ? journey.legs : [];
    const origin = {...(input.find(valid) || {lat:0,lng:0})};
    const cosine = Math.max(0.000001, Math.cos(origin.lat * Math.PI / 180));
    const xy = p => {
      const delta = ((p.lng-origin.lng+540)%360)-180;
      return [delta*M*cosine,(p.lat-origin.lat)*M];
    };
    const stops = input.map((s,index) => ({index, p:valid(s)?xy(s):null, legIndex:s?.legIndex}));
    const distance = (a,b) => Math.hypot(a[0]-b[0],a[1]-b[1]);
    const project = (p,a,b) => {
      const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
      const t=den?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den)):0;
      return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);
    };
    const grid = new Map(), overflow = [], spans = new Map(), paths = [];
    const span = (from,to,legIndex) => {
      const key=from+':'+to;
      if(!spans.has(key))spans.set(key,{from,to,legs:new Set(),unknown:true});
      const s=spans.get(key);if(Number.isInteger(legIndex))s.legs.add(legIndex);return s;
    };
    for(let i=1;i<stops.length;i++)span(i-1,i);
    const add = edge => {
      const x0=Math.floor(Math.min(edge.a[0],edge.b[0])/CELL),x1=Math.floor(Math.max(edge.a[0],edge.b[0])/CELL);
      const y0=Math.floor(Math.min(edge.a[1],edge.b[1])/CELL),y1=Math.floor(Math.max(edge.a[1],edge.b[1])/CELL);
      if((x1-x0+1)*(y1-y0+1)>4096){overflow.push(edge);return;}
      for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
        const key=x+','+y;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(edge);
      }
    };
    // Monotone occurrence matching, with shared merged transfers allowed at the
    // boundary. IDs, not names or coordinate proximity, establish identities.
    let cursor=0;
    legs.forEach((leg,legIndex) => {
      const local=Array.isArray(leg?.stops)?leg.stops:[], anchors=[];
      let path=null,component=0,previous=null;
      let next=cursor;
      local.forEach((s,localIndex) => {
        for(let i=next;i<input.length;i++){
          const l=input[i];
          const own=!Number.isInteger(l?.legIndex)||l.legIndex===legIndex;
          const alias=l?.transfer && ((l.legIndex===legIndex+1 && l.transfer.from?.id===s?.id) || (l.legIndex===legIndex && l.transfer.to?.id===s?.id));
          if(s?.id!=null && ((own && l?.id===s.id) || alias)){
            if(alias&&valid(s)){
              if(!stops[i].aliases)stops[i].aliases=[];
              stops[i].aliases.push(xy(s));
            }
            anchors.push({local:localIndex,logical:i});next=i+1;break;
          }
        }
      });
      if(anchors.length)cursor=anchors.at(-1).logical;
      const pieces=Array.isArray(traces?.[legIndex]?.pieces)?traces[legIndex].pieces:[];
      for(let k=1;k<anchors.length;k++){
        const a=anchors[k-1],b=anchors[k];
        if(b.logical!==a.logical+1){path=null;previous=null;continue;}
        const owner=span(a.logical,b.logical,legIndex);let complete=true;
        const routeEdges=[];
        for(let j=a.local;j<b.local;j++){
          const pair=pieces.filter(p=>p?.fromIndex===j && p?.toIndex===j+1 && (p.fromId==null||p.fromId===local[j]?.id) && (p.toId==null||p.toId===local[j+1]?.id));
          let trusted=false, gap=false;
          for(const p of pair){
            if(!['track','guide'].includes(p.kind)||!Array.isArray(p.coords)||p.coords.length<2||!p.coords.every(validLL)){gap=true;continue;}
            const points=p.coords.map(v=>xy({lat:v[0],lng:v[1]}));
            const guide=p.kind==='guide';
            const length=points.slice(1).reduce((sum,q,n)=>sum+distance(points[n],q),0);
            const logicalA=stops[owner.from]?.p,logicalB=stops[owner.to]?.p;
            if(guide&&(length>4000||length<1||!logicalA||!logicalB||distance(logicalA,logicalB)>4000)){gap=true;continue;}
            for(let n=1;n<points.length;n++)if(distance(points[n-1],points[n])>0){
              const edge={a:points[n-1],b:points[n],owner,legIndex,guide};add(edge);routeEdges.push(edge);trusted=true;
            }
          }
          // Coincident source stops legitimately have no trace piece.
          const same=valid(local[j])&&valid(local[j+1])&&distance(xy(local[j]),xy(local[j+1]))<.01;
          if((!trusted&&!same)||gap)complete=false;
        }
        owner.unknown=!complete;
        if(!complete){path=null;previous=null;continue;}
        if(routeEdges.length){
          const first=routeEdges[0].a;
          let connected=true;
          for(let n=1;n<routeEdges.length;n++)if(distance(routeEdges[n-1].b,routeEdges[n].a)>.05)connected=false;
          if(!connected){path=null;previous=null;continue;}
          const guide=routeEdges.some(e=>e.guide);
          if(!path||(previous&&distance(previous,first)>.05)||path.guide!==guide){
            path={leg:legIndex,component:legIndex+':'+component++,guide,length:0,intervals:[]};paths.push(path);
          }
          const interval={from:owner.from,to:owner.to,leg:legIndex,component:path.component,guide,startMetres:path.length,edges:[]};
          for(const e of routeEdges){const length=distance(e.a,e.b);interval.edges.push({...e,start:path.length,length});path.length+=length;}
          interval.endMetres=path.length;path.intervals.push(interval);previous=routeEdges.at(-1).b;
        }
      }
    });
    const unknown=[...spans.values()].filter(s=>s.unknown);
    function locate(fix,hints) {
      if(!valid(fix)||!stops.some(s=>s.p))return uncertain();
      const p=xy(fix),reported=fix.accuracy;
      const acc=Number.isFinite(reported)&&reported>=0&&reported<=100?Math.min(reported,40):20;
      const nearRadius=60+acc/2, corridor=45+acc, margin=Math.max(25,acc), far=200+acc;
      const nearby=[];
      for(const s of stops)if(s.p){const d=Math.min(distance(p,s.p),...(s.aliases||[]).map(a=>distance(p,a)));if(d<=nearRadius+margin)nearby.push({...s,d});}
      const candidates=new Map(), edges=new Set(overflow);
      for(let x=Math.floor((p[0]-far)/CELL);x<=Math.floor((p[0]+far)/CELL);x++)for(let y=Math.floor((p[1]-far)/CELL);y<=Math.floor((p[1]+far)/CELL);y++)for(const e of grid.get(x+','+y)||[])edges.add(e);
      let closest=Infinity;
      for(const e of edges){
        const d=project(p,e.a,e.b);closest=Math.min(closest,d);
        if(e.guide){
          const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1],t=((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(dx*dx+dy*dy);
          if(t<0||t>1)continue;
        }
        const key=e.owner.from+':'+e.owner.to,old=candidates.get(key);
        if(!old||d<old.d)candidates.set(key,{...e.owner,legIndex:e.legIndex,d,guide:e.guide,limit:e.guide?40+Math.min(acc,20):corridor});
      }
      const tracks=[...candidates.values()].filter(s=>s.d<=s.limit+margin);
      const possibleUnknown=unknown.filter(s=>{
        const a=stops[s.from]?.p,b=stops[s.to]?.p;
        return !a||!b||distance(a,p)+distance(p,b)<=3*distance(a,b)+300;
      });
      // Unknown detours prevent an offroute claim, but do not erase verified
      // evidence before/after their endpoint range. Within that range they
      // still block competing parallel/crossing matches conservatively.
      const competingUnknown=possibleUnknown.filter(s=>{
        const a=stops[s.from]?.p,b=stops[s.to]?.p;if(!a||!b)return true;
        const dx=b[0]-a[0],dy=b[1]-a[1],den=dx*dx+dy*dy;
        if(den<1)return distance(a,p)<=nearRadius+margin;
        const t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/den;
        return t>=0&&t<=1&&project(p,a,b)<=60;
      });
      const hintStop = s => Number.isInteger(hints?.index)?hints.index===s.index:Number.isInteger(hints?.legIndex)?hints.legIndex===s.legIndex:false;
      const hintSpan = s => Number.isInteger(hints?.from)&&Number.isInteger(hints?.to)?hints.from===s.from&&hints.to===s.to:Number.isInteger(hints?.legIndex)?s.legs.has(hints.legIndex):false;
      const choose = (list,match) => {
        if(list.length===1)return list[0];
        const selected=list.filter(match);return selected.length===1?selected[0]:null;
      };
      nearby.sort((a,b)=>a.d-b.d);
      if(nearby[0]?.d<=nearRadius){
        const ties=nearby.filter(s=>s.d<=nearby[0].d+margin),best=choose(ties,hintStop);
        if(!best||best.d>nearRadius)return uncertain();
        // A stop at a crossing is not identified merely by being the only
        // itinerary station there: a nonincident ridden interval also fits.
        const conflict=tracks.filter(s=>s.from!==best.index&&s.to!==best.index&&s.d<=best.d+margin);
        const missing=competingUnknown.filter(s=>s.from!==best.index&&s.to!==best.index);
        if((conflict.length||missing.length)&&!hintStop(best))return uncertain();
        return {kind:'near',index:best.index};
      }
      tracks.sort((a,b)=>a.d-b.d);
      if(tracks[0]&&tracks[0].d<=tracks[0].limit){
        const ties=tracks.filter(s=>s.d<=tracks[0].d+margin),best=choose(ties,hintSpan);
        if(!best||best.d>best.limit)return uncertain();
        const missing=competingUnknown.filter(s=>s.from!==best.from||s.to!==best.to);
        // A track adjacent to a station must not hide a plausible station.
        if(nearby.some(s=>s.index!==best.from&&s.index!==best.to&&s.d<=best.d+margin))return uncertain();
        if(missing.length&&!hintSpan(best))return uncertain();
        return {kind:'between',from:best.from,to:best.to,...best.guide?{guide:true}:{}};
      }
      if(possibleUnknown.length||closest<=far||nearby.length)return uncertain();
      return {kind:'offroute'};
    }
    const geographic = p => ({lat:origin.lat+p[1]/M,lng:((origin.lng+p[0]/(M*cosine)+540)%360)-180});
    const metadata = (interval,metres,p) => ({...geographic(p),metres,leg:interval.leg,component:interval.component,from:interval.from,to:interval.to,startMetres:interval.startMetres,endMetres:interval.endMetres,...interval.guide?{guide:true}:{}});
    // Metres are component-scoped: reset after absent/unmeasurable geometry.
    // Compare speed ONLY for equal leg AND component. Explicit short guides
    // carry guide:true; no speed, temporal prediction or transfer traversal.
    // Near intermediate stations use their OUTGOING interval; a terminal uses
    // its incoming interval. lat/lng here are internal path coordinates, not GPS.
    function progress(fix,hints){
      const match=locate(fix,hints);
      if(match.kind!=='near'&&match.kind!=='between')return null;
      let intervals=paths.flatMap(path=>path.intervals);
      if(match.kind==='near'){
        intervals=intervals.filter(i=>i.from===match.index||i.to===match.index);
        const endpoint=i=>i.from===match.index?i.edges[0].a:i.edges.at(-1).b;
        const p=xy(fix);intervals.sort((a,b)=>distance(p,endpoint(a))-distance(p,endpoint(b)));
        if(intervals.length){
          const min=distance(p,endpoint(intervals[0]));intervals=intervals.filter(i=>distance(p,endpoint(i))<=min+25);
          const preferred=intervals.filter(i=>i.from===match.index&&i.leg===stops[match.index].legIndex);
          if(preferred.length)intervals=preferred;
        }
        if(Number.isInteger(hints?.legIndex))intervals=intervals.filter(i=>i.leg===hints.legIndex);
        if(intervals.length!==1)return null;
        const i=intervals[0],out=i.from===match.index,e=out?i.edges[0]:i.edges.at(-1),q=out?e.a:e.b;
        if(distance(p,q)>250)return null;
        return metadata(i,out?i.startMetres:i.endMetres,q);
      }
      intervals=intervals.filter(i=>i.from===match.from&&i.to===match.to);
      if(intervals.length!==1)return null;
      const i=intervals[0],p=xy(fix),options=[];
      for(const e of i.edges){
        const dx=e.b[0]-e.a[0],dy=e.b[1]-e.a[1];
        const t=Math.max(0,Math.min(1,((p[0]-e.a[0])*dx+(p[1]-e.a[1])*dy)/(e.length*e.length)));
        const q=[e.a[0]+t*dx,e.a[1]+t*dy];options.push({d:distance(p,q),metres:e.start+t*e.length,p:q});
      }
      options.sort((a,b)=>a.d-b.d);const best=options[0];
      if(options.some(o=>o.d<=best.d+25&&Math.abs(o.metres-best.metres)>50))return null;
      return metadata(i,best.metres,best.p);
    }
    function advance(anchor,plusMetres){
      if(!anchor||!Number.isInteger(anchor.leg)||!Number.isFinite(anchor.metres)||!Number.isFinite(plusMetres)||plusMetres<0)return null;
      const eligible=paths.filter(p=>p.leg===anchor.leg&&(anchor.component==null||p.component===anchor.component));
      const path=eligible.length===1?eligible[0]:null;
      if(!path||!path.intervals.some(i=>i.from===anchor.from&&i.to===anchor.to&&anchor.metres>=i.startMetres-.01&&anchor.metres<=i.endMetres+.01))return null;
      const metres=anchor.metres+plusMetres;
      if(metres<0||metres>path.length+.001)return null;
      const i=path.intervals.find(i=>metres<i.endMetres-.001)||path.intervals.at(-1);
      if(!i)return null;
      const e=i.edges.find(e=>metres<=e.start+e.length+.001)||i.edges.at(-1);
      const t=Math.max(0,Math.min(1,(metres-e.start)/e.length)),p=[e.a[0]+t*(e.b[0]-e.a[0]),e.a[1]+t*(e.b[1]-e.a[1])];
      const result=metadata(i,Math.min(metres,path.length),p),match=locate({...result,accuracy:0});
      if(match.kind!=='near'&&match.kind!=='between')return null;
      if(match.kind==='between'&&(match.from!==i.from||match.to!==i.to))return null;
      return {...result,kind:match.kind,...match.kind==='near'?{index:match.index}:{}};
    }
    function next(anchor){
      if(!anchor||!Number.isInteger(anchor.leg)||!Number.isFinite(anchor.metres))return null;
      const eligible=paths.filter(p=>p.leg===anchor.leg&&(anchor.component==null||p.component===anchor.component));
      if(eligible.length!==1)return null;
      const path=eligible[0],position=path.intervals.findIndex(i=>i.from===anchor.from&&i.to===anchor.to&&anchor.metres>=i.startMetres-.01&&anchor.metres<=i.endMetres+.01);
      const current=path.intervals[position],following=path.intervals[position+1];
      if(!current||!following||current.to!==following.from||current.guide!==following.guide)return null;
      const result=metadata(following,following.startMetres,following.edges[0].a),match=locate({...result,accuracy:0});
      if(match.kind!=='near'&&match.kind!=='between')return null;
      return {...result,kind:match.kind,...match.kind==='near'?{index:match.index}:{}};
    }
    return Object.freeze({locate,progress,advance,next});
  }
  window.JTRLiveMatch=Object.freeze({create});
})();
