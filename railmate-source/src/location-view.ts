import {type Stop} from './core.ts';
import {secondaryText,stationText,type LocationAlert,type Reading,type Signal} from './location.ts';
import {icon as i} from './icons.ts';

export const esc = (value: unknown) => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function stopLabel(s?: Stop, fallback = '') {
  const primary=stationText(s)||fallback, secondary=secondaryText(s);
  return `<span class="display-name">${esc(primary)}</span>${secondary?`<span class="station-native">${esc(secondary)}</span>`:''}`;
}
const status: Record<Signal,{level:'good'|'warn'|'bad';name:string;detail:string}>={
 waiting:{level:'warn',name:'正在搵定位',detail:'請允許使用位置，並保持本頁開啟。'},
 confirmed:{level:'good',name:'已配對附近車站',detail:'依手機位置判斷，唔代表列車已停站。'},
 weak:{level:'warn',name:'定位唔夠準',detail:'未能確認車站，唔會估下一站。'},
 between:{level:'warn',name:'未能確認附近車站',detail:'目前未配對到所選路線嘅車站，請等下一個可靠位置。'},
 ambiguous:{level:'warn',name:'附近有多個站，未能分辨',detail:'先保留上次確認結果，唔報新站。'},
 checking:{level:'warn',name:'再核對位置中',detail:'收到第二個吻合位置後先更新。'},
 'off-path':{level:'bad',name:'位置唔吻合所選路段',detail:'請核對路線、方向，或者有冇坐過站。'},
 backwards:{level:'bad',name:'位置似係往相反方向',detail:'唔會倒推站序，請核對列車方向。'},
 paused:{level:'warn',name:'定位已暫停',detail:'返回頁面後會重新取得位置。'},
 unavailable:{level:'warn',name:'暫時收唔到新位置',detail:'地底、隧道或鎖屏可能收唔到；可試近車窗並保持本頁開啟。'},
 denied:{level:'bad',name:'未允許使用位置',detail:'請喺瀏覽器網站設定允許「位置」，再撳重新定位。'},
 unsupported:{level:'bad',name:'目前頁面用唔到定位',detail:'請直接用手機瀏覽器開啟 GitHub Pages 原網址。'},
};
export function alertLine(alert: LocationAlert) {
  return alert==='arrive'?'已接近落車站':alert==='one'?'沿線下一站就係落車站':'沿線距離落車站仲有兩站';
}
export function locationBody(stops: readonly Stop[], r: Reading, warning: LocationAlert|undefined, demo: boolean, soundWarning: boolean) {
  const dest=stops.at(-1), here=stops[r.index], next=stops[r.index+1], current=status[r.signal];
  const confirmed=r.signal==='confirmed' && here;
  const nextLabel=r.index===-1?'你揀嘅上車站':confirmed?'沿線下一站':'上次確認站之後嘅沿線站';
  const from=Math.max(0,r.index-1), to=Math.min(stops.length,Math.max(4,r.index+4));
  const around=stops.slice(from,to).map((s,k)=>{const n=k+from;return `<li class="gps-step${n===r.index?' current':''}${n===stops.length-1?' destination':''}"><div>${stopLabel(s)}${n===r.index?`<small>${confirmed?'附近車站':'上次確認'}</small>`:n===stops.length-1?'<small>落車站</small>':''}</div></li>`;}).join('');
  return `<div class="gps-destination"><div class="gps-station"><span class="overline">你要落車嘅站</span><h3>${stopLabel(dest)}</h3></div></div><div class="gps-status" data-level="${demo?'warn':current.level}"><strong>${demo?'模擬位置・唔係真實定位':current.name}</strong><p>${demo?'用按鈕試行站序，唔會要求位置權限或發出真實提醒。':current.detail}${!demo && r.accuracy!==undefined?`（手機估計誤差約 ${Math.round(r.accuracy)} 米）`:''}</p></div>
  ${warning && (warning==='arrive'||r.signal==='confirmed')?`<div class="gps-alert"><strong>${demo?'示範：':''}${warning==='arrive'&&!confirmed?'上次定位曾接近落車站':alertLine(warning)}</strong><p>${warning==='arrive'?'請對照車內顯示或月台站牌，再決定落車。':'只係路線站序，快車未必站站停。請準備對照站牌。'}</p></div>`:''}
  <div class="gps-guide"><div><span>${confirmed?'定位配對到嘅附近站':'上次確認站'}</span><strong>${stopLabel(here,'未確認到車站')}</strong></div><div><span>${nextLabel}</span><strong>${stopLabel(next,r.index>=0?'所選路段已無下一站':'未確認')}</strong></div></div>
  ${soundWarning?'<p class="gps-setup-note">提示聲未就緒，可撳「試聽提示」啟用。</p>':''}
  <details class="gps-sequence"><summary>睇附近沿線站序（唔等於班次停站）</summary><ol class="gps-steps" start="${from+1}">${around}</ol></details>`;
}
