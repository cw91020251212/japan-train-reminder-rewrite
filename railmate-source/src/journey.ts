import {newDraft,routeSlice,type Draft,type RailRoute,type Stop} from './core.ts';

// Only independently checked, continuous routes; no same-name/coordinate matching.
export const journeyLines = {x9042:'山手線',x9022:'銀座線',x9023:'丸之內線'} as const;
export type JourneyLine = keyof typeof journeyLines;
type Entry = readonly [line: JourneyLine, station: string];
// Sources: Tokyo Metro's official Ginza and Marunouchi transfer tables and JR East's Tokyo map.
const links: readonly (readonly Entry[])[] = [
 [['x9042','渋谷'],['x9022','渋谷']],
 [['x9042','新橋'],['x9022','新橋']],
 [['x9042','神田'],['x9022','神田']],
 [['x9042','上野'],['x9022','上野']],
 [['x9042','東京'],['x9023','東京']],
 [['x9042','新宿'],['x9023','新宿']],
 [['x9042','池袋'],['x9023','池袋']],
 [['x9022','銀座'],['x9023','銀座']],
 [['x9022','赤坂見附'],['x9023','赤坂見附']],
 [['x9022','溜池山王'],['x9023','国会議事堂前']],
];
type Vertex = {id: string; line: RailRoute; n: number; stop: Stop};
export type JourneyStation = {id: string; stop: Stop; lines: RailRoute[]; members: string[]};
export type JourneyLeg = {line: RailRoute; draft: Draft; stops: Stop[]};
export type JourneyPlan = {from: JourneyStation; to: JourneyStation; legs: JourneyLeg[]; hops: number};
type Edge = {to: string; ride: boolean};
export function journeyLineName(r: RailRoute) {return journeyLines[r.id as JourneyLine] || r.name;}

export function journeyNetwork(routes: readonly RailRoute[]) {
 const vertices=new Map<string,Vertex>(), edges=new Map<string,Edge[]>(), byStation=new Map<string,JourneyStation>();
 const key=(line: RailRoute,n: number)=>`${line.id}:${n}`;
 const connect=(a: string,b: string,ride: boolean)=>{edges.get(a)?.push({to:b,ride});edges.get(b)?.push({to:a,ride});};
 for(const line of routes){
  if(line.region!=='jp' || !Object.hasOwn(journeyLines,line.id))continue;
  line.stops.forEach((stop,n)=>{
   const id=key(line,n);vertices.set(id,{id,line,n,stop});edges.set(id,[]);
   byStation.set(id,{id,stop,lines:[line],members:[id]});
   if(n>0)connect(key(line,n-1),id,true);
  });
  if(line.loop && line.stops.length>2)connect(key(line,0),key(line,line.stops.length-1),true);
 }
 for(const group of links){
  const entries=group.map(([id,name])=>[...vertices.values()].filter(v=>v.line.id===id&&v.stop.name===name));
  if(entries.some(found=>found.length!==1))continue;
  const [a,b]=entries.map(found=>found[0]);connect(a.id,b.id,false);
  if(a.stop.name===b.stop.name){
   byStation.delete(a.id);byStation.delete(b.id);
   byStation.set(a.id,{id:a.id,stop:a.stop.zh||a.stop.english?a.stop:b.stop,lines:[a.line,b.line],members:[a.id,b.id]});
  }
 }
 const stations=[...byStation.values()].sort((a,b)=>a.stop.name.localeCompare(b.stop.name,'ja')||a.id.localeCompare(b.id));
 function plan(fromId: string,toId: string): JourneyPlan|undefined {
  const from=byStation.get(fromId),to=byStation.get(toId);if(!from||!to||from===to)return;
  // A transfer is never appended at either end or counted without boarding the new line.
  type State={at:string; rode:boolean; cost:number; changes:number; prev?:State};
  const k=(s: State)=>`${s.at}/${s.rode}`;
  const queue=from.members.map(at=>({at,rode:false,cost:0,changes:0} as State));
  const best=new Map(queue.map(s=>[k(s),s]));
  let end: State|undefined;
  const compare=(a:State,b:State)=>a.cost-b.cost||a.changes-b.changes;
  while(queue.length){
   queue.sort(compare);const s=queue.shift()!;if(best.get(k(s))!==s)continue;
   if(s.rode&&to.members.includes(s.at)){end=s;break;}
   for(const e of edges.get(s.at)||[]){
    if(e.to===s.prev?.at||from.members.includes(e.to))continue;
    if(!e.ride&&!s.rode)continue;
    const next={at:e.to,rode:e.ride,cost:s.cost+(e.ride?1:3),changes:s.changes+(e.ride?0:1),prev:s};
    const old=best.get(k(next));if(old&&compare(old,next)<=0)continue;
    best.set(k(next),next);queue.push(next);
   }
  }
  if(!end)return;
  const ordered: Vertex[]=[];
  for(let s: State|undefined=end;s;s=s.prev)ordered.unshift(vertices.get(s.at)!);
  const legs: JourneyLeg[]=[];
  for(let start=0;start<ordered.length;){
   let end=start+1;const a=ordered[start];
   while(end<ordered.length&&ordered[end].line===a.line)end++;
   if(end-start<2)return;
   const second=ordered[start+1].n,len=a.line.stops.length;
   const dir=(a.line.loop?(a.n+1)%len===second:second>a.n)?1:-1;
   const draft={...newDraft(),routeId:a.line.id,from:a.n,to:ordered[end-1].n,direction:dir as 1|-1};
   const stops=routeSlice(a.line,draft);if(stops.length!==end-start)return;
   legs.push({line:a.line,draft,stops});start=end;
  }
  return {from,to,legs,hops:legs.reduce((n,leg)=>n+leg.stops.length-1,0)};
 }
 return {stations,station:(id:string)=>byStation.get(id),plan};
}

export function journeyMap(plan: JourneyPlan) {
 const stops: Stop[]=[],offsets: number[]=[],transfers: string[]=[];
 plan.legs.forEach((leg,n)=>{
  const first=leg.stops[0],last=stops.at(-1),same=Boolean(last&&last.name===first.name);
  offsets.push(stops.length-(same?1:0));
  if(n&&last)transfers[stops.length-1]=`轉 ${journeyLineName(leg.line)}${same?'':` · 喺${first.zh||first.name}上車`}`;
  stops.push(...(same?leg.stops.slice(1):leg.stops));
 });
 return {stops,offsets,transfers};
}

export function journeyDemo(network: ReturnType<typeof journeyNetwork>) {
 const id=(name:string,line: JourneyLine)=>network.stations.find(s=>s.stop.name===name&&s.lines.some(r=>r.id===line))?.id;
 return network.plan(id('田町','x9042')||'',id('京橋','x9022')||'');
}
