# MAD ARCHIVE

[MADWORKS YouTube 頻道](https://www.youtube.com/@MADWORKS01)的**非官方**粉絲影片資料庫。整理頻道的 700 部影片（長片 487 部、Shorts 213 部），可以依作品、技法、工具與人物找到想看的內容。

**網站：<https://mesotops.github.io/madworks-fan-archive/>**

## 功能

- **首頁**：最新上架、人氣 TOP 10 與各主題的影片
- **作品**：依鋼彈等級（PG、MG、RG、HG 等）、戰鎚、怪獸特攝、民用車、軍模等 20 種類別瀏覽
- **技法**：刻線、改造、塗裝、舊化等 20 種技法的示範影片，以及常搭配的工具與人物
- **工具**：噴筆、雕刻刀、斜口鉗等工具的介紹、規格與登場影片
- **人物**：登場人物的介紹、技能分析、經典台詞、代表作品與常用工具，另有來賓名錄
- **Shorts**：依類型篩選短片
- **數據**：歷年上架數、觀看數與各類統計
- **搜尋**：用作品、機體、技法、工具或人物名稱找影片

點選任何影片可以看摘要與相關資訊，並直接播放。

## 資料來源

- **影片資訊**：MADWORKS 頻道的公開影片頁與說明欄，摘要與分類依這些內容整理而成。
- **工具規格與產品照**：[MADWORKS 官網](https://www.madworks.tw/)與 [Mr.JOE HOBBY 的 MADWORKS 專區](https://store.mrjoe.com.tw/category/6881)。
- **人物頁的作品圖與台詞**：影片畫面截圖與畫面上的字幕，頁面會附上原影片連結。

使用時請留意：

- 多數影片沒有完整字幕可用，因此技法與工具以標題和說明欄為主，可能有遺漏。
- 標示「約」的日期是推算值，多見於 Shorts。
- 觀看數與喜歡數是擷取當時的數字，更新日期標示在網站頁尾。

整理後的資料也可以直接閱讀或下載：

| 內容 | 位置 |
|---|---|
| 長片總表 | [INDEX.md](INDEX.md)，每部影片的詳細頁在 [videos/](videos/) |
| Shorts 總表 | [SHORTS.md](SHORTS.md) |
| 主題索引 | [單元](topics/series.md)、[人物](topics/people.md)、[工具](topics/tools.md)、[技法](topics/techniques.md)、[作品](topics/works.md) |
| CSV／JSON | [data/](data/) |

## 如何啟動

直接開啟[網站](https://mesotops.github.io/madworks-fan-archive/)即可，不需安裝。

若要在自己的電腦上執行，請先安裝 Python 3，然後：

```bash
git clone https://github.com/mesotops/madworks-fan-archive.git
cd madworks-fan-archive
python -m http.server 8000 -d site
```

再用瀏覽器開啟 <http://localhost:8000>。直接雙擊 `index.html` 會無法載入資料。

## 聲明

本站與 MADWORKS 官方無關。影片、縮圖、產品照與商標的權利屬原權利人；工具規格與售價請以官網為準。
