// 資料檢查：只讀 db.json 與圖片檔，不開瀏覽器。每項收集全部問題再一次列出。
const { test, expect } = require("@playwright/test");
const fs = require("fs");
const path = require("path");
const db = require("../site/data/db.json");

const SITE = path.join(__dirname, "../site");
const LISTS = ["categories", "techniques", "tools", "people"];
const RANKINGS = { cats: "categories", techs: "techniques", tools: "tools", people: "people", partners: "people" };
const VIDEO_SLUGS = { c: "categories", q: "techniques", x: "tools", m: "people" };
const videos = new Map(db.videos.map((v) => [v.i, v]));
const slugs = Object.fromEntries(LISTS.map((l) => [l, new Set(db[l].map((e) => e.slug))]));
const entities = LISTS.flatMap((l) => db[l].map((e) => ({ list: l, at: `${l}/${e.slug}`, e })));

test("影片：編號不重複，標題、日期、觀看數齊全", () => {
  expect(db.videos.length).toBeGreaterThan(0);
  expect(videos.size).toBe(db.videos.length);
  const bad = db.videos.filter(
    (v) => !v.i || !v.t?.trim() || !/^約?\d{4}(-\d\d(-\d\d)?)?$/.test(v.d) || !Number.isFinite(v.v)
  );
  expect(bad.map((v) => v.i)).toEqual([]);
});

test("meta.counts 與影片清單相符", () => {
  const shorts = db.videos.filter((v) => v.sh).length;
  expect(db.meta.counts).toMatchObject({
    videos: db.videos.length,
    long: db.videos.length - shorts,
    shorts,
  });
});

test("所有影片編號都指向存在的影片", () => {
  const refs = [
    ...["latest", "top_long", "top_shorts"].flatMap((k) => db.meta[k].map((id) => [`meta.${k}`, id])),
    ...[...db.guests, ...db.series].flatMap((g) => (g.ids || []).map((id) => [g.name, id])),
    ...entities.flatMap(({ at, e }) => [
      ...e.ids.map((id) => [`${at}.ids`, id]),
      ...(e.top || []).map((id) => [`${at}.top`, id]),
      ...(e.quotes || []).map((q) => [`${at}.quotes`, q.id]),
      ...(e.work_src ? [[`${at}.work_src`, e.work_src]] : []),
    ]),
  ];
  expect(refs.filter(([, id]) => !videos.has(id))).toEqual([]);
});

test("分類、技法、工具、人物：slug 不重複且參照都存在", () => {
  for (const l of LISTS) expect(slugs[l].size, l).toBe(db[l].length);
  const refs = [
    ...db.videos.flatMap((v) =>
      Object.entries(VIDEO_SLUGS).flatMap(([k, l]) => (v[k] || []).map((s) => [`${v.i}.${k}`, l, s]))
    ),
    ...entities.flatMap(({ at, e }) =>
      Object.entries(RANKINGS).flatMap(([k, l]) => (e[k] || []).map(([s]) => [`${at}.${k}`, l, s]))
    ),
  ];
  expect(refs.filter(([, l, s]) => !slugs[l].has(s))).toEqual([]);
});

test("各項目的 ids、top、stats 與影片標記一致", () => {
  const problems = [];
  for (const { list, at, e } of entities) {
    const ids = new Set(e.ids);
    if (ids.size !== e.ids.length) problems.push(`${at}: ids 重複`);
    if ((e.top || []).some((id) => !ids.has(id))) problems.push(`${at}: top 不在 ids 內`);
    const shorts = e.ids.filter((id) => videos.get(id)?.sh).length;
    const want = { count: e.ids.length, long: e.ids.length - shorts, shorts };
    for (const k in want) if (e.stats[k] !== want[k]) problems.push(`${at}: stats.${k}=${e.stats[k]}，應為 ${want[k]}`);
    const key = Object.keys(VIDEO_SLUGS).find((k) => VIDEO_SLUGS[k] === list);
    const tagged = db.videos.filter((v) => v[key]?.includes(e.slug)).map((v) => v.i);
    if (tagged.length !== ids.size || tagged.some((id) => !ids.has(id))) problems.push(`${at}: ids 與影片的 ${key} 不一致`);
  }
  expect(problems).toEqual([]);
});

test("資料引用的圖片都存在，大小寫也相同", () => {
  // Windows 的 existsSync 不分大小寫，所以逐層比對實際檔名
  const exists = (rel) => {
    let dir = SITE;
    return rel.split("/").every((part) => {
      const ok = fs.existsSync(dir) && fs.readdirSync(dir).includes(part);
      dir = path.join(dir, part);
      return ok;
    });
  };
  const images = new Set();
  JSON.stringify(db, (_, v) => {
    if (typeof v === "string" && v.startsWith("assets/")) images.add(v);
    return v;
  });
  for (const { e } of entities) for (const k of ["img", "work_img"]) if (e[k] && !/^https?:/.test(e[k])) images.add(e[k]);
  expect(images.size).toBeGreaterThan(0);
  expect([...images].filter((p) => !exists(p))).toEqual([]);
});
