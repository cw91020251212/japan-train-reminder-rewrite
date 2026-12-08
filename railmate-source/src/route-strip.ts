import {type Stop} from './core.ts';
import {type Reading} from './location.ts';

export type RouteReading = Pick<Reading,'signal'|'index'>;
export type StopProgress = 'before'|'here'|'last'|'next'|'future'|'start';
export function stopProgress(n: number, r: RouteReading): StopProgress {
  if (r.index<0) return n===0?'start':'future';
  if (n<r.index) return 'before';
  if (n===r.index) return r.signal==='confirmed'?'here':'last';
  if (n===r.index+1 && r.signal==='confirmed') return 'next';
  return 'future';
}
export function stopTags(n: number, size: number, r: RouteReading): string {
  const state=stopProgress(n,r);
  const label=state==='here'?'附近車站':state==='last'?'上次確認站':state==='next'?'沿線下一站':n===0?'上車站':'';
  return n===size-1 ? [label,'落車站'].filter(Boolean).join(' · ') : label;
}

type StationLabel = (stop: Stop) => string;
type Icon = (name: string) => string;
export function routeStrip(stops: readonly Stop[], r: RouteReading, label: StationLabel, icon: Icon): string {
  const list=stops.map((stop,n)=>`<li class="route-strip-stop" data-progress="${stopProgress(n,r)}"${n===stops.length-1?' data-destination="true"':''}${stopProgress(n,r)==='here'?' aria-current="location"':''}><span class="route-strip-node" aria-hidden="true"><span class="route-strip-glyph" data-route-glyph="location">${icon('locate-fixed')}</span><span class="route-strip-glyph" data-route-glyph="destination">${icon('map-pin')}</span></span><div class="route-strip-label">${label(stop)}<span class="route-strip-tag">${stopTags(n,stops.length,r)}</span></div></li>`).join('');
  return `<section class="route-strip" aria-labelledby="ride-route-title"><div class="route-strip-head"><h3 id="ride-route-title">乘車路線圖</h3><span>上車站 ${icon('arrow-right')} 落車站</span></div>
  <div class="route-strip-window" role="region" aria-label="沿線站序，可左右滑動" tabindex="0"><ol class="route-strip-stops" role="list">${list}</ol></div>
  <div class="route-strip-nav"><button type="button" class="route-strip-button" data-action="rail-prev" aria-label="向上車站方向翻閱" aria-disabled="true">${icon('arrow-left')}<span>上一頁</span></button><button type="button" class="route-strip-button" data-action="rail-focus" aria-disabled="true">${r.index<0?'返上車站':'返定位站'}</button><button type="button" class="route-strip-button" data-action="rail-next" aria-label="向落車站方向翻閱" aria-disabled="true"><span>下一頁</span>${icon('arrow-right')}</button></div>
  <p class="route-strip-caption">按所選方向排列。沿線車站唔等於班次停站。</p></section>`;
}

export function routeWindow(root: HTMLElement) {
  return root.querySelector<HTMLElement>('.route-strip-window');
}
export function routeControls(panel: HTMLElement, r?: RouteReading) {
  const window=routeWindow(panel);if(!window)return;
  const buttons=window.parentElement;
  const prev=buttons?.querySelector<HTMLButtonElement>('[data-action="rail-prev"]');
  const next=buttons?.querySelector<HTMLButtonElement>('[data-action="rail-next"]');
  const focus=buttons?.querySelector<HTMLButtonElement>('[data-action="rail-focus"]');
  const max=window.scrollWidth-window.clientWidth;
  prev?.setAttribute('aria-disabled',String(window.scrollLeft<=2));
  next?.setAttribute('aria-disabled',String(window.scrollLeft>=max-2));
  focus?.setAttribute('aria-disabled',String(max<=2));
  if(r && focus)focus.textContent=r.index<0?'返上車站':'返定位站';
}
export function drawRouteProgress(panel: HTMLElement, r: RouteReading) {
  const nodes=panel.querySelectorAll<HTMLElement>('.route-strip-stop');
  nodes.forEach((el,n)=>{
    const progress=stopProgress(n,r);
    if(el.dataset.progress!==progress)el.dataset.progress=progress;
    if(progress==='here')el.setAttribute('aria-current','location'); else el.removeAttribute('aria-current');
    const label=el.querySelector<HTMLElement>('.route-strip-tag');
    const tags=stopTags(n,nodes.length,r);
    if(label && label.textContent!==tags)label.textContent=tags;
  });
  routeControls(panel,r);
}
export function followRoute(panel: HTMLElement, r: RouteReading) {
  const window=routeWindow(panel);if(!window)return;
  const target=window.querySelectorAll<HTMLElement>('.route-strip-stop')[Math.max(0,r.index)];
  if(target) window.scrollTo({left:window.scrollLeft+target.getBoundingClientRect().left-window.getBoundingClientRect().left-window.clientLeft, behavior:'instant'});
  routeControls(panel,r);
}
export function turnRoutePage(panel: HTMLElement, direction: -1|1) {
  const window=routeWindow(panel);if(!window)return;
  window.scrollBy({left:direction*Math.max(1,window.clientWidth),behavior:'instant'});
  routeControls(panel);
}
