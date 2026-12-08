# 到站提醒 · Railmate

[GitHub Pages 新版](https://cw91020251212.github.io/japan-train-reminder-rewrite/railmate/) · [原有進階版](https://cw91020251212.github.io/japan-train-reminder-rewrite/)

新版是日本及香港鐵路的手機優先行程倒數。這個目錄是可編輯的原始碼，上一層的 `railmate/` 是已編譯的網站。首頁插畫、圖標、站序、JavaScript 和 CSS 均由此倉庫提供；網站執行不需要其他託管、API key、帳戶或付費服務。原有網站的首頁及日本／香港進階工具仍留在原路徑。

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

用戶自行輸入乘車需時或日本／香港當地預計到站時間。網頁執行時會在倒數到期顯示頁內提示，視裝置支援嘗試音效、震動、粵語及獲允許的系統通知。背景分頁、鎖屏、離線重新載入或關閉後不保證提醒。網站不會聲稱知道列車的位置，或任何特定班次會停哪些站。最近行程、目前倒數及偏好僅存於瀏覽器；獨立預覽網域的資料不會自動搬來。舊香港版使用不同儲存鍵，新版不覆蓋它們。

站序來源、路段與授權細節見 [DATA.md](DATA.md)。進階地圖、車票 OCR、官方行程查詢、GPS 和自訂多站提示仍由原站提供。封面為這個版本製作的插畫，圖片隨原始碼保存。Lucide 圖示授權隨網站一同保存於 `THIRD_PARTY_LICENSES/lucide.txt`。
