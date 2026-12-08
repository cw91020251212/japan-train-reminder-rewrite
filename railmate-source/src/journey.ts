import {newDraft,routeSlice,type Draft,type RailRoute,type Stop} from './core.ts';
import {hasCoordinates,meters,stationText} from './location.ts';

// Route occurrence IDs, not generic station names. See TRANSFERS.md for evidence.
export const journeyLines = {
 x9042:'山手線',x9022:'銀座線',x9023:'丸之內線',x9021:'日比谷線',x9025:'東西線',
 x9008:'御堂筋線',x9009:'谷町線',x9010:'四橋線',x9011:'中央線',x9012:'千日前線',
 x9013:'堺筋線',x9014:'長堀鶴見綠地線',x9015:'今里筋線',p1041:'新電車（南港港城線）',
} as const;
export type JourneyLine = keyof typeof journeyLines;
type Entry = readonly [line: JourneyLine, station: string];
const links: readonly (readonly [Entry,Entry])[] = [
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
 // Tokyo Metro: official named transfers between included lines.
 [['x9021','虎ノ門ヒルズ'],['x9022','虎ノ門']],
 [['x9021','霞ヶ関'],['x9023','霞ヶ関']],
 [['x9021','銀座'],['x9022','銀座']],
 [['x9021','銀座'],['x9023','銀座']],
 [['x9021','仲御徒町'],['x9022','上野広小路']],
 [['x9021','上野'],['x9022','上野']],
 [['x9025','大手町'],['x9023','大手町']],
 [['x9025','日本橋'],['x9022','日本橋']],
 [['x9025','茅場町'],['x9021','茅場町']],
 // Osaka Metro: reciprocal station-code links; no external or through-service links.
 [['x9008','梅田'],['x9009','東梅田']],
 [['x9008','梅田'],['x9010','西梅田']],
 [['x9008','本町'],['x9010','本町']],
 [['x9008','心斎橋'],['x9014','心斎橋']],
 [['x9008','心斎橋'],['x9010','四ツ橋']],
 [['x9008','難波'],['x9012','難波']],
 [['x9008','難波'],['x9010','難波']],
 [['x9008','大国町'],['x9010','大国町']],
 [['x9008','天王寺'],['x9009','天王寺']],
 [['x9009','東梅田'],['x9010','西梅田']],
 [['x9011','コスモスクエア'],['p1041','コスモスクエア']],
 [['x9011','阿波座'],['x9012','阿波座']],
 [['x9011','本町'],['x9008','本町']],
 [['x9011','本町'],['x9010','本町']],
 [['x9011','堺筋本町'],['x9013','堺筋本町']],
 [['x9011','谷町四丁目'],['x9009','谷町四丁目']],
 [['x9011','森ノ宮'],['x9014','森ノ宮']],
 [['x9011','緑橋'],['x9015','緑橋']],
 [['x9012','難波'],['x9010','難波']],
 [['x9012','谷町九丁目'],['x9009','谷町九丁目']],
 [['x9013','天神橋筋六丁目'],['x9009','天神橋筋六丁目']],
 [['x9013','南森町'],['x9009','南森町']],
 [['x9013','長堀橋'],['x9014','長堀橋']],
 [['x9013','日本橋'],['x9012','日本橋']],
 [['x9013','動物園前'],['x9008','動物園前']],
 [['x9014','西長堀'],['x9012','西長堀']],
 [['x9014','心斎橋'],['x9010','四ツ橋']],
 [['x9014','谷町六丁目'],['x9009','谷町六丁目']],
 [['x9015','太子橋今市'],['x9009','太子橋今市']],
 [['x9015','蒲生四丁目'],['x9014','蒲生四丁目']],
 [['x9015','今里'],['x9012','今里']],
 [['p1041','住之江公園'],['x9010','住之江公園']],
];
type Vertex = {id: string; line: RailRoute; n: number; stop: Stop};
export type JourneyStation = {id: string; stop: Stop; lines: RailRoute[]; members: string[]};
export type JourneyLeg = {line: RailRoute; draft: Draft; stops: Stop[]};
export type JourneyPlan = {from: JourneyStation; to: JourneyStation; legs: JourneyLeg[]; hops: number; custom?: boolean};
type Edge = {to: string; ride: boolean};
export function journeyLineName(r: RailRoute) {return journeyLines[r.id as JourneyLine] || r.name;}

export function journeyNetwork(routes: readonly RailRoute[]) {
 const vertices=new Map<string,Vertex>(), edges=new Map<string,Edge[]>(), byStation=new Map<string,JourneyStation>();
 const key=(line: RailRoute,n: number)=>`${line.id}:${n}`;
 const connect=(a: string,b: string,ride: boolean)=>{edges.get(a)?.push({to:b,ride});edges.get(b)?.push({to:a,ride});};
 const lineIds:JourneyLine[]=[];
 for(const line of routes){
  if(line.region!=='jp'||!Object.hasOwn(journeyLines,line.id)||line.stops.length<2||!line.stops.every(hasCoordinates))continue;
  lineIds.push(line.id as JourneyLine);
  line.stops.forEach((stop,n)=>{
   const id=key(line,n);vertices.set(id,{id,line,n,stop});edges.set(id,[]);
   byStation.set(id,{id,stop,lines:[line],members:[id]});
   if(n>0)connect(key(line,n-1),id,true);
  });
  if(line.loop && line.stops.length>2)connect(key(line,0),key(line,line.stops.length-1),true);
 }
 const memberOf=new Map([...vertices.keys()].map(id=>[id,id]));
 let linkCount=0;
 for(const group of links){
  const entries=group.map(([id,name])=>[...vertices.values()].filter(v=>v.line.id===id&&v.stop.name===name));
  if(entries.some(found=>found.length!==1))continue;
  const [a,b]=entries.map(found=>found[0]);connect(a.id,b.id,false);linkCount++;
  if(a.stop.name!==b.stop.name)continue;
  const from=byStation.get(memberOf.get(a.id)!)!,other=byStation.get(memberOf.get(b.id)!)!;
  if(from===other)continue;
  const combined={...from,stop:from.stop.zh||from.stop.english?from.stop:other.stop,lines:[...from.lines,...other.lines],members:[...from.members,...other.members]};
  byStation.set(from.id,combined);byStation.delete(other.id);
  for(const id of combined.members)memberOf.set(id,from.id);
 }
 const stations=[...byStation.values()].sort((a,b)=>a.stop.name.localeCompare(b.stop.name,'ja')||a.id.localeCompare(b.id));
 function plan(fromId: string,toId: string): JourneyPlan|undefined {
  const from=byStation.get(memberOf.get(fromId)??fromId),to=byStation.get(memberOf.get(toId)??toId);if(!from||!to||from===to)return;
  // A transfer is never appended at either end or counted without boarding the new line.
  type State={at:string; rode:boolean; cost:number; changes:number; prev?:State};
  // The incoming vertex matters when ruling out an immediate reversal.
  const k=(s: State)=>s.rode?`${s.at}/ride/${s.prev?.at}`:`${s.at}/board`;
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
 return {stations,lineIds,linkCount,station:(id:string)=>byStation.get(memberOf.get(id)??id),plan};
}

export function sameTransferStop(a:Stop|undefined,b:Stop,custom=false) {
 return Boolean(a&&a.name===b.name&&hasCoordinates(a)&&hasCoordinates(b)&&(!custom||meters(a,b)<=450));
}
export function journeyMap(plan: JourneyPlan) {
 const stops: Stop[]=[],offsets: number[]=[],transfers: string[]=[];
 plan.legs.forEach((leg,n)=>{
  const first=leg.stops[0],last=stops.at(-1),same=sameTransferStop(last,first,plan.custom);
  offsets.push(stops.length-(same?1:0));
  if(n&&last)transfers[stops.length-1]=`轉 ${journeyLineName(leg.line)}${same?'':` · 喺${stationText(first)}上車`}`;
  stops.push(...(same?leg.stops.slice(1):leg.stops));
 });
 return {stops,offsets,transfers};
}

export function journeyDemo(network: ReturnType<typeof journeyNetwork>) {
 const id=(name:string,line: JourneyLine)=>network.stations.find(s=>s.stop.name===name&&s.lines.some(r=>r.id===line))?.id;
 return network.plan(id('田町','x9042')||'',id('京橋','x9022')||'');
}
