# 已核實路線索引與地區線形

地圖的 2°×1° 區域 GeoJSON 分片只包含依相鄰車站順序配對、並通過專案來源線形檢查的國土交通省 N02-2025 原始 `RailroadSection` 軌段。這些分片只裁切已有的官方原始軌段，不會替車站之間補畫直線。

路線索引共有 812 條路線：785 條狀態為 `verified`，27 條仍不繪線。其中 784 條已核實路線使用 MLIT N02-2025 的 CC BY 4.0 幾何；完整山手線環線 `x9042` 使用獨立的 ODbL 1.0 OSM 衍生資產 `../osm-derived/yamanote-loop.geojson`。索引依路線記錄來源與授權，不能把 OSM 幾何標作 MLIT 或 CC BY 4.0。

`x9042` 的 OSM source relation 5376382 主線經節點端點拓樸及 JR 東日本 JY01–JY30 站碼順序核驗。資料說明、可重現檢查程式、© OpenStreetMap contributors 署名與 ODbL 1.0 連結見 [`../osm-derived/README.md`](../osm-derived/README.md)。這是 OSM 社群地圖資料，不是官方測量線形。`p1529`、`p1531` 的既有局部 N02 原始軌段仍保持核實；不會因新增完整環線而覆蓋或移除。

其餘 27 條未核實路線包括 11 條站序拓樸不連通、10 條未通過原線形交叉核對，以及 6 條不足兩個可選站。未核實的原始軌段缺口仍保留，沒有用直線或臆測軌跡修補。

MLIT 資料來源：日本國土交通省「國土數值情報 鐵道資料 N02-2025」，資料基準日 2025-12-31，CC BY 4.0：<https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N02-2025.html>。MLIT 幾何的加工和核對結果並非政府製作或認證。OSM 衍生幾何採 ODbL 1.0，請參看其獨立授權說明。