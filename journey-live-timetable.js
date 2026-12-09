/* Cached JR East timetable EXAMPLES, not a rider's train or a live timetable.
 * No DOM, network, GPS, timers or storage. Only the two exact supplemental
 * rapid pathIds, in the verified Tokyo -> Mitaka order, are supported.
 *
 * duration(j, {leg,from,to}, nowMs=Date.now()) -> representative seconds|null.
 * leg addresses j.legs; from/to address LOGICAL j.stops (not leg-local indices).
 * Ordered custom subsets sum the same published column, including intermediate
 * stops. These are departure-to-departure differences, including station dwell
 * and possible regulating waits; NOT pure running/arrival times.
 *
 * speed(j, progress, nowMs) -> metres/second|null, using caller-measured
 * segmentLength (metres), or endMetres-startMetres. Never derives a distance
 * from station chords/catalog coordinates. Caller MUST require a measured
 * in-motion/already-between trip anchor and prefer measured speed. A short
 * estimate may stop at the next station. A longer caller-owned scheduled model
 * may step into another verified adjacent interval of the SAME leg after
 * consuming its station-to-station representative time. Never declare an
 * observed arrival or jump a transfer. A single station fix is not that anchor.
 * duration alone is a lookup: it does not assert the rider is moving.
 *
 * Date applicability uses Japan time and ONLY December 2026. It rejects a
 * selected pattern that disagrees with the verified calendar; it never selects
 * another path. Dec 30/31 use the official year-end holiday timetable. No
 * claim is made that the 10am sample represents the rider's departure time.
 * evidence(j,progress,nowMs) -> immutable pair provenance|null.
 */
(() => {
  'use strict';
  if (window.JTRLiveTimetable) return;
  const COMPANY = '東日本旅客鉄道';
  const MONTH = '2026-12';
  const YEAR_END_URL = 'https://www.jreast.co.jp/press/2026/20261022_ho.pdf';
  const HOLIDAY_URL = 'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html';
  // Checked 2026-12-09 against the original saved evidence AND official columns.
  const definitions = [
    ['weekday', '平日', '1041T', '658d1.html',
      ['東京','神田','御茶ノ水','四ツ谷','新宿','中野','高円寺','阿佐ヶ谷','荻窪','西荻窪','吉祥寺','三鷹'],
      ['1000','1002','1005','1009','1014','1019','1021','1023','1025','1028','1030','1036']],
    ['holiday', '土休日', '1085T', '658d2.html',
      ['東京','神田','御茶ノ水','四ツ谷','新宿','中野','荻窪','吉祥寺','三鷹'],
      ['1007','1009','1011','1016','1021','1026','1030','1034','1037']]
  ];
  const cache = new Map();
  for (const [pattern,label,trainNumber,file,names,times] of definitions) {
    const pathId = `jre-chuo-rapid-${pattern}-tokyo-mitaka`;
    const sourceUrl = `https://timetables.jreast.co.jp/2612/timetable-v/${file}`;
    const line = `中央線快速（${label}・東京〜三鷹区間）`;
    const ids = names.map((_,i) => `${pathId}:stop:${String(i).padStart(2,'0')}`);
    const seconds = times.map(t => (Number(t.slice(0,2))*60+Number(t.slice(2)))*60);
    const pairs = new Map();
    for(let from=0;from<ids.length;from++)for(let to=from+1;to<ids.length;to++) {
      pairs.set(`${from}:${to}`, Object.freeze({
        kind:'representative-published-duration', source:'JR East', sourceUrl,
        evidencePath:'data/chuo-service/jr-east-stopping-pattern-evidence.json',
        scheduleMonth:MONTH, verifiedAt:'2026-12-09', pathId, company:COMPANY,
        line, pattern, direction:'Tokyo-to-Mitaka', trainNumber, trainName:'快速',
        fromId:ids[from], toId:ids[to], fromTime:times[from], toTime:times[to],
        basis:'departure-to-departure; includes dwell and regulating waits',
        seconds:seconds[to]-seconds[from], live:false, riderTrainIdentified:false,
        calendarSourceUrl:HOLIDAY_URL, yearEndSourceUrl:YEAR_END_URL
      }));
    }
    cache.set(pathId,{pathId,line,pattern,sourceUrl,names,ids,pairs});
  }
  function calendar(nowMs) {
    if(!Number.isFinite(nowMs))return null;
    const d = new Date(nowMs + 9*60*60*1000);
    if(!Number.isFinite(d.getTime()) || d.getUTCFullYear()!==2026 || d.getUTCMonth()!==11)return null;
    // Cabinet Office lists no December 2026 national holidays. JR's announced
    // exception is Dec 30 through Jan 3; January remains outside this cache.
    return d.getUTCDate()>=30 || d.getUTCDay()===0 || d.getUTCDay()===6 ? 'holiday' : 'weekday';
  }
  function compatible(row, entry) {
    if(!row || row.pathId!==entry.pathId || row.company!==COMPANY || row.line!==entry.line)return false;
    if(typeof row.source==='string' && /^https?:/.test(row.source) && row.source!==entry.sourceUrl)return false;
    if(row.sourceUrl!=null && row.sourceUrl!==entry.sourceUrl)return false;
    if(row.timetableSourceUrl!=null && row.timetableSourceUrl!==entry.sourceUrl)return false;
    if(row.scheduleMonth!=null && row.scheduleMonth!==MONTH)return false;
    if(row.servicePattern!=null && row.servicePattern!==entry.pattern &&
      !(entry.pattern==='holiday' && row.servicePattern==='saturday-sunday-japanese-holiday'))return false;
    return true;
  }
  function stationIndex(row,entry) {
    if(!compatible(row,entry))return -1;
    const index=entry.ids.indexOf(row.id);
    if(index<0 || (row.lineIndex!=null && row.lineIndex!==index) || (row.name!=null && row.name!==entry.names[index]))return -1;
    return index;
  }
  function evidence(j,p,nowMs=Date.now()) {
    if(!Array.isArray(j?.legs) || !Array.isArray(j?.stops) || !p ||
      !Number.isInteger(p.leg) || p.leg<0 || !Number.isInteger(p.from) || !Number.isInteger(p.to) ||
      p.from<0 || p.to<=p.from || p.to>=j.stops.length)return null;
    const leg=j.legs[p.leg], entry=cache.get(leg?.pathId);
    if(!entry || !compatible(leg,entry) || calendar(nowMs)!==entry.pattern ||
      (leg.direction!=null && leg.direction!=='forward') ||
      (j.scheduleMonth!=null && j.scheduleMonth!==MONTH) || !Array.isArray(leg.stops) || leg.stops.length<2)return null;
    const indices=leg.stops.map(s=>stationIndex(s,entry));
    if(indices.some((v,i)=>v<0 || (i>0 && v<=indices[i-1])))return null;
    // Resolve exact merged-transfer platform identity only at the selected leg
    // boundary. Shared names/nearby coordinates never establish a match.
    function logicalIndex(s) {
      if(!s)return -1;
      if(s.legIndex!=null && s.legIndex!==p.leg) {
        if(s.transfer?.from?.id===leg.stops.at(-1).id)return indices.at(-1);
        if(s.transfer?.to?.id===leg.stops[0].id)return indices[0];
        return -1;
      }
      const n=stationIndex(s,entry);
      if(indices.includes(n))return n;
      if(s.transfer?.from?.id===leg.stops.at(-1).id)return indices.at(-1);
      if(s.transfer?.to?.id===leg.stops[0].id)return indices[0];
      return -1;
    }
    const selected=j.stops.slice(p.from,p.to+1).map(logicalIndex);
    if(selected.some((v,i)=>v<0 || (i>0 && v<=selected[i-1])))return null;
    return entry.pairs.get(`${selected[0]}:${selected.at(-1)}`) || null;
  }
  function duration(j,p,nowMs=Date.now()) { return evidence(j,p,nowMs)?.seconds ?? null; }
  function speed(j,p,nowMs=Date.now()) {
    const seconds=duration(j,p,nowMs);
    if(seconds===null)return null;
    let metres=p.segmentLength;
    if(metres==null && Number.isFinite(p.startMetres) && Number.isFinite(p.endMetres) && p.startMetres>=0)
      metres=p.endMetres-p.startMetres;
    if(!Number.isFinite(metres) || metres<=0)return null;
    const value=metres/seconds;
    return Number.isFinite(value) && value>0 ? value : null;
  }
  window.JTRLiveTimetable=Object.freeze({duration,speed,evidence});
})();
