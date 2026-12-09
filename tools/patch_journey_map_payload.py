#!/usr/bin/env python3
"""Selected JP map payloads/actions only; no HTML, GPS, history or picker edits.

Exact old-handler assertions preserve the existing outgoing transfer identity.
The schematic point builder is lifted unchanged into a shared function. Direct
journeys use real selected options, never DOM rows or a station-name lookup.
"""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
HOST = ROOT / '_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js'
MARKER = 'function jtrDirectJourneyMapV1('
OLD = '''jtrDiagramPreviewV1=(point,event)=>{let id=point.transfer&&point.transfer.sameName&&n.legs[point.legIndex]?.option.origin.id===point.transfer.to.id?point.transfer.to.id:point.id,row=eI.get(id),line=row&&row.pathId?A(row.pathId):null,coord=line&&Number.isInteger(row.lineIndex)?line.stations[row.lineIndex]:null;if(!coord){for(let leg of n.legs){let index=leg.rows.findIndex(item=>item.id===id);if(index>=0){row=leg.rows[index];line=leg.option.baseLine;coord=line.stations[index];break}}}window.JTRStationPreview?.open({id:row?.id||id,name:row?.name||point.name,company:row?.company||point.company,line:row?.line||point.line,pathId:row?.pathId,lineIndex:row?.lineIndex,lat:coord?.lat,lng:coord?.lng,color:point.color,tracks:line?.vertices?[line.vertices]:[]},event.currentTarget)}'''
V1 = '''jtrDiagramPreviewV1=(point,event)=>{const station=jtrJourneyMapStationV1(n,point),index=s.points.findIndex(row=>row.key===point.key),journey=jtrJourneyMapPayloadV1(n,s.points,index);window.JTRStationPreview?.open({...station,...journey?{journey}:{}},event.currentTarget)}'''
NEW = '''jtrDiagramPreviewV1=(point,event)=>{const station=jtrJourneyMapStationV1(n,point),index=s.points.findIndex(row=>row.key===point.key),journey=jtrJourneyMapPayloadV1(n,s.points,index,null===t);window.JTRStationPreview?.open({...station,...journey?{journey}:{}},event.currentTarget)}'''
SVG_V1 = 'const matches=jtrJourney?.stops.map((stop,stopIndex)=>({stop,stopIndex})).filter(item=>item.stop.id===row?.id&&(jtrJourneyLeg===null||item.stop.legIndex===jtrJourneyLeg))||[];const chosen=matches.length===1?matches[0]:null;'
SVG_V2 = 'const matches=jtrJourney?.stops.map((stop,stopIndex)=>({stop,stopIndex})).filter(item=>item.stop.id===row?.id&&(jtrJourneyLeg===null||item.stop.legIndex===jtrJourneyLeg)||jtrJourneyLeg!==null&&item.stop.transfer?.from.id===row?.id&&item.stop.legIndex===jtrJourneyLeg+1)||[];const occurrence=jtrRows.slice(0,index).filter(item=>item.id===row?.id).length,chosen=matches[occurrence]||null;'
HELPERS = '''function jtrJourneyMapStationV1(route,point){
  // This is the original same-name outgoing-platform identity rule.
  const id=point.transfer&&point.transfer.sameName&&route.legs[point.legIndex]?.option.origin.id===point.transfer.to.id?point.transfer.to.id:point.id;
  let row=eI.get(id),line=row&&row.pathId?A(row.pathId):null,coord=line&&Number.isInteger(row.lineIndex)?line.stations[row.lineIndex]:null;
  if(!coord){const leg=route.legs[point.legIndex],index=leg?.option.rows.findIndex(item=>item.id===id);if(index>=0){row=leg.option.rows[index];line=leg.option.baseLine;coord=line.stations[index]}}
  return {id:row?.id||id,name:row?.name||point.name,company:row?.company||point.company,line:row?.line||point.line,pathId:row?.pathId,lineIndex:row?.lineIndex,lat:coord?.lat,lng:coord?.lng,color:point.color,tracks:line?.vertices?[line.vertices]:[]};
}
function jtrJourneyMapLegsV1(option,legIndex=0){
  // Through-service options retain both platforms in their original segments.
  const segments=option.journeySegments||[{rows:option.rows,line:option.baseLine}];
  return segments.map((segment,index)=>{
    const first=segment.rows[0],color=eu(first.company,first.line,legIndex+index);
    const stops=segment.rows.map((row,rowIndex)=>{const source=eI.get(row.id)||row,coord=segment.line.stations[rowIndex];return {id:row.id,name:row.name,lat:coord?.lat,lng:coord?.lng,pathId:source.pathId,lineIndex:source.lineIndex,company:row.company,line:row.line}});
    return {pathId:first.pathId,company:first.company,line:first.line,color,stops};
  });
}
function jtrJourneyMapValidV1(journey){
  return journey&&journey.stops.length>0&&journey.legs.length>0&&journey.legs.every(leg=>leg.stops.length&&leg.stops.every(stop=>Number.isFinite(stop.lat)&&Number.isFinite(stop.lng)))&&journey.stops.every(stop=>Number.isFinite(stop.lat)&&Number.isFinite(stop.lng));
}
function jtrJourneyMapPayloadV1(route,points,index,proposed=false){
  if(!Number.isInteger(index)||index<0||index>=points.length)return null;
  const offsets=[],legs=[];route.legs.forEach((leg,legIndex)=>{offsets.push(legs.length);legs.push(...jtrJourneyMapLegsV1(leg.option,legIndex))});
  const stops=points.map(point=>{
    const station=jtrJourneyMapStationV1(route,point),offset=offsets[point.legIndex];
    const segmentCount=(route.legs[point.legIndex].option.journeySegments||[1]).length;
    let legIndex=offset;
    if(segmentCount>1){const match=legs.slice(offset,offset+segmentCount).findIndex(leg=>leg.pathId===station.pathId);if(match>=0)legIndex+=match}
    const transfer=point.transfer?{...point.transfer,from:{...point.transfer.from,...e5(point.transfer.from)},to:{...point.transfer.to,...e5(point.transfer.to)}}:undefined;
    return {...station,key:point.key,rowId:point.id,role:point.kind==="station"?"stop":point.kind,legIndex,...transfer?{transfer}:{}};
  });
  const journey={key:String(route.key),legs,stops,index,proposed};
  return jtrJourneyMapValidV1(journey)?journey:null;
}
function jtrDirectJourneyMapV1(option,rows=option?.rows,proposed=false){
  if(!option||!rows?.length)return null;
  const legs=jtrJourneyMapLegsV1(option),positions=new Map();
  option.rows.forEach((row,index)=>{const key=row.id;const list=positions.get(key)||[];list.push(index);positions.set(key,list)});
  const used=new Map();
  const stops=rows.map((row,index)=>{
    const occurrence=used.get(row.id)||0;used.set(row.id,occurrence+1);
    const source=eI.get(row.id)||row,position=positions.get(row.id)?.[occurrence],coord=e5(source)||option.baseLine.stations[position];
    const legIndex=Math.max(0,legs.findIndex(leg=>leg.pathId===source.pathId));
    const role=index===0?"origin":index===rows.length-1?"destination":"stop";
    return {id:row.id,name:row.name,lat:coord?.lat,lng:coord?.lng,pathId:source.pathId,lineIndex:source.lineIndex,company:row.company,line:row.line,color:legs[legIndex].color,role,legIndex,key:row.id+":"+index};
  });
  const journey={key:String(option.key),legs,stops,index:0,proposed};
  return jtrJourneyMapValidV1(journey)?journey:null;
}
function jtrOpenJourneyMapV1(journey,index,event){
  const stop=journey?.stops[index];if(!stop)return;
  window.JTRStationPreview?.open({...stop,journey:{...journey,index}},event.currentTarget);
}
function jtrJourneyMapButtonV1(props){
  const {journey}=props;if(!journey)return null;
  return(0,l.jsx)("button",{type:"button",className:"secondary jtr-journey-map-button","data-open-journey-map":"on","data-journey-proposed":journey.proposed?"true":"false",onClick:event=>jtrOpenJourneyMapV1(journey,0,event),children:"全程地圖"});
}
'''


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else HOST
    text = path.read_text()
    cache_old = '?v=map-selection-20261209-v1&'
    cache_new = '?v=journey-map-v1&'
    cache_changed = False
    if text.count(cache_old) == 1:
        text = text.replace(cache_old, cache_new, 1)
        cache_changed = True
    elif text.count(cache_new) + text.count('?v=simple-journey-v1&') != 1:
        raise SystemExit('Expected one host picker cache-buster; no file written')
    if MARKER in text:
        if text.count(MARKER) != 1 or text.count(NEW) != 1 or OLD in text or text.count('data-open-journey-map') != 1:
            raise SystemExit('Incomplete journey payload patch; no file written')
        if text.count(SVG_V1) == 1:
            text = text.replace(SVG_V1, SVG_V2, 1)
            subprocess.run(['node', '--check'], input=text, text=True, check=True)
            path.write_text(text)
            print('Updated selected ride-map occurrence/transfer identity:', path)
            return
        if text.count(SVG_V2) != 1:
            raise SystemExit('Expected selected ride-map identity anchor; no file written')
        if cache_changed:
            subprocess.run(['node', '--check'], input=text, text=True, check=True)
            path.write_text(text)
            print('Updated host picker journey-map cache-buster:', path)
            return
        print('Journey map payload/actions already applied:', path)
        return

    def replace(old, new):
        nonlocal text
        if text.count(old) != 1:
            raise SystemExit('Expected exactly one old anchor; no file written: ' + old[:140])
        text = text.replace(old, new, 1)

    if OLD in text:
        replace(OLD, NEW)
    elif V1 in text:
        replace(V1, NEW)
        start = text.index('function jtrJourneyMapStationV1(')
        end = text.index('function eY(e){', start)
        text = text[:start] + text[end:]
    else:
        raise SystemExit('Expected original preview or complete v1 payload handler; no file written')

    # Lift the unchanged old point builder so reminder-only views can use the
    # same logical rows without needing a mounted schematic or DOM row.
    start_anchor = 'jtrBase=(0,a.useMemo)(()=>'
    end_anchor = ',[n]),[jtrRowSizes'
    if text.count(start_anchor) != 1 or text.count(end_anchor) != 1:
        raise SystemExit('Expected one unchanged schematic point builder; no file written')
    start = text.index(start_anchor)
    end = text.index(end_anchor, start)
    expression = text[start + len(start_anchor):end]
    if not expression.startswith('(function(e){') or not expression.endswith(')(n)'):
        raise SystemExit('Unexpected schematic point builder; no file written')
    points_helper = 'function jtrJourneyMapPointsV1(n){return ' + expression + '}\n'
    text = text[:start] + start_anchor + 'jtrJourneyMapPointsV1(n)' + text[end:]
    replace('function eY(e){', HELPERS + points_helper + 'function eY(e){')

    # Preserve each through-service segment before the existing merge omits its
    # duplicate boarding platform. No routing decision or geometry is changed.
    replace('baseLine:o,rows:d,direction:"forward",officialStops:null,serviceName:l,pathIds:e}',
            'baseLine:o,rows:d,journeySegments:a,direction:"forward",officialStops:null,serviceName:l,pathIds:e}')

    replace('children:f?"← 返回":"全畫面"})]})]}),(0,l.jsxs)("details",{className:"jp-diagram-reader",',
            'children:f?"← 返回":"全畫面"})]})]}),(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrJourneyMapPayloadV1(n,s.points,0,null===t)}),(0,l.jsxs)("details",{className:"jp-diagram-reader",')

    # Real direct/ticket/map-selected setup, including a selected short option
    # for which the reminder's minimum-stop proof U is unavailable.
    replace('H&&(0,l.jsxs)(l.Fragment,{children:[(0,l.jsxs)("p",{className:"journey-line",',
            'H&&(0,l.jsxs)(l.Fragment,{children:[(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrDirectJourneyMapV1(H,U?U.rows:H.rows,!0)}),(0,l.jsxs)("p",{className:"journey-line",')
    replace('children:[e.name,n===U.triggerIndex&&(0,l.jsx)("strong",{children:" 提醒點"})]',
            'children:[(0,l.jsx)("button",{type:"button",className:"text-button","data-station-preview-trigger":U.rows[n]?.id,onClick:event=>jtrOpenJourneyMapV1(jtrDirectJourneyMapV1(H,U.rows,!0),n,event),children:e.name}),n===U.triggerIndex&&(0,l.jsx)("strong",{children:" 提醒點"})]')

    # Parent selected reminder route. nv is the WHOLE applied itinerary, not the
    # current nK transfer leg; nK alone is the applied direct selected option.
    replace('let tR=null!==tm&&tm>=2?tm-2:null,',
            'let jtrSelectedJourneyV1=nv?jtrJourneyMapPayloadV1(nv,jtrJourneyMapPointsV1(nv).points,0,!1):nK?jtrDirectJourneyMapV1(nK.option,nK.rows,!1):null;let tR=null!==tm&&tm>=2?tm-2:null,')
    replace('ref:nQ,children:[(0,l.jsxs)("div",{className:"ride-toolbar",',
            'ref:nQ,children:[(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrSelectedJourneyV1}),(0,l.jsxs)("div",{className:"ride-toolbar",')
    # Also available if a direct start has been applied but GPS remains idle.
    replace('nK&&"idle"===ek&&eH&&eV&&(0,l.jsx)("div",',
            '!nv&&nK&&"idle"===ek&&(0,l.jsx)(jtrJourneyMapButtonV1,{journey:jtrSelectedJourneyV1}),nK&&"idle"===ek&&eH&&eV&&(0,l.jsx)("div",')

    replace('stationRows:nK?nK.rows:tu&&tu.pathId?S(tu.pathId):[],here:',
            'stationRows:nK?nK.rows:tu&&tu.pathId?S(tu.pathId):[],journey:jtrSelectedJourneyV1,journeyLegIndex:nv?ny:null,here:')
    replace('let{line:o,stationRows:jtrRows=[],here:d,',
            'let{line:o,stationRows:jtrRows=[],journey:jtrJourney=null,journeyLegIndex:jtrJourneyLeg=null,here:d,')
    replace('if(!coord)return;window.JTRStationPreview?.open({id:row?.id,name:coord.name,',
            'if(!coord)return;const matches=jtrJourney?.stops.map((stop,stopIndex)=>({stop,stopIndex})).filter(item=>item.stop.id===row?.id&&(jtrJourneyLeg===null||item.stop.legIndex===jtrJourneyLeg))||[];const chosen=matches.length===1?matches[0]:null;const journey=chosen?{...jtrJourney,index:chosen.stopIndex}:null;window.JTRStationPreview?.open({id:row?.id,name:coord.name,')
    replace('tracks:o.vertices?[o.vertices]:[]},event.currentTarget)},[p,f]=',
            'tracks:o.vertices?[o.vertices]:[],...journey?{journey}:{}},event.currentTarget)},[p,f]=')

    replace(SVG_V1, SVG_V2)
    subprocess.run(['node', '--check'], input=text, text=True, check=True)
    path.write_text(text)
    print('Patched selected JP journey payload/actions:', path)


if __name__ == '__main__':
    main()
