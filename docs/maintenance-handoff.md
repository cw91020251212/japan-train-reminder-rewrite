# 日本到站提醒｜產品理念與維護交接

## 這個軟件要幫誰做到甚麼？

一個不懂日文的旅客，拖着行李到了一個陌生車站。列車快到，他可能認得目的地，卻不知道自己在哪個縣、眼前是哪條線，也未必打得出日文站名。他需要在月台上弄清楚「我在哪個站上車、在哪個站下車、中途要不要轉車」，上車後能在該準備轉車或下車時得到提醒。**能不能讓這個人及時做對下一步，是判斷改動好壞的最終標準。**

分工也要清楚。找附近站、辨認車站屬哪個縣、查兩站之間有沒有可行路線，這些事由程式用已有資料處理。究竟身在哪個月台、要去哪裏、是否採用這個方案、何時開始提醒，這些選擇留給乘客。少撳一下有價值；如果省掉的是一次防止上錯車的確認，反而不值得。

### 遇到設計取捨，怎樣判斷？

| 即使程式「運作正常」，仍可能做錯 | 用乘客結果作準的決定 |
| --- | --- |
| 能讀出車票所有文字，卻要乘客自己把站名再輸入一次。 | 讀票沒有替他完成下一步，還浪費趕車時間。現行版已取消拍票、OCR 和 Gemini。日後評估任何輸入，都要說得出程式會把它用在哪個決定。 |
| 地圖載入成功，但選項遮住半幅圖；或者旅客要先知道日本路線名，才可揀目的地。 | 打開自由選站後，讓人用手指看圖、點真正的站。多線站讓熟路的人預選；不熟路的人先選落車站，再看程式能配出的方案。 |
| 畫出縣界，但放大到看不見界線便分不出兩邊，或因選了東京就把鄰縣站藏起來。 | 縣界是給旅客認方向，不是限制可去哪裏。所選縣用淡紫底，縣外白底；京急川崎即使在東京圖的白色一側，也能點、能確認，並寫明屬神奈川縣。 |
| 定位有回應就代選最近站；隧道中估到列車位置，就當作已經到站。 | GPS 不確定時顯示候選或讓人手選，不假裝肯定。畫面應分得出實測和估算；估算不能單獨觸發正式到站提醒。 |

**下一手 AI 或開發者：如果現行做法妨礙乘客達到上述目的，先重現乘客在哪一步受阻，再改做法和相應測試。** 不要因為按鈕存在、程式沒報錯或舊測試全綠，就認定設計正確。驗收時從正式入口開始，用小手機實際點站、揀落車站、確認方案、啟動及停止提醒。也要試一次定位被拒或路線配不到：乘客應知道還可以做甚麼，不會被留在死路。

例如，人形町去汐留：從乘客入口揀人形町做起站，不先指定線路，再揀汐留。程式應列出經新橋轉車的可行方案；乘客看得出在哪裏轉、最後在哪裏落，確認後才開始提醒。另一條測試途徑是拒絕定位後，仍由地圖完成同一個選站流程。

## 現行版本和操作

截至 **2026-12-10**，[正式站](https://cw91020251212.github.io/japan-train-reminder-rewrite/)最後驗收的**乘客功能版本**是 [`7c3885e`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/7c3885e687c188ec2cb5d4860e3fdcfd88840795)，[Pages 部署成功紀錄](https://github.com/cw91020251212/japan-train-reminder-rewrite/actions/runs/48464091709)。本次交接另行提交文件及驗收材料，不改乘客程式。接手時先看 `main` 是否有更新的功能提交。

從「日本」可定位找附近站、開全頁地圖或沿線揀站。手動開圖先見日本全國，不預設東京。介面應提醒乘客可開啟定位，也應一直保留手動入口。開圖時如已授權，程式可用瀏覽器提供的位置顯示當地站點；未授權要等乘客撳定位才請求權限。沒有額外 IP 定位，也不自行掃描藍牙。拒絕、境外、誤差過大或接近縣界時仍可手動揀縣。乘客手動操作或關圖後，遲來的定位不能把畫面帶走。

全國圖保留已認可的 47 區形狀、分色及沖繩插圖。可雙指放大看繁體縣名，單點名字或色塊進入地方圖；拖圖、縮放不能誤當選縣。地方圖的「睇縣界」顯示附近這片陸地，「返車站」回到原位置和縮放，不清除選站。街道圖保留街名和道路細節。

選站後，多線車站只開一個小面板：解釋一次「可預選線路，也可先選落車站由程式配線」。不要用重複說明遮住地圖。東京站面板在 320 和 390 像素闊的手機畫面均已縮到 146 像素高；日後若改字級，應重驗乘客是否仍看得到車站，而非硬守這個高度。配線使用收錄的站序，不是即時班次。選站、定位或預覽都不會代乘客啟動提醒。香港版仍在 `hk/`；改日本地圖時不要改香港的入口或離線範圍。[舊版交接](maintenance-before-map-first.md)保留讀票、車資等歷史，不能當成現行需求。

## 改了甚麼，從哪個檔案入手

以下是原 GitHub 倉庫的提交，不是開發環境的版本編號：

| 正式功能提交 | 功能變化 |
| --- | --- |
| [`40c41b2`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/40c41b2d346bc93974d18519784dd0a2fd1e6730) | 轉為定位及全頁選站，按落車站配線，移除乘客讀票流程。 |
| [`1a8d34b`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/1a8d34b99b6592fb462bed643ebf886067260d13) | 由全國 47 區或已授權的位置開始選站。 |
| [`193393b`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/193393bcf3ba600e2621f3b6da10c1b93ec2b09e) | 加上圖上縣名、觸控縮放、地方行政界線及每站的真實歸屬。 |
| [`7c3885e`](https://github.com/cw91020251212/japan-train-reminder-rewrite/commit/7c3885e687c188ec2cb5d4860e3fdcfd88840795) | 短虛線改為分開的圓點，所選縣填色、縣外留白。 |

| 要改的地方 | 主要檔案（相對 GitHub 倉庫根目錄） |
| --- | --- |
| 乘客入口、附近站、配線 | [`index.html`](../index.html)、[`nearby-ui.js`](../nearby-ui.js)、[`nearby-core.js`](../nearby-core.js)、[`route-auto.js`](../route-auto.js)、[`route-auto-host.js`](../route-auto-host.js) |
| 全國圖與觸控 | [`japan-prefectures.svg`](../route-map/japan-prefectures.svg)、[`national-map.mjs`](../route-map/national-map.mjs)、[`pref-zoom.mjs`](../route-map/pref-zoom.mjs) |
| 地方站點、縣界、圖例 | [`map-picker.js`](../route-map/map-picker.js)、[`map-picker.css`](../route-map/map-picker.css)、[`prefecture-outline.mjs`](../route-map/prefecture-outline.mjs)、[`prefecture-paint.mjs`](../route-map/prefecture-paint.mjs) |
| 行程位置與推算 | [`journey-live-feed.js`](../journey-live-feed.js)、[`journey-live-estimate.js`](../journey-live-estimate.js)；行程地圖和逐站預覽不是選站地圖。 |

全國 SVG 只用來選區。GPS 分區用 [`pref-location.mjs`](../route-map/pref-location.mjs) 與 [`pref-bounds.json`](../route-map/pref-bounds.json)。車站所屬縣按站點 ID 查 [`station-prefectures.json`](../route-map/station-prefectures.json)；不要用同名、最近城市、包圍矩形或畫面顏色猜。地方顯示輪廓另由 [`pref-outline/01.json` 至 `47.json`](../route-map/pref-outline/) 按縣載入。精細檔失敗才用概略縣界並標明；兩級皆失敗時不畫、不填，也不能留下上一縣的顏色。

縣界用日本國土交通省 **2019-01-01** 的行政區域資料，並非最新測量界址。顯示檔是裸 MultiPolygon 座標陣列：多邊形 → 外環／洞 → `[經度, 緯度]`。資料來源、重建指令、精度與授權見[資料說明](../route-map/pref-outline/README.md)及[授權檔](../route-map/STATION-PREFECTURES-THIRD-PARTY-LICENSES.txt)。

在 Leaflet 裏，縣界圖層位於鐵路和站點下面，不攔截點擊。鐵路模式用 `#e8e1f2` 填縣內，街道模式改用半透明色。圓點半徑是 `1.8` CSS px，沿弧長每 `7.5` px 取點，點心之間最少留 `6` px，避免彎位疊點。不要改回 `dashArray`，也不要把裁開的線段首尾相連來填色，否則離島之間會出現假陸地。

## 怎樣重現及驗收

開[正式站多摩川兩岸](https://cw91020251212.github.io/japan-train-reminder-rewrite/route-map/index.html?prefecture=13&center=35.536770,139.704252&zoom=15)。選東京都時，六郷土手在淡紫側；京急川崎在白側，點站顯示神奈川縣，仍可選為上車站。換選神奈川縣後，移回同一河段，兩岸填色應對調，車站身分不變。

![正式站 390 像素闊畫面：淡紫側是東京都六郷土手，白側是神奈川縣京急川崎。](evidence/prefecture-tama-390.png)

**正式站已驗：** `7c3885e` 在 320 及 390 CSS px 的手機視窗通過東京、神奈川和沖繩選站、拖動、縮放及分色測試。另用 Chromium 和 WebKit 核對兩岸畫面，從原網址比對 15 個指定網址的內容。前一版 `193393b` 已在正式站逐一開啟 47 區；圓點版亦在開發環境重跑全國 47 區、手勢及定位案例。

**開發環境已驗：** 畫面不見縣界時，縣內仍有底色，縣外仍是白底。快速換縣、延遲定位、精細資料或兩級資料載入失敗、返回全國，都不會殘留舊縣色。整體回歸亦涵蓋日本直達與轉乘、行程提醒、香港入口、地圖工具、資產及離線行為。

**仍要實地驗：** 地下月台定位精度、鎖屏或切換 App 後的提醒、實際聲響與震動。模擬位置和手機視窗不能代替乘客的真機實測。日本版不能保證首次離線開站；外部街道圖磚失敗與本地鐵路資料失敗應分開診斷。

### 只用 GitHub 倉庫重跑地圖測試

在倉庫根目錄操作，毋須 Manus 帳戶。備 Node.js（本次用 22）、Python 3、Pillow 和 Python Playwright。Chromium 預設執行檔是 `/usr/bin/chromium`，可用 `CHROMIUM_PATH` 指定其他位置。要跑 WebKit，先用 `python3 -m playwright install webkit` 安裝及備齊系統函式庫。跳過的瀏覽器不可記作通過。

```sh
node --test route-map/prefecture-paint.test.mjs route-map/pref-location.test.mjs tools/prefecture-qa/pref-border.test.cjs

# 終端一：靜態站要保留 GitHub Pages 的專案子路徑。
site=$(mktemp -d)
ln -s "$PWD" "$site/japan-train-reminder-rewrite"
python3 -m http.server 4199 --bind 127.0.0.1 --directory "$site"
```

```sh
# 終端二：BASE 只填來源（含埠），不要再加專案子路徑。
export BASE=http://127.0.0.1:4199
python3 tools/prefecture-qa/national-map.browser.py
python3 tools/prefecture-qa/pref-zoom.browser.py
WIDTH=320 QA=/tmp/pref-border-320 python3 tools/prefecture-qa/pref-border.browser.py
WIDTH=390 QA=/tmp/pref-border-390 python3 tools/prefecture-qa/pref-border.browser.py
```

[這組驗收程式](../tools/prefecture-qa/)從乘客入口開圖，會產生結果、截圖與操作記錄。測正式站時改用 `BASE=https://cw91020251212.github.io`。本次交接照上述指令，在公開倉庫的本機副本重跑：24 項 Node 測試全部通過；全國圖 7 組（包括逐一進入 47 區）、縮放與觸控 4 組（包括 WebKit）亦通過。320 和 390 像素闊的手機視窗各通過東京、神奈川和沖繩 3 組案例。

## 發佈與下一次交接

GitHub Pages 發佈來源是原倉庫 `main` 的根目錄 `/`，保留 `.nojekyll`。若從 Manus 專案修改，網站檔在 `public/japan-train-reminder-rewrite/`，完整工作區回歸入口是 `tests/check-all.sh`。不要用整個工作區覆蓋 GitHub 根目錄或刪掉其 `docs/`、`tools/`；開發環境的 checkpoint 也不是正式發佈。

1. 取得 `origin/main` 最新提交，整合他人的改動。日本首頁是已編譯的靜態輸出；從 `index.html` 找當下使用的 bundle。改地圖時沿入口、iframe、模組及 CSS 核對 `?v=`，免得快取混入舊版。
2. 按改動重走乘客旅程。發佈乘客程式前，主動跑全套回歸，包括手機、桌面及香港入口，不要等乘客逐項指定。在結果裏分清正式站測試、模擬及實機實地測試。不要把票相、訂位碼、乘客位置、憑證或個人對話放入倉庫。
3. 正常推送到原倉庫的 `main`，不要強推。用 `gh api repos/cw91020251212/japan-train-reminder-rewrite/pages/builds/latest --jq '{commit,status}'` 核對**這次** SHA 和 `built`，再由正式網址讀回改動資產、走一次受影響的乘客流程。
4. 更新本頁，寫下這次解決了哪個乘客問題、功能 SHA、部署連結、已驗環境與未驗情況。需要回退時用新的 `git revert` 提交，保留歷史。
