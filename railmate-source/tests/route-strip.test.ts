import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stopProgress,stopTags,routeStrip} from '../src/route-strip.ts';
import {newDraft,routeSlice,type RailRoute} from '../src/core.ts';

test('未定位時只標記上車站，不標記目前或下一站',()=>{
 const reading={index:-1,signal:'waiting'} as const;
 assert.equal(stopProgress(0,reading),'start');assert.equal(stopProgress(1,reading),'future');
 assert.equal(stopTags(2,3,reading),'落車站');
});
test('清楚區分附近車站、下一站和最後一次確認，終點有獨立標記',()=>{
 const live={index:2,signal:'confirmed'} as const;
 assert.equal(stopProgress(0,live),'before');
 assert.equal(stopTags(2,4,live),'附近車站');
 assert.equal(stopTags(3,4,live),'沿線下一站 · 落車站');
 const weak={index:2,signal:'weak'} as const;
 assert.equal(stopTags(2,4,weak),'上次確認站');assert.equal(stopTags(3,4,weak),'落車站');
 assert.equal(stopTags(3,4,{index:3,signal:'confirmed'}),'附近車站 · 落車站');
});
test('環線反向跨越列表頭尾：圖上完整保留所選順序，沒有倒轉或省略車站',()=>{
 const line:RailRoute={id:'test',region:'jp',name:'循環線',operator:'Example',loop:true,stops:['甲','乙','丙','丁','戊'].map(name=>({name}))};
 const selected=routeSlice(line,{...newDraft(),from:1,to:3,direction:-1});
 assert.deepEqual(selected.map(s=>s.name),['乙','甲','戊','丁']);
 const markup=routeStrip(selected,{index:1,signal:'confirmed'},s=>`<b>${s.name}</b>`,()=> '');
 assert.deepEqual([...markup.matchAll(/<b>(.*?)<\/b>/g)].map(m=>m[1]),['乙','甲','戊','丁']);
 assert.equal((markup.match(/aria-current="location"/g)||[]).length,1);
 assert.equal((markup.match(/data-destination="true"/g)||[]).length,1);
});
