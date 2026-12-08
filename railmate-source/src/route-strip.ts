import {type Stop} from './core.ts';
import {type Reading} from './location.ts';

export type RouteReading = Pick<Reading,'signal'|'index'>;
export type StopProgress = 'before'|'here'|'last'|'next'|'future'|'start';
const ALL_VISIBLE_LIMIT=6;
export function stopProgress(n: number, r: RouteReading): StopProgress {
  if(r.index<0)return n===0?'start':'future';
  if(n<r.index)return 'before';
  if(n===r.index)return r.signal==='confirmed'?'here':'last';
  if(n===r.index+1 && r.signal==='confirmed')return 'next';
  return 'future';
}
export function stopTags(n: number, size: number, r: RouteReading): string {
  const state=stopProgress(n,r);
  const label=state==='here'?'附近車站':state==='last'?'上次確認站':state==='next'?'沿線下一站':state==='before'?'已過':'';
  const endpoint=n===0?'上車站':n===size-1?'落車站':'';
  return [label,endpoint].filter(Boolean).join(' · ');
}
export function routeCount(size: number): string {
  const between=Math.max(0,size-2);
  return `全段 ${size} 站 · ${between?`中途 ${between} 站`:'冇中途站'}`;
}

type StationLabel = (stop: Stop) => string;
type Icon = (name: string) => string;
export function routeStrip(stops: readonly Stop[], r: RouteReading, label: StationLabel, icon: Icon): string {
  const long=stops.length>ALL_VISIBLE_LIMIT;
  const list=stops.map((stop,n)=>{
    const progress=stopProgress(n,r);
    return `<li class="route-strip-stop" data-progress="${progress}"${n===stops.length-1?' data-destination="true"':''}${progress==='here'?' aria-current="location"':''}>
      <span class="route-strip-node" aria-hidden="true"><span class="route-strip-number">${n+1}</span><span class="route-strip-glyph">${icon('locate-fixed')}</span></span>
      <div class="route-strip-label">${label(stop)}<span class="route-strip-tag">${stopTags(n,stops.length,r)}</span></div></li>`;
  }).join('');
  return `<section class="route-strip" aria-labelledby="ride-route-title">
    <div class="route-strip-head"><div><h3 id="ride-route-title">乘車路線圖</h3><p>${routeCount(stops.length)}</p></div>${long?`<button type="button" class="route-strip-button" data-action="rail-focus">${r.index<0?'返上車站':'返定位站'}</button>`:''}</div>
    ${long?'<p id="route-browse-hint" class="route-browse-hint">向上或向下掃，睇晒全段車站。</p>':''}
    <div class="route-strip-window${long?' route-strip-scroll':''}"${long?' role="region" aria-label="沿線站序" aria-describedby="route-browse-hint" tabindex="0"':''}><ol class="route-strip-stops" role="list">${list}</ol></div>
    <p class="route-strip-caption">按乘車方向排列。快車未必站站停。</p></section>`;
}

export function routeWindow(root: HTMLElement) {
  return root.querySelector<HTMLElement>('.route-strip-scroll');
}
export function drawRouteProgress(panel: HTMLElement, r: RouteReading) {
  const nodes=panel.querySelectorAll<HTMLElement>('.route-strip-stop');
  nodes.forEach((el,n)=>{
    const progress=stopProgress(n,r);
    if(el.dataset.progress!==progress)el.dataset.progress=progress;
    if(progress==='here')el.setAttribute('aria-current','location');else el.removeAttribute('aria-current');
    const label=el.querySelector<HTMLElement>('.route-strip-tag');
    const tags=stopTags(n,nodes.length,r);
    if(label && label.textContent!==tags)label.textContent=tags;
  });
  const focus=panel.querySelector<HTMLButtonElement>('[data-action="rail-focus"]');
  if(focus)focus.textContent=r.index<0?'返上車站':'返定位站';
}
export function followRoute(panel: HTMLElement, r: RouteReading, force = false) {
  const view=routeWindow(panel);if(!view)return;
  const nodes=view.querySelectorAll<HTMLElement>('.route-strip-stop');
  const n=Math.max(0,r.index), target=nodes[n];
  if(!target)return;
  const box=view.getBoundingClientRect(), here=target.getBoundingClientRect();
  const next=(nodes[n+1]??target).getBoundingClientRect();
  if(force || here.top<box.top+view.clientTop-1 || next.bottom>box.top+view.clientTop+view.clientHeight+1) {
    view.scrollTo({top:view.scrollTop+here.top-box.top-view.clientTop,behavior:'instant'});
  }
}
