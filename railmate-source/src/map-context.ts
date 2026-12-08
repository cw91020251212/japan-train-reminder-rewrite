import {stationChoices,type RailRoute,type Stop} from './core.ts';
import {hasCoordinates,stationText} from './location.ts';
import type {JourneyStation} from './journey.ts';
import type {CustomLegDraft} from './custom-journey.ts';

export type MapChoice={id:string;stop:Stop;label:string};
export type RouteMapChoice=MapChoice & {routeId:string;index:number};

/** Geographic display does not merge identities or create new routing edges. */
export function mapRouteChoices(lines:readonly RailRoute[], describe:(line:RailRoute)=>string): RouteMapChoice[] {
  return lines.flatMap(line=>{
    if(line.region!=='jp'||line.stops.length<2||!line.stops.every(hasCoordinates))return [];
    const context=`${describe(line)} · ${stationText(line.stops[0])} — ${stationText(line.stops.at(-1))}`;
    return line.stops.map((stop,index)=>({id:`${line.id}:${index}`,stop,label:`${context} · 第 ${index+1} 站`,routeId:line.id,index}));
  });
}

export function mapLegChoices(line:RailRoute, selection:CustomLegDraft, field:'from'|'to', describe:(line:RailRoute)=>string) {
  if(selection.routeId!==line.id)return [];
  const allowed=field==='to'?new Set(stationChoices(line,selection.from,selection.direction)):null;
  return mapRouteChoices([line],describe).filter(choice=>!allowed||allowed.has(choice.index));
}

export function mapNetworkChoices(stations:readonly JourneyStation[], exclude:string, describe:(line:RailRoute)=>string):MapChoice[] {
  return stations.filter(({id,stop})=>id!==exclude&&hasCoordinates(stop)).map(({id,stop,lines})=>({id,stop,label:lines.map(describe).join(' · ')}));
}

/** A map-based route pick also chooses boarding; same-line destination stays if valid. */
export function applyMapBoarding<T extends CustomLegDraft>(selected:T,choice:RouteMapChoice):T {
  const same=selected.routeId===choice.routeId;
  return {...selected,routeId:choice.routeId,from:choice.index,to:same&&selected.to!==choice.index?selected.to:-1,direction:same?selected.direction:1};
}
