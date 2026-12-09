const test=require('node:test'),assert=require('node:assert/strict');
const api=require('../ticket-parser.js'),{describe,readGeminiText,maxExternalLength,maxExternalLines,geminiPrompt}=require('../../ticket-review.js');
const stations=['東京','大阪','横浜','京都'].map(name=>({name}));
const view=raw=>{const parsed=api.parse(raw,{stations});return describe(parsed,api.toLegacyMatch(parsed))};
test('明示站名可核對，掉失方向唔會擺站名入有方向欄',()=>{assert.deepEqual(view('乗車券\n東京発 横浜着').rows.slice(0,2),[['上車站','東京'],['落車站','横浜']]);assert.equal(view('乗車券\n東京 横浜').rows.length,0)});
test('有效區域保留日本原名，唔改成中心站',()=>{const r=view('乗車券\n東京都区内→大阪市内');assert.deepEqual(r.rows,[['票面有效範圍','東京都区内、大阪市内']]);assert.ok(r.warnings.length)});
test('收據、IC及證明唔會標記今程站名',()=>{for(const raw of ['領収書','EXご利用票','乗車駅証明書','Suica 利用履歴','入場券','予約内容確認メール','精算券','整理券']){const r=view(raw+'\n東京→京都');assert.notEqual(r.title,'票種未確定');assert.ok(!r.rows.some(([label])=>['上車站','落車站'].includes(label)),raw)}});
test('金額票冇落車站；冇字有重影及地圖指引',()=>{const r=view('乗車券\n東京から200円区間');assert.ok(r.rows.some(([k,v])=>k==='上車站'&&v==='東京'));assert.ok(!r.rows.some(([k])=>k==='落車站'));assert.match(view('').guidance,/地圖/)});
test('座席未指定譯作未指定座位，同自由席分開',()=>assert.ok(view('座席未指定券').rows.some(([k,v])=>k==='席別'&&v==='未指定座位')));
test('兩站之間有一個錯讀字元、或票名同站名黐行：只可兩向揀，唔自動填方向',()=>{
 for(const raw of ['乗車券\n東京 7 横浜','普通乗車券 普通列車 横浜\n東京\n経由：東海道線']){const p=api.parse(raw,{stations});assert.deepEqual(p.directionChoices.map(s=>s.stationName).sort(),['東京','横浜'].sort());assert.ok(p.directionChoices.every(e=>e.role==='unassigned'));assert.equal(api.toLegacyMatch(p).arrivalStation,null);assert.equal(p.interpretation.journey,null)}
 for(const raw of ['乗車券\n東京 230 横浜','乗車券\n東京 京都 横浜','乗車券\n東京 7号車 横浜','乗車券\n発売駅 横浜\n東京','入場券\n東京 7 横浜','領収書\n乗車券 普通列車 横浜\n東京','乗車券\n東京 7 横浜\n京都','乗車券\n東京都区内 7 横浜','乗車券\n東京7横浜'])assert.equal(api.parse(raw,{stations}).directionChoices.length,0,raw);
});
test('Gemini 只取有限長度的純文字或整段純文字標記',()=>{
 const raw='乗車券\n東京 → 横浜',crlf=raw.replace('\n','\r\n');
 for(const [input,want] of [[` ${raw} `,raw],[`\x60\x60\x60text\r\n${crlf}\r\n\x60\x60\x60`,crlf],[`\x60\x60\x60\n${raw}\n\x60\x60\x60`,raw]])assert.equal(readGeminiText(input),want);
 for(const input of [null,{},'', '  ', '車'.repeat(maxExternalLength+1), '駅\n'.repeat(maxExternalLines+1), '<b>乗車券</b>\n東京 → 横浜','{"arrivalStation":"横浜"}', '["東京","横浜"]', '\u202e東京', '\u0000東京',`\x60\x60\x60js\n${raw}\n\x60\x60\x60`])assert.equal(readGeminiText(input),'',String(input).slice(0,30));
 assert.match(geminiPrompt,/不要新增照片上沒有的/);
 assert.match(geminiPrompt,/不要抄錄[^。]*座位[^。]*姓名/);
 assert.match(geminiPrompt,/只為金額式普通車票查價/);
});
test('外部文字無主要比對提示；不明站名、方向和票種仍由本地 parser 限制',()=>{
 const cases=[['乗車券\n東京 → 横浜','東京','横浜',0],['乗車券\n東京 横浜',null,null,2],['入場券\n東京 → 横浜',null,null,0],['乗車券\n未收錄牌坊 → 純虛構站',null,null,0],['領収書\n東京 230 円',null,null,0]];
 for(const [raw,from,to,choices] of cases){const p=api.parse(readGeminiText(raw),{stations}),m=api.toLegacyMatch(p);assert.equal(m.departureStation??null,from,raw);assert.equal(m.arrivalStation??null,to,raw);assert.equal(p.directionChoices.length,choices,raw);assert.equal(p.interpretation.journey,null,raw)}
});
