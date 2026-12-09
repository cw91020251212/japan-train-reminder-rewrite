# 日本版：先見轉車提示，再睇地圖

2026 年 12 月 9 日。更新沿用[原本嘅 GitHub Pages 網站](https://cw91020251212.github.io/japan-train-reminder-rewrite/)、路線資料同前景定位提醒器。呢次改日本版，冇改香港版，亦冇改到站判定距離、提示時機或班表。

現行入口同轉車步驟見[由首頁到即時行程地圖](journey-only-map.md)。以下保留上一版嘅測試記錄。

## 上一版：搭「湯島 → 広尾」會見到咩

開日本版，先撳「地圖自由揀站」。如果先揀咗落車站「広尾」，之後先補上車站「湯島」，確認上車站就得，唔使再揀一次広尾。兩站未能直達時，「查看轉車路線」排喺直達檢查詳情前面。揀「用這條路線」後，第一屏會見到「湯島 → 広尾」、「轉車站 霞ヶ関」同接住要搭嘅日比谷線；「返回設定」留低已揀行程。

頂欄「特大字」可開可關，重新開網頁會記得。普通線路圖會按每一個站名同轉車文字嘅實際高度留位，圓點同連線一齊移動。「大字逐站清單」另供逐行閱讀，轉車月台之間有步行資料時會一併顯示。原本線路圖嘅縮放唔會因為打開清單或睇車站地圖而重設。

撳「二重橋前」會見到「行程第 4 / 10 站」，可直接睇上一站「大手町」或下一站「日比谷」。連續睇幾個站都只算一層，按一次返回就返線路圖。車站預覽嘅紅點係你撳嗰站，唔係手機位置；冇可核實嘅地理線形就唔畫一條示意線扮實際鐵路。底圖載唔到時仍可查站名、行程站序同座標。

開始提醒後，下一站、剩餘站數同已觸發嘅轉車提示排喺地圖前面。舊版喺 390 × 844 視窗收到「進入二重橋前。轉車霞ヶ関還有 2 站：日比谷、霞ヶ関。」嗰刻，提示頂部喺第 881 像素，要向下捲先見到。新版同一組定位資料下，第一屏就睇到成句，底欄亦冇遮住。

## 目黒點解之前會撳完冇反應

目黒地圖點集合咗幾條線嘅站號，當中有一個只供畫地圖，唔屬於提醒器站號。以前成組交畀提醒器，任何一個站號唔通過就全部唔接納，而畫面冇解釋。新做法喺地圖端按實際路線、公司同站號選擇有提醒資料嗰筆；接收端繼續嚴格核對。東急目黒線、JR 山手線、南北線同三田線分別測試。假如揀中只有地理線形嘅項目，會留喺地圖講明原因，唔會自動代換同名站。

## 重跑驗收

在倉庫根目錄用 Node、Python Playwright 同 Chromium 執行。`BASE` 可指向正式網址，或用相同 Pages 子路徑喺本地提供呢份靜態站。呢啲係瀏覽器互動測試；行程由原本揀站介面產生，定位進度用模擬座標，唔係實體 Android／iPhone 或列車上現場 GPS 測試。

```sh
export BASE=https://cw91020251212.github.io/japan-train-reminder-rewrite/
export CHROMIUM_PATH=/usr/bin/chromium PYTHONDONTWRITEBYTECODE=1
node --test tools/japan-entry.test.mjs route-map/*.test.mjs route-map/tests/*.test.{cjs,mjs}
WIDTHS=320,390,1280 SHOTS=/tmp/rail-passenger python3 tools/passenger-view.browser.py
WIDTHS=320,390 python3 tools/diagram-spacing.browser.py
python3 tools/map-selection.browser.py
python3 tools/no-typing-map.browser.py
python3 tools/station-preview-journey.browser.py
WIDTHS=320,390,1280 python3 tools/diagram-navigation.browser.py
```

`passenger-view.browser.py` 透過頁面按鈕開「特大字」，重新載入驗證偏好，再啟動模擬定位。除咗核對提醒原文，亦檢查提示喺可見範圍、中心點冇被遮住；再打開 霞ヶ関 地圖、向前兩站、返回及前進，核對行程、當前段、下一站、剩餘站數同定位監聽不變。`diagram-spacing.browser.py` 另量度十行按鈕嘅上下界及每個車站圓點；唔以「測試程式撳到」當成「排版冇重疊」。

## 修改入口

原倉庫提供編譯後嘅靜態 Next 網站，無完整原始 JSX。由上一版 `1d952e6` 重建本次主程式，先用 `tools/patch_jp_diagram_reader.py`、`tools/patch_passenger_trip.py`、`tools/patch_transfer_choice.py`、`tools/patch_diagram_spacing.py`，再用 `tools/patch_map_selection_boundary.py`。各工具可重複執行；找不到預期程式碼時停止，唔應直接用另一版整個覆蓋。

`jp-passenger.css` 控制行程首屏及字級；`jp-diagram-reader.css` 控制逐站清單。車站地圖同返回使用 `station-preview.js` / `.css` 及現有 `original-history.js`；地圖揀站核對在 `route-map/selection-identity.mjs`。地圖預覽唔應主動要求 GPS、重啟定位或者改目的地。改過上述資源後，要同步更新入口快取版本，亦要喺 GitHub Pages 部署完成後，用正式網址重跑乘客路徑。
