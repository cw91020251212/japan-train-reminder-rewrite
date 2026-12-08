import './station-map.css';
import {type Stop} from './core.ts';
import {esc} from './location-view.ts';
import {JAPAN,MIN_ZOOM,MAX_ZOOM,MAP_CITIES,mapPoints,initialMapTarget,visibleMapPoints,groupMapPoints,mapChoiceMarkup,pointsBounds,type MapChoice,type MapView,type MapPoint} from './station-map-data.ts';
import {visibleRailTracks} from './station-map-tracks.ts';
export type {MapChoice,MapView} from './station-map-data.ts';

// Leaflet's vendored UMD API is intentionally kept behind this small boundary.
type LatLng = {lat:number;lng:number};
type Bounds = {getSouth():number;getWest():number;getNorth():number;getEast():number};
type Layer = {addTo(map:LeafMap):Layer;on(event:string,fn:()=>void):Layer;getElement?():HTMLElement|undefined};
type LeafMap = {
 setView(center:number[],zoom:number,options?:object):LeafMap;fitBounds(bounds:number[][],options?:object):LeafMap;
 getCenter():LatLng;getZoom():number;getBounds():Bounds;latLngToContainerPoint(point:number[]):{x:number;y:number};
 on(event:string,fn:()=>void):LeafMap;off(event:string,fn:()=>void):LeafMap;remove():void;removeLayer(layer:Layer):void;
 panBy(offset:number[],options?:object):void;zoomIn(delta?:number,options?:object):void;zoomOut(delta?:number,options?:object):void;invalidateSize(options?:object):void;
};
type Leaflet = {version:string;map(root:HTMLElement,options:object):LeafMap;tileLayer(url:string,options:object):Layer;marker(point:number[],options:object):Layer;divIcon(options:object):unknown;polyline(points:[number,number][][],options:object):Layer;layerGroup(layers?:Layer[]):Layer;canvas(options?:object):Layer};
let leafletPromise:Promise<Leaflet>|undefined;
function loadLeaflet():Promise<Leaflet> {
 const win=window as Window & {L?:Leaflet};
 if(win.L?.version==='1.9.4')return Promise.resolve(win.L);
 if(leafletPromise)return leafletPromise;
 const pending=new Promise<Leaflet>((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=new URL('./vendor/leaflet/leaflet.js',import.meta.url).href;
  script.async=true;script.dataset.stationMapVendor='1.9.4';
  const timer=window.setTimeout(()=>finish(new Error('Leaflet timeout')),12_000);
  const finish=(error?:Error)=>{window.clearTimeout(timer);script.onload=null;script.onerror=null;
   if(error){script.remove();reject(error);}else if(win.L?.version==='1.9.4')resolve(win.L);else{script.remove();reject(new Error('Leaflet version'));}
  };
  script.onload=()=>finish();script.onerror=()=>finish(new Error('Leaflet unavailable'));document.head.append(script);
 }).catch(error=>{leafletPromise=undefined;throw error;});
 leafletPromise=pending;
 return pending;
}
function element<K extends keyof HTMLElementTagNameMap>(tag:K,className='',text='') {
 const node=document.createElement(tag);node.className=className;node.textContent=text;return node;
}
function button(text:string,fn:()=>void,className='station-map-button') {
 const node=element('button',className,text);node.type='button';node.addEventListener('click',fn);return node;
}

export async function mountStationMap(root:HTMLElement,options:{choices:readonly MapChoice[];trackRoutes:ReadonlySet<string>;initial?:MapView;focus?:Stop;focusZoom?:number;fitLine?:boolean;choose:(id:string)=>void;moved:(view:MapView)=>void}):Promise<()=>void> {
 if(!root.isConnected)return ()=>{};
 const points=mapPoints(options.choices),shell=element('section','station-map');
 shell.setAttribute('aria-label','日本地圖選站');
 const intro=element('p','station-map-instructions','拖動／捏合地圖，撳站點核對站名同路線，再確認。');
 const shortcuts=element('div','station-map-cities');shortcuts.setAttribute('aria-label','跳去主要城市');
 let map:LeafMap|undefined,L:Leaflet|undefined,disposed=false,markers:Layer[]=[],resize:ResizeObserver|undefined;
 let mode:'rail'|'street'='rail',tiles:Layer|undefined,railLayer:Layer|undefined,railRenderer:Layer|undefined,railRequest:AbortController|undefined;
 let selected:readonly MapPoint[]=points,shown=60,listMode:'visible'|'group'|'all'='all';
 const surface=element('div','station-map-surface');surface.dataset.mapSurface='';surface.tabIndex=0;surface.setAttribute('aria-label','日本站點地圖：方向鍵移動，＋／−縮放；亦可用下方站點清單');
 const status=element('p','station-map-status','地圖載入中；你亦可以直接用下方清單選站。');status.setAttribute('role','status');
 const controls=element('div','station-map-controls');
 const list=element('section','station-map-list');list.tabIndex=-1;list.setAttribute('aria-label','大字確認站名同路線');
 const listTitle=element('h3'),rows=element('div','station-map-rows'),more=button('顯示更多站',()=>{shown+=60;renderList();});
 list.append(listTitle,rows,more);
 function renderList(){
  if(disposed)return;
  listTitle.textContent=`${listMode==='group'?'呢組站點':listMode==='visible'?'地圖可見站點':'全部候選站'} · ${selected.length} 個路線／站點選項`;
  rows.replaceChildren();
  for(const choice of selected.slice(0,shown)){
   const row=button('',()=>{if(!disposed && points.includes(choice))options.choose(choice.id);},'station-map-choice');
   row.dataset.mapChoice=choice.id;
   // mapChoiceMarkup exclusively uses stopLabel's escaping and esc for parent labels.
   row.innerHTML=mapChoiceMarkup(choice);rows.append(row);
  }
  if(!selected.length)rows.append(element('p','','呢個範圍暫時冇候選站。試吓縮細地圖、跳去另一城市，或者睇全部候選站。'));
  more.hidden=selected.length<=shown;
 }
 function showList(choices:readonly MapPoint[],mode:typeof listMode,focus=false){selected=choices;listMode=mode;shown=60;renderList();if(focus){list.focus({preventScroll:true});listTitle.scrollIntoView({block:'start',inline:'nearest'});}}
 function visible(){if(!map)return points;const b=map.getBounds();return visibleMapPoints(points,{south:b.getSouth(),west:b.getWest(),north:b.getNorth(),east:b.getEast()});}
 function goCity(id:string){const c=MAP_CITIES.find(c=>c.id===id);if(map&&c){listMode='visible';map.setView([c.lat,c.lng],c.zoom,{animate:false});showList(visible(),'visible');}}
 for(const c of MAP_CITIES.slice(0,3)){const b=button(c.label.split(' ')[0],()=>goCity(c.id));b.setAttribute('aria-label',c.label);b.dataset.mapCity=c.id;shortcuts.append(b);}
 const cityLabel=element('label','station-map-city-select','其他主要地區 Other areas');
 const citySelect=element('select');citySelect.setAttribute('aria-label','其他主要地區 Other areas');citySelect.dataset.mapCitySelect='';
 const placeholder=element('option','','揀地區 Choose area');placeholder.value='';citySelect.append(placeholder);
 for(const c of MAP_CITIES.slice(3)){const o=element('option','',c.label);o.value=c.id;o.dataset.mapCity=c.id;citySelect.append(o);}
 citySelect.addEventListener('change',()=>{goCity(citySelect.value);});cityLabel.append(citySelect);shortcuts.append(cityLabel);
 const zoomIn=button('＋ 放大',()=>map?.zoomIn(1,{animate:false})),zoomOut=button('− 縮小',()=>map?.zoomOut(1,{animate:false}));
 zoomIn.dataset.mapZoom='in';zoomOut.dataset.mapZoom='out';zoomIn.disabled=zoomOut.disabled=true;
 const fitAll=button('睇晒候選站範圍',()=>{const b=pointsBounds(points);if(map&&b){listMode='visible';map.fitBounds([[b.south,b.west],[b.north,b.east]],{padding:[32,32],maxZoom:15,animate:false});}});
 fitAll.dataset.mapFit='all';
 controls.append(zoomIn,zoomOut,fitAll,button('睇地圖可見站清單',()=>showList(visible(),'visible',true)),button('睇全部候選站',()=>showList(points,'all',true)));
 const credits=element('div','station-map-credits');
 // All URLs and markup below are static, not user data.
 credits.innerHTML='<p><span data-map-street-credit hidden>街道底圖：<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">國土地理院</a> · </span><a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html" target="_blank" rel="noopener noreferrer">日本國土交通省鐵路資料（2025，已整理）</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a><span data-map-osm-credit hidden> · 山手線軌道 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a>（<a href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noopener noreferrer">ODbL 1.0</a>）</span></p>';
 const gsiCredit=credits.querySelector<HTMLElement>('[data-map-street-credit]')!,osmCredit=credits.querySelector<HTMLElement>('[data-map-osm-credit]')!;
 const attribution=element('details','station-map-attribution');
 attribution.hidden=true;
 attribution.append(element('summary','','底圖資料署名 Attribution（低縮放海岸線）'),element('p','','Shoreline data is derived from: United States. National Imagery and Mapping Agency. "Vector Map Level 0 (VMAP0)." Bethesda, MD: The Agency; USGS Information Services, 1997.'));
 credits.append(attribution);
 const modes=element('div','station-map-modes');modes.setAttribute('role','group');modes.setAttribute('aria-label','地圖顯示模式');
 const railButton=button('鐵路線圖',()=>changeMode('rail')),streetButton=button('街道底圖',()=>changeMode('street'));
 railButton.dataset.mapMode='rail';streetButton.dataset.mapMode='street';modes.append(railButton,streetButton);
 const hint='撳站點睇大字清單，再確認路線。';
 function changeMode(next:typeof mode){
  mode=next;surface.dataset.mapBackground=mode;
  railButton.setAttribute('aria-pressed',String(mode==='rail'));streetButton.setAttribute('aria-pressed',String(mode==='street'));
  if(!map||!L)return;
  if(tiles){map.removeLayer(tiles);tiles=undefined;}
  gsiCredit.hidden=mode!=='street';attribution.hidden=mode!=='street'||map.getZoom()>8;
  status.textContent=points.length?hint:'暫時冇可用座標嘅候選站，請返回文字選站。';
  if(mode==='street'){
   tiles=L.tileLayer('https://cyberjapandata.gsi.go.jp/xyz/pale/{z}/{x}/{y}.png',{minZoom:MIN_ZOOM,maxZoom:MAX_ZOOM,noWrap:true,bounds:[[JAPAN.south,JAPAN.west],[JAPAN.north,JAPAN.east]],referrerPolicy:'no-referrer',crossOrigin:false});
   tiles.on('tileerror',()=>{if(!disposed&&mode==='street')status.textContent='底圖暫時載入唔到；站點同確認清單仍然可以用。';}).addTo(map);
  }
 }
 function drawTracks(){
  railRequest?.abort();if(!map||!L)return;
  if(railLayer){map.removeLayer(railLayer);railLayer=undefined;}
  osmCredit.hidden=true;surface.dataset.mapTracks='0';
  if(map.getZoom()<9){if(mode==='rail')status.textContent='放大至城市範圍，就可以睇已核對嘅鐵路線。';return;}
  const bounds=map.getBounds(),request=new AbortController();railRequest=request;
  const active=()=>!disposed&&map&&L&&railRequest===request&&!request.signal.aborted;
  void visibleRailTracks({west:bounds.getWest(),south:bounds.getSouth(),east:bounds.getEast(),north:bounds.getNorth()},options.trackRoutes,request.signal).then(({tracks,osm})=>{
   if(!active()||!map||!L)return;
   railRenderer??=L.canvas({padding:.2});
   const colors=['#3d6b50','#955934','#315b98','#733c77','#ad482f','#29727b','#765c24'];
   railLayer=L.layerGroup(tracks.map(t=>{
    const color=colors[Array.from(t.id).reduce((n,c)=>(n*31+c.charCodeAt(0))%colors.length,0)];
    return L!.polyline(t.parts,{color,weight:mode==='rail'?3.5:3,opacity:.83,interactive:false,renderer:railRenderer});
   })).addTo(map);
   surface.dataset.mapTracks=String(tracks.length);osmCredit.hidden=!osm;
   if(mode==='rail')status.textContent=tracks.length?hint:'呢個範圍暫未顯示已核對嘅鐵路線；仍然可以點站，或轉去街道底圖。';
  }).catch(()=>{if(active()&&mode==='rail')status.textContent='鐵路線暫時載入唔到；仍然可以點站，或轉去街道底圖。';});
 }
 changeMode('rail');
 shell.append(intro,shortcuts,modes,surface,credits,status,controls,list);root.replaceChildren(shell);renderList();
 const cleanup=()=>{if(disposed)return;disposed=true;observer.disconnect();resize?.disconnect();railRequest?.abort();map?.remove();map=undefined;markers=[];shell.remove();};
 const observer=new MutationObserver(()=>{if(!root.isConnected||!shell.isConnected)cleanup();});observer.observe(document.documentElement,{childList:true,subtree:true});
 try {
  L=await loadLeaflet();
  if(disposed||!root.isConnected||!shell.isConnected){cleanup();return cleanup;}
  // Leaflet 1.9.4 leaves an animated zoom timeout behind on remove (#9575).
  map=L.map(surface,{minZoom:MIN_ZOOM,maxZoom:MAX_ZOOM,maxBounds:[[JAPAN.south,JAPAN.west],[JAPAN.north,JAPAN.east]],maxBoundsViscosity:1,zoomControl:false,attributionControl:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false,inertia:false,keyboard:false,dragging:true,touchZoom:true,scrollWheelZoom:true,doubleClickZoom:true,boxZoom:false});
  const localBounds=options.fitLine?pointsBounds(points):undefined;
  const fitsNearby=localBounds&&localBounds.north-localBounds.south<=1.5&&localBounds.east-localBounds.west<=1.5;
  const target=initialMapTarget(points,options.initial,options.focus);
  const fit=fitsNearby?localBounds:target.fit;
  map.setView([target.view.lat,target.view.lng],options.focusZoom??target.view.zoom);
  if(fit)map.fitBounds([[fit.south,fit.west],[fit.north,fit.east]],{padding:[40,40],maxZoom:options.fitLine?14:15,animate:false});
  // Leaflet 1.9.4's keyboard mousedown focuses the whole map without preventScroll.
  // Preserve keyboard controls locally; a map tap must never move the enclosing dialog.
  surface.addEventListener('mousedown',event=>{
   const marker=(event.target as HTMLElement).closest<HTMLElement>('.station-map-marker');
   if(event.button===0&&marker){event.preventDefault();marker.focus({preventScroll:true});}
  },{capture:true});
  surface.addEventListener('keydown',event=>{
   if(!map||event.altKey||event.ctrlKey||event.metaKey)return;
   const distance=event.shiftKey?240:80;
   const arrows:Record<string,number[]>={ArrowLeft:[-distance,0],ArrowRight:[distance,0],ArrowUp:[0,-distance],ArrowDown:[0,distance]};
   if(Object.hasOwn(arrows,event.key)){event.preventDefault();map.panBy(arrows[event.key],{animate:false});}
   else if(event.key==='+'||event.key==='='){event.preventDefault();map.zoomIn(1,{animate:false});}
   else if(event.key==='-'){event.preventDefault();map.zoomOut(1,{animate:false});}
   else if(event.key===' '&&(event.target as HTMLElement).matches('.station-map-marker')){event.preventDefault();(event.target as HTMLElement).click();}
  });
  changeMode(mode);
  function redraw(){
   if(disposed||!map||!L)return;
   for(const marker of markers)map.removeLayer(marker);markers=[];
   const fontSize=Number.parseFloat(getComputedStyle(surface).fontSize)||16;
   const markerSize=Math.max(64,Math.ceil(fontSize*3.5));
   const shownPoints=visible(),groups=groupMapPoints(shownPoints,(lat,lng)=>map!.latLngToContainerPoint([lat,lng]),Math.max(96,fontSize*6));
   for(const group of groups){
    const single=group.points.length===1,first=group.points[0];
    // Focus-induced panning can replace a marker between mouse down and up.
    const marker=L.marker([group.lat,group.lng],{keyboard:true,autoPanOnFocus:false,title:single?`${first.stop.zh||first.stop.english||first.stop.name} · ${first.label}`:`${group.points.length} 個選項：撳嚟核對全部站名同路線`,icon:L.divIcon({className:'station-map-marker',html:single?`<span class="station-map-pin">●</span><span class="station-map-pin-label">${esc(first.stop.zh||first.stop.english||first.stop.name)}</span>`:`<span class="station-map-cluster">${group.points.length}<span>個選項</span></span>`,iconSize:single?[48,48]:[markerSize,markerSize],iconAnchor:single?[24,24]:[markerSize/2,markerSize/2]})});
    marker.on('click',()=>{
     showList(group.points,'group',true);
     // Zoom the overview, but keep every actual id in the confirmation list, including identical coordinates.
     if(!single && map && map.getZoom()<15){const b=pointsBounds(group.points);if(b)map.fitBounds([[b.south,b.west],[b.north,b.east]],{padding:[48,48],maxZoom:Math.min(15,map.getZoom()+2),animate:false});}
    }).addTo(map);markers.push(marker);
    const el=marker.getElement?.();if(el){el.dataset.mapIds=JSON.stringify(group.points.map(p=>p.id));if(single)el.dataset.mapMarker=first.id;else el.dataset.mapGroup='';el.setAttribute('role','button');el.setAttribute('aria-label',single?`${first.stop.zh||first.stop.english||first.stop.name}，${first.label}，開啟確認清單`:`${group.points.length} 個路線／站點選項，開啟全部確認清單`);}
   }
   if(listMode==='visible')showList(shownPoints,'visible');
   attribution.hidden=mode!=='street'||map.getZoom()>8;
   zoomIn.disabled=map.getZoom()>=MAX_ZOOM;zoomOut.disabled=map.getZoom()<=MIN_ZOOM;
   const center=map.getCenter();options.moved({lat:center.lat,lng:center.lng,zoom:map.getZoom()});
  }
  listMode='visible';map.on('moveend',()=>{redraw();drawTracks();});redraw();drawTracks();
  if(typeof ResizeObserver!=='undefined'){resize=new ResizeObserver(()=>{if(!disposed)map?.invalidateSize({pan:false});});resize.observe(surface);}
 } catch {
  if(!disposed && root.isConnected){map?.remove();map=undefined;surface.hidden=true;status.textContent='地圖暫時開唔到；請用下方大字清單核對站名同路線。';showList(points,'all');}
  else cleanup();
 }
 return cleanup;
}
