import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mapPoints,validMapStop,validMapView,initialMapTarget,visibleMapPoints,groupMapPoints,mapChoiceMarkup,MAP_CITIES,type MapChoice} from '../src/station-map-data.ts';
const choice=(id:string,lat=35.68,lng=139.76,label='JR 甲線'):MapChoice=>({id,stop:{name:'東京',zh:'東京',english:'Tokyo',lat,lng},label});

test('只接受日本有效有限座標；惡意或衝突 id 不會默認選取',()=>{
 assert.equal(validMapStop({name:'bad',lat:NaN,lng:139}),false);
 assert.equal(validMapStop({name:'bad',lat:22.3,lng:114.1}),false);
 assert.equal(validMapStop({name:'bad',lat:35,lng:Infinity}),false);
 assert.equal(validMapStop({name:'',lat:35,lng:139}),false);
 assert.deepEqual(mapPoints([choice('same'),choice('same'),choice('good'),choice('bad\n')]).map(p=>p.id),['good']);
 assert.equal(validMapView({lat:35,lng:139,zoom:18}),true);
 assert.equal(validMapView({lat:35,lng:139,zoom:19}),false);
 assert.equal(validMapView({lat:Infinity,lng:139,zoom:12}),false);
});
test('focus 優先保存視圖；本地線優先本地概覽；全国或兩城預設東京',()=>{
 const sapporo=mapPoints([choice('s1',43.06,141.35),choice('s2',43.10,141.40)]);
 const saved={lat:34.7,lng:135.5,zoom:12};
 assert.deepEqual(initialMapTarget(sapporo,saved,sapporo[0].stop).view,{lat:43.06,lng:141.35,zoom:15});
 assert.deepEqual(initialMapTarget(sapporo,saved).view,saved);
 assert.ok(initialMapTarget(sapporo).fit);
 assert.ok(initialMapTarget(sapporo).view.lat>43);
 assert.equal(initialMapTarget(mapPoints([choice('a'),choice('b',34.7,135.5)])).view.lat,MAP_CITIES[0].lat);
 assert.equal(initialMapTarget([]).view.zoom,12);
});
test('同名／同座標不同路線保留 exact id；群組不丟失任何候選',()=>{
 const points=mapPoints([choice('jr:0'),choice('metro:8',35.68,139.76,'地下鐵 乙線')]);
 const groups=groupMapPoints(points,()=>({x:100,y:100}));
 assert.equal(groups.length,1);
 assert.deepEqual(groups[0].points.map(p=>p.id),['jr:0','metro:8']);
 assert.deepEqual(groups[0].points.map(p=>p.label),['JR 甲線','地下鐵 乙線']);
});
test('幾千個全國選項只限制畫面密度，不截斷選取覆蓋',()=>{
 const points=mapPoints(Array.from({length:6000},(_,i)=>choice(`route:${i}`,30+(i%100)*.1,130+Math.floor(i/100)*.1)));
 const groups=groupMapPoints(points,(lat,lng)=>({x:(lng-130)*30,y:(lat-30)*20}));
 assert.ok(groups.length<100);
 assert.equal(groups.flatMap(g=>g.points).length,6000);
 assert.equal(new Set(groups.flatMap(g=>g.points.map(p=>p.id))).size,6000);
 const visible=visibleMapPoints(points,{south:30,west:130,north:30.1,east:130.1});
 assert.equal(visible.length,4);
});
test('站名及路線 markup 完整 escape，唔會把輸入當 HTML 執行',()=>{
 const markup=mapChoiceMarkup({id:'x" onclick="bad',stop:{name:'<img src=x onerror=alert(1)>',zh:'<script>bad</script>',english:'" &'},label:'<svg onload=bad>\'"&'});
 assert.doesNotMatch(markup,/<img|<script|<svg/);
 assert.match(markup,/&lt;script&gt;/);
 assert.match(markup,/&lt;svg onload=bad&gt;&#39;&quot;&amp;/);
});
test('主要城市快捷有中文及英文，東京大阪京都及北海道至沖繩覆蓋',()=>{
 for(const id of ['tokyo','osaka','kyoto','sapporo','okayama','fukuoka','naha']){
  const city=MAP_CITIES.find(c=>c.id===id);assert.ok(city);assert.match(city.label,/[A-Za-z]/);assert.match(city.label,/[\u3400-\u9fff]/);
 }
});
