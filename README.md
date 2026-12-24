# MADWORKS YouTube 頻道全影片解析

來源頻道：[MADWORKS（@MADWORKS01）](https://www.youtube.com/@MADWORKS01)｜頻道 ID：UCsljTxIEaq2oRb8FyUgMj_g
頻道性質：台灣模型代工／工具品牌 MADWORKS 的官方頻道（與喬老師 Mr.Joe Hobby 商店合作），內容涵蓋鋼彈模型、戰鎚、怪獸、民用車、軍模等的開箱、製作攻略、技法教學、工具開發與模型師專訪。
擷取日期：2026-12-15～2026-12-21（頻道當時共 700 部：長片 487 部＋Shorts 213 部）
解析進度：**全部 700 部完成**——長片 487／487 部深度解析（★，讀說明欄）＋ Shorts 213／213 部逐支補抓（★，讀影片頁）。

> **關於 GitHub 上的這份 repository**：爬取、摘要與資料產生程式（`scripts/`、`tests/`、`_work/*.py` 與兩個排程設定）只保留在本機，沒有上傳；repository 只放網站與解析資料。每週更新在本機的 Windows 工作排程器執行（`scripts\run_weekly.bat`），跑完會自動 commit 並 push，GitHub 收到 `site/` 的變動後由 `.github/workflows/pages.yml` 自動重新部署。下文提到的 GitHub Actions 排程，需要把這些程式也放進 repository 才能使用。

## MAD ARCHIVE 網站（`site/`）

把全部解析資料做成 Netflix 風格的影片資料庫網站（黑・白・紅），純靜態、可直接部署 GitHub Pages：

- **首頁**：自動輪播大圖（最新上架＋人氣作品）、TOP 10、依人物／技法／作品種類分類的橫向影片列
- **作品**：鋼彈模型依等級（PG／MG／MGSD／RG／HG／SD）＋戰鎚・戰棋、五星物語、超級機器人、食玩、怪獸特攝、人形 GK、民用車、軍模、科幻原創等 20 類
- **技法**：前處理、刻線・細節、改造、塗裝、舊化・質感、展示・挑戰，共 20 種技法，各自列出示範影片、搭配工具與拿手人物
- **工具**：顯示卡產品頁風格的工具頁（巨型型號、規格、登場數據、實戰用途、登場影片），規格整理自 MADWORKS 官網與說明欄
- **人物**：角色選擇畫面＋角色介紹頁（技能雷達圖、經典台詞、代表作品、人氣影片、常用工具、最常同台）
- **Shorts、頻道數據、全文搜尋**；點任何影片開啟資訊視窗，可直接播放（youtube-nocookie 嵌入）

本機預覽：`cd site` → `python -m http.server 8000` → 開 http://localhost:8000 （直接雙擊 index.html 會因瀏覽器限制讀不到資料）。

### 部署到 GitHub Pages

1. 在 GitHub 建立一個 repository，把本資料夾整個推上去（預設分支 `main`）。
2. repository → **Settings → Pages → Build and deployment → Source** 選 **GitHub Actions**。
3. **Settings → Actions → General → Workflow permissions** 選 **Read and write permissions**（讓每週排程能提交新資料）。
4. 到 **Actions** 分頁手動執行一次 **Deploy site**；之後只要 `site/` 有變動就會自動重新部署。網址是 `https://<帳號>.github.io/<repo 名稱>/`（網站全用相對路徑與 hash 路由，放在子路徑也能正常運作）。

### 每週自動更新（每週五 00:00 台灣時間）

- `.github/workflows/weekly-crawl.yml`：GitHub Actions 排程（cron `0 16 * * 4` = UTC 週四 16:00 = 台灣週五 00:00），執行 `scripts/weekly_update.py`：
  1. `scripts/crawl_youtube.py`：讀頻道 RSS（最新 15 部，含說明欄與觀看數）與頻道「影片／Shorts」分頁，找出**尚未收錄**的影片，再開影片頁補長度；新影片寫進 `_work/list_raw_00_auto.txt`／`shorts_raw_00_auto.txt` 與 `analysis.jsonl`／`shorts_analysis.jsonl`（標記 `auto: true`，網站顯示「自動解析」），既有影片順便更新觀看／喜歡數；每次執行記錄在 `data/crawl_log.jsonl`
  2. `scripts/refresh_stats.py`：更新觀看數／喜歡數（見下方「統計數據會變動，怎麼處理」）
  3. `_work/build.py`：重建 INDEX、videos、SHORTS、topics、data
  4. `scripts/build_site_data.py`：重建 `site/data/db.json`
  5. 有變動就自動 commit 並重新部署網站
- 自動解析預設用 `scripts/curation.py` 的規則比對標題與說明欄；若在 repository **Settings → Secrets and variables → Actions** 新增 `ANTHROPIC_API_KEY`，新影片會改用 Claude API 產生與人工解析同格式的摘要（可用 `MAD_CLAUDE_MODEL` 指定模型）。
- 也可在 Actions 分頁按 **Run workflow** 立即執行。GitHub 的排程在尖峰時段可能延遲數分鐘到數十分鐘。
- 本機備案（不用 GitHub 時）：PowerShell 執行 `powershell -ExecutionPolicy Bypass -File scripts\register_windows_task.ps1`，會在 Windows 工作排程器註冊每週五 00:00 執行 `scripts\run_weekly.bat`。
- 離線測試：`python tests/test_crawler.py`（用 `tests/fixtures/rss_sample.xml` 模擬新影片，驗證增量、去重、自動解析與網站資料重建）。

### 統計數據會變動，怎麼處理

網站是 GitHub Pages 上的**靜態網站**：觀看數、喜歡數是「某個時間點的快照」，不會在訪客瀏覽時即時變動。處理方式是**用排程定期刷新快照**，並在網站上清楚標示「更新於何時」：

- `scripts/refresh_stats.py` 把最新數字寫進 `data/stats.json`（`{updated, source, videos:{影片ID:{v 觀看, l 喜歡, c 留言, at 日期}}}`），`build_site_data.py` 重建時一律以這份數字為準，並把時間寫進 `meta.stats_at`。
  - **建議**：到 Google Cloud Console 啟用 *YouTube Data API v3*、建立 API 金鑰，放進 repository Secrets 的 `YOUTUBE_API_KEY`。700 部影片只要約 14 次請求（免費額度每天 10,000 單位），每次全部更新；爬蟲也會改用 API 讀「全部上傳」清單，不會漏片。
  - 沒有金鑰時：改讀影片頁，每次輪流更新最久沒更新的 120 部（`--limit` 可調），約 6 週輪完一次。
- `.github/workflows/stats-daily.yml`：每天台灣時間 03:23 只跑「刷新統計 → 重建資料 → 有變動才部署」，所以網站數字最多落後一天；每週五的完整爬取也會順便刷新。
- 網站上的標示：頁尾顯示「觀看數更新：日期」、影片視窗的觀看數下方顯示「更新於」、數據頁說明文字也會帶出更新時間。
- 若真的需要「即時」數字，只能在瀏覽器端呼叫 YouTube API（金鑰會公開在前端、且受每日額度限制），不建議用在公開網站；目前的「每日快照＋標示時間」是靜態網站最穩定的做法。

### 人物的影片截圖與台詞（`data/people_media.json`）

```json
{
  "shuige": {
    "quotes": [["其實當時做法也很單純……", "dBBr6nupOR4", 195]],
    "work_note": "20 年前奪冠的自由鋼彈情景作品",
    "work_src": "dBBr6nupOR4", "work_t": 181, "pos": 54
  }
}
```

- 圖片放 `site/assets/img/works/<人物slug>.jpg`：一律是**影片畫面截圖**，取景以作品為主（避開人臉），人物頁會標示出自哪部影片、可點回原片。
- `quotes`：`[台詞, 影片ID, 秒數]`，台詞是逐字抄自影片畫面上的燒錄字幕（MAD 長片沒有可下載的字幕檔），只收能從前後文確定是本人說的句子；點選會從那一秒開始播放。沒有收錄到的人物就不顯示「經典台詞」區塊，而不是拿影片標題充數。
- `pos`：截圖在卡片裡的水平對焦位置（0–100%）。
- 也可以照舊把自己有授權的照片放到 `site/assets/img/people/<slug>.jpg`，沒有影片截圖時才會用到。

### 自訂分類與圖片

- 作品種類、技法、工具、人物的分類規則與介紹文字都在 `scripts/curation.py`；改完執行 `python scripts/build_site_data.py`。
- 工具產品照取自 MADWORKS 官網與 Mr.JOE HOBBY 的 MADWORKS 專區（`scripts/curation.py` 的 `TOOL_IMAGE_SOURCE`、`TOOL_STORE` 記錄來源與商品頁，工具頁會顯示「Mr.JOE HOBBY 商品頁」按鈕）。
- 「來賓名錄」（人物頁下方）由 `curation.py` 的 `GUESTS` 依說明欄人物、標題與摘要比對產生，新增來賓只要加一行 `(名稱, 身分, 正規表示式)`。
- 網站圖片預設使用 YouTube 影片縮圖。想換成官方產品照或人物照：把圖片放到 `site/assets/img/tools/<工具slug>.jpg`（例如 `m3.jpg`）或 `site/assets/img/people/<人物slug>.jpg`（例如 `azhi.jpg`），重建資料後就會自動改用。slug 見網址列，例如 `#/tool/m3`、`#/person/azhi`。Facebook 粉絲專頁需要登入才能瀏覽，所以沒有自動抓取，請自行挑選有授權的圖片放入。

## 怎麼看

| 檔案／資料夾 | 內容 |
|---|---|
| [INDEX.md](INDEX.md) | **總表**：全部 487 部長片，由近至遠，每列含日期、單元、作品、製作者、工具、技法，並連到詳細頁 |
| [videos/](videos/) | 每部長片一頁（`V001` 最新 → `V487` 最舊）：摘要、作品／主題、製作者／出場人物、使用工具／材料、技法、備註 |
| [SHORTS.md](SHORTS.md) | 全部 213 部 Shorts（由近至遠）與題材／技法歸納 |
| [topics/](topics/) | 交叉索引：[單元](topics/series.md)、[人物](topics/people.md)、[工具](topics/tools.md)、[技法](topics/techniques.md)、[作品題材／規格](topics/works.md) |
| [data/](data/) | 機器可讀資料：`videos.csv`（Excel 可開）、`shorts.csv`（含約略日期、觀看、摘要、工具、技法）、`videos.json` |
| [site/](site/) | MAD ARCHIVE 網站（見上） |
| `scripts/` | 網站資料產生器、分類規則、每週爬蟲與排程腳本 |
| `_work/` | 原始擷取資料與產生器：`list_raw_*.txt`（影片清單）、`shorts_raw_*.txt`、`analysis.jsonl`（長片逐支解析紀錄）、`shorts_analysis.jsonl`（Shorts 逐支紀錄）、`build.py`（重建所有輸出） |

## 解析方法與限制

1. 影片清單：從頻道「影片」與「Shorts」分頁完整捲動取得（含影片 ID、標題、長度），依頻道排序由新到舊編號。
2. 深度解析（★）：讀取每部影片的**說明欄全文**（頻道 RSS 或影片頁展開說明欄），取得發布日期、觀看／喜歡數、內容介紹、參與人物，以及說明欄列出的工具／材料／改套品項，再整理成摘要、作品、製作者、工具、技法。
3. 多數影片**取不到完整字幕／逐字稿**（早期影片顯示「未提供字幕」；近期部分影片只看得到播放器上的字幕片段），所以沒有逐句解析口白；技法與工具以說明欄、標題、影片標記商品為準。說明欄沒寫的製作者會標「MAD團隊（說明欄未載明）」。
4. 長片已全部讀取說明欄（★）。說明欄極短或只有商品清單的少數影片，摘要會依標題＋說明欄＋置頂留言整理，並在備註標明來源；少數工具欄位依畫面型態推定者亦於備註註明。
5. Shorts 多數沒有說明欄：已全部開啟影片頁補抓（SHORTS.md 標 ★），記錄由頁面相對時間換算的約略日期（標「約」）、觀看／喜歡數、影片內嵌字幕首句與說明欄片段（常為商品連結），再依標題整理摘要、人物、工具、技法；純搞笑／日常短片僅記錄情境。
6. 觀看數、喜歡數為擷取當下數值。

## 重建

在本資料夾執行 `python3 _work/build.py`，會依 `_work/` 內的清單、`analysis.jsonl` 與 `shorts_analysis.jsonl` 重新產生 INDEX、videos、SHORTS、topics、data；再執行 `python3 scripts/build_site_data.py` 更新網站資料。或一次做完（含爬取新影片）：`python3 scripts/weekly_update.py`。
