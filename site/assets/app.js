/* MAD ARCHIVE — 單頁應用（hash 路由，可直接部署 GitHub Pages） */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const app = $("#app");
  const S = { db: null, byId: {}, cat: {}, tech: {}, tool: {}, ppl: {}, base: null, baseHash: "#/", portrait: {}, cover: {} };

  /* ---------------- utils ---------------- */
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmtNum = (n) => (n || 0).toLocaleString("en-US");
  const fmtViews = (n) => {
    n = n || 0;
    if (n >= 1e8) return (n / 1e8).toFixed(n >= 1e9 ? 0 : 1).replace(/\.0$/, "") + " 億";
    if (n >= 1e4) return (n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, "") + " 萬";
    return fmtNum(n);
  };
  const fmtDur = (d) => {
    if (!d) return "";
    const h = +(d.match(/(\d+)h/) || [0, 0])[1], m = +(d.match(/(\d+)m/) || [0, 0])[1], s = +(d.match(/(\d+)s/) || [0, 0])[1];
    if (!h && !m && !s) return "";
    const p = (x) => String(x).padStart(2, "0");
    return h ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
  };
  const durMin = (d) => { const f = fmtDur(d); if (!f) return ""; const a = f.split(":").map(Number); return a.length === 3 ? `${a[0]} 小時 ${a[1]} 分` : `${a[0]} 分鐘`; };
  const year = (v) => ((v.d || "").match(/\d{4}/) || [""])[0];
  const thumb = (id, q = "hqdefault") => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
  const ytUrl = (v) => (v.sh ? `https://www.youtube.com/shorts/${v.i}` : `https://www.youtube.com/watch?v=${v.i}`);
  const tc = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const img = (id, q = "hqdefault", alt = "", cls = "") =>
    `<img ${cls ? `class="${cls}"` : ""} src="${thumb(id, q)}" ${q !== "hqdefault" ? `data-fb="${thumb(id)}"` : ""} alt="${esc(alt)}" loading="lazy" decoding="async">`;
  function splitTitle(t) {
    t = (t || "").replace(/^\s*[(\[（【]\s*english subtitles[^)\]）】]*[)\]）】]\s*/i, "").replace(/^\[必看\]/, "").trim();
    let kick = "", main = t;
    const m = t.match(/^(MAD[^-－–—!！]{0,14}?|[^-－–—\s]{2,9})\s*[-－–—]\s*(.+)$/);
    if (m && !/^[A-Z]{2,}$/.test(m[1])) { kick = m[1].trim(); main = m[2].trim(); }
    const cut = main.replace(/\s*(\||｜|#).*$/, "");
    if (cut.length >= 8) main = cut;
    return { kick, main };
  }
  const ids2v = (ids) => (ids || []).map((i) => S.byId[i]).filter(Boolean);
  const sortV = (vs, mode) => {
    const a = vs.slice();
    if (mode === "views") a.sort((x, y) => y.v - x.v);
    else if (mode === "old") a.sort((x, y) => (x.d || "").replace("約", "").localeCompare((y.d || "").replace("約", "")));
    else a.sort((x, y) => (y.d || "").replace("約", "").localeCompare((x.d || "").replace("約", "")));
    return a;
  };
  const hot = (v) => v.v >= 100000;
  const tryStore = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };

  /* ---------------- components ---------------- */
  function card(v) {
    if (v.sh) return scard(v);
    const { kick, main } = splitTitle(v.t);
    const tags = [...(v.q || []).slice(0, 3).map((s) => S.tech[s]?.name), ...(v.m || []).slice(0, 2).map((s) => S.ppl[s]?.name)].filter(Boolean);
    return `<a class="card" href="#/video/${v.i}" data-vid="${v.i}">
      <div class="thumb">${img(v.i, "hqdefault", main)}${kick ? `<span class="kick">${esc(kick)}</span>` : ""}${v.du ? `<span class="dur">${fmtDur(v.du)}</span>` : ""}${v.a ? `<span class="tag-auto">自動解析</span>` : ""}</div>
      <div class="info"><h4>${esc(main)}</h4><div class="sub">${esc(year(v))}${v.v ? " · " + fmtViews(v.v) + "次觀看" : ""}</div>
        <div class="more">${v.s ? `<p>${esc(v.s)}</p>` : ""}${tags.length ? `<div class="mini">${tags.map((t) => `<span>${esc(t)}</span>`).join("")}</div>` : ""}</div></div></a>`;
  }
  function scard(v) {
    return `<a class="scard" href="#/video/${v.i}"><img src="${thumb(v.i, "oardefault")}" data-fb="${thumb(v.i)}" alt="" loading="lazy"><span class="s-ico">S</span>
      <div class="cap"><h4>${esc(v.t.replace(/#\S+/g, "").trim() || v.t)}</h4><span>${fmtViews(v.v)}次觀看${v.k ? " · " + esc(v.k) : ""}</span></div></a>`;
  }
  function top10(v, n) {
    return `<a class="top10" href="#/video/${v.i}"><span class="num">${n}</span><span class="poster">${img(v.i, "hqdefault")}<span>${esc(splitTitle(v.t).main)}</span></span></a>`;
  }
  function row(title, en, items, link, kind = "card") {
    if (!items.length) return "";
    const inner = kind === "top10" ? items.map((v, i) => top10(v, i + 1)).join("") : items.map(kind === "short" ? scard : card).join("");
    return `<section class="row"><div class="row-head"><h3>${esc(title)}</h3>${en ? `<span class="en">${esc(en)}</span>` : ""}${link ? `<a href="${link}">瀏覽全部 ›</a>` : ""}</div>
      <button class="arrow l" aria-label="向左">‹</button><div class="track">${inner}</div><button class="arrow r" aria-label="向右">›</button></section>`;
  }
  function bars(pairs, map, base, max) {
    if (!pairs || !pairs.length) return `<p class="empty" style="padding:0">—</p>`;
    max = max || Math.max(...pairs.map((p) => p[1]));
    return `<div class="bars">${pairs.map(([slug, n]) => {
      const e = map[slug]; if (!e) return "";
      return `<div class="bar"><a class="lbl" href="#/${base}/${slug}" title="${esc(e.name)}">${esc(e.name)}</a><div class="trk"><div class="fil" style="--w:${Math.max(4, (100 * n) / max)}%"></div></div><span class="val">${n}</span></div>`;
    }).join("")}</div>`;
  }
  const chipLinks = (pairs, map, base) => (pairs || []).filter(([s]) => map[s]).map(([s, n]) => `<a class="chip" href="#/${base}/${s}">${esc(map[s].name)}<small>${n}</small></a>`).join("");
  /* 角色紋章：以向量圖呈現人物（不使用真人照片）；若網站擁有者自行放入 p.img 則改用該圖 */
  const ICONS = {
    crown: "M3 18h18M4 18 3 8l5 4 4-7 4 7 5-4-1 10M7 21h10",
    airbrush: "M2 19 13 8l3 3L5 22H2zM13 8l3-3 3 3-3 3M15 3h4v3M9 15l2 2M20 12l2 2",
    chisel: "M4 20l8-8M12 12l6-9 3 3-9 6M3 21l2-2M14 14l2 2",
    snake: "M3 17c3 0 3-5 6-5s3 5 6 5 3-5 6-5M18 8a2 2 0 1 0 4 0 2 2 0 0 0-4 0M21 9l1 2",
    scribe: "M3 21l6-6M9 15l9-9 2 2-9 9zM3 5h7M3 9h4M14 19h7M17 15h4",
    brush: "M18 2l4 4-9 9-4-4zM9 11l-3 3c-1 1-1 4-4 5 3 2 7 1 8-2l2-3",
    camera: "M3 7h4l2-3h6l2 3h4v12H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
    box: "M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10M7.5 5l9 4",
    dumbbell: "M2 12h20M5 8v8M8 6v12M16 6v12M19 8v8",
    shield: "M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM12 7l-2 4 3 2-2 4",
    drop: "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11zM10 14h.01M14 16h.01M12 11h.01",
    nib: "M12 2l6 9-6 11-6-11zM12 2v8M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
    sparkle: "M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3zM19 3v4M17 5h4",
    car: "M3 15l2-5h14l2 5v3H3zM7 10l2-4h6l2 4M7 18v.01M17 18v.01",
    moto: "M5 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM5 17l5-6h5l4 6M10 11 9 8H6M15 11l2-3h3",
    snow: "M12 2v20M3 7l18 10M3 17 21 7M9 3l3 3 3-3M9 21l3-3 3 3",
    helmet: "M4 14a8 8 0 0 1 16 0M2 14h20M12 6V2M8 7 5 3M16 7l3-4M6 14v4h12v-4",
    figure: "M12 3a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 21l1-8h6l1 8M9 13l-3-3M15 13l3-3",
  };
  let embN = 0;
  function emblem(p, mini) {
    const id = "e" + (embN++), c = p.color || "#e50914", d = ICONS[p.icon] || ICONS.figure;
    if (mini) return `<svg class="emb-mini" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#111" stroke="${c}" stroke-width="1.5"/><g transform="translate(8 8)"><path d="${d}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
    const hex = (r) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return `${200 + r * Math.cos(a)},${235 + r * Math.sin(a)}`; }).join(" ");
    return `<svg class="emb" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(p.name)} 角色紋章">
      <defs><radialGradient id="${id}g" cx="50%" cy="46%" r="60%"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset=".55" stop-color="${c}" stop-opacity=".12"/><stop offset="1" stop-color="#050505" stop-opacity="0"/></radialGradient>
      <filter id="${id}f" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <pattern id="${id}p" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0v14" stroke="#fff" stroke-opacity=".05" stroke-width="2"/></pattern></defs>
      <rect width="400" height="500" fill="#080808"/><rect width="400" height="500" fill="url(#${id}p)"/><rect width="400" height="500" fill="url(#${id}g)"/>
      <text x="200" y="330" text-anchor="middle" font-family="Noto Sans TC,sans-serif" font-weight="900" font-size="330" fill="none" stroke="${c}" stroke-opacity=".38" stroke-width="2">${esc(p.glyph || p.name.slice(-1))}</text>
      <g class="emb-ring"><circle cx="200" cy="235" r="150" fill="none" stroke="#fff" stroke-opacity=".22" stroke-width="1.5" stroke-dasharray="2 10"/><circle cx="200" cy="235" r="172" fill="none" stroke="${c}" stroke-opacity=".5" stroke-width="1" stroke-dasharray="60 18 4 18"/></g>
      <polygon points="${hex(118)}" fill="rgba(0,0,0,.55)" stroke="${c}" stroke-width="3"/><polygon points="${hex(104)}" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1"/>
      <g transform="translate(128 163) scale(6)" filter="url(#${id}f)"><path d="${d}" fill="none" stroke="#fff" stroke-width=".9" stroke-linecap="round" stroke-linejoin="round"/></g>
      <text class="et" x="200" y="440" text-anchor="middle" font-family="Bebas Neue,Barlow Condensed,sans-serif" font-size="28" letter-spacing="5" fill="#fff" fill-opacity=".85"${p.en.length > 15 ? ' textLength="300" lengthAdjust="spacingAndGlyphs"' : ""}>${esc(p.en)}</text>
      <text class="et" x="200" y="468" text-anchor="middle" font-family="Barlow Condensed,sans-serif" font-size="13" letter-spacing="5" fill="${c}">${esc(p.role)}</text></svg>`;
  }
  // 人物主視覺：使用者自備照片 → 影片作品截圖（附角色紋章徽記）→ 角色紋章
  const portraitHTML = (p) => (p.work_img ? `<img class="wimg" src="${esc(p.work_img)}" alt="${esc(p.name)}的作品" loading="lazy" style="object-position:${p.work_pos ?? 50}% 50%"><span class="wbadge">${emblem(p, true)}</span>`
    : p.img ? `<img src="${esc(p.img)}" alt="${esc(p.name)}" loading="lazy">`
    : emblem(p));
  const miniFace = (q) => (q.img ? `<img src="${esc(q.img)}" alt="">` : emblem(q, true));

  /* ---------------- data ---------------- */
  async function load() {
    const res = await fetch("data/db.json", { cache: "no-cache" });
    const db = await res.json();
    S.db = db;
    db.videos.forEach((v) => (S.byId[v.i] = v));
    db.categories.forEach((c) => (S.cat[c.slug] = c));
    db.techniques.forEach((c) => (S.tech[c.slug] = c));
    db.tools.forEach((c) => (S.tool[c.slug] = c));
    db.people.forEach((c) => (S.ppl[c.slug] = c));
    // 每個人物、工具挑一張不重複的代表縮圖（以長片為主）
    const used = new Set();
    const pick = (list) => { const l = ids2v(list).filter((v) => !v.sh); const v = l.find((v) => !used.has(v.i)) || l[0] || ids2v(list)[0]; if (v) used.add(v.i); return v && v.i; };
    db.people.forEach((p) => (S.portrait[p.slug] = pick(p.top)));
    used.clear();
    [...db.tools.filter((t) => t.flagship), ...db.tools.filter((t) => !t.flagship)].forEach((t) => (S.cover["tool:" + t.slug] = pick(t.top)));
    used.clear();
    [...db.categories, ...db.techniques].forEach((c) => (S.cover[c.slug] = pick(c.top)));
    const m = db.meta;
    $("#footMeta").textContent = `收錄 ${m.counts.videos} 部影片（長片 ${m.counts.long}・Shorts ${m.counts.shorts}）｜影片資料：${m.built}（每週五 00:00 自動更新）｜觀看數更新：${m.stats_at || m.built}`;
  }

  /* ---------------- pages ---------------- */
  function pageHome() {
    const db = S.db, m = db.meta;
    const longs = db.videos.filter((v) => !v.sh);
    const feat = [longs[0], ...ids2v(m.top_long)].filter((v, i, a) => v && v.s && a.findIndex((x) => x.i === v.i) === i).slice(0, 5);
    const slides = feat.map((v, i) => {
      const { kick, main } = splitTitle(v.t);
      return `<div class="bb-slide${i === 0 ? " on" : ""}" data-i="${i}">${img(v.i, "maxresdefault", main)}
        <div class="bb-info"><div class="bb-kicker"><b>M</b>${esc(i === 0 ? "最新上架" : "人氣 TOP " + (m.top_long.indexOf(v.i) + 1))}${kick ? "・" + esc(kick) : ""}</div>
        <h1 class="bb-title">${esc(main)}</h1>
        <div class="bb-meta">${hot(v) ? `<span class="hot">熱門影片</span>` : ""}<span>${esc(year(v))}</span>${v.du ? `<span>${durMin(v.du)}</span>` : ""}${v.se && v.se !== "其他單元" ? `<span class="box">${esc(v.se)}</span>` : ""}<span>${fmtViews(v.v)}次觀看</span></div>
        <p class="bb-desc">${esc(v.s)}</p>
        <div class="bb-actions"><a class="btn btn-play" href="#/video/${v.i}?play=1"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 4v16l14-8z"/></svg>播放</a><a class="btn btn-ghost" href="#/video/${v.i}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 11v6M12 7.5v.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>詳細資訊</a></div></div></div>`;
    }).join("");
    const pRow = (slug, title) => { const p = S.ppl[slug]; return p ? row(title || p.name + "的作品", p.en, ids2v(p.top).filter((v) => !v.sh).concat(ids2v(p.ids).filter((v) => !v.sh && !p.top.includes(v.i))).slice(0, 18), `#/person/${slug}`) : ""; };
    const tRow = (slug, title) => { const t = S.tech[slug]; return t ? row(title || t.name, t.en, sortV(ids2v(t.ids).filter((v) => !v.sh), "new").slice(0, 18), `#/technique/${slug}`) : ""; };
    const cRow = (slug, title) => { const c = S.cat[slug]; return c ? row(title || c.name, c.en, sortV(ids2v(c.ids).filter((v) => !v.sh), "views").slice(0, 18), `#/category/${slug}`) : ""; };
    const seRow = (name, title, en) => { const s = db.series.find((x) => x.name === name); return s ? row(title, en, ids2v(s.ids).slice(0, 18), `#/search?q=${encodeURIComponent(name.replace(/（.*/, ""))}`) : ""; };
    const c = m.counts;
    return `<div class="billboard">${slides}<div class="bb-dots">${feat.map((_, i) => `<button class="${i ? "" : "on"}" data-go="${i}" aria-label="第 ${i + 1} 部"></button>`).join("")}</div></div>
      <div class="rows">
        ${row("最新上架", "NEW RELEASES", ids2v(m.latest), "#/search?q=")}
        ${row("頻道人氣 TOP 10", "TOP 10 VIDEOS", ids2v(m.top_long), "", "top10")}
        ${pRow("azhi", "噴神阿智的代表作")}
        ${row("Shorts 熱門短片", "TRENDING SHORTS", ids2v(m.top_shorts), "#/shorts", "short")}
        ${tRow("scribing", "刻線：MAD 的看家本領")}
        ${cRow("mgsd")}
        <section class="section reveal"><div class="band-wrap"><div class="band-art"><img src="assets/img/mad-banner.jpg" alt="" loading="lazy"></div><div class="band">
          <div><b data-count="${c.videos}">0</b><span>部影片全解析</span></div>
          <div><b><span data-count="${Math.round(c.views / 1e4)}">0</span><em>萬</em></b><span>累積觀看</span></div>
          <div><b data-count="${c.tools}">0</b><span>種工具／器材</span></div>
          <div><b data-count="${c.people}">0</b><span>位登場人物</span></div></div></div></section>
        ${tRow("speed-build", "極限模型王：限時挑戰")}
        ${pRow("xiaojiang", "發包王親自下場")}
        ${cRow("pg")}
        ${tRow("weathering", "舊化・戰損：讓作品有故事")}
        ${cRow("warhammer")}
        ${seRow("MAD瘋狂模型師（人物專訪／作品）", "瘋狂模型師：大師專訪", "MAD MODELERS")}
        ${tRow("shading", "光影漸層噴塗")}
        ${cRow("super-robot")}
        ${cRow("tools-product", "工具開發與新品")}
        ${tRow("brush", "筆塗：不用噴筆也能神")}
        ${cRow("figure")}
        ${cRow("vehicle")}
        ${tRow("straight-build", "新手入門・素組")}
      </div>`;
  }
  function afterHome() {
    const slides = $$(".bb-slide"), dots = $$(".bb-dots button");
    let cur = 0;
    const go = (i) => { slides[cur]?.classList.remove("on"); dots[cur]?.classList.remove("on"); cur = (i + slides.length) % slides.length; slides[cur]?.classList.add("on"); dots[cur]?.classList.add("on"); };
    dots.forEach((d) => d.addEventListener("click", () => { go(+d.dataset.go); restart(); }));
    let timer; const restart = () => { clearInterval(timer); timer = setInterval(() => document.hidden || go(cur + 1), 8000); };
    restart();
    S.cleanup = () => clearInterval(timer);
  }

  function entityGridPage(kind, e, extra) {
    // kind: category | technique
    const all = ids2v(e.ids);
    const cover = S.cover[e.slug] || e.top[0];
    const st = e.stats;
    return `<div class="ehero"><div class="bg">${cover ? img(cover, "maxresdefault") : ""}</div><div class="big-en">${esc(e.en)}</div>
      <div><div class="kicker">${esc(kind === "category" ? "作品種類 ・ " + e.group : "技法 ・ " + e.group)}</div><h1>${esc(e.name)}</h1><p class="desc">${esc(e.desc)}</p>
      <div class="stats"><div><b data-count="${st.long}">0</b><span>長片</span></div><div><b data-count="${st.shorts}">0</b><span>SHORTS</span></div><div><b>${fmtViews(st.views)}</b><span>總觀看</span></div><div><b>${esc(st.first.slice(0, 4))}–${esc(st.last.slice(0, 4))}</b><span>登場期間</span></div></div></div></div>
      <section class="section"><div class="side-grid reveal">${extra}</div>
      <div class="toolbar"><div class="seg" data-sort><button data-v="new" class="on">最新</button><button data-v="views">最熱門</button><button data-v="old">最早</button></div>
      <div class="seg" data-kind><button data-v="all" class="on">全部 ${all.length}</button><button data-v="long">長片 ${st.long}</button><button data-v="short">Shorts ${st.shorts}</button></div></div>
      <div class="grid" id="vgrid"></div><div id="sgrid"></div></section>`;
  }
  function wireGrid(vs) {
    let sort = "new", kind = "all";
    const draw = () => {
      const l = sortV(vs.filter((v) => kind === "all" || (kind === "short" ? v.sh : !v.sh)), sort);
      const g = $("#vgrid"), sg = $("#sgrid"); if (!g) return;
      const longs = l.filter((v) => !v.sh), shorts = l.filter((v) => v.sh);
      g.innerHTML = longs.map(card).join("");
      if (sg) sg.innerHTML = shorts.length ? `<div class="sec-title" style="margin-top:${longs.length ? 40 : 0}px"><h2>Shorts</h2><span class="en">${shorts.length} CLIPS</span></div><div class="sgrid">${shorts.map(scard).join("")}</div>` : "";
    };
    $$("[data-sort] button").forEach((b) => b.addEventListener("click", () => { $$("[data-sort] button").forEach((x) => x.classList.toggle("on", x === b)); sort = b.dataset.v; draw(); }));
    $$("[data-kind] button").forEach((b) => b.addEventListener("click", () => { $$("[data-kind] button").forEach((x) => x.classList.toggle("on", x === b)); kind = b.dataset.v; draw(); }));
    draw();
  }
  function pageCategory(slug) {
    const c = S.cat[slug]; if (!c) return notFound();
    const extra = `<div class="panel"><h4>常見技法</h4>${bars(c.techs, S.tech, "technique")}</div><div class="panel"><h4>常用工具</h4>${bars(c.tools.filter(([s]) => !S.tool[s]?.generic).slice(0, 6), S.tool, "tool")}</div><div class="panel"><h4>主要製作者</h4>${bars(c.people, S.ppl, "person")}</div>`;
    return { html: entityGridPage("category", c, extra), after: () => wireGrid(ids2v(c.ids)) };
  }
  function pageTechnique(slug) {
    const t = S.tech[slug]; if (!t) return notFound();
    const extra = `<div class="panel"><h4>搭配工具</h4>${bars(t.tools.filter(([s]) => !S.tool[s]?.generic).slice(0, 7), S.tool, "tool")}</div><div class="panel"><h4>拿手的人</h4>${bars(t.people, S.ppl, "person")}</div><div class="panel"><h4>常見作品種類</h4>${bars(t.cats, S.cat, "category")}</div>`;
    return { html: entityGridPage("technique", t, extra), after: () => wireGrid(ids2v(t.ids)) };
  }
  function tileGroups(list, groups, base, groupKey = "group") {
    return groups.map((g) => {
      const items = list.filter((x) => x[groupKey] === g.name && x.ids.length);
      if (!items.length) return "";
      return `<div class="group-title reveal"><h2>${esc(g.name)}</h2><span class="en">${esc(g.en || "")}</span></div><div class="tiles reveal">${items.map((x) => `<a class="tile" href="#/${base}/${x.slug}">${S.cover[x.slug] ? img(S.cover[x.slug], "hqdefault") : ""}<span class="count">${x.stats.count}<small>部</small></span><span class="en">${esc(x.en)}</span><h3>${esc(x.name)}</h3><p>${esc(x.desc)}</p></a>`).join("")}</div>`;
    }).join("");
  }
  function pageWorks() {
    const gs = []; S.db.categories.forEach((c) => { if (!gs.find((g) => g.name === c.group)) gs.push({ name: c.group, en: { "鋼彈模型": "GUNPLA BY GRADE" }[c.group] || "" }); });
    return `<div class="page"><div class="page-head"><div class="kicker">WORKS ・ CATEGORIES</div><h1>作品種類</h1><p>從 PG 到 SD 的鋼彈模型分級，到戰鎚、五星物語、超級機器人、GK 人形、民用車與軍模——依作品題材找到 MAD 做過的每一件作品。</p></div>
      <section class="section" style="padding-top:0">${tileGroups(S.db.categories, gs, "category")}</section></div>`;
  }
  function pageTechniques() {
    return `<div class="page"><div class="page-head"><div class="kicker">TECHNIQUES</div><h1>技法圖鑑</h1><p>前處理、刻線、改造、塗裝、舊化到展示——${S.db.techniques.length} 種技法，點進去就能看到所有示範影片、搭配工具與最拿手的人。</p></div>
      <section class="section" style="padding-top:0">${tileGroups(S.db.techniques, S.db.technique_groups, "technique")}</section></div>`;
  }

  /* tools */
  function modelHTML(m) { return esc(m).replace(/^([A-Za-z.]+)(-?)(\d.*)$/, (_, a, b, c) => `${a}${b}<em>${c}</em>`); }
  function prodCard(t) {
    const st = t.stats;
    return `<a class="prod${t.flagship ? " flagship" : ""}${t.img ? " has-img" : ""}" href="#/tool/${t.slug}">${t.img ? `<img class="pimg" src="${esc(t.img)}" alt="" loading="lazy">` : ""}<span class="glow"></span>${t.flagship ? `<span class="flag">FLAGSHIP</span>` : ""}
      <span class="pen">${esc(t.en)}</span><span class="model${t.model.length > 5 ? " long" : ""}">${modelHTML(t.model)}</span><span class="pname">${esc(t.name)}</span>
      <span class="pstat"><span><b>${st.count}</b>部影片</span><span><b>${fmtViews(st.views).replace(" ", "")}</b>觀看</span></span></a>`;
  }
  function pageTools() {
    const db = S.db;
    const flag = db.tools.filter((t) => t.flagship && t.ids.length).sort((a, b) => b.stats.count - a.stats.count);
    const groups = db.tool_groups.map((g) => {
      const items = db.tools.filter((t) => t.group === g.slug && t.ids.length && !t.flagship && !t.generic);
      const gen = db.tools.filter((t) => t.group === g.slug && t.ids.length && t.generic);
      if (!items.length && !gen.length) return "";
      return `<div class="group-title reveal"><h2>${esc(g.name)}</h2><span class="en">${esc(g.en)}</span></div>
        ${items.length ? `<div class="lineup reveal">${items.map(prodCard).join("")}</div>` : ""}
        ${gen.length ? `<div class="mini-list reveal">${gen.map((t) => `<a href="#/tool/${t.slug}"><span>${esc(t.name)}</span><small>${t.stats.count} 部</small></a>`).join("")}</div>` : ""}`;
    }).join("");
    return `<div class="page"><div class="page-head"><div class="kicker">TOOLS ・ GEAR</div><h1>工具軍火庫</h1><p>MAD 自家開發的噴筆、雕刻刀、斜口鉗與電動工具，以及影片裡出現過的所有器材——看它在哪些影片登場、被誰拿來做什麼。規格以 <a href="https://www.madworks.tw/" target="_blank" rel="noopener" style="text-decoration:underline">MADWORKS 官網</a> 為準，產品照取自官網與 <a href="https://store.mrjoe.com.tw/category/6881" target="_blank" rel="noopener" style="text-decoration:underline">Mr.JOE HOBBY 的 MADWORKS 專區</a>。</p></div>
      <section class="section" style="padding-top:0"><div class="group-title reveal"><h2>旗艦陣容</h2><span class="en">FLAGSHIP LINEUP</span></div><div class="lineup reveal">${flag.map(prodCard).join("")}</div>${groups}</section></div>`;
  }
  function pageTool(slug) {
    const t = S.tool[slug]; if (!t) return notFound();
    const st = t.stats;
    const vs = ids2v(t.ids);
    const groupName = (S.db.tool_groups.find((g) => g.slug === t.group) || {}).name || "";
    const specs = [["類別", groupName], ...t.specs];
    const cov = S.cover["tool:" + slug];
    const html = `<div class="pp-hero${t.img ? " with-shot" : ""}"><div class="bg">${cov ? img(cov, "maxresdefault") : ""}</div>${t.img ? `<figure class="pp-shot"><img src="${esc(t.img)}" alt="${esc(t.name)}"><figcaption>產品照：${esc(t.img_src || "MADWORKS 官網")}</figcaption></figure>` : ""}
      <div class="kicker">MADWORKS ARCHIVE ・ ${esc(groupName)}</div>
      <div class="pp-model" data-t="${esc(t.model)}">${esc(t.model)}</div>
      <div class="pen">${esc(t.en)}</div><h1>${esc(t.name)}</h1>${t.tagline ? `<div class="tagline">${esc(t.tagline)}</div>` : ""}<p class="desc">${esc(t.desc)}</p>
      <div class="actions"><a class="btn btn-red" href="#vids" data-scroll="vids">看實戰影片 ${st.count}</a>${t.url ? `<a class="btn btn-ghost" href="${esc(t.url)}" target="_blank" rel="noopener">官網產品頁 ↗</a>` : ""}${t.shop ? `<a class="btn btn-ghost" href="${esc(t.shop)}" target="_blank" rel="noopener">Mr.JOE HOBBY 商品頁 ↗</a>` : ""}</div>
      <div class="scroll-cue">SCROLL</div></div>
      <section class="pp-sec"><div class="label reveal">PERFORMANCE</div><h2 class="reveal">登場數據</h2>
        <div class="bignums reveal"><div><b><span data-count="${st.count}">0</span><small>VIDEOS</small></b><span>登場影片（長片 ${st.long}・Shorts ${st.shorts}）</span></div>
        <div><b>${esc(fmtViews(st.views).replace(" ", ""))}<small>VIEWS</small></b><span>相關影片總觀看</span></div>
        <div><b>${esc(st.first.slice(0, 4) || "—")}<small>DEBUT</small></b><span>首次登場 ${esc(st.first)}</span></div>
        <div><b>${esc(st.last.slice(0, 4) || "—")}<small>LATEST</small></b><span>最近登場 ${esc(st.last)}</span></div></div></section>
      <section class="pp-sec"><div class="label reveal">SPECIFICATIONS</div><h2 class="reveal">規格</h2>
        <dl class="specs reveal">${specs.map(([k, v]) => `<div class="spec"><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        <p class="note">規格整理自 MADWORKS 官網與影片說明欄；實際規格與售價請以官網為準。</p></section>
      <section class="pp-sec"><div class="label reveal">IN ACTION</div><h2 class="reveal">實戰用途</h2>
        <div class="side-grid reveal" style="margin:0"><div class="panel"><h4>拿來做什麼技法</h4>${bars(t.techs, S.tech, "technique")}</div><div class="panel"><h4>誰在用</h4>${bars(t.people, S.ppl, "person")}</div><div class="panel"><h4>用在哪些作品</h4>${bars(t.cats, S.cat, "category")}</div></div></section>
      <section class="pp-sec" id="vids"><div class="label reveal">VIDEOS</div><h2 class="reveal">登場影片</h2>
        <div class="toolbar"><div class="seg" data-sort><button data-v="views" class="on">最熱門</button><button data-v="new">最新</button><button data-v="old">最早</button></div><div class="seg" data-kind><button data-v="all" class="on">全部</button><button data-v="long">長片</button><button data-v="short">Shorts</button></div></div>
        <div class="grid" id="vgrid"></div><div id="sgrid"></div></section>`;
    return { html, after: () => { wireGrid(vs); $("[data-sort] button[data-v=views]").click(); } };
  }

  /* people */
  function pageRoster() {
    const ps = S.db.people;
    return `<div class="page"><div class="page-head"><div class="kicker">CHARACTERS</div><h1>登場人物</h1><p>發包王、噴神、技術擔當、刻線王……選一位角色，看他的技能分析、經典台詞、代表作品與人氣影片。</p></div>
      <section class="section" style="padding-top:0"><div class="roster">${ps.map((p, i) => `<a class="pcard reveal${i < 2 ? " lead" : ""}" href="#/person/${p.slug}" style="--pc:${p.color}">
        ${portraitHTML(p)}
        <span class="pen">${esc(p.en)}</span><span class="cnt">${p.stats.count}<small>部影片</small></span>
        <div class="pinfo"><div class="role">${esc(p.role)}</div><h3>${esc(p.name)}</h3><div class="ttl">${esc(p.title)}</div></div></a>`).join("")}</div></section>
      ${guestsHTML()}</div>`;
  }
  function guestsHTML() {
    const gs = S.db.guests || [];
    if (!gs.length) return "";
    return `<section class="section"><div class="group-title reveal"><h2>來賓名錄</h2><span class="en">GUEST DIRECTORY</span></div>
      <p class="g-intro reveal">在影片裡出現過、但登場次數較少的老師、模友與合作夥伴，共 ${gs.length} 位。點選即可看他出現的影片。</p>
      <div class="guests reveal">${gs.map((g) => { const v = S.byId[g.ids[0]]; return `<a class="guest" href="#/search?q=${encodeURIComponent(g.name.replace(/\s+/g, " ").split(" ")[0])}">
        <span class="gthumb">${v ? img(v.i) : ""}</span><span class="gtx"><b>${esc(g.name)}</b><small>${esc(g.role)}</small></span><span class="gn">${g.ids.length}<small>部</small></span></a>`; }).join("")}</div></section>`;
  }
  function radar(skills) {
    const n = skills.length, R = 130, cx = 170, cy = 165;
    const pt = (i, r) => { const a = -Math.PI / 2 + (2 * Math.PI * i) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    const rings = [0.25, 0.5, 0.75, 1].map((k) => `<polygon class="grid-l" points="${skills.map((_, i) => pt(i, R * k).join(",")).join(" ")}"/>`).join("");
    const axes = skills.map((_, i) => `<line class="axis" x1="${cx}" y1="${cy}" x2="${pt(i, R)[0]}" y2="${pt(i, R)[1]}"/>`).join("");
    const area = skills.map((s, i) => pt(i, R * Math.max(0.06, s.val / 100)).join(",")).join(" ");
    const labels = skills.map((s, i) => { const [x, y] = pt(i, R + 24); const anc = Math.abs(x - cx) < 5 ? "middle" : x > cx ? "start" : "end"; return `<text x="${x}" y="${y}" text-anchor="${anc}" dominant-baseline="middle">${esc(s.name)}</text><text class="v" x="${x}" y="${y + 15}" text-anchor="${anc}" dominant-baseline="middle">${s.val}</text>`; }).join("");
    const dots = skills.map((s, i) => { const [x, y] = pt(i, R * Math.max(0.06, s.val / 100)); return `<circle class="dot" cx="${x}" cy="${y}" r="3"/>`; }).join("");
    return `<svg viewBox="0 0 340 340" role="img" aria-label="技能分佈雷達圖">${rings}${axes}<polygon class="area" points="${area}"/>${dots}${labels}</svg>`;
  }
  function pagePerson(slug) {
    const p = S.ppl[slug]; if (!p) return notFound();
    const st = p.stats, vs = ids2v(p.ids);
    const topV = ids2v(p.top);
    const html = `<div class="ch" style="--pc:${p.color}"><div class="bigname">${esc(p.en)}</div><div class="slash"></div>
      <div class="portrait${p.work_img ? " works" : ""}">${portraitHTML(p)}${!p.work_img ? (p.img && p.img_note ? `<span class="pnote">照片：${esc(p.img_note)}</span>` : "") : p.work_note ? `<a class="pnote" href="#/video/${esc(p.work_src)}${p.work_t ? "?t=" + p.work_t : ""}">影片截圖：${esc(p.work_note)}${p.work_t ? "（" + tc(p.work_t) + "）" : ""} ›</a>` : ""}</div>
      <div class="info"><div class="ten">${esc(p.en)}</div><h1>${esc(p.name)}</h1><div class="title">${esc(p.title)}</div><div class="role">${esc(p.role)}</div>
        ${p.aka.length ? `<div class="aka chips">${p.aka.map((a) => `<span class="chip">${esc(a)}</span>`).join("")}</div>` : ""}
        ${p.tagline ? `<p class="tagline">${esc(p.tagline)}</p>` : ""}<p class="bio">${esc(p.bio)}</p>
        <div class="stats"><div><b data-count="${st.count}">0</b><span>登場影片</span></div><div><b>${fmtViews(st.views)}</b><span>總觀看</span></div><div><b>${esc(st.first.slice(0, 4))}</b><span>首次登場</span></div></div>
        <div class="bb-actions">${topV[0] ? `<a class="btn btn-play" href="#/video/${topV[0].i}?play=1"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 4v16l14-8z"/></svg>看最熱門的一集</a>` : ""}</div></div></div>
      <section class="pp-sec" style="--pc:${p.color}"><div class="label reveal">SKILL ANALYSIS</div><h2 class="reveal">技能分析</h2>
        <div class="skills-wrap reveal"><div class="radar">${radar(p.skills)}</div><div><div class="panel"><h4>最常出現的技法（影片數）</h4>${bars(p.techs, S.tech, "technique")}</div>
        <p class="note">依登場影片的技法標記統計，數值為各技法大類相對於最強項的比例。</p></div></div></section>
      ${p.quotes.length ? `<section class="pp-sec" style="--pc:${p.color}"><div class="label reveal">QUOTES</div><h2 class="reveal">經典台詞</h2><div class="quotes">${p.quotes.map((q) => { const v = S.byId[q.id]; return `<figure class="quote reveal" style="margin:0"><q>${esc(q.q)}</q><a href="#/video/${q.id}?play=1${q.t ? "&t=" + q.t : ""}"><span class="qplay">▶ ${q.t ? tc(q.t) : "播放"}</span>出自：${esc(splitTitle(v.t).main)} ›</a></figure>`; }).join("")}</div><p class="note">台詞逐字取自影片畫面上的字幕，點選可直接從那一句開始播放。</p></section>` : ""}
      ${p.works.length ? `<section class="pp-sec"><div class="label reveal">SIGNATURE WORKS</div><h2 class="reveal">代表作品</h2><div class="works reveal">${p.works.map((w) => `<a class="work" href="#/video/${w.id}">${img(w.id)}<span>${esc(w.name)}</span></a>`).join("")}</div></section>` : ""}
      <section class="pp-sec"><div class="label reveal">POPULAR</div><h2 class="reveal">人氣影片</h2><div class="grid">${topV.map(card).join("")}</div></section>
      <section class="pp-sec"><div class="label reveal">LOADOUT ・ PARTNERS</div><h2 class="reveal">常用工具與搭檔</h2>
        <div class="side-grid reveal"><div class="panel"><h4>常用工具</h4><div class="chips">${chipLinks(p.tools, S.tool, "tool")}</div></div>
        <div class="panel"><h4>最常同台</h4><div class="partners">${(p.partners || []).filter(([s]) => S.ppl[s]).map(([s, n]) => { const q = S.ppl[s]; return `<a class="partner" href="#/person/${s}">${miniFace(q)}${esc(q.name)}<small>${n}</small></a>`; }).join("")}</div></div></div></section>
      <section class="pp-sec" id="vids"><div class="label">ALL APPEARANCES</div><h2>全部登場影片</h2><div class="toolbar"><div class="seg" data-sort><button data-v="new" class="on">最新</button><button data-v="views">最熱門</button><button data-v="old">最早</button></div><div class="seg" data-kind><button data-v="all" class="on">全部 ${vs.length}</button><button data-v="long">長片 ${st.long}</button><button data-v="short">Shorts ${st.shorts}</button></div></div><div class="grid" id="vgrid"></div><div id="sgrid"></div></section>`;
    return { html, after: () => wireGrid(vs) };
  }

  /* shorts */
  function pageShorts() {
    const shorts = S.db.videos.filter((v) => v.sh);
    const kinds = [...new Set(shorts.map((v) => v.k).filter(Boolean))];
    const html = `<div class="page"><div class="page-head"><div class="kicker">SHORTS</div><h1>Shorts 短片</h1><p>${shorts.length} 支直式短片：技巧示範、作品精華、產品介紹與 MAD 日常搞笑。</p></div>
      <section class="section" style="padding-top:0"><div class="toolbar"><div class="chips" data-k><button class="chip on" data-v="">全部 <small>${shorts.length}</small></button>${kinds.map((k) => `<button class="chip" data-v="${esc(k)}">${esc(k)} <small>${shorts.filter((v) => v.k === k).length}</small></button>`).join("")}</div><span class="sp"></span>
      <div class="seg" data-sort><button data-v="new" class="on">最新</button><button data-v="views">最熱門</button></div></div><div class="sgrid" id="sg"></div></section></div>`;
    const after = () => {
      let k = "", sort = "new";
      const draw = () => { $("#sg").innerHTML = (sort === "views" ? sortV(shorts, "views") : shorts).filter((v) => !k || v.k === k).map(scard).join(""); };
      $$("[data-k] .chip").forEach((b) => b.addEventListener("click", () => { $$("[data-k] .chip").forEach((x) => x.classList.toggle("on", x === b)); k = b.dataset.v; draw(); }));
      $$("[data-sort] button").forEach((b) => b.addEventListener("click", () => { $$("[data-sort] button").forEach((x) => x.classList.toggle("on", x === b)); sort = b.dataset.v; draw(); }));
      draw();
    };
    return { html, after };
  }

  /* stats */
  function pageStats() {
    const db = S.db, m = db.meta;
    const years = m.years, ymax = Math.max(...years.map((y) => y[1]));
    const yv = {}; db.videos.filter((v) => !v.sh).forEach((v) => { const y = year(v); if (y) yv[y] = (yv[y] || 0) + v.v; });
    const vmax = Math.max(...Object.values(yv));
    const col = (pairs, max, fmt, unit) => `<div class="colchart">${pairs.map(([k, n]) => `<div class="col" data-tip="${esc(k)} 年：${esc(fmt(n))}${unit}" style="--h:${(100 * n) / max}%"><b>${esc(fmt(n))}</b><i></i></div>`).join("")}</div><div class="col-x">${pairs.map(([k]) => `<span>${esc(k)}</span>`).join("")}</div>`;
    const tbl = (head, pairs, fmt) => `<details class="tview"><summary>以表格檢視</summary><table class="tbl"><tr><th>${head[0]}</th><th style="text-align:right">${head[1]}</th></tr>${pairs.map(([k, n]) => `<tr><td>${esc(k)}</td><td class="n">${esc(fmt(n))}</td></tr>`).join("")}</table></details>`;
    const named = (arr) => arr.filter((x) => x.ids.length).map((x) => [x.slug, x.stats.count]).sort((a, b) => b[1] - a[1]);
    const ser = db.series.slice(0, 14);
    const smax = Math.max(...ser.map((s) => s.ids.length));
    const yvp = years.map(([y]) => [y, yv[y] || 0]);
    const html = `<div class="page"><div class="page-head"><div class="kicker">ANALYTICS</div><h1>頻道數據</h1><p>收錄 ${m.counts.long} 部長片與 ${m.counts.shorts} 支 Shorts（長片期間 ${esc(m.oldest_date.slice(0, 7))} ～ ${esc(m.newest_date.slice(0, 7))}）。觀看數更新於 ${esc(m.stats_at || m.built)}，由排程自動刷新（見頁尾）。</p></div>
      <section class="section reveal"><div class="sec-title"><h2>每年上架長片數</h2><span class="en">LONG-FORM UPLOADS / YEAR</span></div>${col(years, ymax, (n) => n, " 部")}${tbl(["年份", "長片數"], years, (n) => n)}</section>
      <section class="section reveal"><div class="sec-title"><h2>各年度長片總觀看</h2><span class="en">VIEWS BY UPLOAD YEAR</span></div>${col(yvp, vmax, fmtViews, " 次")}${tbl(["上架年份", "總觀看"], yvp, fmtNum)}</section>
      <section class="section reveal"><div class="side-grid">
        <div class="panel"><h4>單元影片數</h4><div class="bars">${ser.map((s) => `<div class="bar"><span class="lbl" title="${esc(s.name)}">${esc(s.name)}</span><div class="trk"><div class="fil" style="--w:${(100 * s.ids.length) / smax}%"></div></div><span class="val">${s.ids.length}</span></div>`).join("")}</div></div>
        <div class="panel"><h4>技法出現次數</h4>${bars(named(db.techniques).slice(0, 14), S.tech, "technique")}</div>
        <div class="panel"><h4>作品種類影片數</h4>${bars(named(db.categories).slice(0, 14), S.cat, "category")}</div>
        <div class="panel"><h4>最常登場的具名工具</h4>${bars(named(db.tools.filter((t) => !t.generic)).slice(0, 14), S.tool, "tool")}</div>
        <div class="panel"><h4>人物登場影片數</h4>${bars(named(db.people).slice(0, 14), S.ppl, "person")}</div></div></section></div>`;
    return { html };
  }

  /* search */
  function pageSearch(q) {
    q = (q || "").trim();
    const all = S.db.videos;
    let res = all, ents = "";
    if (q) {
      const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
      const hay = (v) => (v._h ||= [v.t, v.s, (v.w || []).join(" "), (v.p || []).join(" "), (v.to || []).join(" "), (v.te || []).join(" "), v.se,
        ...(v.q || []).map((s) => S.tech[s]?.name), ...(v.x || []).map((s) => S.tool[s]?.name), ...(v.m || []).map((s) => S.ppl[s]?.name + " " + S.ppl[s]?.aka.join(" ")), ...(v.c || []).map((s) => S.cat[s]?.name)].join(" ").toLowerCase());
      res = all.filter((v) => terms.every((t) => hay(v).includes(t)));
      const score = (v) => terms.reduce((a, t) => a + (v.t.toLowerCase().includes(t) ? 3 : 0), 0) + Math.log10(v.v + 10);
      res.sort((a, b) => score(b) - score(a));
      const match = (e) => terms.some((t) => [e.name, e.en, ...(e.aka || []), e.model || ""].join(" ").toLowerCase().includes(t));
      const E = [...S.db.people.filter(match).map((e) => ["person", e]), ...S.db.tools.filter((e) => e.ids.length && match(e)).map((e) => ["tool", e]), ...S.db.techniques.filter(match).map((e) => ["technique", e]), ...S.db.categories.filter(match).map((e) => ["category", e])];
      ents = E.length ? `<div class="chips" style="margin-bottom:26px">${E.slice(0, 16).map(([b, e]) => `<a class="chip" href="#/${b}/${e.slug}">${{ person: "人物", tool: "工具", technique: "技法", category: "作品" }[b]}・${esc(e.name)}</a>`).join("")}</div>` : "";
    } else res = sortV(all.filter((v) => !v.sh), "new");
    const longs = res.filter((v) => !v.sh), shorts = res.filter((v) => v.sh);
    const html = `<div class="page"><div class="page-head" style="padding-bottom:0"><div class="kicker">SEARCH</div>
      <input class="s-big" id="bigSearch" type="search" value="${esc(q)}" placeholder="輸入作品、機體、技法、工具或人物" autocomplete="off">
      <p class="s-hint">${q ? `「${esc(q)}」找到 ${longs.length} 部長片、${shorts.length} 支 Shorts` : `全部 ${longs.length} 部長片（由新到舊）。試試：<a class="chip" href="#/search?q=剎帝利">剎帝利</a> <a class="chip" href="#/search?q=XXX0">XXX0</a> <a class="chip" href="#/search?q=舊化">舊化</a> <a class="chip" href="#/search?q=蛇先生">蛇先生</a>`}</p></div>
      <section class="section">${ents}<div class="grid">${longs.slice(0, 240).map(card).join("")}</div>${longs.length > 240 ? `<p class="empty">只列出前 240 筆，請輸入更精確的關鍵字。</p>` : ""}
      ${shorts.length ? `<div class="sec-title" style="margin-top:34px"><h2>Shorts</h2></div><div class="sgrid">${shorts.slice(0, 120).map(scard).join("")}</div>` : ""}
      ${q && !res.length ? `<p class="empty">找不到符合的影片，換個關鍵字試試。</p>` : ""}</section></div>`;
    return { html, after: () => { const i = $("#bigSearch"); i.addEventListener("input", debounce(() => { history.replaceState(null, "", "#/search?q=" + encodeURIComponent(i.value)); render(true); }, 320)); if (!matchMedia("(hover:none)").matches) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } };
  }
  function notFound() { return `<div class="page"><div class="page-head"><div class="kicker">404</div><h1>找不到這一頁</h1><p><a class="btn btn-red" href="#/">回首頁</a></p></div></div>`; }

  /* ---------------- video modal ---------------- */
  function similar(v, n = 12) {
    const sc = (o) => {
      let s = 0; const inter = (a, b) => (a || []).filter((x) => (b || []).includes(x)).length;
      s += inter(v.c, o.c) * 2 + inter(v.q, o.q) + inter(v.x, o.x) * 1.5 + inter((v.m || []).filter((x) => x !== "xiaojiang"), o.m) * 2 + (v.se && v.se === o.se ? 1 : 0);
      return s + Math.log10(o.v + 10) * 0.2;
    };
    return S.db.videos.filter((o) => o.i !== v.i && !o.sh).map((o) => [sc(o), o]).sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x[1]);
  }
  function openVideo(id, play, start) {
    const v = S.byId[id]; const modal = $("#modal"), box = $(".modal-box", modal);
    if (!v) { box.innerHTML = `<div style="padding:40px">找不到影片。</div>`; modal.hidden = false; return; }
    const { kick, main } = splitTitle(v.t);
    const link = (arr, map, base) => (arr || []).filter((s) => map[s]).map((s) => `<a href="#/${base}/${s}">${esc(map[s].name)}</a>`).join("、") || "—";
    const chipsOf = (arr, map, base) => (arr || []).filter((s) => map[s]).map((s) => `<a class="chip" href="#/${base}/${s}">${esc(map[s].name)}</a>`).join("");
    const raw = (arr) => (arr || []).map((x) => `<span class="chip">${esc(x)}</span>`).join("");
    box.innerHTML = `<button class="m-close" data-close aria-label="關閉">✕</button>
      <div class="m-media${v.sh ? " vertical" : ""}">${v.sh ? `<img src="${thumb(v.i, "oardefault")}" data-fb="${thumb(v.i)}" alt="" style="object-fit:contain">` : img(v.i, "maxresdefault", main)}
        <div class="m-head"><div class="kick">${esc(v.sh ? "SHORTS" : kick || v.se || "")}</div><h2 id="modalTitle">${esc(main)}</h2>
        <div class="acts"><button class="btn btn-play" data-play><svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 4v16l14-8z"/></svg>播放</button><a class="btn btn-ghost" href="${ytUrl(v)}${start ? (v.sh ? "" : "&t=" + start + "s") : ""}" target="_blank" rel="noopener">在 YouTube 開啟 ↗</a></div></div></div>
      <div class="m-body"><div><div class="m-meta">${hot(v) ? `<span class="hot">熱門影片</span>` : ""}<span>${esc((v.d || "").replace("約", "約 "))}</span>${v.du ? `<span>${durMin(v.du)}</span>` : ""}<span class="box">${esc(v.se)}</span>${v.a ? `<span class="box" style="border-color:#ffb3b6;color:#ffb3b6">自動解析</span>` : ""}</div>
        <p class="m-sum">${esc(v.s || "（尚無摘要）")}</p>${v.no ? `<p class="m-notes">備註：${esc(v.no)}</p>` : ""}</div>
        <aside class="m-side"><dl><dt>製作者／登場</dt><dd>${link(v.m, S.ppl, "person")}</dd><dt>作品種類</dt><dd>${link(v.c, S.cat, "category")}</dd><dt>觀看・喜歡</dt><dd>${fmtNum(v.v)} 次${v.l ? "・" + fmtNum(v.l) + " 個喜歡" : ""}<small class="asof">更新於 ${esc(v.sa || S.db.meta.stats_at || S.db.meta.built)}</small></dd><dt>完整標題</dt><dd style="color:#999;font-size:12px">${esc(v.t)}</dd></dl></aside></div>
      <div class="m-tags">${(v.w || []).length ? `<div><h5>作品</h5><div class="chips">${raw(v.w)}</div></div>` : ""}
        ${(v.q || []).length ? `<div><h5>技法</h5><div class="chips">${chipsOf(v.q, S.tech, "technique")}</div>${(v.te || []).length ? `<div class="chips" style="margin-top:8px;opacity:.75">${raw(v.te)}</div>` : ""}</div>` : ""}
        ${(v.x || []).length ? `<div><h5>工具</h5><div class="chips">${chipsOf(v.x, S.tool, "tool")}</div>${(v.to || []).length ? `<div class="chips" style="margin-top:8px;opacity:.75">${raw(v.to.slice(0, 24))}</div>` : ""}</div>` : ""}
        ${(v.p || []).length ? `<div><h5>說明欄人物</h5><div class="chips">${raw(v.p)}</div></div>` : ""}</div>
      <div class="m-more"><h3>相似影片</h3><div class="grid">${similar(v).map(card).join("")}</div></div>`;
    const media = $(".m-media", box);
    const playNow = () => { if (media.classList.contains("playing")) return; media.classList.add("playing"); const im = $(":scope > img", media); im && im.insertAdjacentHTML("afterend", `<iframe src="https://www.youtube-nocookie.com/embed/${v.i}?autoplay=1&rel=0&playsinline=1${start ? "&start=" + start : ""}" title="${esc(main)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`); im && im.remove(); };
    $("[data-play]", box).addEventListener("click", playNow);
    modal.hidden = false; document.body.style.overflow = "hidden"; modal.scrollTop = 0;
    if (play) playNow();
    $(".m-close", box).focus({ preventScroll: true });
  }
  function closeModal(nav = true) {
    const modal = $("#modal"); if (modal.hidden) return;
    modal.hidden = true; $(".modal-box", modal).innerHTML = ""; document.body.style.overflow = "";
    if (nav) { if (S.cameFromBase) history.back(); else location.hash = S.baseHash; }
  }

  /* ---------------- router ---------------- */
  function parse() {
    const h = location.hash || "#/";
    const [path, qs] = h.slice(1).split("?");
    const parts = path.split("/").filter(Boolean);
    const params = new URLSearchParams(qs || "");
    return { parts, params, hash: h };
  }
  function renderBase(r) {
    const [a, b] = r.parts;
    let out;
    switch (a) {
      case undefined: out = { html: pageHome(), after: afterHome }; break;
      case "works": out = pageWorks(); break;
      case "category": out = pageCategory(decodeURIComponent(b || "")); break;
      case "techniques": out = pageTechniques(); break;
      case "technique": out = pageTechnique(decodeURIComponent(b || "")); break;
      case "tools": out = pageTools(); break;
      case "tool": out = pageTool(decodeURIComponent(b || "")); break;
      case "people": out = pageRoster(); break;
      case "person": out = pagePerson(decodeURIComponent(b || "")); break;
      case "shorts": out = pageShorts(); break;
      case "stats": out = pageStats(); break;
      case "search": out = pageSearch(r.params.get("q")); break;
      default: out = notFound();
    }
    if (typeof out === "string") out = { html: out };
    S.cleanup?.(); S.cleanup = null;
    app.innerHTML = out.html;
    out.after?.();
    enhance(app);
    const navKey = { category: "works", technique: "techniques", tool: "tools", person: "people", search: "" }[a] ?? (a || "home");
    $$(".menu a").forEach((x) => x.classList.toggle("on", x.dataset.nav === navKey));
    const titles = { works: "作品種類", techniques: "技法圖鑑", tools: "工具軍火庫", people: "登場人物", shorts: "Shorts", stats: "頻道數據", search: "搜尋" };
    const ent = { category: S.cat, technique: S.tech, tool: S.tool, person: S.ppl }[a]?.[b];
    document.title = (ent ? ent.name + " — " : titles[a] ? titles[a] + " — " : "") + "MAD ARCHIVE";
  }
  function render(keepScroll) {
    const r = parse();
    if (r.parts[0] === "video") {
      if (!S.base) { S.baseHash = "#/"; renderBase({ parts: [], params: new URLSearchParams() }); S.base = "#/"; S.cameFromBase = false; }
      openVideo(r.parts[1], r.params.get("play") === "1", parseInt(r.params.get("t") || "0", 10) || 0);
      return;
    }
    closeModal(false);
    if (S.base === r.hash && keepScroll !== true) return; // 從影片視窗返回，保留原頁面
    const same = S.base && S.base.split("?")[0] === r.hash.split("?")[0] && r.parts[0] === "search";
    S.base = r.hash; S.baseHash = r.hash;
    if (same && keepScroll === true) {
      // 搜尋即時更新：只換結果
      const q = r.params.get("q"); const out = pageSearch(q);
      const tmp = document.createElement("div"); tmp.innerHTML = out.html;
      $(".s-hint").replaceWith($(".s-hint", tmp)); $("#app .section").replaceWith($(".section", tmp)); enhance(app);
      return;
    }
    renderBase(r);
    if (!keepScroll) window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", () => {
    const r = parse();
    if (r.parts[0] === "video" && S.base) S.cameFromBase = true;
    render();
  });

  /* ---------------- enhancements ---------------- */
  let io;
  function enhance(root) {
    io ||= new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in"); io.unobserve(e.target);
      $$("[data-count]", e.target).forEach(countUp);
    }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal, .ehero, .ch, .pp-sec, .side-grid, .bar", root).forEach((x) => io.observe(x));
    $$(".ehero [data-count], .ch [data-count], .bignums [data-count]", root).forEach(countUp);
    $$(".row", root).forEach((r) => {
      const t = $(".track", r);
      $(".arrow.l", r)?.addEventListener("click", () => t.scrollBy({ left: -t.clientWidth * 0.85, behavior: "smooth" }));
      $(".arrow.r", r)?.addEventListener("click", () => t.scrollBy({ left: t.clientWidth * 0.85, behavior: "smooth" }));
    });
  }
  function countUp(el) {
    if (el.dataset.done) return; el.dataset.done = 1;
    const to = +el.dataset.count, t0 = performance.now(), d = 1400;
    const step = (t) => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = fmtNum(Math.round(to * e)); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  function debounce(f, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; }

  // 縮圖備援：maxres 不存在時 YouTube 會回 120x90 灰圖
  document.addEventListener("load", (e) => { const i = e.target; if (i.tagName === "IMG" && i.dataset.fb && i.naturalWidth > 0 && i.naturalWidth <= 120) { i.src = i.dataset.fb; delete i.dataset.fb; } }, true);
  document.addEventListener("error", (e) => { const i = e.target; if (i.tagName === "IMG" && i.dataset.fb) { i.src = i.dataset.fb; delete i.dataset.fb; } }, true);

  // 導覽列、搜尋、視窗
  const nav = $("#nav");
  addEventListener("scroll", () => nav.classList.toggle("solid", scrollY > 30), { passive: true });
  const sf = $("#searchForm"), si = $("#searchInput");
  $(".search-toggle").addEventListener("click", () => { sf.classList.toggle("open"); if (sf.classList.contains("open")) si.focus(); else if (si.value) go(); });
  const go = () => { location.hash = "#/search?q=" + encodeURIComponent(si.value.trim()); };
  sf.addEventListener("submit", (e) => { e.preventDefault(); go(); si.blur(); });
  si.addEventListener("input", debounce(() => { if (si.value.trim().length >= 1) { const h = "#/search?q=" + encodeURIComponent(si.value.trim()); if (parse().parts[0] === "search") { history.replaceState(null, "", h); render(true); const b = $("#bigSearch"); if (b) b.value = si.value; } else location.hash = h; } }, 350));
  $("#modal").addEventListener("click", (e) => { if (e.target.closest("[data-close]")) closeModal(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#modal").hidden) closeModal(); if (e.key === "/" && document.activeElement.tagName !== "INPUT") { e.preventDefault(); sf.classList.add("open"); si.focus(); } });
  document.addEventListener("click", (e) => { const a = e.target.closest("[data-scroll]"); if (a) { e.preventDefault(); document.getElementById(a.dataset.scroll)?.scrollIntoView({ behavior: "smooth" }); } });
  // 數據頁 tooltip
  const tip = $("#tip");
  document.addEventListener("mousemove", (e) => { const c = e.target.closest("[data-tip]"); if (!c) { tip.hidden = true; return; } tip.hidden = false; tip.textContent = c.dataset.tip; tip.style.left = Math.min(innerWidth - 270, e.clientX + 14) + "px"; tip.style.top = e.clientY + 14 + "px"; });

  /* ---------------- boot ---------------- */
  const intro = $("#intro");
  const seen = tryStore("mad-intro");
  if (seen || matchMedia("(prefers-reduced-motion: reduce)").matches) intro.classList.add("skip");
  else { tryStore("mad-intro", "1"); setTimeout(() => intro.classList.add("zoom"), 900); setTimeout(() => intro.classList.add("done"), 1450); setTimeout(() => intro.classList.add("skip"), 2000); }
  load().then(() => render()).catch((err) => { app.innerHTML = `<div class="page"><div class="page-head"><h1>資料載入失敗</h1><p>${esc(err.message)}<br>若直接以檔案開啟，請改用本機伺服器（例如 <code>python -m http.server</code>）或部署到 GitHub Pages。</p></div></div>`; });
})();
