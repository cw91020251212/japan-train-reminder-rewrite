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
