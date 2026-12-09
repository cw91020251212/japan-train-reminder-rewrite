# 日本到站提醒：影車票功能更新及維護交接

2026-12-10 · Manus AI · [原有 GitHub Pages 網站](https://cw91020251212.github.io/japan-train-reminder-rewrite/)

現行操作見[車票直接用嚟設定行程](ticket-action-handoff.md)。以下記錄的是讀票及 Gemini 備援早期版本，舊「核對車票」畫面、純文字結果和逐圖斷言只適用當時版本。

舊版有時其實讀到車站名，只係認唔到兩個站之間嘅箭嘴。用一張印有「東京 → 横浜」嘅示意票測試，舊版 OCR 有「東京 横浜」，行程卻冇上車站亦冇落車站。今次直接改原網站：當只讀到兩個可信站名，乘客可以揀「東京 → 横浜」或「横浜 → 東京」，唔使輸入日文。程式唔會因為東京印喺左邊，就當乘客喺東京上車。

## 乘客點用

入「日本」先見功能選單，可以直接揀「影車票」或「由相簿揀車票」。如果已經開咗揀站地圖，地圖上方亦可以按「讀車票」。拍攝時影清票種同上落站嗰行；避開反光，比影晒成張枱有用。

票面寫明上下車方向，畫面會先列出站名。核對啱先按「確認，套用站名」。如果係只印票價嘅短途票，程式可以保留讀到嘅上車站，落車站留畀乘客用地圖揀。入場券、收據、座席憑條同交通履歷唔會用嚟開一程車。見到「東京都区内」等字樣會顯示有效範圍，唔會改成東京站。[1] [2]

相片讀唔到，可以重影、改揀相簿、用 Gemini 或直接開地圖。拍照同讀票本身唔會啟動 GPS。票上讀到嘅時間只供對照，唔係要求乘客輸入到站時間。手機返回可收起核對頁；未捨棄草稿時，前進可再開。

## 本機讀唔到：用免費 Gemini 網頁版

後續更新：Gemini 回覆可一併貼回官方車資來源及建議站。金額式車票保留日圓票價，揀站後會比較今程紙票價。用法、資料範圍同維護流程見[票面車費與 Gemini 揀站](ticket-fare-handoff.md)。

由「日本」選單打開「車票讀唔到？用 Gemini」。按「複製指示並開 Gemini」，喺新分頁貼上指示，再自行附加已遮住姓名、訂位編號、付款資料同 QR／條碼嘅一張票相。若手機未能複製，返原分頁揀「未複製到？手動複製指示」。複製 Gemini 嘅文字回覆，返車票頁貼上，按「核對車票資料」。對返原票先套用站名；如果原文冇清楚方向，就自己揀正反。站名套用後仍要核對路線及實際停站。任何一步都可以改用原有地圖。

如果「核對路線及停站」未出現，可按「在地圖揀上落車站」。例如本版能從貼文認出「東京 ⇄ 横浜」的兩站，但本地直達計算沒有回傳方案，仍需用地圖選站。這是路線資料的一個實例，不是 Gemini 讀不到站名。

香港同日本均列於 Gemini 網頁版支援清單。上傳圖片需要 Google 登入；免費使用有用量限制。車票網站只複製固定指示，同開一個 Google 網頁，唔需要 API 金鑰。相片由乘客自行交畀 Google，適用 Google 嘅 Gemini Apps 私隱政策。貼返嘅文字以原頁記憶體處理，唔寫入瀏覽器持久儲存。[4] [5] [6]

參考分帳程式「複製提示詞並開啟 Google AI」嘅手動路徑。分帳程式另一條需要金鑰嘅內建流程呼叫 OpenRouter；唔係 Gemini 網頁功能，車票網站亦冇複製嗰條流程。[7] [8]

Google AI Studio／Gemini Developer API 係另一項服務。2026-12-10 查核，開發者支援地區有日本，名單未列香港。部分 API 模型有免費配額及限流，免費服務嘅輸入與輸出可用於改善 Google 產品，亦可能由人員審閱。正式自動整合需要支援地區、另外授權嘅後端及伺服器保管金鑰；唔好把金鑰放入公開 GitHub Pages 或前端指令碼。本次沒有部署後端或 API。[9] [10] [11] [12]

## 圖片辨認改咗乜

主頁原本用 PP-OCRv5 喺瀏覽器讀日文。舊程式會放大細圖，但高解像度相機相片唔會縮細，辨認前可能仍然要處理整張大圖。新版保留比例，辨認用圖最長邊最多 2,000 像素，細圖最多放大兩倍；唔會裁走車票邊緣。第一次結果弱先試多一次輕度對比調整，兩次只揀一個完整結果，唔會將矛盾文字拼埋。

模型同字典仍由網站本身提供，冇將車票相片送去雲端 OCR。首次使用要先下載模型；搵唔到模型唔會無限重試，暫時性網絡問題最多重試一次。手機解碼相片時仍可能先用到原圖所需記憶體，亦仍然受瀏覽器支援格式限制。

## 車票格式點樣落入程式

[日本車票規則及官方來源](./japanese-ticket-rules.md)涵蓋 12 類常見文件，合共 47 條規則、52 個官方來源網址。JR 普通乘車券、附加特急券、私鐵、地下鐵、定期、IC 紀錄及數碼票等資料按產品分開；唔存在一個可以保證涵蓋全日本印刷版式嘅模板。營運商、適用日期及樣票證據可喺[機讀規則冊](../data/japanese-ticket-rulebook.json)按條文 ID 追查。書內有未自動實作嘅乘車、精算、使用限制同例外，唔係成張規則表逐條執行。

主頁實際用[車票解譯器](../route-map/ticket-parser.js)分析 OCR 原文，再產生 [JSON Schema 所定義嘅共通結果](../data/ticket-interpretation.schema.json)。同一張紙可同時有基本車資及特急附加費；乘車券區間亦未必同特急段一樣。解譯器會分開記錄：

- `document`：讀到嘅文件用途、營運商、產品名及有證據支持嘅條文 ID。
- `entitlements`：文件載有、只描述，抑或係某項款項嘅收據；唔據此判斷已付款或仍有效。
- `travelArea`、`segments`：票面有效範圍及印出嘅路段。讀到區域名唔會推斷實際上下車站。
- `reservation`、`exceptions`：可讀日期、班次、車廂、座位、發着時間，以及退款字樣、矛盾資料等。讀唔到留空，唔由發券日補乘車日。
- `journey`、`rideStatus`：辨認完成時分別係 `null`、`unverified`。乘客確認後，先另行交返原有規劃器；車票解讀唔係驗票，亦唔係特急停站保證。

例如，`EXご利用票` 可以有齊列車同座位資料，程式仍將佢顯示成座席資料，唔會當入閘票；`座席未指定券` 亦冇改譯成自由席。[2] [3]

## 原本機讀票版本嘅程式及手機驗收

同一批 6 張有起訖站嘅示意票，舊版有 2 張填啱兩站。新版有 3 張直接列出正確方向，乘客只需確認；另外 3 張要乘客揀方向，先完成正確行程。淡色票上嘅箭嘴被讀成「7」，斜票嘅一個站名同票種黐喺同一行，兩張都只顯示正反選項，冇當成自動辨認到方向。

全部 15 個本地瀏覽器情境通過。除車站配對，亦試過入場券、壞圖、空白圖片、取消後用同一張相重試、反方向同相機入口。[逐圖測試結果](./ticket-ocr-qa.json)包括舊版同新版讀出嘅原文、圖片雜湊、實際端點同有冇經乘客揀方向。

程式回歸測試共 150 項，全部通過；中央線 9 份產生檔同原有資料逐位元相同。另用獨立 JSON Schema 驗證器對 11 份實際解譯輸出查驗結構。320 同 390 像素闊嘅模擬手機視窗通過原有返回測試，包括提醒期間進出展開地圖；另外實測新核對頁嘅返回／前進，同埋金額票經確認後開地圖補站。

## Gemini 備援點樣驗

本輪喺舊正式站使用 `normal` 同 `low-contrast` 兩張合成票，裝置內辨認完成後皆可核對成「東京 → 横浜」。呢個結果唔足以定位乘客多次讀唔到嘅原因。用 `BASE=<網站網址> OUT=<新結果目錄> python3 tools/ticket-gemini.browser.py` 重跑備援測試。測試以合成文字代替 Gemini 回覆，驗證實際網站貼回、方向選擇、地圖同返回，並記錄有冇上載請求或 GPS 呼叫；唔計作 Google 讀相、實體手機或辨認率測試。

Gemini 功能版本 [`c035581`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/c03558142657d05fcb065cf27f7af1d418b7fe23) 已由 [GitHub Pages 發布 `48359291210`](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48359291210)。正式站讀回首頁同四份相關資產，逐位元同提交相同。正式站 7 個備援情境通過，涵蓋特大字／橫向、複製失敗提示、正反方向、選線、入場券、地圖返回及由本機核對改用 Gemini。冇觀察到票面上載請求或 GPS 呼叫。連結測試攔截咗去 Google 嘅導覽，冇登入或上傳相片，亦冇量度 Gemini 嘅讀票準確度。

正式站另重跑 3 個裝置內讀票情境：正常同淡色合成票讀到兩站；壞圖顯示備援提示。日本入口防誤觸 8 組全部通過。本地 152 項 Node 測試通過，中央線 9 份產生檔同原本相同。

## 由邊度跟進

原版係已編譯嘅靜態網站。主頁上傳入口仍喺 `_next/static/chunks/app/page-26001aa893165ba5-lite-map-v1.js`，主辨認 worker 係 `939.c9a841142fc53931.js`。唔好淨係改 `route-map/photo-recognizer.js`：嗰個係另一個線路圖搜尋入口，用嘅係 Tesseract。

主頁處理次序係：`PP-OCRv5 → RailTicketParser.parse → ticket-review.js → 乘客確認 → 原有規劃器`。相片處理見 `route-map/photo-ocr-engine.js`。要改已編譯主頁，修改 `tools/patch_ticket_review.py`；改 worker 就睇 `tools/patch_ticket_workers.py`。原始對照版本係 `1ced06c`；程式有錨點及重建測試，避免冇聲冇息改錯另一個出口。方向選項係兩個帶 `stationName` 嘅物件，唔係兩個字串。

Gemini 備援獨立於相片 worker。`ticket-review.js` 提供固定指示及純文字輸入限制；頁面補丁將文字交 `RailTicketParser.parse(text,{stations:N})`，不附本機 OCR 的 `primaryMatch`，亦不接受 Gemini 傳入站號、坐標或行程物件。核對畫面標明來源，並沿用原有 `ticket-review` 歷史層。`jtrTicketAcceptV1` 對 Gemini 來源先設定 `requiresRouteVerification:true`。兩站齊全、無指定班次嘅普通乘車券，若有本地直達路線，可按「核對路線及停站」繼續。在需要地圖的情況，唔用站名查詢第一項代選同名站。仍須乘客另按開始提醒，先會使用定位。

重驗成套程式同中央線資料：

```bash
node --test tools/*.test.mjs route-map/*.test.mjs route-map/ticket-parser.test.cjs route-map/tests/*.test.cjs route-map/tests/*.test.mjs
python3 tools/build_chuo_service.py --check
```

要重現本節歷史版本嘅影相畫面，先切到對應提交，再執行 `BASE=<網站網址> OUT=<新結果目錄> python3 tools/ticket-ocr.browser.py`。現行手機 OCR 請用 `CASES=local-image BASE=<網站網址> python3 tools/ticket-action.browser.py`。兩者都需要 Playwright、Chromium 和專案自帶嘅模型同圖片，會經真揀相入口送圖，唔會預先填入 OCR 文字。原有手機返回測試係 `tools/original-history.browser.py`。測試素材只供軟件測試，唔係車票。

今次測試唔包括乘客嘅原相、實體手機鏡頭、自動對焦、iPhone Safari 或 HEIC 全機型兼容性。逆光、起皺、失焦或資料庫未收錄嘅站仍可能讀唔到；未有足夠實票量度日常成功率。要跟進一張常認錯嘅票，只需保留票種、站名、方向及相關欄位，遮住姓名、訂位編號、QR／條碼同付款資料。

## References

[1]: https://railway.jr-central.co.jp/ticket-rule/rule21.html "JR 東海：特定都区市内站區域指引"
[2]: https://smart-ex.jp/entraining/iccard/ "SmartEX：乘車與座席資料指引"
[3]: https://www.jreast.co.jp/ltd_exp/guide/ "JR 東日本：特急券使用指引"
[4]: https://support.google.com/gemini/answer/13575153?hl=en "Google：Gemini 網頁版支援地區"
[5]: https://support.google.com/gemini/answer/14903178?hl=en "Google：在 Gemini Apps 上傳檔案及限制"
[6]: https://support.google.com/gemini/answer/13594961?hl=en "Google：Gemini Apps 私隱中心"
[7]: https://github.com/cw91020251212/bill-splitter-ai/blob/c9f3591186c4f037d147eec6f2fb89ca5f9a7065/index.html#L4378-L4393 "分帳工具：手動開 Google AI"
[8]: https://github.com/cw91020251212/bill-splitter-ai/blob/c9f3591186c4f037d147eec6f2fb89ca5f9a7065/index.html#L3555-L3579 "分帳工具：內建 OpenRouter 請求"
[9]: https://ai.google.dev/gemini-api/docs/available-regions "Google：Gemini API 與 AI Studio 支援地區"
[10]: https://aistudio.google.com/docs/pricing.md "Google：Gemini Developer API 免費及付費定價"
[11]: https://aistudio.google.com/docs/terms.md "Google：Gemini Developer API 及 AI Studio 條款"
[12]: https://ai.google.dev/gemini-api/docs/api-key "Google：API 金鑰安全存放指引"
