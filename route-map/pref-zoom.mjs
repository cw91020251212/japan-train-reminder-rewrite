// All navigation changes the vector viewport, not the page or the station map.
// World coordinates are those of the original, geographically shaped SVG.
export function attachPrefZoom(figure, svg, controls, onManual) {
  const original = svg.viewBox.baseVal;
  const home = { x: original.x, y: original.y, w: original.width, h: original.height };
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const midpoint = (a, b) => ({ x:(a.x+b.x)/2, y:(a.y+b.y)/2 });
  const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
  const active = new Map();
  let zoom=1, cx=home.x+home.w/2, cy=home.y+home.h/2, drag=false, suppress=false;
  function extent() {
    const rect=figure.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const scale=Math.min(rect.width/home.w, rect.height/home.h)*zoom;
    return {rect, scale, w:rect.width/scale, h:rect.height/scale};
  }
  function draw() {
    const e=extent(); if (!e) return;
    // Include the initial letterboxing in the pan limits. Otherwise the first pinch in a
    // tall phone locks the vertical centre and the land slips away from the fingers.
    const bound=(center,mid,visible) => clamp(center,mid-visible*(zoom-1)/2,mid+visible*(zoom-1)/2);
    cx=bound(cx,home.x+home.w/2,e.w); cy=bound(cy,home.y+home.h/2,e.h);
    svg.setAttribute('viewBox',`${cx-e.w/2} ${cy-e.h/2} ${e.w} ${e.h}`);
    figure.dataset.zoom=String(+zoom.toFixed(4));
    controls.hidden=false;
    controls.querySelector('#jp-zoom-out').disabled=zoom<=1;
    controls.querySelector('#jp-zoom-in').disabled=zoom>=16;
    controls.querySelector('#jp-zoom-reset').disabled=zoom<=1;
  }
  function around(from,to,multiplier) {
    const e=extent(); if (!e) return;
    const x=e.rect.left+e.rect.width/2,y=e.rect.top+e.rect.height/2;
    const anchorX=cx+(from.x-x)/e.scale,anchorY=cy+(from.y-y)/e.scale;
    zoom=clamp(zoom*multiplier,1,16);
    const scale=extent().scale;
    cx=anchorX-(to.x-x)/scale; cy=anchorY-(to.y-y)/scale;
    draw();
  }
  function reset() {
    active.clear(); drag=false; suppress=false; zoom=1;cx=home.x+home.w/2;cy=home.y+home.h/2;draw();
  }
  function centerZoom(factor) {
    const e=extent(); if (!e)return;
    const c={x:e.rect.left+e.rect.width/2,y:e.rect.top+e.rect.height/2};
    onManual();around(c,c,factor);
  }
  controls.addEventListener('click',e=>{
    const id=e.target.closest('button')?.id;
    if(id==='jp-zoom-in') centerZoom(2);
    if(id==='jp-zoom-out') centerZoom(.5);
    if(id==='jp-zoom-reset'){onManual();reset();}
  });
  figure.addEventListener('wheel',e=>{
    if (!e.deltaY)return; e.preventDefault();onManual();
    const p={x:e.clientX,y:e.clientY};around(p,p,Math.exp(-Math.sign(e.deltaY)*.18));
  },{passive:false});
  figure.addEventListener('pointerdown',e=>{
    if (e.button!==0) return;
    if(!active.size){suppress=false;drag=false;onManual();}
    const p={x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY};active.set(e.pointerId,p);
    if(active.size>1){suppress=drag=true;}
    // Don't capture to the figure on ordinary taps: keep the original, hit-tested land/name target.
  });
  figure.addEventListener('pointermove',e=>{
    const old=active.get(e.pointerId); if(!old)return;
    const p={x:e.clientX,y:e.clientY,ox:old.ox,oy:old.oy};
    const [other]=[...active].filter(([id])=>id!==e.pointerId).map(([,point])=>point);
    if(other && active.size===2) {
      const prev=distance(old,other), next=distance(p,other);
      if(prev>1 && next>1)around(midpoint(old,other),midpoint(p,other),next/prev);
    } else if(!other) {
      if (!drag && distance(p,{x:p.ox,y:p.oy})<6)return;
      suppress=drag=true;around(old,p,1);
    }
    active.set(e.pointerId,p);
    if(drag && !figure.hasPointerCapture(e.pointerId))figure.setPointerCapture(e.pointerId);
  });
  const release=e=>{active.delete(e.pointerId);if(!active.size)drag=false;};
  figure.addEventListener('pointercancel',e=>{suppress=true;release(e);});
  window.addEventListener('pointerup',release);
  window.addEventListener('blur',()=>{if(active.size){active.clear();suppress=true;drag=false;}});
  // A browser may synthesize click after a two-finger pinch or a drag with both ends on land.
  figure.addEventListener('click',e=>{if(suppress && e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}},{capture:true});
  figure.addEventListener('focusin',e=>{
    if(zoom<=1 || !e.target.matches('[data-pref-code]:focus-visible'))return;
    const extentNow=extent(), label=e.target.querySelector('.pref-name');
    if(!extentNow || !label)return;
    const rect=label.getBoundingClientRect(), view=extentNow.rect;
    if(rect.left>=view.left && rect.right<=view.right && rect.top>=view.top && rect.bottom<=view.bottom)return;
    cx+=(rect.left+rect.right-view.left-view.right)/(2*extentNow.scale);
    cy+=(rect.top+rect.bottom-view.top-view.bottom)/(2*extentNow.scale);
    draw();
  });
  const observer=new ResizeObserver(draw); observer.observe(figure);
  draw();return {reset, cancel(){active.clear();suppress=false;drag=false;}};
}
