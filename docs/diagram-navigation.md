# 線路圖點站與手機返回

新版用法：[單線同轉車嘅全程地圖、中央線停站及驗收](journey-only-map.md)。

後續改版：[乘車首屏、大字、地圖相鄰站及免重揀落車站](passenger-trip-and-large-type.md)。以下記錄係上一版導覽設計。


由日本提醒器進入「地圖自由揀站」，選湯島為起站、広尾為落車站，再按「試吓轉線」及「用這條路線」。千代田線轉日比谷線嘅方案有十個站，途中喺霞ヶ関轉車。普通及全畫面路線圖都可以直接按站名或圓點，例如「二重橋前」。

車站地圖係唯讀預覽。每次開啟用圖中車站對應嘅路線識別碼及站序索引，唔會單靠名稱搜尋。二重橋前坐標係 `35.680505, 139.761780`，地圖上顯示所屬千代田線。預覽唔會更改目的地或要求另一次手機定位。街道底圖由 OpenStreetMap 提供，需要網絡。已核對嘅官方鐵路線形同示意連線係分開表示。

## 返回順序

- 車站地圖 → 原來嘅線路圖。如果原先係全畫面，返回後仍然係全畫面；再按一次先離開全畫面。
- 行程 → 上一層畫面。行程保留，唔會因為查看地圖或返回上一層而重新開始定位。要結束提醒，應按「停止提醒」。關閉分頁或離開網站係另一個動作。
- 揀站地圖內嘅單線站序 → 原來嘅揀站地圖。都道府縣清單打開時，先收起清單。喺地區選擇起點再撳手機返回，唔會困喺網站。
- 香港版設定、時間估算及螢幕保護沿用同一種逐層返回方式，唔會因為收起面板清掉定位監聽。

## 重跑測試

喺原 repository 根目錄，安裝 Python Playwright 並指定 Chromium 路徑。以下日本版測試由實際首頁操作，冇攔截網頁程式或捏造路線；提醒進度測試用模擬定位，唔係喺日本車廂收 GPS。

```sh
export BASE='https://cw91020251212.github.io/japan-train-reminder-rewrite/'
export CHROMIUM_PATH=/usr/bin/chromium
node --test tools/japan-entry.test.mjs route-map/*.test.mjs route-map/tests/*.test.cjs
WIDTHS=390,320,1280 python3 tools/diagram-navigation.browser.py
python3 tools/map-back.browser.py
```

`tools/station-preview.browser.py` 逐站核對標記、座標同所屬路線；`tools/original-history.browser.py` 測試地圖揀站、全畫面、瀏覽器前進、返回及定位監聽；`tools/hk-panel-back.browser.py` 驗證香港版面板同快取。日本及香港分別由 `original-history.js` 及 `hk/panel-back.js` 管理返回；地圖預覽程式 `station-preview.js` 唔應直接改瀏覽紀錄或提醒狀態。
