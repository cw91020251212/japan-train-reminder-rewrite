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
    let live=null,active=j.index, disposed=false, mode='overview', baseError=false, loaded=false, revision=0, guideCount=0, overallCoords=[];
    let viewportBounded = view.dataset.journeyFullscreen === 'on';
    let savedLayout = null;
    const stopMarkers=[], boundsPoints=stops.filter(coord).map(ll), status=view.querySelector('.station-preview-status');
    const boundsStopCount=boundsPoints.length;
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
      status.textContent=[!loaded?'正在讀取本程路段…':guideCount?'彩色實線係已核對鐵路線形；未有線形嘅站距用點線示意，唔代表實際路軌。':'彩色實線只畫呢程實際乘搭嘅路段。',missing?`有 ${missing} 個站未有座標，保留喺站序內。`:'',baseError?'底圖暫時未能載入；本程車站仍按座標顯示。':'','紅圈係你揀嚟睇嘅站，唔係定位標記。'].filter(Boolean).join(' ');
    }
    function markMode(next){mode=next;view.dataset.journeyMap=next;view.querySelector('[data-journey-map-fit]').setAttribute('aria-pressed',String(next==='overview'));view.querySelector('[data-station-preview-center]').setAttribute('aria-pressed',String(next==='station'));}
    function fit(){if(disposed||!boundsPoints.length)return;live?.stopFollowing();markMode('overview');map.invalidateSize({pan:false}); const points=boundsPoints.concat(overallCoords);map.fitBounds(L.latLngBounds(points),{paddingTopLeft:[27,37],paddingBottomRight:[29,57+(viewportBounded?0:nameShelf||0)],maxZoom:15,animate:false});}
    function detail(){const p=stops[active];if(!coord(p)||disposed)return;live?.stopFollowing();markMode('station');map.setView(ll(p),Math.max(15,map.getZoom()||0),{animate:false});}
    const legend=view.querySelector('.journey-map-legend'), list=view.querySelector('.journey-map-stop-list'); legend.replaceChildren();list.replaceChildren();
    const custom=legs.length===1 && legs[0].stops.length>stops.length;
    view.querySelector('.journey-map-count').textContent=`${custom?'自訂站序':'全程'} ${stops.length} 站（中途 ${stops.length-2} 站） · ${legs.length===1?'直達':`${legs.length} 段車程`}${custom?`。本段原有 ${legs[0].stops.length} 個站，地圖只圈出你揀嘅站。`:''}`;
    legs.forEach((leg,i)=>{const item=document.createElement('div');item.className='journey-legend-leg'; item.style.setProperty('--journey-ink',inks[i]);item.dataset.leg=i;
      const swatch=document.createElement('i');swatch.setAttribute('aria-hidden','true');const title=document.createElement('b');title.textContent=leg.line || `第 ${i+1} 段`;const endpoints=span(`${leg.stops[0].name} → ${leg.stops.at(-1).name}`);item.append(swatch,title,endpoints);legend.append(item);
    });
    const buttons=stops.map((s,i)=>{const li=document.createElement('li'),btn=document.createElement('button');btn.type='button';btn.dataset.index=i;btn.textContent=`${i+1}　${s.name}${prefix(s,i,stops.length)?' · '+prefix(s,i,stops.length):''}`;btn.addEventListener('click',()=>select(i));li.append(btn);list.append(li);return btn;});
    const boxRoot=map.getContainer(), ns='http://www.w3.org/2000/svg';
    const overlay=document.createElement('div');overlay.className='journey-map-names';overlay.setAttribute('aria-hidden','true');
    const leaders=document.createElementNS(ns,'svg');leaders.classList.add('journey-name-leaders');leaders.setAttribute('focusable','false');overlay.append(leaders);boxRoot.append(overlay);
    const names=stops.map((stop,i)=>{
      const role=i===0?'origin':i===stops.length-1?'destination':stop.role==='transfer'?'transfer':'stop';
      const node=document.createElement('div');node.className='journey-name-card';node.dataset.journeyLabel=i;node.dataset.role=role;
      if(role!=='stop'){const badge=span({origin:'起點',destination:'目的地',transfer:'轉車'}[role]);badge.className='journey-label-role';node.append(badge);}
      const name=span(stop.name);name.className='journey-label-name';node.append(name);overlay.append(node);
      const wire=document.createElementNS(ns,'line');wire.dataset.station=i;leaders.append(wire);
      return {i,role,node,name,wire};
    });
    let frame=0,lastLayout='',resizeLevel=0,positionAtDraw=null,nameShelf=0;
    // Normal journeys stay in one mobile viewport. For an unusually long trip
    // give labels more map surface before reducing the regular-stop type size.
    function grow(height){if(viewportBounded)return;boxRoot.style.setProperty('--journey-label-height',Math.ceil(height)+'px');view.toggleAttribute('data-long-journey-map',height>window.innerHeight*.74);}
    if(stops.length>28)grow(Math.min(6800,Math.ceil(stops.length/Math.max(2,Math.floor(boxRoot.clientWidth/100)))*30+130));
    function viewport(active) {
      if (disposed || active === viewportBounded) return;
      viewportBounded = active;
      if (active) {
        savedLayout = {height:boxRoot.style.getPropertyValue('--journey-label-height'),long:view.hasAttribute('data-long-journey-map'),resizeLevel,nameShelf,tight:overlay.classList.contains('journey-names-tight')};
        boxRoot.style.removeProperty('--journey-label-height');
        view.removeAttribute('data-long-journey-map');
        resizeLevel=0;nameShelf=0;
      } else if (savedLayout) {
        if(savedLayout.height)boxRoot.style.setProperty('--journey-label-height',savedLayout.height);
        else boxRoot.style.removeProperty('--journey-label-height');
        view.toggleAttribute('data-long-journey-map',savedLayout.long);
        resizeLevel=savedLayout.resizeLevel;nameShelf=savedLayout.nameShelf;
        overlay.classList.toggle('journey-names-tight',savedLayout.tight);
        savedLayout=null;
      }
      if(!active)delete view.dataset.journeyLabelsCondensed;
      lastLayout='';schedule();
    }
    function schedule(){if(!disposed&&!frame)frame=requestAnimationFrame(()=>{frame=0;updateLabels();});}
    function updateLabels(){
      if(disposed||!map._loaded||!window.JTRLabelLayout)return;
      const size=map.getSize(), width=size.x,height=size.y;if(width<10||height<10)return;
      overlay.style.transform='';positionAtDraw=map.layerPointToContainerPoint(L.point(0,0));
      const root=boxRoot.getBoundingClientRect(), insetX=boxRoot.clientLeft,insetY=boxRoot.clientTop;
      const controlRects=[...boxRoot.querySelectorAll('.leaflet-control')].map(el=>{const b=el.getBoundingClientRect();return {x:b.left-root.left-insetX-2,y:b.top-root.top-insetY-2,w:b.width+4,h:b.height+4};});
      const pin=live?.obstacle();if(pin)controlRects.push(pin);
      const items=[];const refs=[];
      for(const e of names){
        const s=stops[e.i],p=coord(s)?map.latLngToContainerPoint(ll(s)):null, visible=!!p&&p.x>=0&&p.x<=width&&p.y>=0&&p.y<=height;
        e.node.hidden=!visible;e.wire.style.display='none';e.node.classList.toggle('is-current',e.i===active);e.name.classList.toggle('station-preview-pin-label',e.i===active);
        if(visible)refs.push({e,p});
      }
      // Read sizes only after all text and role changes are committed to DOM.
      for(const {e,p} of refs){const r=e.node.getBoundingClientRect();items.push({i:e.i,x:p.x,y:p.y,w:Math.ceil(r.width),h:Math.ceil(r.height),r:e.i===active?11:e.role==='stop'?7:9,role:e.role,active:e.i===active});}
      const overviewShelf=!viewportBounded&&!!nameShelf&&mode==='overview'&&items.length===boundsStopCount;
      const signature=JSON.stringify([width,height,controlRects,items,resizeLevel,overviewShelf,viewportBounded]);
      if(signature===lastLayout){for(const {e} of refs)if(e.wire.hasAttribute('x1'))e.wire.style.display='';return;}
      lastLayout=signature;
      let result;
      function shelfHeight(all){
        let x=5,rows=0,tall=0;for(const it of all){if(x>5&&x+it.w>width-4){rows+=tall+4;x=5;tall=0;}x+=it.w+4;tall=Math.max(tall,it.h);}return rows+tall+26;
      }
      // Recalculate shelf dimensions on rotation or a text-size change. Only
      // valid visible coordinates are used, never an invented station position.
      if(overviewShelf){
        const h=shelfHeight(items);if(Math.abs(h-nameShelf)>1){nameShelf=h;grow(Math.max(height,Math.min(width,600)+h+160));lastLayout='';requestAnimationFrame(()=>{if(!disposed){fit();schedule();}});return;}
      }
      if(overviewShelf){
        // Guaranteed overflow layout: reserve a map callout shelf below all
        // station rings, instead of deleting names that cannot be packed.
        let x=5,y=height-nameShelf-48,rowH=0;const boxes=[];
        for(const it of items){if(x>5&&x+it.w>width-4){x=5;y+=rowH+4;rowH=0;}
          boxes.push({i:it.i,x,y,ax:Math.min(x+it.w,Math.max(x,it.x)),ay:y});x+=it.w+4;rowH=Math.max(rowH,it.h);}
        result={boxes,unplaced:[]};
      }else result=window.JTRLabelLayout.place({width,height,items,obstacles:controlRects});
      if(viewportBounded && result.unplaced.length && !overlay.classList.contains('journey-names-tight')) {
        overlay.classList.add('journey-names-tight');lastLayout='';schedule();
      }
      // A fixed viewport cannot create a several-screen callout shelf. Preserve
      // selected/end/transfer labels first; other names remain in the stop list
      // and reappear as zooming frees space. Every real station ring remains.
      if(viewportBounded) {
        const priority=items.filter(it=>it.active||it.role!=='stop');
        if(priority.some(it=>result.unplaced.includes(it.i))) {
          const important=window.JTRLabelLayout.place({width,height,items:priority,obstacles:controlRects});
          const other=items.filter(it=>!priority.includes(it));
          const obstacles=controlRects.concat(important.boxes.map(b=>({...b,w:bySize(b.i).w,h:bySize(b.i).h})),priority.map(p=>({x:p.x-p.r-2,y:p.y-p.r-2,w:2*p.r+4,h:2*p.r+4})));
          const rest=window.JTRLabelLayout.place({width,height,items:other,obstacles});
          result={boxes:important.boxes.concat(rest.boxes),unplaced:important.unplaced.concat(rest.unplaced)};
        }
        view.dataset.journeyLabelsCondensed=String(result.unplaced.length);
      } else if(result.unplaced.length&&resizeLevel<4){
        if(!resizeLevel)overlay.classList.add('journey-names-tight');
        else grow(height+Math.max(88,Math.ceil(result.unplaced.length/Math.max(1,Math.floor(width/95)))*34));
        resizeLevel++;lastLayout='';schedule();
      }else if(result.unplaced.length&&!nameShelf){
        let x=5,rows=0,tall=0;for(const e of names){e.node.hidden=false;}
        for(const e of names){const b=e.node.getBoundingClientRect(),w=Math.ceil(b.width),h=Math.ceil(b.height);if(x>5&&x+w>width-4){rows+=tall+4;x=5;tall=0;}x+=w+4;tall=Math.max(tall,h);}
        nameShelf=rows+tall+26;grow(Math.max(height,Math.min(width,600)+nameShelf+160));lastLayout='';
        requestAnimationFrame(()=>{if(!disposed){fit();schedule();}});
      }
      function bySize(i){return items.find(it=>it.i===i);}
      const byIndex=new Map(items.map(it=>[it.i,it]));
      for(const b of result.boxes){const e=names[b.i],p=byIndex.get(b.i);e.node.hidden=false;e.node.style.transform=`translate(${Math.round(b.x)}px,${Math.round(b.y)}px)`;
        const dx=b.ax-p.x,dy=b.ay-p.y,d=Math.hypot(dx,dy),trim=Math.min(Math.max(0,p.r-1),d);
        if(d>trim+1){e.wire.setAttribute('x1',p.x+(dx/d)*trim);e.wire.setAttribute('y1',p.y+(dy/d)*trim);e.wire.setAttribute('x2',b.ax);e.wire.setAttribute('y2',b.ay);e.wire.setAttribute('class',e.role);e.wire.style.display='';}else e.wire.removeAttribute('x1');
      }
      for(const i of result.unplaced){names[i].node.hidden=true;names[i].wire.removeAttribute('x1');}
      view.dataset.journeyLabelCount=String(result.boxes.length);
    }
    // Move existing cards with Leaflet while dragging. Solve again only when
    // the gesture ends, so a long journey does not spend each frame placing text.
    const followPan=()=>{if(positionAtDraw){const p=map.layerPointToContainerPoint(L.point(0,0)).subtract(positionAtDraw);overlay.style.transform=`translate(${p.x}px,${p.y}px)`;}};
    map.on('move',followPan);map.on('moveend resize',schedule);
    const onZoomStart=()=>{overlay.style.visibility='hidden';};const onZoomEnd=()=>{overlay.style.visibility='';schedule();};
    map.on('zoomstart',onZoomStart);map.on('zoomend',onZoomEnd);
    const controlObserver=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    boxRoot.querySelectorAll('.leaflet-control').forEach(e=>controlObserver?.observe(e));
    document.fonts?.ready.then(()=>{if(!disposed){lastLayout='';schedule();}});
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
    live=window.JTRLiveView?.mount(map,view,j,schedule,next=>{if(next==='follow'||mode==='follow')markMode(next);});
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
      }));live?.geometry(results);overallCoords=geography;loaded=true; keyEl.hidden=false;keyEl.textContent=(guideCount?'點線：站與站之間嘅示意連線；唔係實際路軌。 ':'')+(sources.size?'鐵路線形：'+[...sources].join('；'):'');if(!keyEl.textContent)keyEl.hidden=true;view.dataset.journeyDrawn='yes'; if(geography.length&&mode==='overview'&&revision===checkpoint)fit();updateLabels();info();
    }).catch(()=>{if(!disposed){loaded=true;view.dataset.journeyDrawn='partial';status.textContent='未能載入路段；圓圈仍按行程座標顯示。'}});
    const sizeObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>{if(disposed)return;const old=map.getSize();map.invalidateSize({pan:false});if(mode==='overview'&&!old.equals(map.getSize()))fit();}):null;sizeObserver?.observe(map.getContainer());
    return {key:key(j),select:update,fit,detail,viewport,destroy(){disposed=true;live?.destroy();sizeObserver?.disconnect();map.off('dragstart zoomstart',startMove);map.off('move',followPan);map.off('moveend resize',schedule);map.off('zoomstart',onZoomStart);map.off('zoomend',onZoomEnd);cancelAnimationFrame(frame);controlObserver?.disconnect();overlay.remove();boxRoot.style.removeProperty('--journey-label-height');delete view.dataset.journeyLabelCount;delete view.dataset.journeyLabelsCondensed;view.removeAttribute('data-long-journey-map');}};
  }
  window.JTRJourneyMap=Object.freeze({mount,acceptable,key});
})();
