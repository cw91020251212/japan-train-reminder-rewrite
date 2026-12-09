const test=require('node:test'),assert=require('node:assert/strict');
const read=require('../ticket-parser'),view=require('../../ticket-review'),fare=require('../../ticket-fare');
const records=require('../../data/stations.json'),catalog=new Map(records.map(r=>[r.id,r]));
const sets=['osaka','yurikamome','tokyo-metro','jr-east'].map(f=>require(`../../data/ordinary-fares-${f}.json`));
const parse=s=>read.parse(s,{stations:records});
const ref=(text,lookup)=>fare.bindReference(parse(text),lookup);
const point=(name,company,line='')=>{const r=records.find(r=>r.name===name&&r.company===company&&r.line.includes(line));assert.ok(r,`${name} / ${company} / ${line}`);return {...r,ids:[r.id]};};
const osaka='大阪市高速電気軌道',ykm='ゆりかもめ',metro='東京地下鉄',jr='東日本旅客鉄道';
const from=point('東三国',osaka),to=point('天王寺',osaka,'御堂筋線');
const compare=(ticket,a=from,b=to,passenger)=>fare.compare(ticket,a,b,catalog,sets,passenger);

test('讀到票面整數、¥符號和日期；主票與 OCR 原文不會丟掉金額',()=>{
 for(const raw of ['740円','¥740','普通乗車券\n運賃：￥７４０','Osaka Metro\n東三国 → 740円区間','普通乗車券\n東三国発\n740円']){
  const p=parse(raw);assert.equal(p.fareYen,740,raw);assert.equal(p.fareUse,'amount');assert.equal(read.toLegacyMatch(p).fareYen,740);assert.ok(view.describe(p,read.toLegacyMatch(p)).rows.some(([k,v])=>k==='票面車費'&&v==='¥740'));
 }
 assert.equal(parse('１，２３０円').fareYen,1230);assert.equal(parse('運賃：12,34円').fareYen,null);
 assert.equal(parse('Osaka Metro\n東三国→740円区間').endpointCandidates[0].stationName,'東三国');
 assert.equal(parse('乗車券\n購入日時：2026年12月10日 09:05\n乗車日：2026-12-11\n¥740').fareDate,'2026-12-11');
 assert.equal(parse('乗車券\n発行日：2026/02/30\n¥740').fareDate,null);
});
test('收據、IC、附加券、找續及多個衝突金額不會當普通票價',()=>{
 for(const raw of ['領収書\n740円','Suica 残額\n¥740','特急券\n運賃740円','乗車券・特急券\n740円','入場券\n740円','券売機\nおつり\n740円','740円\n260円','乗車券\n大人740円\n小児370円'])assert.equal(parse(raw).fareYen,null,raw);
 for(const raw of ['乗車券\n東京 → 横浜\n740円','見本\n740円','乗車券\n割引\n740円','無効\n740円','小児100円\n大人','往復乗車券\n¥740'])assert.equal(parse(raw).fareUse,null,raw);
});
test('精確所選站得出足夠、差額、小童票或未覆蓋，唔混同名公司和新幹線',()=>{
 assert.deepEqual(compare(ref('Osaka Metro\n東三国から100円区間')), {kind:'short',fare:290,gap:190,source:sets[0].source});
 assert.equal(compare(ref('Osaka Metro\n東三国から740円区間')).kind,'within');
 assert.equal(compare(ref('Osaka Metro\n乗車駅 東三国\n小児100円')).gap,50);
 assert.equal(compare(ref('Osaka Metro\n東三国から100円区間'),from,point('天王寺',jr==='西日本旅客鉄道'?jr:'西日本旅客鉄道')).kind,'unknown');
 assert.equal(compare(ref('ゆりかもめ\n東三国から100円区間')).kind,'unknown');
 assert.equal(compare(ref('Osaka Metro\n東三国から100円区間\n購入日 2025-12-10')).kind,'unknown');
 assert.equal(compare(ref('100円'),null,to).kind,'waiting');
 assert.equal(compare(ref('乗車券\n東京→横浜\n740円'),from,to).kind,'reference');
 assert.equal(compare(ref('JR東日本\n東京から100円区間'),point('東京',jr,'新幹線'),point('西船橋',jr)).kind,'unknown');
 const a=point('東京',metro),b=point('新宿',metro),src=ref('東京メトロ\n東京から180円区間');assert.equal(compare(src,a,b).gap,30);
 const p=point('品川',jr,'東海道線'),z=point('逗子',jr);assert.equal(compare(ref('JR東日本\n品川から740円区間'),p,z).gap,70);
 assert.equal(compare(ref('JR東日本\n乗車駅 品川\n小児740円'),p,z).kind,'unknown');
});
test('官方紙票資料無重覆、公司與站名真實、海鷗線全站對及最遠站',()=>{
 assert.deepEqual(sets.map(s=>s.pairs.length),[47,120,22,15]);
 for(const s of sets){const checked=new Set();for(const [a,b,v,c] of s.pairs){assert.notEqual(a,b);const id=[a,b].sort().join('|');assert.ok(!checked.has(id),id);checked.add(id);assert.ok(v>0&&(c===null||c>0));assert.ok(records.some(r=>r.name===a&&r.company===s.company));assert.ok(records.some(r=>r.name===b&&r.company===s.company));}}
 const f=point('台場',ykm),t=point('豊洲',ykm);assert.equal(compare(ref('ゆりかもめ\n台場から740円区間'),f,t).kind,'within');
 const rows=fare.localOptions(ref('ゆりかもめ\n台場から740円区間'),f,catalog,sets,'adult');assert.equal(rows.length,15);assert.deepEqual(rows.filter(r=>r.last).map(r=>r.name),['新橋','豊洲']);
 const marked=fare.rememberOrigin(ref('740円'),f,catalog);assert.equal(compare(marked,point('新橋',ykm),t).kind,'unknown');
});
const official='https://subway.osakametro.co.jp/guide/fare/fare/price.php';
const lookup=(source=official,amount=100,date='2026-12-10')=>`=== 車票原文 ===\nOsaka Metro\n東三国から100円区間\n発行日 2026-12-10\n=== 車資查詢 ===\n公司|大阪市高速電気軌道\n上車站|東三国\n票面|${amount}\n票種|成人\n日期|${date}\n來源|${source}\n站|御堂筋線|天王寺方面|天王寺|999|最遠\n站|御堂筋線|なかもず方面|西田辺|290|`;
test('Gemini 建議同 OCR 拆開，拒絕錯誤來源、日期、票價和矛盾結果',()=>{
 for(const text of [lookup(), '```text\n'+lookup()+'\n```']){const s=view.splitGemini(text);assert.equal(s.lookup.entries.length,2);assert.ok(!s.raw.includes('天王寺'));assert.equal(parse(s.raw).fareYen,100);assert.equal(compare(ref(s.raw,s.lookup)).fare,290);}
 const unsupported=point('西田辺',osaka,'御堂筋線'), s=view.splitGemini(lookup());
 assert.equal(compare(ref(s.raw,s.lookup),from,unsupported).kind,'estimate-short');
 assert.equal(fare.suggestionStation(s.lookup.entries[0],osaka,catalog)?.id,to.id);
 for(const example of [lookup('https://osakametro.co.jp.example.org/'),lookup('https://example.org@subway.osakametro.co.jp/'),lookup(official,110),lookup(official,100,'2026-12-09')]){const p=view.splitGemini(example);assert.equal(compare(ref(p.raw,p.lookup),from,unsupported).kind,'unknown',example);}
 assert.equal(view.splitGemini(lookup()+'\n站|御堂筋線|天王寺方面|天王寺|1|').lookup,null);
 assert.equal(view.splitGemini('駅\n'.repeat(102)).raw,'');
 assert.equal(view.splitGemini('乗車券\n東京→横浜').raw,'乗車券\n東京→横浜');
 assert.equal(view.splitGemini(lookup()+('\n駅').repeat(105)).lookup.entries.length,2);
});
