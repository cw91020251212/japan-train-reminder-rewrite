# 日本乘車提醒：只顯示今程嘅全程地圖

揀好上車同落車站後，撳「全程地圖」，就可以一次過睇晒由起點到終點嘅走向。毋須先開定位。原本一個圈接一個圈嘅路線圖仍然保留；由嗰度撳任何一個站，亦會開同一張全程地圖，並用紅圈指出你撳咗邊個站。紅圈係你查看緊嘅站，唔係手機目前位置。

## 地圖上直接讀站名

開「全程地圖」就見到本程有座標嘅每個站名，唔使逐個撳。普通中途站用淺底深字標示。上車站有「起點」字牌，落車站有「目的地」字牌；轉車站會寫明「轉車」。撳另一個站，只會改變目前選取嘅標記，唔會將嗰個站變成目的地。

字牌會避開其他站名、車站圓圈同縮放掣。密集路段會利用圈嘅上下或左右空位，以幼引線連返車站；普通站名可以略為縮細，起終點繼續用較大粗字。放大或拖移後，會按新視野擺返可見站名。非常多站、畫面真係容納唔到時，會加高地圖，仍然保留完整站名。可以喺地圖旁邊捲動畫面；放大某一段，就會喺該段車站附近重新排字。

## 東京 → 三鷹：同一條線，點解有兩個站數？

喺「地圖自由揀站」選東京，揀 JR 東日本嘅「中央線快速」，再揀三鷹。確認**平日**或者**土休日**（星期六、日及日本公眾假期）停站方式。地圖會顯示直達，只畫東京至三鷹，唔會畫到高尾。

- **平日快速：全程 12 站，中途 10 站。** 東京 → 神田 → 御茶ノ水 → 四ツ谷 → 新宿 → 中野 → 高円寺 → 阿佐ヶ谷 → 荻窪 → 西荻窪 → 吉祥寺 → 三鷹。[1]
- **土休日快速：全程 9 站，中途 7 站。** 高円寺、阿佐ヶ谷同西荻窪不停，所以呢三個站唔會有圈。兩個班種嘅鐵路走向相同。[2]

以上係所選快速班種嘅停站，總數包括上車同落車站。唔適用於中央特快、青梅特快或臨時改點。資料依據 JR 東日本 2026 年 12 月兩份下行時間表；程式唔會靠手機時間猜班種，亦毋須乘客輸入預計到站時間。其他路線嘅站數跟所選方案；如果手動更改停站，畫面會註明「自訂站序」。

## 神田 → 秋葉原 → 広尾：兩段車程用同一張圖

揀神田嘅山手線月台、広尾嘅日比谷線月台，撳「試吓轉線」。呢個方案先由神田坐山手線到秋葉原，再轉日比谷線到広尾。全程 15 站，中途 13 站。秋葉原喺站序只計一次；地圖保留兩個轉乘月台嘅位置，用短點線表示步行接駁，唔會將步行當鐵路。

每段車各有線色，圖例列明由邊個站坐到邊個站。普通站係白圈，上落車站係淺綠圈，轉車站係金圈；揀中嘅站會變成紅圈。撳「放大所選站」睇近景，撳「顯示全程」就返到總覽。地圖預設顯示沿途每個站名；「查看全部車站」仍提供較大、可逐個撳嘅站名清單。手機「返回」一次就返上一層，唔使逐個撤銷睇過嘅站，亦唔會因此停止提醒。

## 線形同底圖點樣分辨

彩色實線只用有來源、能對應到所選路段嘅鐵路線形。東京至三鷹用日本國土交通省 N02-2025；山手線例子使用另有署名嘅 OpenStreetMap 路段。原始資料有斷位，或無法分辨分岔時，只喺缺口用點線示意，唔會將兩站之間嘅直線當實際路軌。[3] [4] 較詳細嘅站位同授權記錄見 [中央線資料說明](../data/chuo-service/README.md)。

街道、河流同公園係方位參考。底圖只畫選定類別，唔畫其他鐵路、月台或車站。網絡中斷時，已讀取嘅行程仍可以畫站圈；未載入嘅街道或鐵路唔會用虛構資料補齊。詳細圖層同署名見 [底圖說明](../journey-basemap/README.md)。

## 接手開發同驗收

原站係靜態匯出。`tools/patch_journey_map_payload.py` 從提醒器已選方案傳出每段實際乘搭嘅站序及精確月台 ID；`tools/patch_chuo_catalog.py` 喺原搜尋索引建立前合併快速服務。首頁須先讀 `chuo-service-supplement.js`，然後先執行主程式。新增站點時，同步更新主程式、揀站地圖、站序同線形資料；兩層 iframe 同資料網址要一齊更換快取版本。

`journey-label-layout.js` 根據實際文字尺寸同站點像素安排字牌；`journey-map.js` 繪畫引線，站圈仍然接收點擊同鍵盤操作。`journey-track.js` 按站序裁剪每段線形。`journey-map.js` 將返傳嘅每一段獨立繪畫；切勿將幾段座標接成一條折線，否則會掩蓋中間缺口。`station-preview.js` 負責彈窗同重用地圖，沿用 `original-history.js` 嘅返回處理。呢幾個顯示模組唔應該開新嘅 GPS 監聽，亦唔應該改動提醒設定。

喺 repository 根目錄執行以下命令。瀏覽器測試使用 Python Playwright 同 Chromium；`BASE` 可以指向本地服務，亦可以指向正式 GitHub Pages。`SHOTS` 可指定截圖目錄。

```sh
node --test tools/japan-entry.test.mjs tools/journey-track.test.mjs tools/chuo-service.test.mjs route-map/*.test.mjs route-map/tests/*.test.cjs route-map/tests/*.test.mjs
node --test tools/journey-label-layout.test.mjs
python3 tools/build_chuo_service.py --check
export BASE='https://cw91020251212.github.io/japan-train-reminder-rewrite/'
export CHROMIUM_PATH=/usr/bin/chromium
WIDTHS=390,320 python3 tools/all-station-labels.browser.py
WIDTHS=390,320 python3 tools/journey-map.browser.py
for calendar in weekday holiday; do
  SERVICE_ID="jre-chuo-rapid-${calendar}-tokyo-mitaka" WIDTHS=390 \
  SHOTS="/tmp/jtr-chuo-${calendar}" python3 tools/direct-journey-map.browser.py
done
WIDTHS=320,390 python3 tools/diagram-page-swipe.browser.py
WIDTHS=320 FONT=36 REQUIRE_CUSTOM_PINCH=1 python3 tools/diagram-fullscreen-swipe.browser.py
WIDTHS=320,390,1280 python3 tools/passenger-view.browser.py
```

轉車驗收由真實揀站介面開始，核對所有圈有冇留喺可見地圖範圍、點站、鍵盤、離線示意、返回同進行中嘅提醒。兩種中央線快速亦驗過原有嘅定位風險提示：乘客確認後開始提醒。測試見到只建立一個定位監聽，睇完地圖再返回仍然保留。東京站嘅座標代表總站，唔係快速列車月台嘅實測點。定位進度用瀏覽器模擬座標，唔係車廂或隧道內 GPS 實測。

### 2026-12-09 站名顯示驗收

用 Chromium 模擬 320 同 390 像素闊嘅手機，從揀站介面分別開啟以上三個行程。平日快速 12 個、土休日快速 9 個、轉車行程 15 個站名全部直接顯示；量度所得嘅字牌冇互相重疊，亦冇遮住站圈或地圖控制掣。逐類點選站圈，再放大、拖圖、返回全程，起點、目的地同轉車嘅身份冇變。

另喺 320 像素闊手機開啟原站特大字設定（基準 23 像素），15 站轉車行程嘅普通站名字級約 19 像素，起點同轉車字級約 22 像素。長途測試用原有飯田線 91 站資料直接載入地圖元件：加高地圖上有 91 個完整站名，字牌冇互相重疊；呢一項測試唔包括由揀站介面規劃飯田線。

## References

[1]: https://timetables.jreast.co.jp/2612/timetable-v/658d1.html "JR 東日本中央線快速平日下行時間表"
[2]: https://timetables.jreast.co.jp/2612/timetable-v/658d2.html "JR 東日本中央線快速土休日下行時間表"
[3]: https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html "日本國土交通省 N02-2025 鐵道資料及使用條款"
[4]: https://www.openstreetmap.org/copyright "OpenStreetMap 版權及資料授權"
