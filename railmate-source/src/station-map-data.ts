import {type Stop} from './core.ts';
import {esc, stopLabel} from './location-view.ts';

export type MapChoice = {id:string; stop:Stop; label:string};
export type MapView = {lat:number; lng:number; zoom:number};
export type MapPoint = MapChoice & {stop:Stop & {lat:number; lng:number}};
export const JAPAN = {south:20, west:122, north:46, east:154};
export const MIN_ZOOM = 6, MAX_ZOOM = 18;
export const MAP_CITIES = [
  {id:'tokyo', label:'東京 Tokyo', lat:35.6812, lng:139.7671, zoom:12},
  {id:'osaka', label:'大阪 Osaka', lat:34.7025, lng:135.4959, zoom:12},
  {id:'kyoto', label:'京都 Kyoto', lat:34.9858, lng:135.7588, zoom:12},
  {id:'sapporo', label:'札幌 Sapporo', lat:43.0687, lng:141.3508, zoom:12},
  {id:'sendai', label:'仙台 Sendai', lat:38.2601, lng:140.8824, zoom:12},
  {id:'nagoya', label:'名古屋 Nagoya', lat:35.1709, lng:136.8815, zoom:12},
  {id:'kanazawa', label:'金澤 Kanazawa', lat:36.5781, lng:136.6478, zoom:12},
  {id:'hiroshima', label:'廣島 Hiroshima', lat:34.3974, lng:132.4756, zoom:12},
  {id:'okayama', label:'岡山 Okayama', lat:34.6664, lng:133.9186, zoom:12},
  {id:'takamatsu', label:'高松 Takamatsu', lat:34.3508, lng:134.0465, zoom:12},
  {id:'fukuoka', label:'福岡 Fukuoka', lat:33.5902, lng:130.4206, zoom:12},
  {id:'kagoshima', label:'鹿兒島 Kagoshima', lat:31.5837, lng:130.5416, zoom:12},
  {id:'naha', label:'那霸 Naha', lat:26.2124, lng:127.6809, zoom:12},
] as const;

export function validMapStop(s: Stop | undefined): s is Stop & {lat:number; lng:number} {
  return !!s && typeof s.name==='string' && !!s.name.trim()
    && (s.zh===undefined || typeof s.zh==='string') && (s.english===undefined || typeof s.english==='string')
    && typeof s.lat==='number' && Number.isFinite(s.lat) && s.lat>=JAPAN.south && s.lat<=JAPAN.north
    && typeof s.lng==='number' && Number.isFinite(s.lng) && s.lng>=JAPAN.west && s.lng<=JAPAN.east;
}
/** Exact ids only. Conflicting duplicate ids are rejected, never silently chosen. */
export function mapPoints(choices: readonly MapChoice[]): MapPoint[] {
  const counts=new Map<string,number>();
  for (const c of choices) if(c && typeof c.id==='string') counts.set(c.id,(counts.get(c.id)||0)+1);
  return choices.filter((c):c is MapPoint=>!!c && typeof c.id==='string' && !!c.id.trim() && !/[\u0000-\u001f\u007f]/.test(c.id)
    && counts.get(c.id)===1 && typeof c.label==='string' && validMapStop(c.stop));
}
export function validMapView(v?:MapView): v is MapView {
  return !!v && Number.isFinite(v.lat) && v.lat>=JAPAN.south && v.lat<=JAPAN.north
    && Number.isFinite(v.lng) && v.lng>=JAPAN.west && v.lng<=JAPAN.east && Number.isFinite(v.zoom) && v.zoom>=MIN_ZOOM && v.zoom<=MAX_ZOOM;
}
export function pointsBounds(points:readonly MapPoint[]) {
  if(!points.length)return undefined;
  let south=Infinity,west=Infinity,north=-Infinity,east=-Infinity;
  for(const {stop:s} of points){south=Math.min(south,s.lat);north=Math.max(north,s.lat);west=Math.min(west,s.lng);east=Math.max(east,s.lng);}
  return {south,west,north,east};
}
export function initialMapTarget(points:readonly MapPoint[], initial?:MapView, focus?:Stop): {view:MapView; fit?:ReturnType<typeof pointsBounds>} {
  if(validMapStop(focus))return {view:{lat:focus.lat,lng:focus.lng,zoom:15}};
  if(validMapView(initial))return {view:{...initial}};
  const b=pointsBounds(points);
  // A local line/area gets its own overview; a national or inter-city selection starts in Tokyo.
  if(b && b.north-b.south<=1.5 && b.east-b.west<=1.5)
    return {view:{lat:(b.south+b.north)/2,lng:(b.west+b.east)/2,zoom:points.length===1?15:11},fit:points.length>1?b:undefined};
  return {view:{lat:MAP_CITIES[0].lat,lng:MAP_CITIES[0].lng,zoom:12}};
}
export function visibleMapPoints(points:readonly MapPoint[], b:{south:number;west:number;north:number;east:number}) {
  return points.filter(({stop:s})=>s.lat>=b.south && s.lat<=b.north && s.lng>=b.west && s.lng<=b.east);
}
export type MapGroup = {points:MapPoint[]; lat:number; lng:number};
/** Limit DOM density, not coverage. Every point remains in exactly one screen-space group. */
export function groupMapPoints(points:readonly MapPoint[], project:(lat:number,lng:number)=>{x:number;y:number}, cell=72): MapGroup[] {
  const groups=new Map<string,MapGroup>();
  const size=Number.isFinite(cell)&&cell>0?cell:72;
  for(const p of points){const xy=project(p.stop.lat,p.stop.lng);if(!Number.isFinite(xy.x)||!Number.isFinite(xy.y))continue;
    const key=`${Math.floor(xy.x/size)}:${Math.floor(xy.y/size)}`;
    let g=groups.get(key);if(!g){g={points:[],lat:0,lng:0};groups.set(key,g);}g.points.push(p);g.lat+=p.stop.lat;g.lng+=p.stop.lng;
  }
  return [...groups.values()].map(g=>({...g,lat:g.lat/g.points.length,lng:g.lng/g.points.length}));
}
/** Only escaped markup is returned. Labels are the parent's route-specific confirmation text. */
export function mapChoiceMarkup(choice:MapChoice) {
  return `<strong>${stopLabel(choice.stop)}</strong><span class="station-map-route">${esc(choice.label)}</span><span class="station-map-confirm">確認揀呢個站</span>`;
}
