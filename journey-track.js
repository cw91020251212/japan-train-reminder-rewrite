/* Journey-only geographic traces. No DOM, fetch, map library, or global cache.
 * API: await window.JTRJourneyTrack.trace({pathId, company, line, stops}, loadJSON)
 * loadJSON(relativePath) returns parsed local JSON. Stops are in ridden order;
 * include intermediate stops to disambiguate rings/branches. coords are [lat,lng].
 * Render EACH piece separately; kind=guide MUST be dashed (dashArray supplied).
 * source-gap guides join successive clipped geometry endpoints ONLY, never a
 * full station-pair chord over a partial track. Unverifiable/offline pairs use
 * exact station-to-station guides. complete means all pairs reach their nearby
 * projections without a source gap, not exact platform-coordinate coverage.
 * Regional index + topologyVerified feature are required for solid track.
 * Legacy manifest geometry is ONLY a routing scaffold, intersected with runtime
 * certified source edges; it can never itself authorize a solid segment.
 * Deliberately conservative: <=250m station snap, no inferred gap connections,
 * <=3x air distance +300m detour; ambiguous junctions fall back to guides.
 */
(() => {
  'use strict';
  if (window.JTRJourneyTrack) return;
  const BASE = 'data/official-geometry-region/';
  // Coordinator-owned supplemental corridor. No arbitrary asset URL or line
  // alias is accepted. Each feature must identify the EXACT service pathId,
  // company and line and carry the standard topology/source/license fields.
  // CHUO DATA AGENT CONTRACT: GeoJSON FeatureCollection; properties:
  // routeId: one of the two keys below (one feature per service),
  // company: '東日本旅客鉄道', line: EXACT data/lines.json service line,
  // confidence: 'verified', topologyVerified: true,
  // geometrySource: 'MLIT N02-2025 RailroadSection', license: 'CC-BY-4.0',
  // sourceUrl: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html'.
  // Geometry is original detailed LineString/MultiLineString [lng,lat] only;
  // retain disconnected parts, never station chords. No real corridor was
  // present when this registry was added: integration must test the final asset.
  const SERVICE_SOURCES=Object.freeze({
    'jre-chuo-rapid-weekday-tokyo-mitaka':'data/chuo-service/chuo-tokyo-mitaka-n02.geojson',
    'jre-chuo-rapid-holiday-tokyo-mitaka':'data/chuo-service/chuo-tokyo-mitaka-n02.geojson'
  });
  const valid = p => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180;
  const coord = s => s && valid([s.lat, s.lng]) ? [s.lat, s.lng] : null;
  const dist = (a, b) => {
    const r = Math.PI / 180, x = (b[1] - a[1]) * Math.cos((a[0] + b[0]) * r / 2), y = b[0] - a[0];
    return Math.hypot(x, y) * 111195;
  };
  function project(p, a, b) {
    const c = Math.cos(p[0] * Math.PI / 180), x = (b[1] - a[1]) * c, y = b[0] - a[0];
    const t = Math.max(0, Math.min(1, ((p[1] - a[1]) * c * x + (p[0] - a[0]) * y) / (x*x + y*y || 1)));
    const q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    return {t, q, d: dist(p, q)};
  }
  const key = p => p.join(','); // Exact shared coordinates only: never snap gap endpoints.
  function segments(collection, leg, routeId, geometryId, legacy = false) {
    const out = [];
    for (const f of collection?.features || []) {
      const p = f.properties || {};
      const osmCertified = p.geometrySource === 'OpenStreetMap' && p.confidence === 'verified' && p.relationId === 5376382 && p.license === 'ODbL-1.0'
        && Array.isArray(p.stationCodeOrders) && p.stationCodeOrders.length === 2 && p.stationCodeOrders.every(order => order.length === 30 && new Set(order).size === 30 && order.every(code=>/^JY(0[1-9]|[12]\d|30)$/.test(code)))
        && Array.isArray(p.stationMatches) && p.stationMatches.length===2 && p.stationMatches.every((matches,i)=>matches.length===30 && matches.every(m=>p.stationCodeOrders[i].includes(m.code) && typeof m.name==='string' && f.geometry?.coordinates?.[i]?.some(v=>key(v)===key(m.coordinates))))
        && f.geometry?.coordinates?.every(line => key(line[0]) === key(line.at(-1)));
      if (p.routeId !== routeId || p.company !== leg.company || p.line !== leg.line || !(p.topologyVerified === true || osmCertified) || (geometryId && f.id !== geometryId)) continue;
      if (!legacy && p.confidence !== 'verified' && p.geometrySource !== 'OpenStreetMap') continue;
      const g = f.geometry || {}, lines = g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
      for (const line of lines || []) {
        // Reject malformed components in their entirety, not by deleting vertices.
        if (!Array.isArray(line) || !line.every(v => valid([v[1], v[0]]))) continue;
        const coords = line.map(v => [v[1], v[0]]);
        for (let i = 1; i < coords.length; i++) if (dist(coords[i-1], coords[i]) > 0) out.push([coords[i-1], coords[i]]);
      }
    }
    return out;
  }
  function graph(edges) {
    const nodes = new Map(), unique = new Map();
    const node = p => { const k = key(p); if (!nodes.has(k)) nodes.set(k, {p, links: []}); return k; };
    for (const [a,b] of edges) {
      const ka = node(a), kb = node(b), id = [ka,kb].sort().join('|');
      if (unique.has(id)) continue;
      const e = {a,b,ka,kb,w:dist(a,b),id}; unique.set(id,e);
      nodes.get(ka).links.push({to:kb,e}); nodes.get(kb).links.push({to:ka,e});
    }
    return {nodes, edges:[...unique.values()]};
  }
  function nearest(g, p) {
    let best;
    for (const e of g.edges) { const v = project(p,e.a,e.b); if (!best || v.d < best.d) best = {...v,e}; }
    return best && best.d <= 250 ? best : null;
  }
  function route(g, a, b) {
    const pa = nearest(g,a), pb = nearest(g,b);
    if (!pa || !pb) return null;
    // Virtual projection nodes split their edges; they never join distinct tracks.
    const edges = g.edges.flatMap(e => {
      const cuts = [{t:0,q:e.a},{t:1,q:e.b}];
      if (pa.e === e) cuts.push(pa); if (pb.e === e) cuts.push(pb);
      cuts.sort((x,y)=>x.t-y.t);
      return cuts.slice(1).map((v,i)=>[cuts[i].q,v.q]).filter(([x,y])=>dist(x,y)>1e-8);
    });
    const h = graph(edges), start = key(pa.q), end = key(pb.q);
    if (start === end) return null;
    const costs = new Map([[start,0]]), prev = new Map(), done = new Set();
    while (true) {
      let here, cost = Infinity;
      for (const [k,v] of costs) if (!done.has(k) && v < cost) {here=k;cost=v;}
      if (here === undefined) return null;
      if (here === end) break;
      done.add(here);
      for (const {to,e} of h.nodes.get(here)?.links || []) {
        const n = cost + e.w;
        if (n < (costs.get(to) ?? Infinity)) {costs.set(to,n);prev.set(to,here);}
      }
    }
    if (costs.get(end) > dist(a,b)*3 + 300) return null;
    const keys = [end]; while (keys[0] !== start) keys.unshift(prev.get(keys[0]));
    // An unselected spur is never rendered. Interior junctions are ambiguous
    // without a service-specific topology contract; prefer an explicit guide.
    if (keys.slice(1,-1).some(k => h.nodes.get(k).links.length > 2)) return null;
    // A degree-two closed component has two arcs. Nearly equal arcs cannot
    // establish the ridden direction from two stations alone.
    const component=new Set(), pending=[start];
    while(pending.length) {const k=pending.pop();if(component.has(k))continue;component.add(k);for(const link of h.nodes.get(k)?.links || [])pending.push(link.to);}
    if([...component].every(k=>h.nodes.get(k).links.length===2)) {
      const perimeter=[...component].reduce((n,k)=>n+h.nodes.get(k).links.reduce((m,l)=>m+l.e.w,0),0)/2;
      if(perimeter-costs.get(end)<=costs.get(end)*1.1) return null;
    }
    return {coords:keys.map(k=>h.nodes.get(k).p), lengthMeters:costs.get(end), offsets:[pa.d,pb.d]};
  }
  function certifiedParts(path, source) {
    // Intersect a scaffold with ORIGINAL source edges. A tiny numeric tolerance
    // accommodates floating point projection endpoints, not geographic gaps.
    const parts = []; let along = 0;
    for (let i=1;i<path.length;i++) {
      const a=path[i-1], b=path[i], length=dist(a,b);
      for (const [u,v] of source) {
        const x=project(u,a,b), y=project(v,a,b);
        // Test infinite supporting line via the overlap endpoints as well.
        const ua=project(a,u,v), ub=project(b,u,v);
        if (!((x.d <= .02 && y.d <= .02) || (ua.d <= .02 && ub.d <= .02) || (x.d <= .02 && ub.d <= .02) || (y.d <= .02 && ua.d <= .02))) continue;
        const lo=Math.min(x.t,y.t), hi=Math.max(x.t,y.t);
        if ((hi-lo)*length <= .02) continue;
        const p=[a[0]+(b[0]-a[0])*lo,a[1]+(b[1]-a[1])*lo], q=[a[0]+(b[0]-a[0])*hi,a[1]+(b[1]-a[1])*hi];
        if (project(p,u,v).d > .02 || project(q,u,v).d > .02) continue;
        parts.push({coords:[p,q],start:along+lo*length,end:along+hi*length});
      }
      along += length;
    }
    parts.sort((a,b)=>a.start-b.start || b.end-a.end);
    const merged=[];
    for (const p of parts) {
      const last=merged.at(-1);
      if (last && p.end <= last.end+.000001) continue;
      // Only numerical equality, not a near-endpoint gap bridge.
      if (last && Math.abs(p.start-last.end)<.000001 && dist(last.coords.at(-1),p.coords[0])<.000001) {last.coords.push(p.coords[1]);last.end=p.end;}
      else merged.push(p);
    }
    return {parts:merged, length:along};
  }
  async function trace(leg, loadJSON) {
    const pieces=[], warnings=[], stops=Array.isArray(leg?.stops)?leg.stops:[];
    const result={pieces,warnings,pathId:leg?.pathId,complete:false};
    if (typeof loadJSON !== 'function') throw new TypeError('loadJSON must be a function');
    const cache=new Map(), load=p=>{if(!cache.has(p))cache.set(p,Promise.resolve().then(()=>loadJSON(p)).catch(()=>null));return cache.get(p);};
    const index=await load(BASE+'index.json');
    let entry=index?.schemaVersion===1 ? index.routes?.[leg.pathId] : null;
    const matched=e=>e && e.status==='matched' && e.confidence==='verified' && e.company===leg.company && e.line===leg.line;
    if (!matched(entry)) entry=null;
    // Exact company/line supplemental matching only; never use a nearby line.
    let supplemental;
    if (entry && !entry.geometryAsset) supplemental=Object.entries(index.routes).find(([,e])=>matched(e)&&e.geometryAsset)?.[0];
    const ids=entry ? [supplemental || leg.pathId] : [];
    result.geometryRouteIds=ids;
    let raw=[]; let attribution=entry?.attribution || '國土交通省 N02-2025'; let license=entry?.license || 'CC-BY-4.0';
    for (const id of ids) {
      const e=index.routes[id];
      if (e.geometryAsset && /^osm-derived\/[a-z0-9-]+\.geojson$/.test(e.geometryAsset)) {
        const c=await load('data/'+e.geometryAsset); raw.push(...segments(c,leg,id,e.geometryId));
        if(c) {attribution=e.attribution;license=e.license;}
      } else {
        // Load only cells near the itinerary corridor, including a 5km margin.
        const ps=stops.map(coord).filter(Boolean);
        if (!ps.length) continue;
        const minLat=Math.min(...ps.map(p=>p[0]))-.05,maxLat=Math.max(...ps.map(p=>p[0]))+.05,minLng=Math.min(...ps.map(p=>p[1]))-.06,maxLng=Math.max(...ps.map(p=>p[1]))+.06;
        const cells=Object.values(index.cells || {}).filter(c=>Array.isArray(c.bounds)&&c.bounds[0]<=maxLng&&c.bounds[2]>=minLng&&c.bounds[1]<=maxLat&&c.bounds[3]>=minLat&&/^cells\/lon-?\d+_lat-?\d+\.geojson$/.test(c.path));
        const collections=await Promise.all(cells.map(c=>load(BASE+c.path)));
        collections.forEach(c=>raw.push(...segments(c,leg,id,e.geometryId)));
      }
    }
    if(SERVICE_SOURCES[leg.pathId] && leg.company==='東日本旅客鉄道') {
      const collection=await load(SERVICE_SOURCES[leg.pathId]);
      const features=(collection?.features || []).filter(f=>f.properties?.geometrySource==='MLIT N02-2025 RailroadSection' && ['CC-BY-4.0','CC BY 4.0'].includes(f.properties.license)
        && f.properties.sourceUrl==='https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html');
      const source=segments({features},leg,leg.pathId,null);
      if(source.length) {raw=source;result.geometryRouteIds=[leg.pathId];attribution='國土交通省 N02-2025';license='CC-BY-4.0';}
    }
    const g=graph(raw);
    let scaffold, orderedScaffold;
    if (entry && !entry.geometryAsset) {
      const manifest=await load('data/official-geometry/manifest.json'), r=manifest?.schemaVersion===1?manifest.routes?.[leg.pathId]:null;
      if(r?.geometryStatus==='matched' && /^routes-\d+\.geojson$/.test(r.shard)) {
        const collection=await load('data/official-geometry/'+r.shard);
        scaffold=graph(segments(collection,leg,leg.pathId,r.geometryId,true));
        const f=collection?.features?.find(f=>f.id===r.geometryId && f.properties?.routeId===leg.pathId && f.properties.company===leg.company && f.properties.line===leg.line && f.properties.topologyVerified===true);
        if(f?.geometry?.type==='MultiLineString' && f.properties.stationOrder?.length===f.geometry.coordinates.length+1) orderedScaffold=f;
      }
    }
    let verified=0;
    for(let i=0;i<stops.length-1;i++) {
      const a=coord(stops[i]),b=coord(stops[i+1]), meta={fromIndex:i,toIndex:i+1,fromId:stops[i]?.id,toId:stops[i+1]?.id};
      if(!a||!b) {warnings.push({code:'invalid-stop',...meta});continue;}
      if(dist(a,b)<.01) {verified++;continue;}
      let pairScaffold;
      if(orderedScaffold) {
        const names=orderedScaffold.properties.stationOrder, x=names.indexOf(stops[i].name), y=names.indexOf(stops[i+1].name);
        if(x>=0 && y>=0 && Math.abs(x-y)===1 && names.lastIndexOf(stops[i].name)===x && names.lastIndexOf(stops[i+1].name)===y) {
          const f={...orderedScaffold,geometry:{type:'LineString',coordinates:orderedScaffold.geometry.coordinates[Math.min(x,y)]}};
          pairScaffold=graph(segments({features:[f]},leg,leg.pathId,f.id,true));
        }
      }
      const path=route(g,a,b) || (pairScaffold && route(pairScaffold,a,b)) || (scaffold && route(scaffold,a,b));
      let complete=false;
      if(path) {
        const clipped=certifiedParts(path.coords,raw);
        let cursor=0, previous=path.coords[0];
        for(const part of clipped.parts) {
          if(part.start-cursor>.000001) pieces.push({...meta,kind:'guide',coords:[previous,part.coords[0]],dashArray:'6 6',reason:'source-gap',lengthMeters:part.start-cursor});
          pieces.push({...meta,kind:'track',coords:part.coords,lengthMeters:part.end-part.start,attribution,license,dashArray:null});
          previous=part.coords.at(-1);cursor=part.end;
        }
        if(clipped.length-cursor>.000001) pieces.push({...meta,kind:'guide',coords:[previous,path.coords.at(-1)],dashArray:'6 6',reason:'source-gap',lengthMeters:clipped.length-cursor});
        complete=clipped.parts.length===1 && clipped.parts[0].start<.000001 && Math.abs(clipped.parts[0].end-clipped.length)<.000001;
      }
      if(complete) verified++;
      else {if(!path)pieces.push({...meta,kind:'guide',coords:[a,b],dashArray:'6 6',reason:'unverifiable-route'});warnings.push({code:path?'source-gap':'unverifiable-route',...meta});}
    }
    result.complete=stops.length>=2 && verified===stops.length-1;
    return result;
  }
  window.JTRJourneyTrack=Object.freeze({trace});
})();
