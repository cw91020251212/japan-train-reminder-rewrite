/* Leaflet view of the chosen journey. The itinerary owns identities/order;
   neither the basemap nor the optional track source supplies station markers. */
(() => {
  'use strict';
  const coord = p => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 85 && Math.abs(p.lng) <= 180;
  const ll = p => [p.lat, p.lng];
  const palette = ['#2365a7', '#006f5c', '#974781', '#9a5221'];
  // The catalog sometimes assigns one company blue to several lines. Keep
  // distinct journey colours; the adjacent legend names each segment as well.
  const rgb=h=>{let s=h.slice(1);if(s.length===3)s=s.split('').map(c=>c+c).join('');return [0,2,4].map(i=>parseInt(s.slice(i,i+2),16))};
  const distance=(a,b)=>Math.hypot(...rgb(a).map((c,i)=>c-rgb(b)[i]));
  function legColors(legs){const used=[];for(const [i,l] of legs.entries()){
    let ink=/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(l?.color||'')?l.color:palette[i%palette.length];
    if(used.some(c=>distance(ink,c)<90))ink=[...palette,'#892f19','#693eac','#405916'].sort((a,b)=>Math.min(...used.map(c=>distance(b,c)))-Math.min(...used.map(c=>distance(a,c))))[0];
    used.push(ink);
  }return used;}
  const span = t => { const e = document.createElement('span'); e.textContent = t; return e; };
  const prefix = (s,i,n) => i === 0 ? '上車' : i === n-1 ? '落車' : s.role === 'transfer' ? '轉車' : '';
  function acceptable(j) {
    return !!j && Array.isArray(j.legs) && j.legs.length > 0 && Array.isArray(j.stops) && j.stops.length > 1 &&
      Number.isInteger(j.index) && j.index >= 0 && j.index < j.stops.length &&
      j.stops.every(s => s && typeof s.name === 'string' && s.id) && j.legs.every(l => Array.isArray(l.stops) && l.stops.length && l.stops.every(s=>s && s.id));
  }
  // Use full ordered IDs, not just the pair of terminus names. Circular lines
  // and multiple platforms can share names and even coordinates.
  const key = j => JSON.stringify([j.key,j.legs.map(l=>[l.pathId,l.stops.map(s=>s.id)]),j.stops.map(s=>s.id)]);
  function mount(map, view, j, select, loadJSON) {
    const L = window.L, stops=j.stops, legs=j.legs, inks=legColors(legs);
    let active=j.index, disposed=false, mode='overview', baseError=false, loaded=false, labels=[], revision=0, guideCount=0, overallCoords=[];
    const stopMarkers=[], boundsPoints=stops.filter(coord).map(ll), status=view.querySelector('.station-preview-status');
    legs.forEach(l=>l.stops.filter(coord).forEach(s=>boundsPoints.push(ll(s))));
    // Independent panes ensure asynchronous geometry cannot cover station rings.
    [['journeyRailPane',420],['journeyWalkPane',425],['journeyStopPane',440]].forEach(([n,z])=>{map.createPane(n).style.zIndex=z});
    const traces=L.layerGroup().addTo(map), walks=L.layerGroup().addTo(map), rings=L.layerGroup().addTo(map);
    const rendererByPane={};
    ['journeyRailPane','journeyWalkPane','journeyStopPane'].forEach(n=>{rendererByPane[n]=L.svg({pane:n,padding:.5}).addTo(map)});
    const opt=(n)=>({pane:n,renderer:rendererByPane[n]});
    const keyEl=view.querySelector('.journey-track-key');keyEl.hidden=true;keyEl.textContent='';
    function info() {
      if(disposed)return;
      const missing=stops.filter(s=>!coord(s)).length;
      status.textContent=[!loaded?'正在讀取本程路段…':guideCount?'彩色實線係已核對鐵路線形；未有線形嘅站距用點線示意，唔代表實際路軌。':'彩色實線只畫呢程實際乘搭嘅路段。',missing?`有 ${missing} 個站未有座標，保留喺站序內。`:'',baseError?'底圖暫時未能載入；本程車站仍按座標顯示。':'','地圖標記唔代表你目前嘅位置。'].filter(Boolean).join(' ');
    }
    function markMode(next){mode=next;view.dataset.journeyMap=next;view.querySelector('[data-journey-map-fit]').setAttribute('aria-pressed',String(next==='overview'));view.querySelector('[data-station-preview-center]').setAttribute('aria-pressed',String(next==='station'));}
    function fit(){if(disposed||!boundsPoints.length)return;markMode('overview');map.invalidateSize({pan:false}); const points=boundsPoints.concat(overallCoords);map.fitBounds(L.latLngBounds(points),{paddingTopLeft:[27,37],paddingBottomRight:[29,57],maxZoom:15,animate:false});}
    function detail(){const p=stops[active];if(!coord(p)||disposed)return;markMode('station');map.setView(ll(p),Math.max(15,map.getZoom()||0),{animate:false});}
    const legend=view.querySelector('.journey-map-legend'), list=view.querySelector('.journey-map-stop-list'); legend.replaceChildren();list.replaceChildren();
    const custom=legs.length===1 && legs[0].stops.length>stops.length;
    view.querySelector('.journey-map-count').textContent=`${custom?'自訂站序':'全程'} ${stops.length} 站（中途 ${stops.length-2} 站） · ${legs.length===1?'直達':`${legs.length} 段車程`}${custom?`。本段原有 ${legs[0].stops.length} 個站，地圖只圈出你揀嘅站。`:''}`;
    legs.forEach((leg,i)=>{const item=document.createElement('div');item.className='journey-legend-leg'; item.style.setProperty('--journey-ink',inks[i]);item.dataset.leg=i;
      const swatch=document.createElement('i');swatch.setAttribute('aria-hidden','true');const title=document.createElement('b');title.textContent=leg.line || `第 ${i+1} 段`;const endpoints=span(`${leg.stops[0].name} → ${leg.stops.at(-1).name}`);item.append(swatch,title,endpoints);legend.append(item);
    });
    const buttons=stops.map((s,i)=>{const li=document.createElement('li'),btn=document.createElement('button');btn.type='button';btn.dataset.index=i;btn.textContent=`${i+1}　${s.name}${prefix(s,i,stops.length)?' · '+prefix(s,i,stops.length):''}`;btn.addEventListener('click',()=>select(i));li.append(btn);list.append(li);return btn;});
    function reason(i){return prefix(stops[i],i,stops.length);}
    function updateLabels(){
      if(disposed||!map._loaded)return;
      labels.forEach(x=>map.removeLayer(x));labels=[];
      const size=map.getSize(),taken=[],seen=new Set();
      const container=map.getContainer().getBoundingClientRect();map.getContainer().querySelectorAll('.leaflet-control').forEach(el=>{const r=el.getBoundingClientRect();taken.push([{x:r.left-container.left,y:r.top-container.top,w:r.width,h:r.height}])});const fs=parseFloat(getComputedStyle(document.documentElement).fontSize)||18;
      const stationPixels=stops.filter(coord).map(s=>map.latLngToContainerPoint(ll(s)));
      const wanted=[active,...stops.map((s,i)=>i).filter(i=>reason(i))];
      for(const i of wanted){if(seen.has(i)||!coord(stops[i]))continue;seen.add(i);
        const station=stops[i],pt=map.latLngToContainerPoint(ll(station)); if(pt.x < -3 || pt.x > size.x+3 || pt.y < -3 || pt.y > size.y+3) continue;
        const chosen=i===active, text=station.name;const cx=document.createElement('canvas').getContext('2d');cx.font=`750 ${Math.max(14,fs*.85)}px system-ui`;const w=cx.measureText(text).width+17,h=Math.max(24,fs*1.4+4);
        const candidates=[['right',pt.x+12,pt.y-h/2],['left',pt.x-w-12,pt.y-h/2],['top',pt.x-w/2,pt.y-h-12],['bottom',pt.x-w/2,pt.y+12]];
        const room=candidates.filter(([,x,y])=>x>=1&&x+w<=size.x-1&&y>=1&&y+h<size.y-1&&!taken.some(([a])=>x<a.x+a.w+3&&x+w>a.x-3&&y<a.y+a.h+2&&y+h>a.y-2));
        const overlap=([,x,y])=>stationPixels.reduce((n,p)=>n+Number(p.x>=x-7&&p.x<=x+w+7&&p.y>=y-7&&p.y<=y+h+7),0);
        const rect=room.sort((a,b)=>overlap(a)-overlap(b))[0];
        if(!rect&&!chosen)continue;const [dir,x,y]=rect||candidates[pt.x>size.x/2?1:0];taken.push([{x,y,w,h},i]);
        const shift=dir==='right'?[10,0]:dir==='left'?[-10,0]:dir==='top'?[0,-10]:[0,10];
        const tip=L.tooltip({permanent:true,interactive:false,direction:dir,offset:shift,opacity:1,className:chosen?'station-preview-pin-label journey-map-focus-label':'journey-map-key-label'}).setLatLng(ll(station)).setContent(span(text)).addTo(map);labels.push(tip);
      }
    }
    stops.forEach((s,i)=>{if(!coord(s))return;
      const li=Math.max(0,Math.min(legs.length-1,s.legIndex||0)),m=L.circleMarker(ll(s),{...opt('journeyStopPane'),className:'journey-map-stop',radius:5.2,color:'#173e50',weight:2,fillColor:'#fff',fillOpacity:1,opacity:1,bubblingMouseEvents:false}).addTo(rings);
      const el=m.getElement();el.dataset.index=i;el.dataset.name=s.name;el.dataset.leg=li;el.dataset.role=s.role||'stop';el.setAttribute('aria-label',`第 ${i+1} 站 ${s.name}`);el.setAttribute('role','button');el.setAttribute('tabindex','0');el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();select(i)}});
      m.on('click',()=>select(i));stopMarkers[i]=m;
    });
    function update(index){active=index;buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===active)));
      stopMarkers.forEach((m,i)=>{if(!m)return;const focus=i===active, trans=stops[i].role==='transfer',term=i===0||i===stops.length-1;
        m.setRadius(focus?8.5:trans?7.2:term?6.5:5).setStyle({color:focus?'#46201a':trans?'#17374c':'#193b4c',weight:focus?3:trans?3.4:2,fillColor:focus?'#e8552d':trans?'#ffd56a':term?'#bce9db':'#fff'});m.getElement().setAttribute('aria-pressed',String(focus));m.getElement().classList.toggle('is-selected',focus);
      });stopMarkers[active]?.bringToFront(); if(mode==='station')detail();updateLabels();
    }
    function addWalk(a,b){if(!coord(a)||!coord(b))return;const d=map.distance(ll(a),ll(b)); if(d<12||d>4000)return;
      L.polyline([ll(a),ll(b)],{...opt('journeyWalkPane'),interactive:false,className:'journey-map-walk',color:'#744f13',weight:3,dashArray:'2 5',lineCap:'round'}).addTo(walks);
    }
    for(let i=1;i<legs.length;i++)addWalk(legs[i-1].stops.at(-1),legs[i].stops[0]);
    const startMove=()=>{revision++;};map.on('dragstart zoomstart',startMove);
    map.on('zoomend moveend resize',updateLabels);
    fit();update(active);
    info();
    if(window.JTRJourneyBasemap){try{window.JTRJourneyBasemap.add(map,{onError:()=>{baseError=true;view.dataset.basemap='offline';info()},onReady:()=>{baseError=false;view.dataset.basemap='ready';updateLabels();info()}});}catch(_){baseError=true;info()}}else{baseError=true;info()}
    const unsafeGuide=leg=>({pieces:leg.stops.slice(1).flatMap((s,i)=>coord(s)&&coord(leg.stops[i])?[{kind:'guide',coords:[ll(leg.stops[i]),ll(s)]}]:[])});
    const checkpoint=revision;
    Promise.all(legs.map(async leg=>{try{return await window.JTRJourneyTrack.trace(leg,loadJSON)}catch(_){return unsafeGuide(leg)}})).then(results=>{
      if(disposed)return; const geography=[],sources=new Set();
      results.forEach((result,i)=>(result.pieces||[]).forEach(piece=>{if(!Array.isArray(piece.coords)||piece.coords.length<2)return;
        const isGuide=piece.kind!=='track';if(isGuide)guideCount++;else if(piece.attribution)sources.add(piece.attribution);
        const pts=piece.coords;pts.forEach(p=>geography.push(p));
        L.polyline(pts,{...opt('journeyRailPane'),interactive:false,color:'#fff',weight:isGuide?4.5:8,opacity:.94,smoothFactor:.4}).addTo(traces);
        const path=L.polyline(pts,{...opt('journeyRailPane'),interactive:false,className:'journey-map-track',color:inks[i],weight:isGuide?3:4.6,opacity:1,dashArray:isGuide?'4 6':undefined,lineCap:'round',lineJoin:'round',smoothFactor:.4}).addTo(traces);
        path.getElement().dataset.leg=i;path.getElement().dataset.kind=isGuide?'guide':'track';
      }));overallCoords=geography;loaded=true; keyEl.hidden=false;keyEl.textContent=(guideCount?'點線：站與站之間嘅示意連線；唔係實際路軌。 ':'')+(sources.size?'鐵路線形：'+[...sources].join('；'):'');if(!keyEl.textContent)keyEl.hidden=true;view.dataset.journeyDrawn='yes'; if(geography.length&&mode==='overview'&&revision===checkpoint)fit();updateLabels();info();
    }).catch(()=>{if(!disposed){loaded=true;view.dataset.journeyDrawn='partial';status.textContent='未能載入路段；圓圈仍按行程座標顯示。'}});
    const sizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(disposed)return;const old=map.getSize();map.invalidateSize({pan:false});if(mode==='overview'&&!old.equals(map.getSize()))fit();}):null;sizeObserver?.observe(map.getContainer());
    return {key:key(j),select:update,fit,detail,destroy(){disposed=true;sizeObserver?.disconnect();map.off('dragstart zoomstart',startMove);map.off('zoomend moveend resize',updateLabels);}};
  }
  window.JTRJourneyMap=Object.freeze({mount,acceptable,key});
})();
