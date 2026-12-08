import {type Stop} from './core.ts';

export type Fix = {lat: number; lng: number; accuracy: number; at: number};
export type NamedPoint = Stop & {lat: number; lng: number};
export type Signal = 'waiting'|'confirmed'|'weak'|'between'|'ambiguous'|'checking'|'off-path'|'backwards'|'paused'|'unavailable'|'denied'|'unsupported';
export type LocationAlert = 'two'|'one'|'arrive';
export type Reading = {signal: Signal; index: number; stationAt: number; accuracy?: number; alert?: LocationAlert};
export const STALE_MS = 22_000;
const MAX_ACCURACY = 150;
const MIN_UNCERTAINTY = 20;

export function hasCoordinates(s: Stop): s is NamedPoint {
  return typeof s.lat === 'number' && typeof s.lng === 'number' && Number.isFinite(s.lat) && Number.isFinite(s.lng)
    && Math.abs(s.lat) <= 90 && Math.abs(s.lng) <= 180;
}
export function meters(a: {lat:number; lng:number}, b: {lat:number; lng:number}) {
  const rad = Math.PI / 180;
  const x = Math.sin((b.lat-a.lat)*rad/2) ** 2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2) ** 2;
  return 12_742_000 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, x))));
}
export function stationText(stop?: Stop) {if(!stop)return '';
  return stop.zh || (/^[\p{Script=Han}々・ー0-9]+$/u.test(stop.name) ? stop.name : stop.english || stop.name);}
export function secondaryText(stop?: Stop) {
  if (!stop) return '';
  const used=stationText(stop);
  return [...new Set([stop.name,stop.english].filter((s):s is string=>Boolean(s && s!==used)))].join(' · ');
}
export function selectAlert(remaining: number, sent: ReadonlySet<LocationAlert>): LocationAlert | undefined {
  if (remaining === 0 && !sent.has('arrive')) return 'arrive';
  if (remaining === 1 && !sent.has('one')) return 'one';
  if (remaining === 2 && !sent.has('one') && !sent.has('two')) return 'two';
}

/** Compare only known stations on the selected route. Never infer motion from elapsed time. */
export class StationTracker {
  private reading: Reading = {signal:'waiting',index:-1,stationAt:0};
  private proposed: {index:number; at:number} | undefined;
  private lastFix = 0;
  private sent = new Set<LocationAlert>();
  readonly stops: readonly NamedPoint[];
  private readonly route: readonly NamedPoint[];
  constructor(stops: readonly NamedPoint[], route: readonly NamedPoint[]) {
    this.stops=stops; this.route=route;
  }

  snapshot(): Reading {return {...this.reading, alert:undefined};}
  setSignal(signal: Signal) {
    this.proposed=undefined;
    this.reading={...this.reading,signal,accuracy:undefined,alert:undefined};
    return this.snapshot();
  }
  stale(now: number) {
    if (!this.lastFix || now - this.lastFix <= STALE_MS) return false;
    if (['waiting','paused','denied','unsupported','unavailable'].includes(this.reading.signal)) return false;
    this.setSignal('unavailable'); return true;
  }
  accept(fix: Fix, now: number): Reading {
    const dataValid = [fix.lat,fix.lng,fix.accuracy,fix.at].every(Number.isFinite) && Math.abs(fix.lat)<=90 && Math.abs(fix.lng)<=180;
    if (!dataValid || fix.at<=this.lastFix || fix.at<now-STALE_MS || fix.at>now+2000) return this.snapshot();
    this.lastFix=fix.at;
    const report = (signal: Signal, reset = true): Reading => {
      if (reset) this.proposed=undefined;
      this.reading={...this.reading,signal,accuracy:fix.accuracy,alert:undefined};
      return this.snapshot();
    };
    if (fix.accuracy<=0 || fix.accuracy>MAX_ACCURACY) return report('weak');
    const ranked=this.route.map(stop=>({stop,distance:meters(stop,fix)})).sort((a,b)=>a.distance-b.distance);
    const best=ranked[0], rival=ranked[1];
    if (!best || best.distance>230) return report('between');
    const radius=Math.max(fix.accuracy,MIN_UNCERTAINTY);
    if (rival && rival.distance-best.distance < 2*radius+28) return report('ambiguous');
    // Keep the entire estimated error radius within a small station area.
    if (best.distance+radius>250) return report('weak');
    const index=this.stops.indexOf(best.stop);
    if(index<0) return report('off-path');
    if(index<this.reading.index) return report('backwards');
    const strict=fix.accuracy<=35 && best.distance<=85 && (!rival || rival.distance-best.distance>=140);
    const repeat=this.proposed?.index===index && fix.at-this.proposed.at>=1500 && fix.at-this.proposed.at<=STALE_MS;
    if(!strict && !repeat && index!==this.reading.index){
      if(this.proposed?.index!==index || fix.at-this.proposed.at>STALE_MS) this.proposed={index,at:fix.at};
      return report('checking',false);
    }
    this.proposed=undefined;
    const alert=selectAlert(this.stops.length-1-index,this.sent);
    if(alert)this.sent.add(alert);
    this.reading={signal:'confirmed',index,stationAt:fix.at,accuracy:fix.accuracy};
    return {...this.reading,alert};
  }
}
