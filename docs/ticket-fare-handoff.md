# 日本到站提醒｜票面車費與 Gemini 揀站

2026-12-10 · [原 GitHub Pages](https://cw91020251212.github.io/japan-train-reminder-rewrite/)

現行介面在讀票後直接列出可用行程和車費建議。操作、程式及最新驗收請看[車票直接用嚟設定行程](ticket-action-handoff.md)；下文保留上一次車資版本的畫面及驗收紀錄。

讀到金額式車票後，站名核對頁會顯示票面日圓。上落車站確認後，比較所選公司嘅普通紙票價。票價不足會顯示落車站、車資同差額，例如大阪地鐵東三国至天王寺，¥100 票面對 ¥290 成人紙票，畫面顯示「差 ¥190」。仍可揀呢個站設定提醒。 [1]

## 喺手機揀站

影車票或貼回 Gemini 回覆，核對票面金額同上車站。撳「保留票價，在地圖揀站」可以直接開地圖。已讀到可信上車站時，可先按「確認票價及上車站」。若車票冇印成人或小童，價錢卡會顯示比較類別，預設成人，可手動切換。

「睇夠車費嘅站」列出原站有官方紙票價嘅夠額選項。海鷗線按往新橋、往豊洲分開，標出各方向最遠站。地圖仍可揀任何已收錄車站。網站未收錄車資時，會保留票面金額。需要刪除票價，可按價錢卡「移除票價」。

## Gemini 查價同讀票分開

現有「複製指示並開 Gemini」會複製兩段式指示。第一段 `=== 車票原文 ===` 只抄相片文字。第二段 `=== 車資查詢 ===` 要求按營運商、上車站及票種查官方紙票。日期優先取票面乘車日，其次購票日；冇日期就用現行價並標明查價日。逐條線、逐方向列出前幾站、有資料支持嘅所有夠額站及方向最遠站。每個建議有站名、方向、車費，並附官方來源。

乘客自行喺 Gemini 網頁上載已遮個人資料嘅相，然後貼完整回覆。調查結果唔會落入 OCR 原文或者被當作票面落車站。結構化資料要同票面金額、已知營運商、站名、票種及日期吻合；來源須係已知該公司嘅 HTTPS 網域。已收錄嘅官價優先過 Gemini；其餘結果標作「Gemini 查價」並畀乘客打開來源。網站驗證來源網域，未會打開官網逐行驗證 Gemini 寫嘅數字。網站冇 Gemini API 金鑰、登入整合、自動代傳或者持久儲存票面文字。揀站同驗價唔開 GPS。

## 隨網站發放的普通紙票價

海鷗線涵蓋全部 16 站、120 個不同站對。數字取當前官方查價頁，只匯入成人／小童紙票；核對雙向一致。 [2] 大阪地鐵收錄 12 站內 47 個選定站對，以 2026 年 10 月官方區段表轉換，包括夢洲加算。未收錄嘅站對及官方矩陣空白一律無價。 [1]

東京 Metro 收錄 22 個選定主要站對，用官方 2026 年 4 月普通券欄，小童按官方紙票對照表。完整矩陣無開放再發放授權，本倉無收錄。 [3] [4] JR 東日本收錄 15 個選定站對，只用 2026 年 3 月 14 日後表內嘅「磁気」成人值。未逐對核對嘅 JR 小童價留空。 [5]

前端用指定公司同已驗證站號配對，唔將 JR、私鐵、地鐵或新幹線同名站合併。呢批價目適用普通單程紙票，唔以地圖距離估算，也不涵蓋聯運、加購特急或 IC 車資。票面日期早過本地資料版本時唔套用更新車價。

## 維護及重跑

入口為 [`ticket-fare.js`](../ticket-fare.js)、[`ticket-review.js`](../ticket-review.js)、[`route-map/ticket-parser.js`](../route-map/ticket-parser.js) 同 [`tools/patch_ticket_fare.py`](../tools/patch_ticket_fare.py)。`fareYen` 係可信同唯一嘅票面金額；`fareUse` 限制適用票種。行程草稿 `nE` 被地圖確認取代時，另存嘅記憶體票價仍保留。原有 `e3` 驗證公司、站號同座標。靜態 bundle 主組件有多個同名壓縮變數，唔可以直接喺入面引用模組級 `e1`／`e3`／`e5`；補丁用固定名橋接。重建序列會由舊基線跑每個補丁兩次並同出貨 bundle 逐位元比較。

地圖搜尋用實體站群組作代表。天王寺嘅搜尋結果唔會用御堂筋線月台嘅精確站號。手機驗收先點搜尋結果嘅群組，再點所選公司／路線嘅服務站號，最後確認落車站。車費配對同回填要繼續用服務站號，唔好改用群組代表。

現有數據只係有來源嘅票價事實，唔包含營運商原 PDF 或完整表格。新增站對要保留官方 URL、查價及開始適用日，逐對核對站名同紙票分類。車資改價後應更新資料及 `ticket-fare.js` 中資料快取版本，並更新 `index.html` 資產版本。

```sh
node --test tools/*.test.mjs route-map/*.test.mjs route-map/ticket-parser.test.cjs route-map/tests/*.test.cjs route-map/tests/*.test.mjs
python3 tools/build_chuo_service.py --check
BASE=<本機或原公開網址> python3 tools/ticket-action.browser.py
BASE=<本機或原公開網址> OUT=<新資料夾> python3 tools/ticket-gemini.browser.py
```

`tools/ticket-fare.browser.py` 保留上一版歷史重現方式，舊介面斷言唔適用於現行介面。Gemini 專項測試用合成文字，不登入或上傳。OCR 圖測試用專案票圖，不使用乘客實票。

## 2026-12-10 正式站驗收

功能提交 [`342894b`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/342894bac864526c992d7d8e71462fd995a03863) 由 [Pages `48368337960`](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48368337960) 發布成功。從原網址下載首頁、程式、樣式及四份車資 JSON，共十個檔，全部與提交逐位元相同。

正式站以手機尺寸 Chromium 通過六個新車費情境，包括地圖實際選御堂筋線東三国到天王寺、顯示成人紙票 ¥290 同差額 ¥190。其餘場景涵蓋無收錄車價、建議到站、來源衝突及分開顯示 Gemini 查價。另通過兩個舊貼字情境同兩個實際讀圖情境；用嘅係合成相片及回覆，未登入 Gemini 或驗證其實際查價回覆。

本機同版通過 157 項 Node 測試及中央線九個工件重建比對。合成相片由本機 OCR 讀出 ¥230，走過精確地圖回填後仍然保留；移除票價後保留行程。另驗東京至大手町純地圖點站，以及兩個手機寬度嘅返回、轉車、全螢幕同模擬定位流程。

## References

[1]: https://subway.osakametro.co.jp/guide/libray/kusuuhyou/kusuuhyou20261001.pdf "Osaka Metro 2026 年 10 月普通券區段表"
[2]: https://www.yurikamome.co.jp/ride-guidance/fare.html "Yurikamome 官方站對站車資"
[3]: https://www.tokyometro.jp/info/files/20260414_jp.pdf "東京 Metro 主要區間車費和所需時間"
[4]: https://www.tokyometro.jp/ticket/types/regular/index.html "東京 Metro 普通紙票及成人小童車資"
[5]: https://www.jreast.co.jp/2026unchin-kaitei/assets/pdf/tokutei.pdf "JR 東日本特定區間紙票及 IC 票價改定"
