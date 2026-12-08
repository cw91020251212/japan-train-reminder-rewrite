# 到站提醒 · Railmate

[GitHub Pages 新版](https://cw91020251212.github.io/japan-train-reminder-rewrite/railmate/) · [原有進階版](https://cw91020251212.github.io/japan-train-reminder-rewrite/)

新版為日本提供大字手機定位配站，香港繼續使用行程倒數。這個目錄是可編輯的原始碼，上一層的 `railmate/` 是已編譯的網站。首頁插畫、圖標、站序和座標、JavaScript 和 CSS 均由此倉庫提供；不需要 Manus 託管、API key、帳戶或付費服務。只有切換到街道底圖時，才向日本國土地理院請求底圖圖塊。原有網站的首頁及日本／香港進階工具仍留在原路徑。

## 開發與更新 GitHub Pages

使用 Node.js 22.13+ 及 `pnpm 11.25.0`（套件版本已鎖定）。在倉庫根目錄：

```sh
cd railmate-source
pnpm install --frozen-lockfile
pnpm test
pnpm build
pnpm dev      # 如需在本機試用，開啟終端所顯示的網址
```

若要發佈更新，在倉庫根目錄執行：

```sh
bash railmate-source/scripts/update-pages.sh
git add railmate-source railmate
git diff --cached --stat
git commit -m "Update Railmate"
git push origin main
```

部署腳本只更新 `railmate/`，不更改舊站、不推送，也不轉換 GitHub Pages 設定。GitHub Pages 目前由 `main` 的倉庫根目錄發佈；應保留根目錄的 `.nojekyll`。[GitHub Pages 官方發佈流程](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## 功能邊界

日本行程：「規劃轉車」選起點和終點，在東京及大阪已核對的路網自動規劃；「自訂全程」可預先設定其他日本路段；單線定位仍可獨立使用。一個行程只啟動一次定位，轉車不必切換。詳見 [轉乘覆蓋與資料來源](TRANSFERS.md)。

日本地圖選站：在「單線定位」或「自訂全程」撳「地圖揀上車站及路線」，點站並確認要搭的路線，再用地圖揀沿線落車站。自動規劃地圖只顯示已核對路網。站點按既有路段及站序身分選擇，不會用同名或距離建立轉乘。可選中文地區捷徑並用大字清單確認，不需要打日文或開定位權限；已收錄的中文／英文站名會一起顯示，並非全國完整翻譯。

「鐵路線圖」在城市尺度讀取[倉庫內已核對的地理線形](../data/README.md)，未有線形不會用兩站間畫直線代替。「街道底圖」另讀取[日本國土地理院淡色地圖](https://maps.gsi.go.jp/development/ichiran.html)。街道圖塊不預抓、不離線保存，也不傳送手機定位。線形或圖塊載入失敗，仍可依站點或清單選站。這不是即時列車位置或步行導航。若開發伺服器只供應 `railmate-source/`，請先執行建置腳本，再從倉庫根目錄啟動靜態伺服器，開啟 `/railmate/` 測試同源的 `/data/` 鐵路資料。

手機座標不上傳、不寫入本機紀錄。快車未必站站停；轉車與落車提示只代表接近車站，不能確認你所乘的列車、月台或列車停站。可先試[全程轉車示範](https://cw91020251212.github.io/japan-train-reminder-rewrite/railmate/?demo=transfer)；示範不要求定位或送出真實通知。已知的繁中、英文站名與原名用於站牌比對，並非每個站都有翻譯。

香港按輸入的乘車需時或香港當地預計到站時間倒數。提示優先在網頁內顯示，視裝置支援嘗試音效、震動、粵語及獲允許的系統通知。鎖屏、切換分頁、隧道或關閉頁面時可能收不到位置或提示。最近行程、香港當前倒數及偏好存於瀏覽器；原版儲存鍵不受影響。

站序及座標來源、路段與授權細節見 [DATA.md](DATA.md)。完整地圖、單線站序、車票相片辨識、舊版 GPS 和逐站提示工具仍保留於原站。封面為這個版本製作的插畫，圖片隨原始碼保存。Lucide 圖示授權隨網站一同保存於 `THIRD_PARTY_LICENSES/lucide.txt`。
