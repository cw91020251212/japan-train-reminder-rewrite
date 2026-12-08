import {type Draft,type RailRoute,routeSlice} from './core.ts';
import {type LocationAlert, type Reading,hasCoordinates,StationTracker} from './location.ts';

export function locationPoints(line: RailRoute|undefined, draft: Draft) {
  if (!line || line.region!=='jp' || draft.region!=='jp') return;
  const route=line.stops;
  const stops=routeSlice(line,draft);
  if (stops.length>1 && stops.every(hasCoordinates) && route.every(hasCoordinates)) return {stops,route};
}
export class LocationSession {
  readonly tracker: StationTracker;
  warning?: LocationAlert;
  private watch?: number;
  private generation = 0;
  private demoCursor = -1;
  readonly draft: Draft;
  readonly line: RailRoute;
  readonly demo: boolean;
  private readonly update: (r?: Reading) => void;
  constructor(draft: Draft, line: RailRoute, points: NonNullable<ReturnType<typeof locationPoints>>, demo: boolean, update: (r?: Reading) => void) {
    this.draft=draft; this.line=line; this.demo=demo; this.update=update;
    this.tracker=new StationTracker(points.stops,points.route);
  }
  private receive(r: Reading) {
    if (r.alert) this.warning=r.alert;
    this.update(r);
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
        this.receive(this.tracker.accept({lat:coords.latitude,lng:coords.longitude,accuracy:coords.accuracy,at:timestamp},Date.now()));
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
  get canSimulate() {return this.demo && this.demoCursor<this.tracker.stops.length-1;}
  simulate() {
    if(!this.canSimulate)return;
    const point=this.tracker.stops[++this.demoCursor];
    const at=1_000+3_000*this.demoCursor;
    // Use the same matcher and quality checks. Synthetic reads never activate sound or notification.
    const single=this.tracker.accept({...point,at,accuracy:15},at);
    const result=single.signal==='checking'?this.tracker.accept({...point,at:at+1_500,accuracy:15},at+1_500):single;
    this.receive(result);
  }
}
