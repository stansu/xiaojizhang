# 小記帳 — 手機記賬 PWA

線上版：<https://stansu.github.io/xiaojizhang/>

一個可以「加到主畫面」的手機記賬 App。免安裝商店、免登入、免後端，打開網址就能用；記下的資料只存在自己的手機裡。

![總覽畫面](preview/home.png)

## 功能

- **快速記一筆**：金額、支出／收入、分類、帳戶、日期、備註，一頁完成。
- **分類與統計**：每月收支摘要、分類圓環圖、每日趨勢柱狀圖、平均與最大筆。
- **多帳戶**：現金、銀行、信用卡；可自訂帳戶名稱、類型與初始餘額。
- **明細管理**：依月份、收支類型篩選，可搜尋備註／分類／帳戶／金額；點一下即可編輯或刪除。
- **CSV 匯出**：匯出全部或當月紀錄，含中文表頭與 BOM，Excel 可直接開啟。
- **備份與還原**：JSON 完整備份；還原時覆蓋目前資料（有二次確認）。
- **自訂分類**：新增、改名、換 emoji、設定支出或收入；被使用的分類不可直接刪除。
- **離線可用**：Service Worker 快取 App 資產；安裝後無網路也能記賬。
- **深色模式**：跟隨系統自動切換。
- **手機優先**：底部導覽、大按鈕、支援安全區域（瀏海／手勢列），320px 小螢幕也測過。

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

- 所有帳戶、分類、紀錄都存在瀏覽器的 `localStorage`（鍵名 `xiaojizhang.v1`），**不會上傳到任何伺服器**。
- 清除瀏覽器網站資料、換瀏覽器或換手機前，請先到「設定 → 資料 → 備份 JSON」。
- 還原備份會覆蓋目前手機上的所有記賬資料，操作前有確認。
- 信用卡帳戶：消費記為負餘額（欠款），不是「可用額度」。

## 開發與結構

純靜態網站，沒有建置步驟，也不需要安裝任何 npm 套件。

```text
ledger/
├── index.html              App 外殼與所有畫面
├── style.css               手機優先樣式、深色模式
├── app.js                  記賬邏輯、畫面渲染、匯入匯出
├── manifest.webmanifest     PWA 設定
├── sw.js                   離線快取
├── icons/                  App 圖示（含 maskable 與 Apple Touch Icon）
├── preview/                README 用的畫面截圖
└── README.md
```

更新網站內容後，記得把 `sw.js` 的 `CACHE_NAME` 版本往上加（例如 `xiaojizhang-v2`），讓已安裝的 App 換到新快取。

## 相容性

- 建議使用近兩年的 Chrome、Edge、Safari。
- 離線與安裝功能需要 **HTTPS**（或本機 `localhost`）。
- 沒有後端、沒有帳號同步；跨裝置請用 JSON 備份／還原。

---

小記帳 v1.0 · 離線可用 · 資料留在本機
