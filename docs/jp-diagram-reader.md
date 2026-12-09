# 日本線路圖：大字站序同原圖排位

[乘客改動同提醒驗收](passenger-trip-and-large-type.md)收錄「湯島 → 広尾」行程、揀站同定位提示。本頁補充兩種線路圖嘅維護重點。

「大字逐站清單」同原本可縮放嘅線路圖共用 `s.points`，唔會分別計路線。每行係原生按鈕。清單用原生捲動，開合唔會增加瀏覽紀錄，亦唔會卸載原圖或改縮放比例。全畫面開地圖再返回，仍然留喺全畫面。

原圖會量度 `.auto-route-row` 嘅實際高度。站名換行、轉車說明變長，或者用家改字級，都會先重算中心高度，再用同一組中心排車站圓點、站名、路線同站內步行線。`ResizeObserver` 讀取未經縮放嘅版面尺寸。唔好混用 `getBoundingClientRect()` 同已套用 `zoom` 嘅高度。

清單嘅 `[data-jp-reader-id]` 係原圖路線點嘅 ID。轉車跨月台時，地圖要用轉入線路嘅站號，例如 霞ヶ関。`station-preview.js` 先按同一張圖嘅行次、站名同原圖 ID 對照，再由原本按鈕開準確嘅月台座標；唔可以淨係按站名搵第一個結果。未套用嘅建議路線或某條線嘅全站一覽，唔應顯示為已揀行程。

```sh
export BASE=https://cw91020251212.github.io/japan-train-reminder-rewrite/
WIDTHS=320,390 python3 tools/diagram-spacing.browser.py
WIDTHS=320 FONTS=36 python3 tools/jp-diagram-reader.browser.py
FONT=36 python3 tools/jp-diagram-reader-touch.browser.py
```

本地 Chromium 喺 320 像素闊、根字級由 18 放大到 36 像素下，已驗證普通及全畫面清單、單指捲動、縮放掣觸控中心、返回、轉車資料同模擬定位狀態。個別長行會換行，需要向下捲動；呢項唔係實體手機或輔助讀屏器測試。

## 普通圖跟成頁捲，全畫面先獨立拖圖

舊版 `e1c8ce1` 將普通線路圖放喺最多 520 像素高嘅獨立捲動框。用神田上車、秋葉原轉日比谷線、広尾落車嘅行程重測：手指喺圖內向上掃 200 像素，行程頁位置冇變，先郁嘅係內框；喺同一高度嘅右邊框外掃，行程頁就郁約 200 像素。單靠設定去到圖框盡頭可以繼續捲，解決唔到兩個位置手感唔同。

普通線路圖而家按全部車站嘅實際高度排入行程頁，初開係 100%，「全覽」先會縮細。手指喺中間白位、站名或者框外上下掃，都由行程頁捲動。輕按站名仍然開車站地圖，唔使改用大字清單。普通圖保留瀏覽器雙指放大；「＋」「−」可以單獨改線路圖比例。全畫面先由圖框接手上下左右拖動同雙指縮放，返回後回復普通圖原先嘅比例。

樣式喺 `jp-diagram-reader.css`。主程式補丁 `tools/patch_diagram_page_scroll.py` 喺 `patch_diagram_spacing.py` 之後執行，同時更新 `index.html` 嘅 JS 及 CSS 快取版本。冇用 JavaScript 攔住單指移動再手動捲頁。

```sh
export BASE=https://cw91020251212.github.io/japan-train-reminder-rewrite/
WIDTHS=390,320 python3 tools/diagram-page-swipe.browser.py
WIDTHS=390,320 REQUIRE_CUSTOM_PINCH=1 python3 tools/diagram-fullscreen-swipe.browser.py
WIDTHS=320 FONT=36 REQUIRE_CUSTOM_PINCH=1 python3 tools/diagram-fullscreen-swipe.browser.py
```

第一個測試喺圖內同框外分別向上、向下掃，量度行程頁本身嘅捲動距離；只郁內框唔算通過。亦會分開驗證「由站名開始掃」同「輕按站名再返回」。第二個測試量度全畫面內框位置，同時檢查背景行程頁冇郁。兩個測試用 Chromium 模擬觸控，唔係實體手機手感測試。

全畫面亦要檢查最窄、字最大嘅情況。以往系統字級相當於 36 像素時，320 × 844 畫面嘅重複說明將可拖動線路圖壓到只餘 11 像素，掃圖可能變成撳站。新版喺窄全畫面收起重複說明，為圖保留拖動高度；縮放掣、返回、起點、落車點同逐站清單仍然保留。
