# 更新紀錄 (Changelog)

## [2.1.1 candidate]

### 第四階段
- 正式獲獎者使用 Web Crypto rejection sampling；動畫仍為視覺效果。
- 使用實際經過時間控制動畫，離開未確認輪次時提示取消。
- 新增庫存耗盡及離開頁面測試，共五項 Playwright 測試。
- CI 固定 Ubuntu 24.04，解決 Ubuntu 26.04 與 Playwright 1.51.1 不相容問題。
- Run #24 的前三項瀏覽器測試步驟成功；新增兩項及最新程式仍待 CI。

### 第三階段
- 禁止刪除或修改已獲獎參加者、刪除或改名已派發獎品。
- 獎品總量修改保留已派發數量；拒絕非法數量。
- 備份匯入檢查獲獎總數與已派發總數一致。
- 其他分頁修改資料時阻止本分頁繼續寫入；仍須單一操作分頁，不保證跨分頁原子性。
- 最新測試結果待確認。

### 第二階段
- 統一重設獲獎紀錄與庫存；結果頁反應性及 CSV 跳脫修正。
- 設定頁備份匯入新場次，保留 ID、獲獎及零庫存；基本欄位驗證。
- 損壞儲存資料停止寫入；複製場次重設獲獎及庫存。
- Hash Router；新增三項 Playwright Chromium 回歸測試。
- CI 使用獨立 localhost 預覽及測試資料，提供 dist artifact；不部署正式網站。
- 本地預覽：npm ci、npm run build、npm run preview，開啟 http://localhost:4173/New_LuckyDraw/#/draw（使用獨立瀏覽器設定檔）。
- 尚待最新 CI 結果、完整備份一致性驗證、跨分頁防護及人工投影驗收。

- 確認獲獎時才一起儲存庫存及獲獎資料；儲存失敗保留待確認結果。
- 抽獎及待確認期間阻止切換、刪除及清除場次。
- 動畫選取不再寫入場次資料；保留零庫存。
- 尚待 CI、瀏覽器驗收、完整備份驗證及其餘穩定性工作。

## [Unreleased] — 2026-12-10

基於 V2.1.0 的活動緊急修正；尚非完整 V2.1.1 發布。

### Fixed — 抽獎輪次控制
- 使用 storeToRefs 保持抽獎狀態及進度的反應性。
- 防止重複啟動計時器，固定每輪開始時選定的人數。
- 待確認獲獎者時禁止開始下一輪及重設。
- 可選人數受參加者及剩餘獎品數量限制（最多 20 人）。
- 修正獎品不足時已分配獎品的退回問題。
- 離開抽獎頁面時清除執行中的計時器；重新抽獎不再使用延遲計時器。
- 修正提交：[a222814](https://github.com/philip-mak/New_LuckyDraw/commit/a222814885c9512e57fbdfb8c498180f6451984f)。

### Changed — 聖誕 Party 2026
- 統一首頁、全站標題及瀏覽器標題的活動品牌。
- 紅綠金配色、節日背景、優先獎品卡片、加大抽獎按鈕及獲獎者姓名。
- 簡化閃光動畫並支援減少動態效果偏好。
- UI 提交：[143c421](https://github.com/philip-mak/New_LuckyDraw/commit/143c421f477085e11c81e3f62c6c25308a723e5b)。

### Verification — 驗證狀態
- 緊急修正的 GitHub Actions：Deploy to GitHub Pages #42: completed, success（記錄撰寫時）。
- 尚未執行實際瀏覽器抽獎驗收；需測試單人、多人、快速連按、確認、重抽及庫存。
- 未直接修改既有活動資料；既有庫存異常不會自動修復。
- 完整交易原子性、待確認結果持久化及跨場次鎖定仍待後續修正。

正式網站：https://philip-mak.github.io/New_LuckyDraw/

部署紀錄：https://github.com/philip-mak/New_LuckyDraw/actions
