# 日本選單誤開地圖：重現及修正

在修正前的正式站（`61a3bce`），手機觸控連撳「日本」按鈕的下緣，第二下會落在新出現的「地圖自由揀站」按鈕。第一次觸控已經正確開了選單；地圖是第二次觸控打開的。連撳原按鈕中心沒有開地圖。同一個網址、同一份程式已可重現這個差異，毋須更換快取。

## 用原站重現

在 320、390、430 CSS 像素寬度的 Chromium 觸控模擬中，舊首頁「日本」按鈕大約在 y=106 至 171，新選單的地圖按鈕從 y=163 開始。兩下在 y=167 的觸控分別命中 `[data-place=jp]` 和 `[data-map-open]`。應用程式的歷史層從 `['jp']` 變成 `['jp', 'picker']`。按一次返回便會回到選單。

普通入口用 iPhone 13 和 Pixel 7 的 Chromium 模擬設定另測了單撳、重新整理、返回和從香港頁回來。由地區選擇再單撳「日本」沒有自動開地圖。`?open=jp-map` 是有意直入地圖的專用書籤；瀏覽器「前進」到已開過的地圖也會按原設計還原。以上是模擬和正式站抽樣結果，未直接觀察任何個別手機的分頁或手勢。

## 改動與回歸

[`simple-journey.css`](../simple-journey.css) 把地圖按鈕移到原本「日本」按鈕的觸控範圍以下。`index.html` 的樣式連結改用 `?v=jp-menu-touch-v1`。沒有增加點擊延遲或操作步驟，亦沒有改地圖、GPS、車票或歷史記錄的 JavaScript。

[`tools/jp-menu-touch.browser.py`](../tools/jp-menu-touch.browser.py) 使用真實觸控事件打在同一位置，驗證連撳不會碰到功能按鈕。它在修正前的正式站會失敗。修正後在本地及正式站均通過 4 組畫面尺寸（包括橫屏）和兩種字體設定，亦確認刻意撳地圖會即時打開，手機返回會回到選單。

[修正提交 `850ee38`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/850ee38c810301f0c6e775de9e684c817dae0d74) 已經在[原 GitHub Pages](https://cw91020251212.github.io/japan-train-reminder-rewrite/)發布。[部署紀錄 `48276356976`](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48276356976) 成功。首頁兩種網址、新樣式、主程式及返回程式都與該提交逐位元一致。原有地圖書籤測試在正式站通過；本地行程返回測試亦確認模擬 GPS 監聽未因返回而停止。全倉庫 150 項 Node 測試在本地通過。

在倉庫根目錄執行以下指令；瀏覽器測試預設用本地測試站，設定方法及發布流程見[總交接報告](maintenance-handoff.md)：

```sh
python3 tools/jp-menu-touch.browser.py
python3 tools/jp-map-bookmark.browser.py
python3 tools/original-history.browser.py
```

## 如果仍然間歇直入地圖

先記錄出現問題當刻的完整網址（包括查詢參數）、由哪個畫面進入、單撳或連撳，以及瀏覽器或主畫面捷徑。`?railmap_apply=1` 是地圖回填，不是地圖書籤；同時出現時回填優先。畫面顯示「日本・地圖揀站」可以提示當前分頁仍顯示舊入口，但要核對實際載入的 HTML、JS 和 CSS 才能定位版本。

修正前抽查正式站，不同快取節點命中及未命中時都回傳同一版本。跨頁返回另有整頁記憶體還原（可用 `pageshow.persisted` 辨認），跟 HTTP 檔案快取是兩回事。模擬從香港頁還原首頁後，單撳「日本」仍只開選單。未有資料證明個別手機遇到的是觸控重疊、舊分頁或其他路徑。不要先請乘客清除資料，亦不要因「前進」可還原地圖而移除正常返回機制。詳見 [Chrome 的返回／前進快取說明](https://web.dev/articles/bfcache?hl=zh-tw)。
