# 山手線 OSM 衍生線形

`yamanote-loop.geojson` 是從 OpenStreetMap relation 5376382 擷取及核對的山手線軌道資料，供路線 `x9042` 使用。這是 OpenStreetMap 社群繪製的地圖資料，**不是 JR 東日本官方測量線形**，亦不代表 JR 東日本認證。

## 核驗結果

- 關係來源：[`relation 5376382`](https://www.openstreetmap.org/relation/5376382)，`type=route`、`route=railway`、`ref=JY`、`operator=東日本旅客鉄道`。由 OSM API 完整讀取 relation、ways 和 nodes；檢查日期為 2026-12-07。relation 現行版本 v66，最後修改時間 `2026-10-08T05:49:00Z`；同日核對的 OSM replication minute stream 最新時間為 `2026-12-07T12:09:10Z`。
- 463 條 relation way 成員中，435 條是 `railway=rail` 且沒有 `service=*` 的主線；另有 15 條側線／場內鐵軌（13 siding、1 yard、1 crossover）以及平台／其他非主線成員，均沒有混入此幾何。
- 435 條主線 way 的標籤均為 `usage=main`、`ref=JY`、`oneway=yes`。按原始 OSM node ID 端點建圖後，只有兩個主線分量；它們分別由 223 和 212 條 way 構成，所有端點均恰有一條入向與一條出向 way，且各自連成完整閉環。
- 兩個閉環的 track way 內含帶 `railway=stop` 及 `ref=JY01`–`JY30` 的站位節點。每一環均有 30 個不同站碼各一次；站碼與日文站名吻合，兩個環的站序分別為 `JY01→JY02→…→JY30` 及反向循環，正好相反。站碼順序與 JR 東日本官方站番號資料核對。
- 與專案既有 `x9042` 30 個站位依站碼／日文站名配對後，距離中位數 30.8 m，最大 128.0 m；較遠的原宿（JY19）與目黑（JY22）仍以 OSM 車站 stop-position 節點的正式站碼和名稱一對一核實，沒有按最近路線猜測站籍。
- 每個 GeoJSON 線段只由原始 OSM ways 的節點座標按原 one-way 方向串接，相鄰 way 只在共用的同一個 OSM 端點 node 連續；沒有插值、平滑、直線補缺或路線外推。兩個閉環均保留原始 OSM node 座標並精確回到起點。

## 授權與署名

本檔是獨立的 OSM 衍生資料集，依 **Open Data Commons Open Database License (ODbL) 1.0** 提供：<https://opendatacommons.org/licenses/odbl/1-0/>。署名為 **© OpenStreetMap contributors**。使用、修改或再散布此資料集時，請依 ODbL 1.0 的署名及相同方式分享條款辦理；不要把本檔標作國土交通省 N02 的 CC BY 4.0 資料。OSM 的資料來源／授權說明見 <https://www.openstreetmap.org/copyright>。

## 站碼參考

- JR 東日本「首都圏エリアへ『駅ナンバリング』を導入します」（官方公告及 JY 站碼表）：<https://www.jreast.co.jp/press/2016/20160402.pdf>
- JR 東日本「Station Numbering Map (Metropolitan Area)」：<https://www.jreast.co.jp/e/downloads/pdf/numbering_e.pdf>

可用 `python3 tools/build_yamanote_osm_geometry.py --check` 重新執行本專案保存的站碼、way 拓樸和幾何來源檢查；不帶 `--source` 時會從 OSM API 讀取 relation 5376382。