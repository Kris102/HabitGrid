// HabitGrid widget for Scriptable (https://scriptable.app)
// Copy this from HabitGrid › cloud button › Home-screen widget (it fills in the three values below).
// Widget parameter (long-press the widget › Edit Widget › Parameter): empty = habits, "supp" = supplements.
// Works on the home screen (small, medium, large) and the lock screen (circular, rectangular, inline).

const CONFIG = { project: "__PROJECT__", apiKey: "__APIKEY__", key: "__KEY__" };

const fm = FileManager.local();
const CACHE = fm.joinPath(fm.documentsDirectory(), "habitgrid-widget-" + CONFIG.key.slice(0, 6) + ".json");
const C = {
  bg: Color.dynamic(new Color("#FFFFFF"), new Color("#1C1C1E")),
  ink: Color.dynamic(new Color("#000000"), new Color("#FFFFFF")),
  ink2: Color.dynamic(new Color("#3C3C43", 0.6), new Color("#EBEBF5", 0.6)),
  empty: Color.dynamic(new Color("#E9E9EE"), new Color("#2C2C2E")),
  red: new Color("#FF3B30"),
};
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
      if (it.u === "day" && gap >= 2) o.s = 0;
      if (it.left != null) { o.left = Math.max(0, it.left - gap); o.low = o.left < 7; }
    }
    return o;
  };
  return { items: (args.widgetParameter || "").trim().toLowerCase().startsWith("supp") ? feed.supps.map(fix) : feed.habits.map(fix),
           supp: (args.widgetParameter || "").trim().toLowerCase().startsWith("supp"), url: feed.url, stale: feed.stale };
}

function streakText(it, long) {
  if (it.low) return it.left + (long ? " days of pills left" : "d left");
  if (it.u === "wk") return long ? it.s + " wk streak · " + it.wk + " this week" : it.s + "w";
  return long ? it.s + " day streak" : it.s + "d";
}

function cell(stack, it, ch, size) {
  const c = stack.addStack();
  c.size = new Size(size, size);
  c.cornerRadius = Math.max(2, size * 0.26);
  if (ch === "-") { c.backgroundColor = Color.clear(); return; }
  if (ch === "r") {
    c.backgroundColor = C.empty;
    c.centerAlignContent();
    const t = c.addText("•");
    t.font = Font.boldSystemFont(size * 0.7);
    t.textColor = new Color(it.c, 0.8);
    return;
  }
  const lvl = +ch;
  if (!lvl) { c.backgroundColor = C.empty; return; }
  const step = it.m > 4 || it.m < 4 ? Math.max(1, Math.round(lvl / it.m * 4)) : Math.min(lvl, 4);
  c.backgroundColor = new Color(it.c, LEVEL_ALPHA[Math.min(step, 4)]);
}

function strip(parent, it, n, size, gap) {
  const s = parent.addStack();
  s.layoutHorizontally();
  s.spacing = gap;
  it.d.slice(-n).split("").forEach(ch => cell(s, it, ch, size));
  return s;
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

async function main() {
  const family = config.widgetFamily || "medium";
  let w;
  try {
    if (CONFIG.key.indexOf("__") === 0) throw new Error("Copy this script from HabitGrid › cloud button › Home-screen widget.");
    const data = catchUp(await loadFeed());
    w = new ListWidget();
    if (!data.items.length) throw new Error(data.supp ? "No supplements yet." : "No habits yet.");
    if (family.indexOf("accessory") === 0) {
      buildLock(w, data, family);
    } else {
      w.backgroundColor = C.bg;
      w.setPadding(14, 14, 12, 14);
      if (family === "small") buildSmall(w, data);
      else if (family === "large" || family === "extraLarge") buildLarge(w, data);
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
