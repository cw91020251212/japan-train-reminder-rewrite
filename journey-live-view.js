/* A read-only subscriber to the original ride, never a geolocation client.
 * The pin tip is the measured coordinate; the separate hollow pin is estimated.
 * Neither camera controls nor a preview selection can change the ride. */
(() => {
  'use strict';
  const text=(n,v)=>{if(n.textContent!==v)n.textContent=v;};
  const safe=f=>f&&Number.isFinite(f.lat)&&Math.abs(f.lat)<=85&&Number.isFinite(f.lng)&&Math.abs(f.lng)<=180;
  function mount(map,view,j,schedule,followMode) {
    const L=window.L,feed=window.JTRLiveFeed, stops=j.stops, pane=map.createPane('journeyPositionPane');pane.style.zIndex=590;pane.style.pointerEvents='none';
    const panel=document.createElement('section');panel.className='journey-live-summary';panel.dataset.journeyLive='';panel.setAttribute('aria-label','本程定位');
    panel.innerHTML='<div class="journey-live-kicker"><i aria-hidden="true"></i><span data-live-source></span></div><strong data-live-title role="status" aria-live="polite" aria-atomic="true"></strong><span data-live-note></span>';
    view.querySelector('.journey-map-summary').after(panel);
    const title=panel.querySelector('[data-live-title]'),source=panel.querySelector('[data-live-source]'),note=panel.querySelector('[data-live-note]');
    const button=document.createElement('button');button.type='button';button.dataset.journeyFollow='';button.setAttribute('aria-pressed','false');button.hidden=true;text(button,'跟住我嘅位置');view.querySelector('.journey-map-controls').append(button);
    let disposed=false,marker=null,type='',near=-1,follow=false,current=null,tracker=null,estimator=null,expiredTimer=0;
    const cards=Array.from(view.querySelectorAll('.journey-name-card'));
    function nearStation(i){if(i===near)return;for(const k of [near,i]){if(k<0)continue;const is=k===i;cards[k]?.classList.toggle('is-gps-near',is);view.querySelector(`.journey-map-stop[data-index="${k}"]`)?.classList.toggle('is-gps-near',is);}near=i;}
    function visiblePin(ll,kind){const visual=kind==='estimated'?'estimate':kind==='historical'?'lastknown':'marker';const pos=L.latLng(ll.lat,ll.lng);current=pos;
      if(!marker||type!==visual){if(marker)marker.remove();type=visual;marker=L.marker(pos,{pane:'journeyPositionPane',interactive:false,keyboard:false,bubblingMouseEvents:false,icon:L.divIcon({className:`journey-position-icon journey-gps-${visual}`,iconSize:[24,29],iconAnchor:[12,28],html:'<span aria-hidden="true"></span>'})}).addTo(map);}else if(!marker.getLatLng().equals(pos,1e-10))marker.setLatLng(pos);
      if(follow){const px=map.latLngToContainerPoint(pos),size=map.getSize();if(Math.abs(px.x-size.x/2)>size.x*.13||Math.abs(px.y-size.y/2)>size.y*.13)map.panTo(pos,{animate:false});}
    }
    function clearPin(){if(marker){marker.remove();marker=null;type='';}current=null;nearStation(-1);}
    function stopFollowing(){if(!follow)return;follow=false;followMode('free');button.setAttribute('aria-pressed','false');text(button,'跟住我嘅位置');}
    function onClick(){if(follow){stopFollowing();return;}if(!current)return;follow=true;button.setAttribute('aria-pressed','true');text(button,'停止跟隨');followMode('follow');map.setView(current,Math.max(map.getZoom(),14),{animate:false});}
    button.addEventListener('click',onClick);map.on('dragstart',stopFollowing);
    function describe(state,src,head,detail){if(panel.dataset.state!==state)panel.dataset.state=state;text(source,src);text(title,head);text(note,detail||'');note.hidden=!detail;}
    function names(m){return Number.isInteger(m?.from)&&Number.isInteger(m?.to)&&stops[m.from]&&stops[m.to]?`${stops[m.from].name} 至 ${stops[m.to].name} 之間`:'';}
    const noSignal={waiting:'等緊手機定位',weak:'定位訊號較弱',stale:'未收到新定位',denied:'手機未允許定位',error:'暫時收唔到定位'};
    function paint(){if(disposed)return;clearTimeout(expiredTimer);const s=feed?.get(),now=Date.now();
      const owned=!j.proposed&&s?.active&&s.key===j.key;const denied=s?.key===j.key&&s.status==='denied';const recent=owned&&s.status==='fix'&&safe(s.fix)&&Number.isFinite(s.fix.ts)&&now-s.fix.ts>=-2000&&now-s.fix.ts<window.JTRLiveEstimate.FRESH;
      const before=marker?map.latLngToContainerPoint(marker.getLatLng()):null;
      if(recent){const f=s.fix;visiblePin(f,'live');const m=f.accuracy>100?{kind:'uncertain'}:(tracker?.locate(f)||{kind:'uncertain'});const nearIndex=m.kind==='near'&&stops[m.index]?m.index:-1;nearStation(nearIndex);
        const titleText=nearIndex>=0?`${stops[nearIndex].name}站附近`:m.kind==='between'&&names(m)?(m.guide?'約喺':'')+names(m):m.kind==='offroute'?'目前位置唔近所選路段':'已定位，未能分辨站段';
        describe(m.kind,'手機定位 · 藍色實心標記',titleText,Number.isFinite(f.accuracy)?`定位精度約 ${Math.ceil(f.accuracy)} 米${m.guide?' · 站段按示意線判斷':''}`:'');
      }else{
        const est=owned&&estimator?.estimate(s,now);
        if(est&&names(est)){visiblePin(est,'estimated');nearStation(-1);describe('estimated','推算位置 · 琥珀色虛線標記',est.atLimit?`估計接近${stops[est.to].name}站`:names(est),`按${est.source==='combined'?'車速及參考班次':est.source==='speed'?'最近車速':'參考班次站間時間'}推算 · 上次定位 ${est.age<60?est.age+' 秒':Math.floor(est.age/60)+' 分鐘'}前${est.long?' · 斷訊較久，誤差可能較大':''}${est.guide?' · 路段示意':''}${est.dwell?' · 假設停站約半分鐘':''}`);}
        else if(owned&&safe(s.lastKnown||s.recent?.at(-1))){
          const f=s.lastKnown||s.recent.at(-1),m=f.accuracy<=100?tracker?.locate(f):null,delta=Math.max(0,Math.floor((now-f.ts)/1000)),when=delta<60?`${delta} 秒前`:`${Math.floor(delta/60)} 分鐘前`;
          visiblePin(f,'historical');nearStation(-1);const where=m?.kind==='near'&&stops[m.index]?`${stops[m.index].name}站附近`:m?.kind==='between'?names(m):'';
          const state=['weak','error','rechecking'].includes(s.status)?s.status:'lastknown';describe(state,'上次定位 · 灰色空心標記',where?`上次喺${where}`:'上次有訊號嘅位置',`${when} · ${state==='weak'?'訊號較弱，等緊新定位':state==='rechecking'?'新座標跳動較大，正在核對':'等緊新定位'}`);
        }else{clearPin();const state=denied?'denied':owned?(s.status==='fix'?'stale':s.status):'idle';
          if(state==='idle')describe('idle','全程地圖','開始到站提醒後，呢度會顯示你嘅位置。','');
          else describe(state,'手機定位',noSignal[state]||'等緊手機定位',state==='denied'?'可喺瀏覽器設定開啟位置權限。':state==='waiting'?'收到第一個位置後會自動顯示。':'有新定位就會自動更新。');
        }
      }
      button.hidden=!current;if(!current)stopFollowing();
      const after=marker?map.latLngToContainerPoint(marker.getLatLng()):null;
      if((!before!==!after)||(before&&after&&before.distanceTo(after)>=1))schedule();
      // Wake for freshness/short estimates, never advance a position on the basis
      // of page visibility or a repeating synthetic GPS event.
      if(owned&&s.status!=='denied'&&s.status!=='waiting')expiredTimer=setTimeout(paint,2000);
    }
    function geometry(traces){if(disposed)return;tracker=window.JTRLiveMatch?.create(j,traces);estimator=tracker&&window.JTRLiveEstimate?.create(j,tracker);paint();}
    function obstacle(){if(!marker)return null;const p=map.latLngToContainerPoint(marker.getLatLng());return {x:p.x-13,y:p.y-32,w:26,h:33};}
    geometry([]);const unsubscribe=feed?.subscribe(paint);document.addEventListener('visibilitychange',paint);
    return {geometry,obstacle,stopFollowing,destroy(){disposed=true;unsubscribe?.();clearTimeout(expiredTimer);document.removeEventListener('visibilitychange',paint);map.off('dragstart',stopFollowing);button.removeEventListener('click',onClick);clearPin();panel.remove();button.remove();}};
  }
  window.JTRLiveView=Object.freeze({mount});
})();
