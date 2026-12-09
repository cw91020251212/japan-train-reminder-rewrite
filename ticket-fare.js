/* Compare ordinary paper fares with confirmed map identities. Never estimates by distance. */
(function(root){'use strict';
 const aliases=[
  ['大阪市高速電気軌道',['大阪市高速電気軌道','OsakaMetro','大阪メトロ','大阪地鐵'],['osakametro.co.jp']],
  ['ゆりかもめ',['ゆりかもめ','Yurikamome','海鷗線'],['yurikamome.co.jp']],
  ['東日本旅客鉄道',['東日本旅客鉄道','JR東日本','JREast'],['jreast.co.jp']],
  ['東海旅客鉄道',['東海旅客鉄道','JR東海','JRCentral'],['jr-central.co.jp']],
  ['西日本旅客鉄道',['西日本旅客鉄道','JR西日本','JRWest'],['westjr.co.jp']],
  ['九州旅客鉄道',['九州旅客鉄道','JR九州'],['jrkyushu.co.jp']],
  ['東京地下鉄',['東京地下鉄','東京メトロ','TokyoMetro'],['tokyometro.jp']],
  ['東京都',['東京都','都営地下鉄'],['kotsu.metro.tokyo.jp']],
  ['京浜急行電鉄',['京浜急行電鉄','京急'],['keikyu.co.jp']],
  ['京成電鉄',['京成電鉄','京成'],['keisei.co.jp']],
  ['近畿日本鉄道',['近畿日本鉄道','近鉄'],['kintetsu.co.jp']],
  ['南海電気鉄道',['南海電気鉄道','南海'],['nankai.co.jp']],
  ['西武鉄道',['西武鉄道','西武'],['seiburailway.jp']],
  ['阪急電鉄',['阪急電鉄','阪急'],['hankyu.co.jp']],
  ['阪神電気鉄道',['阪神電気鉄道','阪神'],['hanshin.co.jp']],
  ['北大阪急行電鉄',['北大阪急行電鉄','北大阪急行'],['kita-kyu.co.jp']],
  ['横浜市',['横浜市','横浜市営地下鉄'],['city.yokohama.lg.jp']],
  ['東急電鉄',['東急電鉄','東急'],['tokyu.co.jp']],
  ['小田急電鉄',['小田急電鉄','小田急'],['odakyu.jp']],
  ['相模鉄道',['相模鉄道','相鉄'],['sotetsu.co.jp']],
  ['首都圏新都市鉄道',['首都圏新都市鉄道','つくばエクスプレス'],['mir.co.jp']],
 ];
 const key=x=>(x||'').normalize('NFKC').replace(/\s+/gu,'').toLowerCase();
 const station=x=>key(x).replace(/駅$/u,'');
 const lineKey=x=>key(x).replace(/^\d+号線/u,'').replace(/[()（）]/gu,'');
 const canon=new Map(aliases.flatMap(([company,names])=>names.map(n=>[key(n),company])));
 const domains=new Map(aliases.map(([company,,allowed])=>[company,allowed]));
 const company=x=>canon.get(key(x))||null;
 const datasetFiles=['osaka','yurikamome','tokyo-metro','jr-east'];
 const yen=x=>'¥'+x.toLocaleString('en-US');
 function mapRow(selection,catalog){
  if(!selection?.id||!selection.company||!selection.line||!selection.ids?.includes(selection.id))return null;
  const row=catalog.get(selection.id);
  return row?.name===selection.name&&row.company===selection.company&&row.line===selection.line?row:null;
 }
 function bindReference(parsed,lookup){
  if(!Number.isInteger(parsed?.fareYen)||parsed.fareYen<=0)return null;
  const operators=[...new Set((parsed.fareOperators||[]).map(op=>company(op)||op))];
  const origins=(parsed.endpointCandidates||[]).filter(x=>x.role==='departure');
  const origin=origins.length===1?origins[0].stationName||origins[0].normalizedText:null;
  return {yen:parsed.fareYen,usable:parsed.fareUse==='amount',date:parsed.fareDate||null,
   passenger:parsed.farePassenger||null,operator:operators.length===1?operators[0]:null,mixed:operators.length>1,
   origin,lookup:lookup||null,bound:null};
 }
 function rememberOrigin(ref,point,catalog){
  if(!ref?.usable||ref.bound||!point||!mapRow(point,catalog)||ref.mixed||ref.origin&&station(ref.origin)!==station(point.name)||ref.operator&&ref.operator!==point.company)return ref;
  return {...ref,bound:{name:point.name,company:point.company,ids:point.ids}};
 }
 function datasetFare(data,from,to){
  if(data.company!==from.company||from.company!==to.company||from.name===to.name)return null;
  if(data.pairs){const p=data.pairs.find(([a,b])=>a===from.name&&b===to.name||a===to.name&&b===from.name);return p?[p[2],p[3]]:null;}
  if(!data.names||!data.rows)return null;
  const a=data.names.indexOf(from.name),b=data.names.indexOf(to.name);if(a<0||b<0||a===b)return null;
  const zone=Number(data.rows[Math.min(a,b)]?.[Math.abs(a-b)-1]);
  if(!zone)return null;
  const special=from.name===data.specialName||to.name===data.specialName;
  const adult=(special?data.specialAdult:data.adult)?.[zone-1],child=(special?data.specialChild:data.child)?.[zone-1];
  return adult>0&&child>0?[adult,child]:null;
 }
 function hasDatasetDate(data,ref){return !ref.date||!data.effectiveFrom||ref.date>=data.effectiveFrom;}
 function lookupFor(ref,from=null,now=new Date()){
  const q=ref?.lookup,op=company(q?.company);if(!ref?.usable||!q||!op||ref.mixed||q.yen!==ref.yen||ref.operator&&op!==ref.operator||ref.passenger&&q.passenger!==ref.passenger)return null;
  if(ref.origin&&station(q.origin)!==station(ref.origin)||from&&(op!==from.company||station(q.origin)!==station(from.name)))return null;
  if(ref.date&&q.date!==ref.date)return null;
  const age=now.getTime()-Date.parse(q.date);if(!ref.date&&(age< -86400000||age>31*86400000))return null;
  const sources=q.sources.filter(url=>{try{const u=new URL(url),host=u.hostname.toLowerCase();return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&domains.get(op)?.some(d=>host===d||host.endsWith('.'+d));}catch{return false;}});
  return sources.length?{...q,company:op,sources}:null;
 }
 function compare(ref,origin,destination,catalog,datasets,passenger=ref?.passenger||'adult'){
  if(!ref)return null;
  if(!ref.usable)return {kind:'reference'};
  if(!origin||!destination)return {kind:'waiting'};
  const from=mapRow(origin,catalog),to=mapRow(destination,catalog);
  if(!from||!to||from.company!==to.company||from.name===to.name||/新幹線/u.test(from.line+' '+to.line)||ref.mixed||ref.origin&&station(ref.origin)!==station(from.name)||ref.operator&&ref.operator!==from.company||ref.bound&&(ref.bound.name!==from.name||ref.bound.company!==from.company||!ref.bound.ids.some(id=>origin.ids.includes(id))))return {kind:'unknown'};
  for(const data of datasets){
   if(!hasDatasetDate(data,ref))continue;
   const found=datasetFare(data,from,to),fare=found?.[passenger==='child'?1:0];
   if(Number.isInteger(fare)&&fare>0)return {kind:fare>ref.yen?'short':'within',fare,gap:Math.max(0,fare-ref.yen),source:data.source};
  }
  const q=lookupFor(ref,from);if(!q||q.passenger!==passenger)return {kind:'unknown'};
  const matches=q.entries.filter(r=>station(r.name)===station(to.name)&&lineKey(r.line)===lineKey(to.line));
  const prices=[...new Set(matches.map(r=>r.yen))];
  if(prices.length!==1)return {kind:'unknown'};
  const fare=prices[0];return {kind:fare>ref.yen?'estimate-short':'estimate-within',fare,gap:Math.max(0,fare-ref.yen),source:q.sources[0]};
 }
 function localOptions(ref,origin,catalog,datasets,passenger){
  const from=mapRow(origin,catalog);if(!from||!ref?.usable)return [];
  const byStation=new Map();
  for(const row of catalog.values()){
   if(row.company!==from.company||row.name===from.name||!row.pathId||row.lineIndex==null)continue;
   const fare=compare(ref,origin,{...row,ids:[row.id]},catalog,datasets,passenger);
   if(fare?.kind!=='within')continue;
   const group=row.pathId+'|'+row.line,name=group+'|'+row.name;
   if(!byStation.has(name))byStation.set(name,{...row,yen:fare.fare,...(from.company==='ゆりかもめ'?{direction:row.lineIndex<from.lineIndex?'往新橋':'往豊洲',distance:Math.abs(row.lineIndex-from.lineIndex)}:{})});
  }
  const rows=[...byStation.values()];
  if(from.company==='ゆりかもめ'&&datasets.some(data=>data.company===from.company&&data.pairs?.length===120))for(const direction of ['往新橋','往豊洲']){const ordered=rows.filter(r=>r.direction===direction).sort((a,b)=>b.distance-a.distance);if(ordered.length)ordered[0].last=true;}
  return rows.sort((a,b)=>a.line.localeCompare(b.line,'ja')||(a.distance??a.lineIndex)-(b.distance??b.lineIndex));
 }
 function suggestionStation(item,operator,catalog){
  const same=[...catalog.values()].filter(row=>row.pathId&&row.lineIndex!=null&&row.company===operator&&station(row.name)===station(item.name));
  const matches=same.filter(row=>lineKey(row.line)===lineKey(item.line));
  return matches.length===1?matches[0]:null;
 }
 let load;
 function datasets(){
  if(!load)load=Promise.all(datasetFiles.map(name=>fetch('./data/ordinary-fares-'+name+'.json?v=20261210',{credentials:'same-origin'}).then(r=>r.ok?r.json():null).catch(()=>null))).then(rows=>rows.filter(r=>r&&(Array.isArray(r.pairs)||Array.isArray(r.rows))));
  return load;
 }
 const api={bindReference,rememberOrigin,lookupFor,compare,localOptions,suggestionStation,mapRow,datasetFare,datasets,yen,company};
 root.JTRTicketFare=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(globalThis);
