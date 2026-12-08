import type {JourneyPlan} from './journey.ts';
import {hasCoordinates,meters,StationTracker,STALE_MS,type Fix,type NamedPoint,type Reading,type Signal} from './location.ts';

type Leg = {stops:NamedPoint[]; route:NamedPoint[]};
const SEPARATION=140;
function rivalsFor(points:readonly Leg[],index:number,point:NamedPoint){
 const prev=points[index-1],current=points[index],later=points[index+1];
 // A station selected as the next interchange is the right location for a cue
 // even if it is also the boarding stop of the following leg. It cannot itself
 // advance that following leg, where the boarding stop is always excluded.
 return later&&point!==current.stops.at(-1)?[...prev.route,...later.route.filter(p=>!current.route.includes(p))]:prev.route;
}
function clearStops(points:readonly Leg[],index:number){
 const leg=points[index];
 return leg.stops.slice(1).filter(s=>leg.route.every(p=>p===s||meters(s,p)>=SEPARATION)&&rivalsFor(points,index,s).every(p=>meters(s,p)>=SEPARATION));
}
export function journeyPoints(plan:JourneyPlan):Leg[]{
 return plan.legs.map(({stops,line})=>{
  if(stops.length<2||!stops.every(hasCoordinates)||!line.stops.every(hasCoordinates))throw new Error('Untrackable itinerary');
  return {stops,route:line.stops};
 });
}
/** Some ordered stops share coordinates with competing lines. A centre-point check is only a planning hint. */
export function locationLimit(plan:JourneyPlan){
 const points=journeyPoints(plan);
 return points.slice(1).map((leg,i)=>({leg:i+1,clear:clearStops(points,i+1),all:leg.stops.slice(1)})).filter(p=>p.clear.length!==p.all.length);
}
const VALID_HANDOFF_ACCURACY=35;

/** Follow only the ordered itinerary. A shared platform never proves a change of train. */
export class JourneyTracker {
  private readonly points: Leg[];
  private lastFix=0;
  private proposal?:{index:number;at:number};
  private active=0;
  private current:StationTracker;
  private previousEndMissed?:NamedPoint;
  private readonly seen=new Set<number>();
  private readonly offsets: readonly number[];
  constructor(plan:JourneyPlan, offsets:readonly number[]) {
    this.points=journeyPoints(plan);
    this.offsets=offsets;
    this.current=new StationTracker(this.points[0].stops,this.points[0].route);
  }
  get leg(){return this.active;}
  get stops(){return this.current.stops;}
  get observed():ReadonlySet<number>{return this.seen;}
  get missedTransfer(){return this.previousEndMissed;}
  get awaitingTransfer(){return this.active+1<this.points.length&&this.current.snapshot().index===this.stops.length-1;}
  snapshot(){return this.current.snapshot();}
  setSignal(signal:Signal){this.proposal=undefined;return this.current.setSignal(signal);}
  stale(now:number){
    if(!this.lastFix||now-this.lastFix<=STALE_MS||['waiting','paused','denied','unsupported','unavailable'].includes(this.snapshot().signal)) return false;
    this.setSignal('unavailable');return true;
  }
  private advanceCandidate(fix:Fix, next:Leg) {
    if(fix.accuracy<=0||fix.accuracy>VALID_HANDOFF_ACCURACY)return;
    let distance=Infinity, rival=Infinity, point:NamedPoint|undefined;
    for(const s of next.route){
      const d=meters(s,fix);
      if(d<distance){rival=distance;distance=d;point=s;}
      else if(d<rival)rival=d;
    }
    const index=point?next.stops.indexOf(point):-1;
    if(!point||index<1||distance>85||rival-distance<SEPARATION)return;
    // Keep away from old-line stations, the boarding station and points shared with another leg.
    for(const s of rivalsFor(this.points,this.active+1,point))if(meters(s,fix)-distance<SEPARATION)return;
    return index;
  }
  accept(fix:Fix, now:number):Reading {
    if(![fix.lat,fix.lng,fix.at,fix.accuracy,now].every(Number.isFinite)||Math.abs(fix.lat)>90||Math.abs(fix.lng)>180||fix.at<=this.lastFix||fix.at<now-STALE_MS||fix.at>now+2000)return this.snapshot();
    this.lastFix=fix.at;
    const next=this.points[this.active+1], prior=this.snapshot();
    if(next) {
      // A later leg cannot win simply because the receiver momentarily sees it near a crossing.
      const candidate=this.advanceCandidate(fix,next);
      if(candidate!==undefined){
        const old=this.proposal;
        if(old?.index===candidate&&fix.at-old.at>=1500&&fix.at-old.at<=STALE_MS){
          const oldEnd=this.stops.length-1;
          if(prior.index<oldEnd)this.previousEndMissed=this.stops[oldEnd];
          this.active++;
          this.current=new StationTracker(next.stops,next.route);
          this.proposal=undefined;
          return this.record(this.current.accept(fix,now));
        }
        if(old?.index!==candidate||fix.at-old.at>STALE_MS)this.proposal={index:candidate,at:fix.at};
        return this.current.setSignal('checking');
      }
    }
    this.proposal=undefined;
    return this.record(this.current.accept(fix,now));
  }
  private record(reading:Reading){
    if(reading.signal==='confirmed')this.seen.add(this.offsets[this.active]+reading.index);
    return reading;
  }
}
