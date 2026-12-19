# 小記帳 — 手機與電腦記賬 PWA

> 🌐 [English](README.md) | 繁體中文

線上版：<https://stansu.github.io/xiaojizhang/>

手機和電腦都能安裝、離線使用；可選擇透過自己的 GitHub 私人資料倉庫，讓兩邊共用同一份記賬資料。

![總覽畫面](preview/home.png)

## 功能

- **快速記一筆**：金額、支出／收入、分類、帳戶、日期、備註，一頁完成。
- **分類與統計**：每月收支摘要、分類圓環圖、每日趨勢柱狀圖、平均與最大筆。
- **多帳戶**：現金、銀行、信用卡；可自訂帳戶名稱、類型與初始餘額。
- **明細管理**：依月份、收支類型篩選，可搜尋備註／分類／帳戶／金額；點一下即可編輯或刪除。
- **CSV 匯出**：匯出全部或當月紀錄，含中文表頭與 BOM，Excel 可直接開啟。
- **備份與還原**：JSON 完整備份；可選擇「還原」覆蓋目前資料，或「合併匯入」保留本機資料再加入檔案內容。
- **自訂分類**：新增、改名、換 emoji、設定支出或收入；可勾選「不計入收支統計」（適合轉帳、提款、信用卡還款），仍會保留在明細並影響帳戶餘額；被使用的分類不可直接刪除。
- **GitHub 私人同步（選用）**：手機、電腦共用資料，自動合併與同步刪除；使用自己的 GitHub 私人倉庫，不需要另外的後端或月費。
- **離線可用**：Service Worker 快取 App 資產；安裝後無網路也能記賬。
- **深色模式**：跟隨系統自動切換。
- **手機優先**：底部導覽、大按鈕、支援安全區域（瀏海／手勢列），320px 小螢幕也測過。
- **電腦版排版**：寬螢幕自動切換成左側導覽、總覽與統計雙欄、設定卡片兩欄，記一筆改為置中對話框。

## 畫面

| 總覽 | 記一筆 |
| --- | --- |
| ![總覽](preview/home.png) | ![記一筆](preview/entry.png) |

| 明細 | 統計 |
| --- | --- |
| ![明細](preview/detail.png) | ![統計](preview/stats.png) |

| 設定 | 深色模式 |
| --- | --- |
| ![設定](preview/settings.png) | ![深色模式](preview/home-dark.png) |

## GitHub 私人同步（選用）

![GitHub 同步設定](preview/sync.png)

同步資料會存在你設定的 GitHub **Private repository** 裡，檔案是 `sync.json`。App 透過 GitHub Contents API 讀寫，不經過其他服務。

這個 App 預設連到 `stansu/xiaojizhang-data`。如果你要把 App 分享給別人，或想用自己的 GitHub：每個人建立自己的 Private repository，設定時在「私人資料庫」欄填自己的「帳號／倉庫名稱」。別人沒有你的權杖就無法存取你的倉庫，他們的資料也不會進到你的倉庫。

### 第一次設定（每台裝置做一次）

1. 準備一個 **Private** repository，例如 `xiaojizhang-data`。還沒有的話，App 設定視窗有「建立私人資料庫」連結。
2. 打開 App 的「設定 → GitHub 同步 → 設定同步」，在「私人資料庫」填入「GitHub 帳號／倉庫名稱」；以這個 App 為例是 `stansu/xiaojizhang-data`。
3. 按「開啟 GitHub 權杖設定」，登入 GitHub，建立 **Fine-grained personal access token**：
   - Repository access：**Only select repositories**，只選你的私人資料庫
   - Repository permissions → **Contents：Read and write**
   - 可設定到期日；到期後要重新產生權杖
4. 複製 `github_pat_...`，貼到 App，按「儲存並同步」。
5. 手機和電腦各設定一次；兩台使用同一個資料庫，可以使用同一個權杖，或各自建立。

注意：

- App 會拒絕同步到 **Public** repository，避免記賬資料意外公開。
- 權杖只儲存在該裝置的瀏覽器 localStorage，不會寫進備份檔，也不會公開；請不要在共用裝置上使用。
- 同步開啟後：修改資料後會自動上傳；開啟 App、回到前景或每分鐘也會檢查遠端；也可以按「立即同步」。
- 合併規則：兩邊新增、編輯的資料會合併，同一筆以較新的修改時間為準；刪除會同步到其他裝置。
- **清除所有資料**或**還原備份**是整份取代，其他同步裝置也會套用這份結果；操作前會再有確認，建議先備份。
- 「移除同步設定」只會停止這台裝置同步，GitHub 私人倉庫裡的資料不會被刪除。
- 要分享給別人用：對方使用自己的 GitHub 帳號、自己的 Private repository 與自己的權杖；不要把權杖給對方。

## 在本機開啟

需要 Python 3（或其他任何靜態伺服器）：

```bash
cd ledger
python3 -m http.server 4173
```

- 電腦或同一部手機開：<http://127.0.0.1:4173/>
- 同一區網的其他裝置：把 `127.0.0.1` 換成電腦的區網 IP。  
  注意：Service Worker／安裝 App 需要 HTTPS 或 localhost；用區網 IP 的 `http` 只能線上使用，不能離線。

## 安裝到主畫面

- **Android / Chrome**：打開網址 → 右上角選單 →「安裝應用程式」或「加到主畫面」。
- **iPhone / Safari**：打開網址 → 分享按鈕 →「加入主畫面」。
- 也可以從 App 的「設定 → 安裝到主畫面」查看提示；Chrome 支援時會直接顯示「安裝 App」按鈕。

安裝後會以全螢幕 App 模式開啟，並由 Service Worker 提供離線啟動。

## 資料與隱私

- 沒有開啟同步時，所有帳戶、分類、紀錄都存在瀏覽器的 `localStorage`（鍵名 `xiaojizhang.v1`），不會上傳。
- 開啟 GitHub 同步後，記賬資料（含已刪除項目的同步標記）會存在你設定的私人倉庫（例如 `stansu/xiaojizhang-data`）；能讀寫它的只有你的 GitHub 帳號和持有的權杖。資料沒有額外端對端加密。
- 清除瀏覽器網站資料、換瀏覽器或換手機前，請先到「設定 → 資料 → 備份 JSON」。備份檔包含記賬資料，**不包含**同步權杖。
- 信用卡帳戶：消費記為負餘額（欠款），不是「可用額度」。

## 開發與結構

純靜態網站，沒有建置步驟，也不需要安裝任何 npm 套件。

```text
ledger/
├── index.html              App 外殼與所有畫面
├── style.css               手機優先樣式、電腦版排版、深色模式
├── app.js                  記賬邏輯、同步合併、匯入匯出
├── manifest.webmanifest     PWA 設定
├── sw.js                   離線快取
├── icons/                  App 圖示（含 maskable 與 Apple Touch Icon）
├── preview/                README 用的畫面截圖
└── README.md
```

更新網站內容後，記得同時把 `sw.js` 的 `CACHE_NAME` 與 `index.html`／`app.js` 裡的 `?v=` 版本往上加（例如 `?v=1.6`），讓已安裝的 App 立即抓到新的 JS/CSS，並換到新快取。

## 相容性

- 建議使用近兩年的 Chrome、Edge、Safari。
- 離線與安裝功能需要 **HTTPS**（或本機 `localhost`）。
- 沒有後端；同步是選用的 GitHub 私人資料庫功能，需要建立一次存取權杖。

---

小記帳 v1.6 · 離線可用 · 資料由你掌控

## 測試與驗證

本專案目前沒有自動化測試；以下是手動驗證清單（可在瀏覽器開發者工具 Console 檢查沒有錯誤）：

1. 用本機伺服器開啟，新增一筆支出與一筆收入，重新整理頁面，資料仍在。
2. 切換月份、篩選支出／收入、搜尋備註，確認統計數字與明細一致。
3. 編輯與刪除一筆紀錄，確認總覽、帳戶餘額與統計同步更新。
4. 匯出 CSV 與 JSON 備份；用備份還原，或使用「合併匯入」，確認結果。
5. 新增自訂分類，設為「不計入收支統計」，確認明細保留但統計排除。
6. 在 Chrome DevTools → Application → Service Workers 確認已註冊；切到離線後重新載入，App 仍可開啟。
7. 若啟用 GitHub 同步：在兩台裝置各自設定後新增／編輯／刪除，確認合併與刪除同步；確認使用 Public repository 會被拒絕。

---
