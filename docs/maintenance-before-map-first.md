# 歷史交接｜日本版改用地圖與定位之前

> 此頁保留當時的版本與測試記錄。讀票、Gemini 及票價建議已從現行乘客流程移除。接手現行程式請讀[原站維護交接](maintenance-handoff.md)。

2026-12-10 · Manus AI · [原 GitHub Pages](https://cw91020251212.github.io/japan-train-reminder-rewrite/)。日本選單新增 Gemini 網頁讀票備援。入口誤觸的歷史發布紀錄為 [`48276356976`](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48276356976)，對應 [`850ee38`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/850ee38c810301f0c6e775de9e684c817dae0d74)。

現行讀票：請從[車票直接用嚟設定行程](ticket-action-handoff.md)接手。只把可用證據交給規劃器，取消純抄錄畫面。功能已由 [GitHub Pages `48374958072`](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48374958072) 發布。

Gemini 功能版本 [`c035581`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/c03558142657d05fcb065cf27f7af1d418b7fe23) 的 [Pages 發布 `48359291210`](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48359291210) 已成功。[正式站讀票驗收](ticket-ocr-handoff.md#gemini-備援點樣驗)分開記錄了貼回合成文字與本機實際讀圖；兩者都沒有使用乘客實票或登入 Gemini。

## 從原站接手

倉庫是 `cw91020251212/japan-train-reminder-rewrite`，GitHub Pages 仍由 `main` 根目錄 `/` 發布。保留原網址 `/japan-train-reminder-rewrite/` 和 `.nojekyll`。[已移除的獨立 Railmate](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/9787d5071c90c1080ab09f148f2d540c70840c24) 不是維護入口，不要重新上架或將原網址導向它。香港版繼續由 `hk/` 提供；其 [Service Worker](../hk/sw.js) 在香港子路徑註冊，不是日本主頁的離線快取。[1]

乘客在日本版應能用地圖點選上下車站，不必輸入日文或預計到站時間。行程要顯示中途站、轉車站及目的地，並保留特大字和每按一次返回退一層的操作。短步驟不等於替乘客選站、猜票面方向或自動開始定位。文件可以公開；私人對話、車票原相、訂位碼、QR／條碼及乘客位置不要進倉庫或前台文案。

## 重大改動與接手入口

**日本首頁和誤觸（[`61a3bce`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/61a3bce)、[`850ee38`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/850ee38)）。** 首次進入日本自動開地圖的程式已移除。普通入口先顯示「影車票」、「由相簿揀車票」、「地圖自由揀站」和「沿線揀站」。專用 `?open=jp-map` 仍可直接開圖；`?railmap_apply=1` 是選站回填，優先於書籤。進行中的行程仍可返回，不會另開定位。其後重現另一個問題：原「日本」掣下緣和新地圖掣位置相疊，連撳第二下會開圖。修正只在 [`simple-journey.css`](../simple-journey.css) 移開地圖掣，沒有加入開圖延遲。重現座標、測試和發布證據見[日本入口交接](jp-menu-touch-handoff.md)。

**選站、行程和全螢幕（[`1ced06c`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/1ced06c)、[`74a1cf8`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/74a1cf8)、[`68bd99b`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/68bd99b)）。** 揀站地圖用來設定上下車站。多個同名或共站月台不能代選，應核對公司、路線、班種和精確站號。沒有直達方案時會列出轉車選項；就緒的方案可一次開始提醒並開原本的彎線地圖。只看「全程地圖」不會開定位。全程圖只畫今程，保留沿途站名，並分開標記起點、終點和轉車站；線形有缺口時標成示意。逐站線路圖的點站是唯讀預覽，紅圈是選中的站，不是手機座標。詳細技術及重跑案例見[行程地圖](journey-only-map.md)、[大字與轉車](passenger-trip-and-large-type.md)。舊版首頁直入地圖的點擊數不可當成現行成績。

**定位和手機返回（[`12520ae`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/12520ae)、[`1d952e6`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/1d952e6)）。** 原提醒器擁有定位監聽，預覽、返回、重新開圖及全螢幕不應新增或停止監聽。圖上藍針是實測，琥珀菱形是隧道／斷訊時的推算；缺乏行車依據時可保留灰色的上次位置。推算不能觸發正式提醒或當作已轉車。`original-history.js` 管日本的瀏覽器歷史層；`station-preview.js` 沿用它。香港同類操作由 `hk/panel-back.js` 管理。網站進入隱藏狀態會暫停原定位監聽，回到前景時依原模式恢復；不要把它當成持續背景定位。詳見[逐層返回](diagram-navigation.md)及[定位與隧道推算](journey-only-map.md#行車中藍針係手機定位琥珀菱形係推算)。

**日文車票辨認（[`e179817`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/e179817)）。** 首頁用 PP-OCRv5，圖片在本機瀏覽器處理，模型由網站下載。首頁入口是主 bundle、`route-map/ticket-parser.js` 和 `ticket-review.js`；`route-map/photo-recognizer.js` 的 Tesseract 是另一個入口。只讀到兩個可信站名時，讓乘客揀正反方向；只印票價或讀不到落車站，可用地圖補站。核對前不交行程給規劃器，也不開定位。區域名不是單一車站，座席憑條或收據也不應當作乘車路線或驗票結果。[OCR 專項交接](ticket-ocr-handoff.md)保留逐圖結果、修補位置和樣票限制；該批瀏覽器結果屬 OCR 版本，不是本次入口修正重跑全部票樣的紀錄。

**Gemini 網頁備援（2026-12-10）。** 日本首頁的「用 Gemini 設定行程」開備援面板，再開 Google 官方網頁。乘客自行附加已遮資料的圖片，把文字回覆貼回本站。本站不代傳相片、不使用 API 金鑰、不把貼回內容寫入持久儲存。現行流程把相符的公司、路線與站點直接交原規劃器，不再引導乘客另作一次「核對路線及停站」。保留本機 OCR、地圖及香港版。兩個 Google 服務的地區、免費限制與私隱條款不同，來源見 [Gemini 備援交接](ticket-ocr-handoff.md#本機讀唔到用免費-gemini-網頁版)。

**金額式車票及 Gemini 車資建議（[`342894b`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/342894bac864526c992d7d8e71462fd995a03863)）。** 票面金額在使用地圖後仍會保留，按選定上落車站和公司比較普通紙票價。票價不足顯示差額，站點仍可選。Gemini 指示將票面原文及有來源嘅站點查價分兩段；有本地官價時用本地車資。海鷗線全線以及大阪地鐵、東京 Metro 和 JR 東日本部分站對已入資料庫。主功能已由 [Pages `48368337960`](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48368337960) 發布。請按[車資專項交接](ticket-fare-handoff.md)維護來源、日期及驗收。

## 已重現問題與下一手優先事項

**入口間歇入圖：先分辨實際觸控、網址和歷史。** 同一版本已重現下緣連撳誤觸，中央連撳不會。測試正式站冷開、重新整理及返回地區再單撳時，只見選單。原有瀏覽器「前進」會還原地圖；從香港跨頁返回也可能在記憶體還原整頁，可用 `pageshow.persisted` 區分。[2] 如果新版單撳仍誤開，先記錄當時完整網址、前一步、瀏覽器／主畫面捷徑及是否連撳。尚未確認個別手機當時的成因；不要先叫人清資料或改整套返回程式。寫觸控回歸時用同一屏幕座標重撳，不能只依選擇器點新按鈕。

**實機定位及車票仍要驗。** 已有 Chromium 手機尺寸和模擬定位結果，但不是實體 iPhone Safari、Android 相機或車廂 GPS 實測。優先試開屏定位、隧道失準後重新定位、鎖屏／切 App 及回前景時的狀態。隧道重播已見臨時停車會令估算超前；要保留實測與推算的不同標記，亦不要承諾鎖屏仍會提醒。車票優先試首下載、反光、大圖和 HEIC；定位權限拒絕、回前景及辨認失敗均要留有明確的重試或手動地圖入口。

**把真實觸控行程與資料測試分開。** 點得到按鈕不代表按鈕沒被遮住；OCR 讀出字亦不代表路線可套用。改版比較要用同一程、同一起終畫面，分開計點按、捲動、輸入和系統權限。要驗 GPS，用測試記錄建立及清除監聽的次數，不只看畫面文字。地圖斷線時，要分辨已載入的路線和外部底圖；底圖暫時欠一格，不表示需要補造鐵路線形。

## 靜態程式修改及驗收

這個 checkout 只有已編譯的日本首頁，沒有受 Git 追蹤的完整 Next.js 原始工程可供 `npm run build`。實際入口由 [`index.html`](../index.html) 載入。若修改主 bundle，先找到對應的 Python 補丁；[`tools/journey-live-feed.test.mjs`](../tools/journey-live-feed.test.mjs) 從固定提交 `68bd99b` 取原 bundle，依次重跑 `patch_live_location.py`、`patch_map_quick_access.py`、`patch_jp_map_bookmark.py`、`patch_simple_journey.py`、`patch_ticket_review.py`、`patch_ticket_fare.py`、`patch_ticket_action.py`。每個補丁跑兩次，輸出須與倉庫內正式 bundle 完全相同。不要使用淺層 clone 做此測試，除非已取回所需的歷史。改工件時要同步核對 `index.html` 或 iframe 中引用的 `?v=`；改已預先渲染的文案時要核對 React 接管後是否一致。

先在倉庫根目錄開本機預覽，保留 GitHub Pages 子路徑，不然 Next 資源可能回 404：

```sh
site=$(mktemp -d)
ln -s "$PWD" "$site/japan-train-reminder-rewrite"
python3 -m http.server 4199 --bind 127.0.0.1 --directory "$site"
```

另開終端，由倉庫根目錄執行。裝好 Node.js、Python Playwright 和 Chromium；`CHROMIUM_PATH` 要指向實際瀏覽器（入口兩項可改路徑；`original-history.browser.py` 目前固定用 `/usr/bin/chromium`）：

```bash
export BASE=http://127.0.0.1:4199/japan-train-reminder-rewrite/
export CHROMIUM_PATH=/usr/bin/chromium
node --test tools/*.test.mjs route-map/*.test.mjs route-map/ticket-parser.test.cjs route-map/tests/*.test.cjs route-map/tests/*.test.mjs
python3 tools/jp-menu-touch.browser.py
python3 tools/jp-map-bookmark.browser.py
python3 tools/original-history.browser.py
python3 tools/ticket-action.browser.py
python3 tools/ticket-gemini.browser.py
```

基線的 150 項 Node 測試在本地通過；行程返回在兩種手機寬度及模擬 GPS 下通過。正式站已重跑入口防誤觸的八組尺寸／字體設定，以及普通入口、地圖書籤和返回。改 OCR、定位或地圖資料時，另按專項文件重跑對應測試。不要把舊版本的瀏覽器驗收或實機經驗標成新版本結果。

部署前先核對 `origin/main`，只提交與本次修改相干的檔。推送後在 `pages-build-deployment` 找到該提交的 `headSha`，等部署成功，再從原網址讀回首頁和改動資源，核對內容及走一次乘客路徑。需要回退時先定位要撤回的提交，再用新 revert 提交；不要重置整條 `main`。下次更新本報告時，記下版本和部署紀錄、改動檔、成功及失敗的測試、未驗情境，以及一條最短的重現方法。[1]

## 參考資料

[1]: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site "GitHub Pages：發布來源與運行紀錄"
[2]: https://web.dev/articles/bfcache?hl=zh-tw "Chrome：返回／前進快取與 pageshow.persisted"
