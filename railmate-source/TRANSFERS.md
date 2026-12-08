# 日本轉車規劃

規劃流程參考同一 GitHub Pages 的香港原版：先揀起點與終點，檢查完整站序及轉車提示，再開始定位。日本版使用獨立的路線圖、圖搜尋和定位交接實作；香港原版的路線圖、資料及程式碼不包含在日本轉車功能中。

第一版只涵蓋 JR 山手線、東京 Metro 銀座線和丸之內線主線。三條線內的站點及順序沿用 [DATA.md](DATA.md) 的站序目錄。連接用 `src/journey.ts` 中可審核的已核實站對，不用同名、坐標距離、或 MLIT 的同名地理群組猜測轉車。部分不同名車站有官方換乘關係，例如溜池山王與國會議事堂前；它們仍是兩個分開的站名。丸之內線方南町支線不在規劃範圍。單線模式的其他日本路線不受影響。

路線建議以站距和轉車次數計算（每次轉車加 3 站距的權重，同分偏少轉車），不是最快班次、票價或步行路線。轉車時位置只配對當前一段，不能確認已轉乘或上車；車輛與方向由乘客對照車站標誌，然後手動開始下一段。

## 參考來源

- [香港原版](https://cw91020251212.github.io/japan-train-reminder-rewrite/hk/)：起點、終點、站序及按位置發出的轉車提示流程。
- [JR 東日本東京近郊路線圖](https://www.jreast.co.jp/map/pdf/tokyo.pdf)：山手線站點。
- [東京 Metro 銀座線](https://www.tokyometro.jp/lang_tcn/station/line_ginza/index.html)：新橋、澀谷、神田、上野、銀座、赤坂見附、溜池山王。
- [東京 Metro 丸之內線](https://www.tokyometro.jp/lang_tcn/station/line_marunouchi/index.html)：東京、新宿、池袋、銀座、赤坂見附、國會議事堂前，以及與溜池山王的轉乘。
