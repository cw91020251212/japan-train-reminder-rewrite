/* Display-only dead reckoning. The only anchor is a real fix from this ride.
 * Source priority: native observation, measured approach speed, then applicable
 * representative JR interval times. Never identify a train or trigger an alert. */
(() => {
  'use strict';
  const FRESH=12000;
  function create(journey, matcher) {
    const cache=new WeakMap();
    function position(f){if(!cache.has(f))cache.set(f,matcher.progress(f));return cache.get(f);}
    const same=(a,b)=>a&&b&&a.leg===b.leg&&a.component===b.component;
    const seconds=(p,now)=>!p.guide&&window.JTRLiveTimetable?.duration(journey,p,now);
    function estimate(s,now) {
      if(!s?.active||!['fix','weak','stale','error'].includes(s.status)||!matcher?.progress||!matcher?.advance)return null;
      const hist=Array.isArray(s.recent)?s.recent:[], f=hist.at(-1);if(!f||f.accuracy>100)return null;
      const age=now-f.ts;if(!Number.isFinite(age)||age<0||(s.status==='fix'&&age<FRESH))return null;
      const anchor=position(f);if(!anchor||!Number.isFinite(anchor.metres)||!(anchor.endMetres>anchor.startMetres))return null;
      const kind=matcher.locate(f).kind;if(kind!=='between'&&kind!=='near')return null;
      let speed=null;const speeds=[];
      for(let i=hist.length-2;i>=0;i--){const a=hist[i],dt=(f.ts-a.ts)/1000;if(dt<3)continue;if(dt>50)break;
        if(a.accuracy>100)break;const p=position(a);if(!same(p,anchor))break;
        const delta=anchor.metres-p.metres, noise=Math.max(16,(a.accuracy+f.accuracy)*.8);
        if(delta< -noise||delta/dt>100)return null;
        if(delta<=noise){if(dt>=8)return null;continue;}
        if(delta/dt>=1.4){speeds.push(delta/dt);if(speeds.length>=4)break;continue;}
        if(dt>=8)return null;
      }
      if(speeds.length){speeds.sort((a,b)=>a-b);const mid=Math.floor(speeds.length/2);speed=speeds.length%2?speeds[mid]:(speeds[mid-1]+speeds[mid])/2;}
      // A single fix at a platform doesn't prove departure. If we saw an
      // approach before the signal loss, allow for a station stop.
      if(kind==='near'&&(speed===null||anchor.metres>anchor.startMetres+2))return null;
      let remaining=age/1000-(kind==='near'?45:0);if(remaining<=0)return null;
      let p=anchor, model='speed',point=null, crossed=0,dwell=false;
      const canNext=(point,p)=>same(point,p)&&point.from===p.to&&point.to>point.from&&point.guide===p.guide;
      for(let n=0;n<=journey.stops.length;n++){
        const dur=seconds(p,f.ts), scheduled=dur>0?(p.endMetres-p.startMetres)/dur:null;
        const v=crossed?(scheduled||speed):(speed||scheduled);
        if(!Number.isFinite(v)||v<1.4||v>100)return null;
        const blend=!!(scheduled>0&&speed!==null&&!crossed), tau=35;
        const travel=t=>v*t+(!blend?0:(scheduled-v)*(t-tau*(-Math.expm1(-t/tau))));
        model=blend&&remaining>25?'combined':scheduled&&(!speed||crossed)?'timetable':'speed';
        const gap=Math.max(0,p.endMetres-p.metres),advance=travel(remaining);
        if(advance<gap-1){point=matcher.advance(p,advance);break;}
        // A station boundary is never an observed arrival. Timetable intervals
        // already include dwell. Without a timetable, each successive comparable interval,
        // with a disclosed nominal 30s station pause, before stopping the model.
        const edge=matcher.advance(p,Math.max(0,gap-2));if(!edge)break;point=edge;
        const next=matcher.next?.(p)||matcher.advance(p,gap+1);
        if(!canNext(next,p))break;
        if(!(seconds(next,f.ts)>0)&&speed===null)break;
        if(blend){let lo=0,hi=remaining;for(let i=0;i<20;i++){const mid=(lo+hi)/2;if(travel(mid)<gap)lo=mid;else hi=mid;}remaining-=hi;}
        else remaining-=gap/v;
        if(!(dur>0)){dwell=true;if(remaining<=30)break;remaining-=30;}
        if(remaining<=0)break;p=next;crossed++;point=null;
      }
      if(!point||!Number.isFinite(point.lat)||!Number.isFinite(point.lng)||!same(point,anchor))return null;
      return {lat:point.lat,lng:point.lng,from:p.from,to:p.to,source:model,age:Math.round(age/1000),guide:!!point.guide,dwell,atLimit:!!(point.to===p.to&&point.metres>=p.endMetres-2.5),long:age>=180000};
    }
    return Object.freeze({estimate});
  }
  window.JTRLiveEstimate=Object.freeze({create,FRESH});
})();
