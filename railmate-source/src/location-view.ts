import {type Stop} from './core.ts';
import {secondaryText,stationText,type LocationAlert,type Reading,type Signal} from './location.ts';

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
export type TransferNotice = {line:string; board:Stop; direction:string};
export function alertLine(alert: LocationAlert, transfer?:TransferNotice) {
  if(transfer)return alert==='arrive'?'已接近轉車站':alert==='one'?'沿線下一站就係轉車站':'沿線距離轉車站仲有兩站';
  return alert==='arrive'?'已接近落車站':alert==='one'?'沿線下一站就係落車站':'沿線距離落車站仲有兩站';
}
export function locationWarning(r: Reading, warning: LocationAlert|undefined, demo: boolean, transfer?:TransferNotice) {
  const confirmed=r.signal==='confirmed' && r.index>=0;
  if(!warning || (warning!=='arrive' && !confirmed))return '';
  const past=`上次定位曾接近${transfer?'轉車':'落車'}站`;
  return `<div class="gps-alert"><strong>${demo?'示範：':''}${warning==='arrive'&&!confirmed?past:alertLine(warning,transfer)}</strong><p>${transfer?`請對照站牌。轉乘 <b>${esc(transfer.line)}</b>，${esc(transfer.direction)}。`:warning==='arrive'?'請對照車內顯示或月台站牌，再決定落車。':'只係路線站序，快車未必站站停。請準備對照站牌。'}</p></div>`;
}
export function locationBody(stops: readonly Stop[], r: Reading, warning: LocationAlert|undefined, demo: boolean, soundWarning: boolean, transfer?:TransferNotice, final?:Stop) {
  const dest=stops.at(-1), here=stops[r.index], next=stops[r.index+1], current=status[r.signal];
  const confirmed=r.signal==='confirmed' && here;
  const nextLabel=r.index===-1?'你揀嘅上車站':confirmed?'沿線下一站':'上次確認站之後嘅沿線站';
  return `${demo?locationWarning(r,warning,true,transfer):''}<div class="gps-destination"><div class="gps-station"><span class="overline">${transfer?'全程終點':'你要落車嘅站'}</span><h3>${stopLabel(final??dest)}</h3></div></div>${demo?'':`<div class="gps-status" data-level="${current.level}"><strong>${current.name}</strong><p>${current.detail}${r.accuracy!==undefined?`（手機估計誤差約 ${Math.round(r.accuracy)} 米）`:''}</p></div>`}
  <div class="gps-guide"><div><span>${confirmed?'定位配對到嘅附近站':'上次確認站'}</span><strong>${stopLabel(here,'未確認到車站')}</strong></div><div><span>${nextLabel}</span><strong>${stopLabel(next,r.index>=0?'所選路段已無下一站':'未確認')}</strong></div></div>
  ${soundWarning?'<p class="gps-setup-note">提示聲未就緒，可撳「試聽提示」啟用。</p>':''}`;
}
