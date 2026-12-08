import {type Draft,type RailRoute,routeSlice} from './core.ts';
import {type Fix,type LocationAlert,type NamedPoint,type Reading,hasCoordinates,StationTracker} from './location.ts';
import type {JourneyTracker} from './journey-tracker.ts';

export function locationPoints(line: RailRoute|undefined, draft: Draft) {
  if (!line || line.region!=='jp' || draft.region!=='jp') return;
  const route=line.stops;
  const stops=routeSlice(line,draft);
  if (stops.length>1 && stops.every(hasCoordinates) && route.every(hasCoordinates)) return {stops,route};
}
export class LocationSession {
  readonly tracker: StationTracker|JourneyTracker;
  warning?: LocationAlert;
  private watch?: number;
  private generation = 0;
  private demoCursor = -1;
  private readonly demoPoints: readonly NamedPoint[];
  readonly draft: Draft;
  readonly line: RailRoute;
  readonly demo: boolean;
  private readonly update: (r?: Reading) => void;
  constructor(draft: Draft, line: RailRoute, points: NonNullable<ReturnType<typeof locationPoints>>, demo: boolean, update: (r?: Reading) => void, journey?:{tracker:JourneyTracker;demoPoints:readonly NamedPoint[]}) {
    this.draft=draft; this.line=line; this.demo=demo; this.update=update;
    this.tracker=journey?.tracker??new StationTracker(points.stops,points.route);
    this.demoPoints=journey?.demoPoints??points.stops;
  }
  private receive(r: Reading) {
    if (r.alert) this.warning=r.alert;
    this.update(r);
  }
  private accept(fix:Fix, now:number, repeat=false) {
    const previous='leg' in this.tracker?this.tracker.leg:0;
    let reading=this.tracker.accept(fix,now);
    if(repeat&&reading.signal==='checking')reading=this.tracker.accept({...fix,at:fix.at+1500},now+1500);
    if('leg' in this.tracker&&this.tracker.leg!==previous)this.warning=undefined;
    this.receive(reading);
  }
  clear() {
    this.generation++;
    if (this.watch!==undefined){navigator.geolocation.clearWatch(this.watch);this.watch=undefined;}
  }
  pause() {
    if(this.demo)return;
    this.clear();
    if(!['denied','unsupported'].includes(this.tracker.snapshot().signal)) this.receive(this.tracker.setSignal('paused'));
  }
  open(retry = false) {
    if (this.demo || document.hidden) return;
    if (!retry && this.tracker.snapshot().signal==='denied') return;
    this.clear();
    if (!window.isSecureContext || !navigator.geolocation) {this.receive(this.tracker.setSignal('unsupported'));return;}
    this.receive(this.tracker.setSignal('waiting'));
    const generation=this.generation;
    const since=Date.now();
    const active=()=>generation===this.generation && !document.hidden;
    try {
      this.watch=navigator.geolocation.watchPosition(({coords,timestamp})=>{
        if(!active() || timestamp<since-1_000)return;
        this.accept({lat:coords.latitude,lng:coords.longitude,accuracy:coords.accuracy,at:timestamp},Date.now());
      },error=>{
        if(!active())return;
        if(error.code===1)this.clear();
        this.receive(this.tracker.setSignal(error.code===1?'denied':'unavailable'));
      },{enableHighAccuracy:true,maximumAge:0,timeout:16_000});
    } catch {this.receive(this.tracker.setSignal('unsupported'));}
  }
  check() {
    if(!this.demo && !document.hidden && this.tracker.stale(Date.now()))this.update();
  }
  get canSimulate() {return this.demo && this.demoCursor<this.demoPoints.length-1;}
  simulate() {
    if(!this.canSimulate)return;
    const point=this.demoPoints[++this.demoCursor];
    const at=1_000+3_000*this.demoCursor;
    // Use the same matcher and quality checks. Synthetic reads never activate sound or notification.
    this.accept({...point,at,accuracy:15},at,true);
  }
}
