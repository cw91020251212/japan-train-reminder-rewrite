#!/usr/bin/env python3
"""Build Chuo rapid service patterns from saved JR East evidence and MLIT N02.

First extraction: --n02-directory /path/to/unzipped/N02-25_GML.
Thereafter no network/source checkout required. --check proves byte reproducibility.
Never edits the application bundle or HTML; patch_chuo_catalog.py owns that hook.
"""
from __future__ import annotations
import argparse
from collections import defaultdict
import hashlib
import heapq
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/chuo-service'
COMPANY = '東日本旅客鉄道'
BASE = 'jre-chuo-rapid-'
IDS = [BASE+'weekday-tokyo-mitaka', BASE+'holiday-tokyo-mitaka']
NAMES = '東京 神田 御茶ノ水 四ツ谷 新宿 中野 高円寺 阿佐ヶ谷 荻窪 西荻窪 吉祥寺 三鷹'.split()
SOURCE_URL = 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html'
LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/'

def encode(value):
    return json.dumps(value, ensure_ascii=False, separators=(',', ':'))+'\n'

def metres(a, b):
    r = math.pi/180
    h = math.sin((b[1]-a[1])*r/2)**2+math.cos(a[1]*r)*math.cos(b[1]*r)*math.sin((b[0]-a[0])*r/2)**2
    return 12742000*math.asin(min(1, math.sqrt(h)))

def extract(directory):
    paths = {name: next(directory.rglob('N02-25_'+name+'.geojson')) for name in ['Station','RailroadSection']}
    selected = {}
    hashes = {}
    for kind, path in paths.items():
        hashes[kind] = hashlib.sha256(path.read_bytes()).hexdigest()
        features = []
        for i, original in enumerate(json.loads(path.read_text())['features']):
            p = original['properties']; c = original['geometry']['coordinates']
            if p['N02_004'] != COMPANY:
                continue
            keep = (p['N02_005'] in NAMES and (p['N02_003']=='中央線' or p['N02_005']=='東京' and p['N02_003']=='東北線')) if kind=='Station' else p['N02_003'] in ['中央線','東北線','東海道線'] and all(139.55<=v[0]<=139.78 and 35.67<=v[1]<=35.713 for v in c)
            if keep:
                feature = dict(original, id='N02-25-'+kind+':'+str(i))
                features.append(feature)
        selected[kind] = {'type':'FeatureCollection','source':SOURCE_URL,'license':'CC-BY-4.0','attribution':'国土交通省 国土数値情報 鉄道データ N02-2025','sourceFileSha256':hashes[kind],'features':features}
    OUT.mkdir(parents=True, exist_ok=True)
    for kind, obj in selected.items():
        (OUT/('n02-'+kind.lower()+'-source.geojson')).write_text(encode(obj))


def station_records():
    fs = json.loads((OUT/'n02-station-source.geojson').read_text())['features']
    chosen = []
    for name in NAMES:
        # Tokyo is a terminal-complex position on the legally named Tohoku line.
        # No claim that N02 resolves Chuo rapid's particular elevated platform.
        candidates = [f for f in fs if f['properties']['N02_005']==name and f['properties']['N02_003']==('東北線' if name=='東京' else '中央線')]
        if name=='東京':
            f = next(f for f in candidates if f['id']=='N02-25-Station:7855')
        else:
            f = min(candidates, key=lambda x:int(x['id'].split(':')[-1]))
        c = f['geometry']['coordinates']
        lat = round(sum(v[1] for v in c)/len(c), 6)
        lng = round(sum(v[0] for v in c)/len(c), 6)
        chosen.append({'name':name,'lat':lat,'lng':lng,'n02FeatureId':f['id'],'n02StationCode':f['properties']['N02_005c'],'n02Line':f['properties']['N02_003'],'coordinateMethod':'arithmetic mean of source platform-line vertices; terminal-complex position for Tokyo'})
    return chosen


def corridor(stations):
    fs = json.loads((OUT/'n02-railroadsection-source.geojson').read_text())['features']
    adj = defaultdict(list)
    coords = {}
    def key(p): return tuple(round(v, 5) for v in p)
    for f in fs:
        c = f['geometry']['coordinates']
        for a,b in zip(c,c[1:]):
            ka,kb = key(a),key(b); coords[ka]=a;coords[kb]=b
            d = metres(a,b)
            adj[ka].append((kb,d,f['id']));adj[kb].append((ka,d,f['id']))
    # Nearest original source vertex, never a guessed chord or smoothing.
    # Platform means are kept separately; these matches must be within 150 m.
    nodes = [min(coords,key=lambda n:metres((s['lng'],s['lat']),coords[n])) for s in stations]
    snap = [metres((s['lng'],s['lat']),coords[n]) for s,n in zip(stations,nodes)]
    assert max(snap)<150, snap
    path=[];source_ids=[];legs=[]
    for i,(start,end) in enumerate(zip(nodes,nodes[1:])):
        dist={start:0};prev={};heap=[(0,start)]
        while heap:
            d,node=heapq.heappop(heap)
            if d!=dist.get(node):continue
            if node==end:break
            for other,length,fid in adj[node]:
                nd=d+length
                if nd<dist.get(other,math.inf):dist[other]=nd;prev[other]=(node,fid);heapq.heappush(heap,(nd,other))
        assert end in dist, (stations[i]['name'],stations[i+1]['name'],'source gap')
        seq=[end];fids=[];node=end
        while node!=start:
            node,fid=prev[node];seq.append(node);fids.append(fid)
        seq.reverse();fids.reverse()
        straight=metres((stations[i]['lng'],stations[i]['lat']),(stations[i+1]['lng'],stations[i+1]['lat']))
        assert dist[end]<max(2.5*straight,1000), ('detour',i,dist[end],straight)
        if path:assert path[-1]==seq[0]
        path.extend(seq if not path else seq[1:]);source_ids.extend(fids)
        legs.append({'from':stations[i]['name'],'to':stations[i+1]['name'],'lengthM':round(dist[end],2),'sourceFeatureIds':list(dict.fromkeys(fids))})
    xy=[coords[n] for n in path]
    chain=[];along=0
    for i,p in enumerate(xy):
        if i:along+=metres(xy[i-1],p)
        chain.append([p[0],p[1],round(along,3)])
    return chain, {'type':'Feature','id':'chuo-tokyo-mitaka-n02','properties':{'servicePathIds':IDS,'source':SOURCE_URL,'license':'CC-BY-4.0','licenseUrl':LICENSE_URL,'attribution':'国土交通省 国土数値情報 鉄道データ N02-2025; adapted by selecting a connected corridor through ordered station positions','basisDate':'2025-12-31','coordinateReference':'JGD2011 geographic longitude, latitude','geometryMeaning':'N02 mapped rail corridor, not a platform/individual-track survey','sourceFeatureIds':list(dict.fromkeys(source_ids)),'stationSnapToOriginalVertexM':[round(d,2) for d in snap],'orderedHops':legs},'geometry':{'type':'LineString','coordinates':xy}}


def build():
    evidence=json.loads((OUT/'jr-east-stopping-pattern-evidence.json').read_text())
    stations=station_records();vertices,feature=corridor(stations)
    original_rows=[r for r in json.loads((ROOT/'data/stations.json').read_text()) if r.get('pathId') not in IDS]
    lines=[];rows=[]
    for pattern,path_id in zip(evidence['patterns'],IDS):
        stop_names=pattern['stops']; stops=[s for s in stations if s['name'] in stop_names]
        assert [s['name'] for s in stops]==stop_names
        label='中央線快速（'+('平日' if 'weekday' in path_id else '土休日')+'・東京〜三鷹区間）'
        line={'id':path_id,'company':COMPANY,'line':label,'source':'JR東日本 快速停車パターン + 国土交通省 N02-2025','sourceUrl':pattern['url'],'servicePattern':pattern['calendar'],'scope':'東京〜三鷹区間; 列車の運転区間全体や終点を表さない','calendarNotice':'平日・土休日の停車パターンを別々に表示。日付による自動選別や時刻表検索は行わない。','coordinateSource':SOURCE_URL,'coordinateLicense':'CC-BY-4.0','geometryId':'chuo-tokyo-mitaka-n02','stations':[{'name':s['name'],'lat':s['lat'],'lng':s['lng']} for s in stops],'vertices':vertices}
        lines.append(line)
        for index,s in enumerate(stops):
            matches=[r for r in original_rows if r['id'].endswith(':'+s['n02StationCode']) and r['name']==s['name'] and r['company']==COMPANY and r['line']==s['n02Line']]
            assert len(matches)==1, ('ambiguous original station classification',s,matches)
            prior=matches[0]
            rows.append({'id':path_id+':stop:'+str(index).zfill(2),'name':s['name'],'company':COMPANY,'line':label,'grade':prior['grade'],'reason':prior['reason'],'rideable':prior['rideable'],'classificationSourceId':prior['id'],'classificationMethod':'Inherited unchanged from exact original N02 station code, operator, source line and canonical name','pathId':path_id,'lineIndex':index,'source':pattern['url']})
    service_features=[]
    for line in lines:
        properties=dict(feature['properties'],routeId=line['id'],company=COMPANY,line=line['line'],confidence='verified',topologyVerified=True,geometrySource='MLIT N02-2025 RailroadSection',sourceUrl=SOURCE_URL)
        service_features.append({'type':'Feature','id':line['id'],'properties':properties,'geometry':feature['geometry']})
    supplement={'schema':1,'lines':lines,'stations':rows}
    outputs={OUT/'station-coordinate-evidence.json':encode(stations),OUT/'chuo-tokyo-mitaka-n02.geojson':encode({'type':'FeatureCollection','features':service_features}),OUT/'supplement.json':encode(supplement)}
    js='/* JR East stopping-pattern facts + MLIT N02-2025 coordinates/geometry (CC BY 4.0). See data/chuo-service/README.md. */\n(function(root){"use strict";const data='+encode(supplement).strip()+';function merge(existing,added){const ids=new Set(existing.map(row=>row.id));return existing.concat(added.filter(row=>!ids.has(row.id)))}root.JTRChuoServiceSupplement=Object.freeze({schema:data.schema,lines:data.lines,stations:data.stations,mergeCatalog(existing){return merge(existing,data.stations)},mergeLines(existing){return merge(existing,data.lines)}});})(typeof window!=="undefined"?window:globalThis);\n'
    outputs[ROOT/'chuo-service-supplement.js']=js
    for filename,key in [('lines.json','lines'),('stations.json','stations')]:
        path=ROOT/'data'/filename;original=json.loads(path.read_text());kept=[row for row in original if row.get('id') not in IDS and row.get('pathId') not in IDS];outputs[path]=encode(kept+supplement[key])
    litepath=ROOT/'data/lite-stations.json';lite=json.loads(litepath.read_text())
    for line in lines:
        label=COMPANY+' · '+line['line']
        if label not in lite['routes']:lite['routes'].append(label)
        route_index=lite['routes'].index(label)
        for row in [row for row in rows if row['pathId']==line['id']]:
            s=line['stations'][row['lineIndex']]
            points=[p for p in lite['points'] if p[1]==s['name'] and metres((p[3],p[2]),(s['lng'],s['lat']))<300]
            point=min(points,key=lambda p:metres((p[3],p[2]),(s['lng'],s['lat']))) if points else None
            if point is None:
                point=[row['id'],s['name'],s['lat'],s['lng'],1,[row['id']],[route_index]];lite['points'].append(point)
            else:
                if row['id'] not in point[5]:point[5].append(row['id'])
                if route_index not in point[6]:point[6].append(route_index)
    outputs[litepath]=encode(lite)
    # Register the same verified corridor for the live geographic selector.
    indexpath=ROOT/'data/official-geometry-region/index.json';idx=json.loads(indexpath.read_text())
    cellpath=ROOT/'data/official-geometry-region/cells/lon69_lat35.geojson';cell=json.loads(cellpath.read_text());cell['features']=[f for f in cell['features'] if f['id'] not in IDS]
    for line in lines:
        meta={'status':'matched','confidence':'verified','geometryId':line['id'],'company':COMPANY,'line':line['line'],'source':SOURCE_URL,'license':'CC-BY-4.0','matchConfidence':'Connected original N02 vertices through all ordered corridor stops; mapped corridor, not individual platform track'}
        idx['routes'][line['id']]=meta
        cell['features'].append({'type':'Feature','id':line['id'],'properties':dict(meta,routeId=line['id'],topologyVerified=True),'geometry':{'type':'MultiLineString','coordinates':[feature['geometry']['coordinates']]}})
    celltext=encode(cell);idx['cells']['lon69_lat35']['routes']=len(cell['features']);idx['cells']['lon69_lat35']['bytes']=len(celltext.encode());idx['categories']['verified']=sum(m.get('confidence')=='verified' for m in idx['routes'].values())
    outputs[indexpath]=encode(idx);outputs[cellpath]=celltext
    return outputs


def main():
    p=argparse.ArgumentParser();p.add_argument('--n02-directory',type=Path);p.add_argument('--check',action='store_true');args=p.parse_args()
    if args.n02_directory:extract(args.n02_directory)
    outputs=build()
    if args.check:
        bad=[str(path.relative_to(ROOT)) for path,text in outputs.items() if not path.exists() or path.read_text()!=text]
        if bad:raise SystemExit('Non-reproducible: '+', '.join(bad))
        print('Chuo service: all '+str(len(outputs))+' generated files byte-identical')
    else:
        for path,text in outputs.items():path.parent.mkdir(parents=True,exist_ok=True);path.write_text(text)
        print('Chuo service: wrote '+str(len(outputs))+' files; 2 patterns / 21 exact catalog identities')

if __name__=='__main__':main()
