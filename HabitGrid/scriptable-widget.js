// HabitGrid widget for Scriptable (https://scriptable.app)
// Copy this from HabitGrid › cloud button › Home-screen widget (it fills in the three values below).
// Works on the home screen (small, medium, large) and the lock screen (circular, rectangular, inline).
//
// Style: pick one in HabitGrid › Settings › Widget, or type words into the widget's Parameter
// (long-press the widget › Edit Widget › Parameter), which wins. Mix any of these words:
//   layout:  list (default) · grid (squares like the app) · ring (today's progress)
//   theme:   auto (default, follows the phone) · light · dark · black
//   section: supp  (supplements instead of habits)
//   names:   anything else picks habits by name, comma-separated, e.g.  grid dark Reading, Exercise

const CONFIG = { project: "__PROJECT__", apiKey: "__APIKEY__", key: "__KEY__" };

function parseParam(raw) {
  const o = { layout: "list", theme: "auto", supp: false, names: [] };
  const rest = [];
  String(raw || "").split(/[\s,]+/).forEach(w => {
    const x = w.toLowerCase();
    if (!x) return;
    if (["list", "grid", "ring"].includes(x)) o.layout = x;
    else if (["auto", "light", "dark", "black"].includes(x)) o.theme = x;
    else if (x.startsWith("supp")) o.supp = true;
    else rest.push(w);
  });
  // names: split the leftover text on commas so "Japanese Study" stays one name
  const left = String(raw || "").split(",").map(part => part.trim().split(/\s+/).filter(w => rest.includes(w)).join(" ")).filter(Boolean);
  o.names = left.map(n => n.toLowerCase());
  return o;
}
// an empty Parameter uses the style picked in HabitGrid › Settings › Widget (sent with the data)
let P = parseParam(args.widgetParameter);

const fm = FileManager.local();
const CACHE = fm.joinPath(fm.documentsDirectory(), "habitgrid-widget-" + CONFIG.key.slice(0, 6) + ".json");
function tone(light, dark) {
  if (P.theme === "light") return light;
  if (P.theme === "dark" || P.theme === "black") return dark;
  return Color.dynamic(light, dark);
}
function makeC() { return {
  bg: P.theme === "black" ? new Color("#000000") : tone(new Color("#FFFFFF"), new Color("#1C1C1E")),
  ink: tone(new Color("#000000"), new Color("#FFFFFF")),
  ink2: tone(new Color("#3C3C43", 0.6), new Color("#EBEBF5", 0.6)),
  empty: P.theme === "black" ? new Color("#1C1C1E") : tone(new Color("#E9E9EE"), new Color("#2C2C2E")),
  red: new Color("#FF3B30"),
  green: new Color("#34C759"),
}; }
let C = makeC();
const LEVEL_ALPHA = [0, 0.32, 0.56, 0.8, 1];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const DAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];

function isoDay(d) {
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function daysBetween(a, b) { // "YYYY-MM-DD" strings, b later
  const p = s => { const x = s.split("-"); return new Date(+x[0], +x[1] - 1, +x[2]); };
  return Math.round((p(b) - p(a)) / 86400000);
}

async function loadFeed() {
  const url = "https://firestore.googleapis.com/v1/projects/" + CONFIG.project +
    "/databases/(default)/documents/widgets/" + CONFIG.key + "?key=" + CONFIG.apiKey;
  try {
    const req = new Request(url);
    req.timeoutInterval = 12;
    const j = await req.loadJSON();
    if (j && j.fields && j.fields.json) {
      fm.writeString(CACHE, j.fields.json.stringValue);
      return JSON.parse(j.fields.json.stringValue);
    }
    if (j && j.error && j.error.code === 404) throw new Error("This widget link was turned off or replaced. Copy the script again from HabitGrid.");
    throw new Error((j && j.error && j.error.message) || "No widget data yet. Open HabitGrid once.");
  } catch (e) {
    if (fm.fileExists(CACHE) && !/turned off/.test(e.message)) {
      const f = JSON.parse(fm.readString(CACHE));
      f.stale = true;
      return f;
    }
    throw e;
  }
}

// The feed was written the last time HabitGrid synced; move it forward to today.
function catchUp(feed) {
  const today = isoDay(new Date());
  const gap = Math.max(0, daysBetween(feed.today, today));
  const fix = it => {
    const o = Object.assign({}, it);
    if (gap > 0) {
      o.d = (it.d + "0".repeat(gap)).slice(-it.d.length);
      o.done = false;
      delete o.p; delete o.a;   // that progress was for an earlier day
      if (it.u === "day" && gap >= 2) o.s = 0;
      if (it.left != null) { o.left = Math.max(0, it.left - gap); o.low = o.left < 7; }
    }
    return o;
  };
  let items = (P.supp ? feed.supps : feed.habits).map(fix);
  if (P.names.length) {
    // pick by name, in the order written; also look in the other section, so "Vitamin D3" works without "supp"
    const pool = items.concat((P.supp ? feed.habits : feed.supps).map(fix));
    items = P.names.map(n => pool.find(it => it.n.toLowerCase() === n) || pool.find(it => it.n.toLowerCase().startsWith(n))).filter(Boolean);
  }
  return { items: items, supp: P.supp, url: feed.url, stale: feed.stale };
}

function streakText(it, long) {
  if (it.low) return it.left + (long ? " days of pills left" : "d left");
  if (it.p) return long ? it.a : it.p + "%";   // steps, km or hours logged today, goal not reached yet
  if (it.u === "wk") return long ? it.s + " wk streak · " + it.wk + " this week" : it.s + "w";
  return long ? it.s + " day streak" : it.s + "d";
}

// Squares are drawn into one image per row or grid: hundreds of separate stacks make iOS give up
// and show a blank widget. Colours are see-through, so the same image works on light and dark.
const EMPTY_DRAW = new Color("#8E8E93", 0.22);
function cellColor(it, ch) {
  const lvl = +ch;
  if (!lvl) return EMPTY_DRAW;
  const step = it.m > 4 || it.m < 4 ? Math.max(1, Math.round(lvl / it.m * 4)) : Math.min(lvl, 4);
  return new Color(it.c, LEVEL_ALPHA[Math.min(step, 4)]);
}
// a day short of a measured goal: a–i = tenths of the goal, filled from the bottom; j, k, l = sleep shades
function drawPart(ctx, it, ch, x, y, size, r) {
  const i = "abcdefghi".indexOf(ch), shade = { j: 0.2, k: 0.4, l: 0.65 }[ch];
  if (i < 0 && !shade) return;
  const h = shade ? size : size * (i + 1) / 10, q = Math.min(r, h / 2);
  const p = new Path();
  p.addRoundedRect(new Rect(x, y + size - h, size, h), q, q);
  ctx.addPath(p);
  ctx.setFillColor(new Color(it.c, shade || 0.55));
  ctx.fillPath();
}
// cells: [{x, y, ch, today}] in grid units; returns an image cols × rows squares big
function cellsImage(it, cells, cols, rows, size, gap) {
  const W = cols * size + (cols - 1) * gap, H = rows * size + (rows - 1) * gap;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  const r = Math.max(2, size * 0.26);
  cells.forEach(c => {
    if (c.ch === "-") return;
    const x = c.x * (size + gap), y = c.y * (size + gap);
    const p = new Path();
    p.addRoundedRect(new Rect(x, y, size, size), r, r);
    ctx.addPath(p);
    ctx.setFillColor(c.ch === "r" ? EMPTY_DRAW : cellColor(it, c.ch));
    ctx.fillPath();
    drawPart(ctx, it, c.ch, x, y, size, r);
    if (c.ch === "r") {   // a rest day inside a met week: a dot
      const d = size * 0.34;
      ctx.setFillColor(new Color(it.c, 0.8));
      ctx.fillEllipse(new Rect(x + (size - d) / 2, y + (size - d) / 2, d, d));
    }
    if (c.today) {
      const q = new Path();
      q.addRoundedRect(new Rect(x + 0.75, y + 0.75, size - 1.5, size - 1.5), r, r);
      ctx.addPath(q);
      ctx.setStrokeColor(new Color("#8E8E93", 0.95));
      ctx.setLineWidth(1.5);
      ctx.strokePath();
    }
  });
  return { img: ctx.getImage(), W: W, H: H };
}
function placeImage(parent, o) {
  const im = parent.addImage(o.img);
  im.imageSize = new Size(o.W, o.H);
  return im;
}
function strip(parent, it, n, size, gap) {
  const cells = it.d.slice(-n).split("").map((ch, i) => ({ x: i, y: 0, ch: ch }));
  return placeImage(parent, cellsImage(it, cells, cells.length, 1, size, gap));
}

function header(w, data, small) {
  const h = w.addStack();
  h.layoutHorizontally();
  h.centerAlignContent();
  const t = h.addText(data.supp ? "Supplements" : "HabitGrid");
  t.font = Font.boldSystemFont(small ? 13 : 15);
  t.textColor = C.ink;
  t.lineLimit = 1;
  if (!small) {
    const d = new Date();
    h.addSpacer(6);
    const dt = h.addText(DAYS[d.getDay()] + " " + MONTHS[d.getMonth()] + " " + d.getDate());
    dt.font = Font.systemFont(12);
    dt.textColor = C.ink2;
  }
  h.addSpacer();
  const done = data.items.filter(i => i.done).length;
  const c = h.addText("今日 " + done + "/" + data.items.length);
  c.font = Font.semiboldSystemFont(small ? 11 : 12);
  c.textColor = done === data.items.length && done ? new Color("#34C759") : C.ink2;
  if (data.stale) {
    h.addSpacer(4);
    const s = h.addText("offline");
    s.font = Font.systemFont(9);
    s.textColor = C.ink2;
  }
}

function dot(parent, it, size) {
  const d = parent.addStack();
  d.size = new Size(size, size);
  d.cornerRadius = size / 2;
  if (it.done) d.backgroundColor = new Color(it.c);
  else { d.borderColor = new Color(it.c); d.borderWidth = 1.5; }
}

function buildSmall(w, data) {
  header(w, data, true);
  w.addSpacer(8);
  data.items.slice(0, 5).forEach((it, i) => {
    if (i) w.addSpacer(5);
    const r = w.addStack();
    r.layoutHorizontally();
    r.centerAlignContent();
    dot(r, it, 9);
    r.addSpacer(6);
    const n = r.addText(it.n);
    n.font = Font.systemFont(12); n.textColor = C.ink; n.lineLimit = 1;
    r.addSpacer();
    const s = r.addText(streakText(it, false));
    s.font = Font.semiboldSystemFont(11); s.textColor = it.low ? C.red : C.ink2;
  });
  w.addSpacer();
}

function buildMedium(w, data) {
  header(w, data, false);
  w.addSpacer(8);
  data.items.slice(0, 4).forEach((it, i) => {
    if (i) w.addSpacer(9);
    const r = w.addStack();
    r.layoutHorizontally();
    r.centerAlignContent();
    const nm = r.addStack();
    nm.size = new Size(78, 0);
    nm.layoutHorizontally();
    nm.centerAlignContent();
    dot(nm, it, 8);
    nm.addSpacer(5);
    const n = nm.addText(it.n);
    n.font = Font.systemFont(11); n.textColor = C.ink; n.lineLimit = 1; n.minimumScaleFactor = 0.8;
    nm.addSpacer();
    r.addSpacer(4);
    strip(r, it, 14, 10.5, 2.5);
    r.addSpacer();
    const s = r.addText(streakText(it, false));
    s.font = Font.semiboldSystemFont(11); s.textColor = it.low ? C.red : C.ink2;
  });
  if (data.items.length > 4) {
    w.addSpacer(4);
    const more = w.addText("+" + (data.items.length - 4) + " more");
    more.font = Font.systemFont(10); more.textColor = C.ink2;
  }
  w.addSpacer();
}

function buildLarge(w, data) {
  header(w, data, false);
  w.addSpacer(10);
  data.items.slice(0, 7).forEach((it, i) => {
    if (i) w.addSpacer(9);
    const r = w.addStack();
    r.layoutHorizontally();
    r.centerAlignContent();
    dot(r, it, 8);
    r.addSpacer(6);
    const n = r.addText(it.n);
    n.font = Font.semiboldSystemFont(12); n.textColor = C.ink; n.lineLimit = 1;
    r.addSpacer();
    const s = r.addText(streakText(it, true));
    s.font = Font.systemFont(11); s.textColor = it.low ? C.red : C.ink2;
    w.addSpacer(4);
    strip(w, it, 21, 11.5, 2.6);
  });
  if (data.items.length > 7) {
    w.addSpacer(6);
    const more = w.addText("+" + (data.items.length - 7) + " more");
    more.font = Font.systemFont(10); more.textColor = C.ink2;
  }
  w.addSpacer();
}

/* ---- supplements (list layout): today's doses as capsules, the days before as squares, pills left ---- */
function takenToday(it) { return Math.min(Math.max(1, it.m || 1), +it.d.slice(-1) || 0); }
// one capsule per dose: filled in the supplement's colour once taken, an outline until then
function doseImage(it, h) {
  const m = Math.max(1, it.m || 1), w = Math.round(h * 0.52), gap = Math.max(2, Math.round(h * 0.24));
  const W = m * w + (m - 1) * gap, taken = takenToday(it);
  const ctx = new DrawContext();
  ctx.size = new Size(W, h);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  for (let i = 0; i < m; i++) {
    const x = i * (w + gap), on = i < taken;
    const p = new Path();
    p.addRoundedRect(on ? new Rect(x, 0, w, h) : new Rect(x + 0.75, 0.75, w - 1.5, h - 1.5), w / 2, w / 2);
    ctx.addPath(p);
    ctx.setFillColor(on ? new Color(it.c) : EMPTY_DRAW);
    ctx.fillPath();
    if (!on) { ctx.addPath(p); ctx.setStrokeColor(new Color(it.c, 0.75)); ctx.setLineWidth(1.5); ctx.strokePath(); }
  }
  return { img: ctx.getImage(), W: W, H: h };
}
function doseWidth(items, h) {
  const m = Math.max(...items.map(it => Math.max(1, it.m || 1))), w = Math.round(h * 0.52), gap = Math.max(2, Math.round(h * 0.24));
  return m * w + (m - 1) * gap;
}
// capsules right-aligned in a fixed-width column, so every row lines up
function doseCol(parent, it, h, W) {
  const col = parent.addStack();
  col.size = new Size(W, h);
  col.addSpacer();
  placeImage(col, doseImage(it, h));
}
// the n days before today; days before the supplement was added show as empty squares, so every row is the same length
function pastStrip(parent, it, n, size, gap) {
  const cells = it.d.slice(-(n + 1), -1).replace(/[-r]/g, "0").split("").map((ch, i) => ({ x: i, y: 0, ch: ch }));
  return placeImage(parent, cellsImage(it, cells, n, 1, size, gap));
}
function stockText(it, long) {
  if (it.left == null) return "";
  if (it.left <= 0) return long ? "out of pills" : "out";
  return long ? it.left + (it.left === 1 ? " day left" : " days left") : it.left + "d";
}
function suppHeader(w, data, small, more) {
  const h = w.addStack();
  h.layoutHorizontally();
  h.centerAlignContent();
  const t = h.addText("Supplements");
  t.font = Font.boldSystemFont(small ? 13 : 15); t.textColor = C.ink; t.lineLimit = 1;
  if (!small) {
    const d = new Date();
    h.addSpacer(6);
    const dt = h.addText(DAYS[d.getDay()] + " " + MONTHS[d.getMonth()] + " " + d.getDate());
    dt.font = Font.systemFont(12); dt.textColor = C.ink2; dt.lineLimit = 1;
  }
  h.addSpacer();
  if (more) { const mo = h.addText("+" + more + " more · "); mo.font = Font.systemFont(small ? 10 : 11); mo.textColor = C.ink2; }
  const n = data.items.length, done = data.items.filter(i => i.done).length;
  const c = h.addText(done === n ? (small ? "✓ all" : "✓ all taken") : done + "/" + n + (small ? "" : " taken"));
  c.font = Font.semiboldSystemFont(small ? 11 : 12);
  c.textColor = done === n ? C.green : C.ink2;
  if (data.stale) { h.addSpacer(4); const s = h.addText("offline"); s.font = Font.systemFont(9); s.textColor = C.ink2; }
}
// what fits: the ones still to take come first when not all of them do
function suppFit(items, max) {
  if (items.length <= max) return { list: items, more: 0 };
  const left = items.filter(i => !i.done), done = items.filter(i => i.done);
  return { list: left.concat(done).slice(0, max), more: items.length - max };
}
// spreads rows over the height that's there, but never further apart than maxGap
function rowGap(avail, n, rowH, maxGap) {
  return n > 1 ? Math.max(4, Math.min(maxGap, (avail - n * rowH) / (n - 1))) : 0;
}

function buildSuppSmall(w, data) {
  const fit = suppFit(data.items, 5), DH = 12, DW = doseWidth(fit.list, DH);
  suppHeader(w, data, true, fit.more);
  w.addSpacer(9);
  const rows = fit.list.length;
  const gap = rowGap(BOX.small[1] - 26, rows, 15, 10);
  fit.list.forEach((it, i) => {
    if (i) w.addSpacer(gap);
    const r = w.addStack();
    r.layoutHorizontally(); r.centerAlignContent();
    const n = r.addText(it.n);
    n.font = Font.semiboldSystemFont(12); n.textColor = it.done ? C.ink2 : C.ink; n.lineLimit = 1; n.minimumScaleFactor = 0.8;
    r.addSpacer(4);
    if (it.low) { const s = r.addText(stockText(it, false)); s.font = Font.semiboldSystemFont(10); s.textColor = C.red; r.addSpacer(4); }
    r.addSpacer();
    doseCol(r, it, DH, DW);
  });
  w.addSpacer();
}

function buildSuppMedium(w, data) {
  const fit = suppFit(data.items, 4), DH = 14, DW = doseWidth(fit.list, DH);
  suppHeader(w, data, false, fit.more);
  w.addSpacer(10);
  const stock = fit.list.some(it => it.left != null);
  const rows = fit.list.length;
  const gap = rowGap(BOX.medium[1] - 30, rows, 17, 14);
  fit.list.forEach((it, i) => {
    if (i) w.addSpacer(gap);
    const r = w.addStack();
    r.layoutHorizontally(); r.centerAlignContent();
    const n = r.addText(it.n);
    n.font = Font.semiboldSystemFont(13); n.textColor = it.done ? C.ink2 : C.ink; n.lineLimit = 1; n.minimumScaleFactor = 0.75;
    r.addSpacer(8);
    r.addSpacer();
    pastStrip(r, it, 7, 10, 3);
    r.addSpacer(10);
    doseCol(r, it, DH, DW);
    if (stock) {
      r.addSpacer(6);
      const sc = r.addStack();
      sc.size = new Size(30, 0);
      sc.addSpacer();
      const s = sc.addText(stockText(it, false));
      s.font = Font.semiboldSystemFont(11); s.textColor = it.low ? C.red : C.ink2; s.lineLimit = 1;
    }
  });
  w.addSpacer();
}

function buildSuppLarge(w, data) {
  const fit = suppFit(data.items, 6), DH = 16, DW = doseWidth(fit.list, DH);
  suppHeader(w, data, false, fit.more);
  w.addSpacer(12);
  const rows = fit.list.length;
  const gap = rowGap(BOX.large[1] - 32, rows, 36, 22);
  fit.list.forEach((it, i) => {
    if (i) w.addSpacer(gap);
    const top = w.addStack();
    top.layoutHorizontally(); top.centerAlignContent();
    dot(top, it, 9);
    top.addSpacer(7);
    const n = top.addText(it.n);
    n.font = Font.semiboldSystemFont(15); n.textColor = C.ink; n.lineLimit = 1; n.minimumScaleFactor = 0.8;
    top.addSpacer();
    const m = Math.max(1, it.m || 1);
    if (m > 1) { const k = top.addText(takenToday(it) + " of " + m); k.font = Font.systemFont(11); k.textColor = C.ink2; top.addSpacer(7); }
    doseCol(top, it, DH, DW);
    w.addSpacer(6);
    const bot = w.addStack();
    bot.layoutHorizontally(); bot.centerAlignContent();
    pastStrip(bot, it, 14, 12, 3);
    bot.addSpacer();
    const st = it.left != null ? stockText(it, true) : it.s ? it.s + " day streak" : "";
    const s = bot.addText(st);
    s.font = Font.semiboldSystemFont(11); s.textColor = it.low ? C.red : C.ink2; s.lineLimit = 1;
  });
  w.addSpacer();
}

/* ---- grid layout: squares like the app, one column per week, Sunday on top ---- */
function weekGrid(parent, it, weeks, size, gap) {
  const dow = new Date().getDay(), d = it.d, cells = [];
  for (let c = 0; c < weeks; c++) for (let r = 0; r < 7; r++) {
    const back = (weeks - 1 - c) * 7 + (dow - r);   // days before today
    cells.push({ x: c, y: r, ch: back < 0 ? "-" : back >= d.length ? "0" : d[d.length - 1 - back], today: back === 0 });
  }
  return placeImage(parent, cellsImage(it, cells, weeks, 7, size, gap));
}
// The largest squares that fit a box W wide and H tall (7 rows), and how many weeks then fit across.
function fitGrid(W, H, maxWeeks) {
  const r = 0.22;                                 // gap as a share of a square
  let s = H / (7 + 6 * r), g = s * r;
  const weeks = Math.max(1, Math.min(maxWeeks, Math.floor((W + g) / (s + g))));
  s = Math.min(s, W / (weeks + (weeks - 1) * r));  // grow to fill the width if the height allows
  s = Math.floor(s * 10) / 10; g = Math.round(s * r * 10) / 10;
  return { s: s, g: g, weeks: weeks };
}
const MAX_WEEKS = 20;   // the feed holds 140 days
const TILE_HEAD = 20;   // name row + its gap
// one habit's tile, exactly W wide and H tall, its grid centred
function gridTile(parent, it, W, H) {
  const f = fitGrid(W, H - TILE_HEAD, MAX_WEEKS), big = f.s >= 14;
  const t = parent.addStack();
  t.layoutVertically();
  t.size = new Size(W, H);
  const h = t.addStack();
  h.layoutHorizontally();
  h.centerAlignContent();
  h.size = new Size(W, 16);
  dot(h, it, big ? 9 : 8);
  h.addSpacer(5);
  const n = h.addText(it.n);
  n.font = Font.semiboldSystemFont(big ? 13 : 11); n.textColor = C.ink; n.lineLimit = 1;
  h.addSpacer();
  h.addSpacer(4);
  const st = h.addText(streakText(it, false));
  st.font = Font.semiboldSystemFont(big ? 12 : 10); st.textColor = it.low ? C.red : C.ink2;
  t.addSpacer(TILE_HEAD - 16);
  const row = t.addStack();
  row.layoutHorizontally();
  row.size = new Size(W, 0);
  row.addSpacer();
  weekGrid(row, it, f.weeks, f.s, f.g);
  row.addSpacer();
  t.addSpacer();
  return t;
}
// large widget with one habit: a row of number boxes under the grid
function statBoxes(w, it, W) {
  const hit = ch => { const n = +ch; return n > 0 && (it.m > 4 ? n >= it.m : true); };
  const tail = k => it.d.slice(-k).split("").filter(hit).length;
  const boxes = [[String(it.s), it.u === "wk" ? "wk streak" : "day streak"], [tail(7) + "/7", "last 7 days"], [tail(30) + "/30", "last 30 days"], [String(tail(it.d.length)), "in 20 weeks"]];
  const row = w.addStack();
  row.layoutHorizontally();
  const gap = 8, bw = (W - gap * (boxes.length - 1)) / boxes.length;
  boxes.forEach((b, i) => {
    if (i) row.addSpacer(gap);
    const x = row.addStack();
    x.layoutVertically();
    x.size = new Size(bw, 58);
    x.cornerRadius = 12;
    x.backgroundColor = C.empty;
    x.setPadding(8, 10, 8, 10);
    const v = x.addText(b[0]);
    v.font = Font.boldRoundedSystemFont(20); v.textColor = i ? C.ink : new Color(it.c); v.lineLimit = 1;
    x.addSpacer();
    const k = x.addText(b[1]);
    k.font = Font.systemFont(10); k.textColor = C.ink2; k.lineLimit = 1;
  });
}

// Home-screen widget sizes in points, by screen width (Apple's table); the largest that fits this phone
const WSIZES = [[430, 170, 364, 382], [414, 169, 360, 379], [390, 158, 338, 354], [375, 155, 329, 345], [320, 141, 292, 311]];
function widgetBox() {
  let sw = 430;
  try { if (typeof Device !== "undefined") sw = Math.min(Device.screenSize().width, Device.screenSize().height); } catch (e) {}
  const z = WSIZES.find(x => sw >= x[0]) || WSIZES[WSIZES.length - 1];
  // content box inside the padding (14 left/right, 14 top, 12 bottom)
  return { small: [z[1] - 28, z[1] - 26], medium: [z[2] - 28, z[1] - 26], large: [z[2] - 28, z[3] - 26] };
}
const BOX = widgetBox();
const HEAD_H = 28;   // the HabitGrid header + spacer above the tiles
function buildGrid(w, data, family) {
  const items = data.items, box = BOX[family] || BOX.medium, W = box[0];
  if (family === "small") { gridTile(w, items[0], W, box[1]); return; }
  header(w, data, false);
  w.addSpacer(8);
  // Widgets can come out a few points shorter than Apple's table (the grids can't shrink, so iOS
  // squeezes the names instead): keep some headroom
  const H = box[1] - HEAD_H - (family === "large" ? 18 : 6), colGap = 14;
  if (items.length === 1) {
    if (family !== "large") { gridTile(w, items[0], W, H); w.addSpacer(); return; }
    gridTile(w, items[0], W, 200);
    w.addSpacer();
    statBoxes(w, items[0], W);
    return;
  }
  const cols = 2, tileW = (W - colGap) / cols;
  const rows = family === "medium" ? 1 : items.length > 4 ? 3 : 2;
  const rowGap = rows === 3 ? 7 : 12;
  const tileH = (H - (rows - 1) * rowGap) / rows;
  for (let r = 0; r < rows; r++) {
    const a = items[r * 2], b = items[r * 2 + 1];
    if (!a) break;
    if (r) w.addSpacer(rowGap);
    const row = w.addStack();
    row.layoutHorizontally();
    gridTile(row, a, tileW, tileH);
    row.addSpacer(colGap);
    if (b) gridTile(row, b, tileW, tileH);
  }
  w.addSpacer();
}

/* ---- ring layout: how much of today is done ---- */
function ringImage(frac, px, line, color) {
  const dc = new DrawContext();
  dc.size = new Size(px, px);
  dc.opaque = false;
  dc.respectScreenScale = true;
  const c = px / 2, rad = (px - line) / 2;
  function arc(from, to, col) {
    const p = new Path(), steps = Math.max(2, Math.ceil((to - from) * 90));
    const pts = [];
    for (let i = 0; i <= steps; i++) {
      const a = -Math.PI / 2 + 2 * Math.PI * (from + (to - from) * i / steps);
      pts.push(new Point(c + rad * Math.cos(a), c + rad * Math.sin(a)));
    }
    p.addLines(pts);
    dc.addPath(p);
    dc.setStrokeColor(col);
    dc.setLineWidth(line);
    dc.strokePath();
    // round the ends
    [pts[0], pts[pts.length - 1]].forEach(q => {
      dc.setFillColor(col);
      dc.fillEllipse(new Rect(q.x - line / 2, q.y - line / 2, line, line));
    });
  }
  arc(0, 1, new Color("#8E8E93", 0.25));
  if (frac > 0) arc(0, Math.min(1, frac), color);
  return dc.getImage();
}
function ring(parent, data, px, line) {
  const done = data.items.filter(i => i.done).length, total = data.items.length;
  const all = done === total && total > 0;
  const box = parent.addStack();
  box.size = new Size(px, px);
  box.backgroundImage = ringImage(total ? done / total : 0, px, line, all ? C.green : new Color("#2DD4BF"));
  box.layoutVertically();
  box.centerAlignContent();
  const inner = box.addStack();
  inner.layoutVertically();
  inner.addSpacer();
  [[done + "/" + total, Font.boldRoundedSystemFont(px * 0.24), C.ink], [data.supp ? "pills" : "今日", Font.systemFont(px * 0.11), C.ink2]].forEach(([s, f, col]) => {
    const r = inner.addStack();
    r.layoutHorizontally();
    r.addSpacer();
    const t = r.addText(s); t.font = f; t.textColor = col;
    r.addSpacer();
  });
  inner.addSpacer();
}
function buildRing(w, data, family) {
  if (family === "small") {
    const r = w.addStack(); r.layoutHorizontally(); r.addSpacer(); ring(r, data, 118, 13); r.addSpacer();
    return;
  }
  if (family === "medium") {
    const row = w.addStack();
    row.layoutHorizontally();
    row.centerAlignContent();
    ring(row, data, 118, 13);
    row.addSpacer(16);
    const list = row.addStack();
    list.layoutVertically();
    data.items.slice(0, 5).forEach((it, i) => {
      if (i) list.addSpacer(5);
      const r = list.addStack();
      r.layoutHorizontally();
      r.centerAlignContent();
      dot(r, it, 9);
      r.addSpacer(6);
      const n = r.addText(it.n); n.font = Font.systemFont(12.5); n.textColor = it.done ? C.ink2 : C.ink; n.lineLimit = 1;
      r.addSpacer();
      const s = r.addText(streakText(it, false)); s.font = Font.semiboldSystemFont(11); s.textColor = it.low ? C.red : C.ink2;
    });
    if (data.items.length > 5) { list.addSpacer(3); const m = list.addText("+" + (data.items.length - 5) + " more"); m.font = Font.systemFont(10); m.textColor = C.ink2; }
    return;
  }
  const top = w.addStack(); top.layoutHorizontally(); top.addSpacer(); ring(top, data, 132, 14); top.addSpacer();
  w.addSpacer(12);
  data.items.slice(0, 6).forEach((it, i) => {
    if (i) w.addSpacer(8);
    const r = w.addStack();
    r.layoutHorizontally();
    r.centerAlignContent();
    dot(r, it, 9);
    r.addSpacer(6);
    const n = r.addText(it.n); n.font = Font.systemFont(12.5); n.textColor = C.ink; n.lineLimit = 1;
    r.addSpacer(8);
    r.addSpacer();
    strip(r, it, 14, 12.5, 2.8);
  });
  w.addSpacer();
}

function buildLock(w, data, family) {
  const done = data.items.filter(i => i.done).length, total = data.items.length;
  if (family === "accessoryInline") {
    const best = data.items.slice().sort((a, b) => b.s - a.s)[0];
    w.addText((data.supp ? "💊 " : "▦ ") + done + "/" + total + (best && !data.supp ? " · " + best.n + " " + streakText(best, false) : ""));
    return;
  }
  if (family === "accessoryCircular") {
    w.addSpacer();
    const t = w.addText(done + "/" + total);
    t.font = Font.boldRoundedSystemFont(18); t.centerAlignText();
    const l = w.addText(data.supp ? "pills" : "今日");
    l.font = Font.systemFont(9); l.centerAlignText();
    w.addSpacer();
    return;
  }
  const t = w.addText((data.supp ? "Supplements " : "HabitGrid ") + done + "/" + total);
  t.font = Font.boldSystemFont(13);
  data.items.slice(0, 3).forEach(it => {
    const x = w.addText((it.done ? "● " : "○ ") + it.n + "  " + streakText(it, false));
    x.font = Font.systemFont(11); x.lineLimit = 1;
  });
}

function errorWidget(msg) {
  const w = new ListWidget();
  w.backgroundColor = C.bg;
  const t = w.addText("HabitGrid");
  t.font = Font.boldSystemFont(14); t.textColor = C.ink;
  w.addSpacer(6);
  const m = w.addText(msg);
  m.font = Font.systemFont(11); m.textColor = C.ink2;
  return w;
}

// Daily reminder (Settings › Reminders in the app): each refresh re-plans the notification from the
// latest data, for today if something is still left, and for tomorrow in case the widget doesn't run
// again before then.
async function planReminder(feed) {
  if (typeof Notification === "undefined" || typeof Notification.allPending !== "function") return;
  const ID = "habitgrid-remind";
  const pend = await Notification.allPending();
  const old = pend.map(n => n.identifier).filter(id => String(id).indexOf(ID) === 0);
  if (old.length) await Notification.removePending(old);   // must finish first, or it can remove the new ones
  const at = String(feed.remind || "");
  if (!/^\d\d:\d\d$/.test(at)) return;
  const hh = +at.slice(0, 2), mm = +at.slice(3);
  const now = new Date(), fresh = feed.today === isoDay(now);
  const list = (feed.habits || []).concat(feed.supps || []);
  const left = list.filter(it => !(fresh && (it.done || it.off)));
  const body = n => {
    // the app's plan (most important first, "Reading (12-day streak)") when it's from today
    const top = fresh && Array.isArray(feed.plan) && feed.plan.length ? feed.plan.slice(0, 3) : left.slice(0, 3).map(it => it.n);
    const names = top.join(", ") + (left.length > 3 ? " +" + (left.length - 3) + " more" : "");
    return n === list.length ? "Nothing logged yet today: " + names : n + " of " + list.length + " left today: " + names;
  };
  const plan = async (when, text, tag) => {
    const n = new Notification();
    n.identifier = ID + "-" + tag;
    n.threadIdentifier = ID;
    n.title = "HabitGrid";
    n.body = text;
    if (feed.url) n.openURL = feed.url;
    n.setTriggerDate(when);
    await n.schedule();
  };
  const t = new Date(now); t.setHours(hh, mm, 0, 0);
  if (t > now && left.length) await plan(t, body(left.length), "today");
  const tm = new Date(now); tm.setDate(tm.getDate() + 1); tm.setHours(hh, mm, 0, 0);
  if (list.length) await plan(tm, "Time to check in: " + list.length + (list.length === 1 ? " habit" : " habits") + " to log today", "next");
}

async function main() {
  const family = config.widgetFamily || "medium";
  let w;
  try {
    if (CONFIG.key.indexOf("__") === 0) throw new Error("Copy this script from HabitGrid › cloud button › Home-screen widget.");
    const feed = await loadFeed();
    try { await planReminder(feed); } catch (e) {}
    if (!String(args.widgetParameter || "").trim() && feed.cfg) { P = parseParam(feed.cfg); C = makeC(); }
    const data = catchUp(feed);
    w = new ListWidget();
    if (!data.items.length) throw new Error(P.names.length ? "No habit called “" + P.names.join(", ") + "”." : data.supp ? "No supplements yet." : "No habits yet.");
    if (family.indexOf("accessory") === 0) {
      buildLock(w, data, family);
    } else {
      w.backgroundColor = C.bg;
      w.setPadding(14, 14, 12, 14);
      const fam = family === "extraLarge" ? "large" : family;
      if (P.layout === "grid") buildGrid(w, data, fam);
      else if (P.layout === "ring") buildRing(w, data, fam);
      else if (data.supp && fam === "small") buildSuppSmall(w, data);
      else if (data.supp && fam === "large") buildSuppLarge(w, data);
      else if (data.supp) buildSuppMedium(w, data);
      else if (fam === "small") buildSmall(w, data);
      else if (fam === "large") buildLarge(w, data);
      else buildMedium(w, data);
    }
    if (data.url) w.url = data.url;
  } catch (e) {
    w = errorWidget(e.message);
  }
  w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
  return w;
}

const widget = await main();
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
