// 黑箱測試：預期值一律由 db.json 與規格推算，不參考網站程式碼。
const { test: base, expect } = require("@playwright/test");
const db = require("../site/data/db.json");

const videos = new Map(db.videos.map((v) => [v.i, v]));
const allIds = db.videos.map((v) => v.i);
const isShort = (id) => !!videos.get(id).sh;
const shortIds = allIds.filter(isShort);
// route：網址前段；key：影片裡記錄該類項目的欄位
const KINDS = [
  { route: "category", key: "c", page: "works", items: db.categories },
  { route: "technique", key: "q", page: "techniques", items: db.techniques },
  { route: "tool", key: "x", page: "tools", items: db.tools },
  { route: "person", key: "m", page: "people", items: db.people },
];
const TOP_PAGES = ["", "works", "techniques", "tools", "people", "shorts", "stats"];
const bySize = (a, b) => b.ids.length - a.ids.length;
const mostShorts = (items) => [...items].sort((a, b) => b.stats.shorts - a.stats.shorts)[0];

const test = base.extend({
  page: async ({ page }, use) => {
    const problems = [];
    await page.route(
      (url) => !["127.0.0.1", "localhost"].includes(url.hostname),
      (route) => route.abort()
    );
    page.on("pageerror", (e) => problems.push(`未攔截的例外：${e.message}`));
    page.on("response", (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
    await use(page);
    expect(problems).toEqual([]);
  },
});

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const main = (page) => page.locator("main");
const dialog = (page) => page.getByRole("dialog");
const h1 = (page) => main(page).getByRole("heading", { level: 1 });
// 按鈕文字後面可能帶數量
const button = (page, label) => main(page).getByRole("button", { name: new RegExp(`^${esc(label)}\\s*\\d*$`) });
const hash = (page) => decodeURIComponent(new URL(page.url()).hash);

// 只換 hash 不會重新載入，先離開才是真的「直接開網址」
async function openDirect(page, route) {
  await page.goto("about:blank");
  await page.goto(route);
}

const linkedIds = (page) =>
  main(page)
    .locator('a[href^="#/video/"]:visible')
    .evaluateAll((as) => as.map((a) => a.getAttribute("href").slice(8).split("?")[0]));

// 完整影片清單排在排序、篩選按鈕之後；人物頁在按鈕之前另有代表作與熱門影片
const listedIds = (page) =>
  main(page).evaluate((root) => {
    const bar = [...root.querySelectorAll("button")].filter((b) => /^(最新|最熱門|最早)/.test(b.textContent.trim())).pop();
    if (!bar) return ["(沒有排序按鈕)"];
    return [...root.querySelectorAll('a[href^="#/video/"]')]
      .filter((a) => a.checkVisibility() && bar.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)
      .map((a) => a.getAttribute("href").slice(8).split("?")[0]);
  });

// 日期精確度不一，只比兩者都有的部分；規格沒有定義「2026」與「2026-11」誰先
function byDate(a, b) {
  const [x, y] = [a, b].map((id) => videos.get(id).d.replace("約", ""));
  const n = Math.min(x.length, y.length);
  return x.slice(0, n).localeCompare(y.slice(0, n));
}
const ORDER = {
  最新: (a, b) => byDate(b, a),
  最早: byDate,
  最熱門: (a, b) => videos.get(b).v - videos.get(a).v,
};

// 回傳問題描述，空字串代表正確
function checkList(got, want, sort) {
  const missing = want.filter((id) => !got.includes(id));
  const extra = got.filter((id) => !want.includes(id));
  if (missing.length || extra.length) return `缺 ${missing.length} 部 ${missing.slice(0, 3)}；多 ${extra.length} 部 ${extra.slice(0, 3)}`;
  if (got.length !== want.length) return `重複列出：${got.length} 筆，應為 ${want.length}`;
  if (!sort) return "";
  const firstShort = got.findIndex(isShort);
  if (firstShort >= 0 && got.slice(firstShort).some((id) => !isShort(id))) return "長片應全部排在 Shorts 之前";
  for (const block of [got.filter((id) => !isShort(id)), got.filter(isShort)])
    for (let i = 0; i < block.length; i++)
      for (let j = i + 1; j < block.length; j++)
        if (ORDER[sort](block[i], block[j]) > 0) return `${sort}順序錯誤：${block[i]} 不該在 ${block[j]} 之前`;
  return "";
}
const expectList = (page, want, sort, note) =>
  expect.poll(async () => checkList(await listedIds(page), want, sort), { message: note }).toBe("");

test.describe("頁面與導覽", () => {
  test("各主頁可由選單進入，也可直接開網址，標題各不相同", async ({ page }) => {
    const titles = {};
    for (const p of TOP_PAGES) {
      await openDirect(page, `#/${p}`);
      await expect(h1(page).filter({ visible: true }).first()).toHaveText(/\S/);
      titles[p] = await h1(page).filter({ visible: true }).first().innerText();
    }
    expect(new Set(Object.values(titles)).size).toBe(TOP_PAGES.length);

    const menu = page.getByRole("navigation");
    for (const p of [...TOP_PAGES.slice(1), ""]) {
      await menu.locator(`a[href="#/${p}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#/${p}$`));
      // 首頁標題會輪播，只有其他頁能比對固定文字
      if (p) await expect(h1(page)).toHaveText(titles[p], { useInnerText: true });
      else await expect(main(page).locator('a[href^="#/video/"]:visible').first()).toBeVisible();
    }
  });

  // 沒有任何影片的項目是否該列出，規格沒有說明，所以不檢查
  test("作品、技法、工具、人物頁連到每一個有影片的項目", async ({ page }) => {
    for (const k of KINDS) {
      await page.goto(`#/${k.page}`);
      for (const e of k.items.filter((e) => e.ids.length))
        await expect.soft(main(page).locator(`a[href="#/${k.route}/${e.slug}"]:visible`).first(), e.name).toBeVisible();
    }
  });

  test("數據頁列出資料涵蓋的每個年份", async ({ page }) => {
    await page.goto("#/stats");
    const years = new Set(db.videos.filter((v) => !v.sh).map((v) => v.d.match(/\d{4}/)[0]));
    for (const y of years) await expect(main(page)).toContainText(y);
  });

  test("不存在的路由或項目顯示找不到這一頁，並可回首頁", async ({ page }) => {
    for (const r of ["nope", ...KINDS.map((k) => `${k.route}/no-such-slug`)]) {
      await openDirect(page, `#/${r}`);
      await expect(main(page), r).toContainText("找不到這一頁");
    }
    await main(page).locator('a[href="#/"]').click();
    await expect(main(page)).not.toContainText("找不到這一頁");
    await expect(main(page).locator('a[href^="#/video/"]:visible').first()).toBeVisible();
  });

  // constructor 是 JavaScript 物件的內建屬性名；%E0%A4%A 是不完整的網址編碼
  test("特殊字串的項目代號同樣顯示找不到這一頁", async ({ page }) => {
    for (const r of [...KINDS.map((k) => `${k.route}/constructor`), "category/%E0%A4%A"]) {
      await openDirect(page, `#/${r}`);
      await expect.soft(main(page), r).toContainText("找不到這一頁");
    }
  });

  test("頁尾顯示影片總數並聲明非官方", async ({ page }) => {
    await page.goto("#/");
    const footer = page.getByRole("contentinfo");
    const num = (n) => `(?<!\\d)${n.toLocaleString("en-US").replace(",", ",?")}(?!\\d)`;
    await expect(footer).toContainText("非官方");
    await expect(footer).toContainText(new RegExp(`${num(allIds.length)}\\s*部`));
    await expect(footer).toContainText(new RegExp(`長片\\D{0,3}${num(allIds.length - shortIds.length)}`));
    await expect(footer).toContainText(new RegExp(`Shorts\\D{0,3}${num(shortIds.length)}`));
  });
});

test.describe("項目頁", () => {
  for (const k of KINDS) {
    const initial = k.route === "tool" ? "最熱門" : "最新";

    test(`${k.route}：每一頁都列出全部影片，預設為${initial}`, async ({ page }) => {
      for (const e of k.items) {
        await page.goto(`#/${k.route}/${e.slug}`);
        await expect(h1(page)).toHaveText(e.name);
        // 沒有影片的項目不要求出現排序按鈕
        if (e.ids.length) await expectList(page, e.ids, initial, e.name);
        else await expect.poll(() => linkedIds(page), { message: e.name }).toEqual([]);
      }
    });

    test(`${k.route}：排序與篩選互相保留`, async ({ page }) => {
      const e = mostShorts(k.items);
      const long = e.ids.filter((id) => !isShort(id));
      const shorts = e.ids.filter(isShort);
      await page.goto(`#/${k.route}/${e.slug}`);
      await expect(h1(page)).toHaveText(e.name);
      for (const [label, ids] of [["全部", e.ids], ["長片", long], ["Shorts", shorts]])
        await expect(button(page, label)).toHaveText(new RegExp(`^\\s*${label}\\s*(${ids.length})?\\s*$`));
      for (const [label, want, sort] of [
        ["最早", e.ids, "最早"],
        ["長片", long, "最早"],
        ["最熱門", long, "最熱門"],
        ["全部", e.ids, "最熱門"],
        ["Shorts", shorts, "最熱門"],
        ["最新", shorts, "最新"],
        ["全部", e.ids, "最新"],
      ]) {
        await button(page, label).click();
        await expectList(page, want, sort, `${e.name} 按下「${label}」後`);
      }
    });
  }
});

test("Shorts 頁：類型篩選與最熱門排序", async ({ page }) => {
  await page.goto("#/shorts");
  await expectList(page, shortIds, null, "預設列出全部");
  await button(page, "最熱門").click();
  await expectList(page, shortIds, "最熱門", "最熱門");
  for (const type of new Set(shortIds.map((id) => videos.get(id).k).filter(Boolean))) {
    await button(page, type).click();
    await expectList(page, shortIds.filter((id) => videos.get(id).k === type), "最熱門", type);
  }
  await button(page, "全部").click();
  await expectList(page, shortIds, "最熱門", "回到全部");
});

test.describe("搜尋", () => {
  const nameOf = (k, slug) => k.items.find((e) => e.slug === slug);
  const entityText = (e) => [e.name, ...(e.aka || [])].join("\n");
  const FIELDS = {
    標題: (v) => v.t,
    摘要: (v) => v.s,
    作品: (v) => (v.w || []).join("\n"),
    說明欄人物: (v) => (v.p || []).join("\n"),
    說明欄工具: (v) => (v.to || []).join("\n"),
    說明欄技法: (v) => (v.te || []).join("\n"),
    單元: (v) => v.se || "",
    ...Object.fromEntries(
      KINDS.map((k) => [k.route, (v) => (v[k.key] || []).map((s) => entityText(nameOf(k, s))).join("\n")])
    ),
  };
  const index = db.videos.map((v) => ({
    id: v.i,
    fields: Object.fromEntries(Object.entries(FIELDS).map(([f, get]) => [f, get(v).toLowerCase()])),
  }));
  const words = (q) => q.toLowerCase().split(/\s+/).filter(Boolean);
  const search = (q) =>
    index.filter((v) => words(q).every((w) => Object.values(v.fields).some((t) => t.includes(w)))).map((v) => v.id);

  const totals = async (page) => {
    const m = (await main(page).innerText()).match(/([\d,]+)\s*部長片\D*([\d,]+)\s*支\s*Shorts/);
    return m ? `長片 ${m[1].replace(",", "")}、Shorts ${m[2].replace(",", "")}` : "(沒有顯示筆數)";
  };
  async function expectResults(page, q) {
    const want = search(q);
    const shorts = want.filter(isShort).length;
    const check = async () => {
      const got = await linkedIds(page);
      // 只有結果很多時才允許截短
      const list = want.length <= 20 ? checkList(got, want) : got.filter((id) => !want.includes(id)).join();
      return `${await totals(page)}${list && `；清單錯誤：${list}`}`;
    };
    await expect.poll(check, { message: `搜尋「${q}」` }).toBe(`長片 ${want.length - shorts}、Shorts ${shorts}`);
  }
  const goSearch = (page, q) => page.goto(`#/search?q=${encodeURIComponent(q)}`);

  for (const k of KINDS)
    test(`${k.route}：用每個名稱與暱稱都找得到影片與項目連結`, async ({ page }) => {
      for (const e of k.items)
        for (const q of [e.name, ...(e.aka || [])]) {
          await goSearch(page, q);
          await expectResults(page, q);
          if (e.ids.length)
            await expect.soft(main(page).locator(`a[href="#/${k.route}/${e.slug}"]:visible`).first(), `「${q}」的連結`).toBeVisible();
        }
    });

  test("每個欄位都納入搜尋", async ({ page }) => {
    for (const f of Object.keys(FIELDS)) {
      // 找一個只出現在該欄位的詞，漏搜該欄位時筆數就會不對
      const probe = index
        .flatMap((v) => words(v.fields[f]).map((w) => ({ v, w })))
        .find(({ v, w }) => w.length > 1 && !Object.entries(v.fields).some(([g, t]) => g !== f && t.includes(w)));
      if (!probe) continue;
      await test.step(`${f}：${probe.w}`, async () => {
        await goSearch(page, probe.w);
        await expectResults(page, probe.w);
      });
    }
  });

  test("多個詞必須全部符合，且不分大小寫", async ({ page }) => {
    // 兩個詞分屬工具與人物，任一詞單獨搜尋的結果都比較多
    const pair = db.people
      .flatMap((p) => db.tools.map((t) => [p.name, t.name]))
      .find(([p, t]) => {
        const n = search(`${p} ${t}`).length;
        return n > 0 && n < search(p).length && n < search(t).length;
      });
    const latin = db.videos.map((v) => v.t.match(/[A-Za-z]{4,}/)?.[0]).find((w) => w && w !== w.toLowerCase());
    for (const q of [pair.join(" "), [...pair].reverse().join("  "), latin.toLowerCase(), latin.toUpperCase()]) {
      await goSearch(page, q);
      await expectResults(page, q);
    }
  });

  async function headerSearch(page, q) {
    const box = page.getByRole("banner").getByRole("searchbox");
    if (!(await box.isVisible())) await page.getByRole("banner").getByRole("button", { name: "搜尋" }).click();
    await box.fill(q);
    await box.press("Enter");
    await expect.poll(() => hash(page)).toBe(`#/search?q=${q}`);
  }
  const headerQuery = [...db.people].sort(bySize)[1].name;

  test("頁首搜尋框按 Enter 後開啟結果", async ({ page }) => {
    await page.goto("#/works");
    await expect(h1(page)).toBeVisible();
    await headerSearch(page, headerQuery);
    await expectResults(page, headerQuery);
  });

  test("資料還沒載入完就用頁首搜尋，載入後仍顯示結果", async ({ page }) => {
    let release;
    const held = new Promise((r) => (release = r));
    await page.route("**/db.json", async (route) => {
      await held;
      await route.continue();
    });
    await page.goto("#/works");
    await headerSearch(page, headerQuery);
    release();
    await expectResults(page, headerQuery);
  });

  test("在搜尋頁輸入即時更新結果與網址；沒有符合時有提示", async ({ page }) => {
    await page.goto("#/search");
    const box = main(page).getByRole("searchbox");
    const q = [...db.techniques].sort(bySize)[0].name;
    await box.pressSequentially(q);
    await expect.poll(() => new URLSearchParams(new URL(page.url()).hash.split("?")[1]).get("q")).toBe(q);
    await expectResults(page, q);
    await expect(box).toHaveValue(q);

    await box.fill("zz沒有這種影片zz");
    await expect(main(page)).toContainText("找不到符合的影片");
    await expect.poll(() => linkedIds(page)).toEqual([]);
  });

  test("搜尋文字原樣顯示，不會當成 HTML", async ({ page }) => {
    const q = `"><img src=x onerror="window.injected=1"> & 100%`;
    const check = async () => {
      await expect(main(page)).toContainText(q);
      await expect(page.locator('img[src="x"]')).toHaveCount(0);
      expect(await page.evaluate(() => window.injected)).toBeUndefined();
    };
    await goSearch(page, q);
    await check();
    await expect(main(page).getByRole("searchbox")).toHaveValue(q);
    await page.goto("#/search");
    await main(page).getByRole("searchbox").fill(q);
    await check();
  });
});

test.describe("影片視窗", () => {
  const rich = db.videos.filter((v) => KINDS.every((k) => v[k.key]?.length));
  const squash = (s) => s.replace(/\s+/g, " ").trim();

  test("顯示標題、摘要、相關連結、YouTube 連結與相似影片", async ({ page }) => {
    // 欄位齊全的長片與 Short 各一，加上欄位最少的，再平均抽樣
    const fewest = [...db.videos].sort((a, b) => Object.keys(a).length - Object.keys(b).length)[0];
    const step = Math.ceil(db.videos.length / 40);
    const sample = new Set([rich.find((v) => !v.sh), rich.find((v) => v.sh), fewest, ...db.videos.filter((_, i) => i % step === 0)]);
    sample.delete(undefined);
    for (const v of sample) {
      await page.goto(`#/video/${v.i}`);
      const box = dialog(page);
      await expect(box.locator(`a[href*="youtu"][href*="${v.i}"]`).first(), v.i).toBeVisible();
      // 大標題可以只取一部分，但視窗內要看得到完整標題（只允許省略開頭的單元標籤）
      const title = squash(await box.getByRole("heading").first().innerText());
      expect(title.length, v.i).toBeGreaterThan(0);
      expect(squash(v.t), v.i).toContain(title);
      if (!squash(v.t).endsWith(title)) await expect(box, v.i).toContainText(squash(v.t));
      await expect(box, v.i).toContainText(squash(v.s));
      await expect(box.getByRole("button", { name: "播放" })).toBeVisible();
      for (const k of KINDS)
        for (const slug of v[k.key] || [])
          await expect(box.locator(`a[href="#/${k.route}/${slug}"]`).first(), `${v.i} ${slug}`).toBeVisible();
      const similar = await box
        .locator('a[href^="#/video/"]')
        .evaluateAll((as) => as.map((a) => a.getAttribute("href").slice(8).split("?")[0]));
      expect(similar.filter((id) => id !== v.i && videos.has(id)).length, `${v.i} 相似影片`).toBeGreaterThan(0);
    }
  });

  test("標題不會從單字或引號中間切開", async ({ page }) => {
    const risky = db.videos.filter((v) => /[a-z]-[a-z]|"[^"]*-[^"]*"/.test(v.t));
    for (const v of risky) {
      await page.goto(`#/video/${v.i}`);
      await expect(dialog(page).locator(`a[href*="youtu"][href*="${v.i}"]`).first(), v.i).toBeVisible();
      const title = squash(await dialog(page).getByRole("heading").first().innerText());
      const at = squash(v.t).indexOf(title);
      expect(at, v.i).toBeGreaterThanOrEqual(0);
      const omitted = squash(v.t).slice(0, at);
      expect(/[a-z]-$/.test(omitted) && /^[a-z]/.test(title), `${v.i} 從單字中間切開：${title}`).toBe(false);
      expect(omitted.split('"').length % 2, `${v.i} 從引號中間切開：${title}`).toBe(1);
    }
  });

  test("按播放後在視窗內載入該影片的 YouTube 播放器", async ({ page }) => {
    const id = db.meta.top_long[0];
    await page.goto(`#/video/${id}`);
    await expect(dialog(page).locator("iframe")).toHaveCount(0);
    await dialog(page).getByRole("button", { name: "播放" }).click();
    await expect(dialog(page).locator("iframe")).toHaveAttribute("src", new RegExp(`^https://www\\.youtube(-nocookie)?\\.com/embed/${id}`));
  });

  const CLOSE = {
    關閉按鈕: (page) => dialog(page).getByRole("button", { name: "關閉" }).click(),
    "Esc 鍵": (page) => page.keyboard.press("Escape"),
    // 視窗會蓋住背景中央，所以點左側邊緣
    點擊背景: (page) => page.mouse.click(5, page.viewportSize().height / 2),
  };
  for (const [how, close] of Object.entries(CLOSE)) {
    test(`${how}：關閉後回到原頁並保留排序與篩選`, async ({ page }) => {
      const e = mostShorts(db.techniques);
      const long = e.ids.filter((id) => !isShort(id));
      await page.goto(`#/technique/${e.slug}`);
      await button(page, "最早").click();
      await button(page, "長片").click();
      await expectList(page, long, "最早");
      await main(page).locator(`a[href="#/video/${(await listedIds(page))[0]}"]`).last().click();
      await expect(dialog(page)).toBeVisible();
      await expect(page).toHaveURL(/#\/video\//);
      await close(page);
      await expect(dialog(page)).toBeHidden();
      await expect(page).toHaveURL(new RegExp(`#/technique/${e.slug}$`));
      await expect(h1(page)).toHaveText(e.name);
      await expectList(page, long, "最早", "關閉後的清單");
    });

    test(`${how}：直接開啟影片網址，關閉後在首頁`, async ({ page }) => {
      await page.goto(`#/video/${db.meta.latest[0]}`);
      await expect(dialog(page)).toBeVisible();
      await close(page);
      await expect(dialog(page)).toBeHidden();
      await expect(page).toHaveURL(/\/site\/(#\/?)?$/);
      await expect(main(page).locator('a[href^="#/video/"]:visible').first()).toBeVisible();
    });
  }

  test("從相似影片再開一部後按 Esc，視窗關閉並回到原頁", async ({ page }) => {
    const e = mostShorts(db.techniques);
    await page.goto(`#/technique/${e.slug}`);
    await main(page).locator('a[href^="#/video/"]:visible').first().click();
    const similar = dialog(page).locator('a[href^="#/video/"]').first();
    const href = await similar.getAttribute("href");
    await similar.click();
    await expect.poll(() => hash(page)).toBe(href);
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`#/technique/${e.slug}$`));
  });

  test("不存在的影片編號顯示找不到影片", async ({ page }) => {
    for (const id of ["no-such-id", "constructor"]) {
      await openDirect(page, `#/video/${id}`);
      await expect.soft(page.getByText("找不到影片"), id).toBeVisible();
    }
  });
});

test.describe("手機寬度 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("各頁不會左右捲動，選單可用", async ({ page }) => {
    const noSideways = (note) =>
      expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth), { message: note }).toBeLessThanOrEqual(390);
    await page.goto("#/");
    await expect(h1(page).filter({ visible: true }).first()).toHaveText(/\S/);
    for (const p of [...TOP_PAGES.slice(1), ""]) {
      await page.getByRole("navigation").locator(`a[href="#/${p}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#/${p}$`));
      await expect(h1(page).filter({ visible: true }).first()).toHaveText(/\S/);
      await noSideways(`#/${p}`);
    }
    for (const k of KINDS) {
      const e = [...k.items].sort(bySize)[0];
      await page.goto(`#/${k.route}/${e.slug}`);
      await expect(h1(page)).toHaveText(e.name);
      await noSideways(e.name);
    }
    await page.goto(`#/search?q=${encodeURIComponent(db.people[0].name)}`);
    await expect(main(page).locator('a[href^="#/video/"]').first()).toBeVisible();
    await noSideways("搜尋");
    await page.goto(`#/video/${db.meta.latest[0]}`);
    await expect(dialog(page)).toBeVisible();
    await noSideways("影片視窗");
    // 視窗自己會捲動，內容過寬不會反映在整頁寬度上
    expect(await dialog(page).evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  });
});
