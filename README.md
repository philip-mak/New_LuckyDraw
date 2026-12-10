# 聖誕 Party 2026 抽獎系統

以 Vue 3、TypeScript、Pinia、Tailwind CSS 及 Vite 建置的現場抽獎應用。正式活動資料儲存在操作瀏覽器。V2.1.1 以穩定性與資料一致性為優先。

## 開發與測試

需要 Node.js 22 和近期版本的 Chrome、Edge、Firefox 或 Safari。抽獎和資料寫入需要支援 Web Locks，並透過 HTTPS 或 localhost 開啟。

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

開啟 `http://localhost:3000/#/draw`。

```sh
npm run type-check
npm run test:coverage
VITE_BASE_PATH=/New_LuckyDraw/ npm run build
npx playwright install chromium
npm run test:e2e
```

E2E 會自動啟動隔離的本機預覽，並在每個測試的瀏覽器環境建立測試資料。Linux 缺少瀏覽器系統套件時可執行 `npx playwright install --with-deps chromium`。

## 候選預覽

Candidate CI 上傳兩個 artifact。`v2.1.1-preview` 包含靜態網站，`candidate-test-reports` 包含覆蓋率及 Playwright HTML 報告。使用原始碼在本機預覽時可執行：

```sh
VITE_BASE_PATH=/New_LuckyDraw/ npm run build
VITE_BASE_PATH=/New_LuckyDraw/ npm run preview -- --host 127.0.0.1 --port 4173
```

開啟 `http://127.0.0.1:4173/New_LuckyDraw/#/draw`。使用下載的 artifact 時，將解壓後的 `index.html` 和 `assets/` 放到測試目錄下的 `New_LuckyDraw/`，再從測試目錄執行 `python3 -m http.server 4173 --bind 127.0.0.1`。可使用首頁的範例資料或匯入兩個 CSV 範本。活動名單及其備份應留在受控的正式環境。

## 資料與操作

- 每輪可抽 1 至 20 人，實際上限受未獲獎人數及庫存限制。確認後同一筆參與者紀錄在同一場次不能再次獲獎。匯入前請確認名單中每人只有一筆紀錄，系統允許同名參與者。
- 確認前結果只存在本輪。重抽、取消或重新整理都保留庫存。確認失敗時可保留畫面並重試。
- 首頁和設定頁均可匯出當前場次的 JSON，以及將備份還原成新場次。支援無版本及 V1 備份，V2 備份包含已派發庫存及獎品 ID。新版可辨識早期多場次及單場次的本機儲存格式。
- 匯入 CSV 可使用中文或英文標題，支援 UTF-8 BOM、引號、逗號及多行欄位。單筆格式錯誤會攔下整批匯入。參考 `participants_template.csv` 及 `prizes_template.csv`。
- 遇到過期分頁或資料格式錯誤時，系統會停止相關寫入。請保留原始瀏覽器資料，先核對備份再決定是否重設結果。

測試數據、人工驗收、部署及回滾步驟見 [V2.1.1 驗收與部署指引](docs/v2.1.1-validation.md)。

## 授權

MIT License。
