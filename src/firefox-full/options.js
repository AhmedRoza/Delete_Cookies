const $ = id => document.getElementById(id);
const MODE_KEYS = { cookies: "modeCookies", storage: "modeStorage", all: "modeAll" };
const LEVEL_KEYS = { clear: "levelClear", grey: "levelGrey", white: "levelWhite", off: "levelOff" };
const PRESET_KEYS = { strict: "presetStrict", balanced: "presetBalanced", relaxed: "presetRelaxed" };
const PRESET_DESC = { strict: "presetStrictDesc", balanced: "presetBalancedDesc", relaxed: "presetRelaxedDesc" };
const UNDO_MS = 30 * 1000;
const Q = { rules: "", log: "" };

async function get() { return { ...DEFAULTS, ...(await api.storage.local.get(null)) }; }
const send = m => api.runtime.sendMessage(m);

function levelOf(S, site) {
  if ((S.whitelist || []).includes(site)) return "white";
  if ((S.greylist || []).includes(site)) return "grey";
  if ((S.sites || []).includes(site)) return "clear";
  return "off";
}
function everySite(S) {
  return [...new Set([...(S.sites || []), ...(S.whitelist || []), ...(S.greylist || [])])].sort((a, b) => a.localeCompare(b));
}
function conflictsOf(S) {
  const m = new Map();
  const add = (arr, name) => (arr || []).forEach(s => { if (!m.has(s)) m.set(s, []); m.get(s).push(name); });
  add(S.sites, "clear"); add(S.greylist, "grey"); add(S.whitelist, "white");
  return [...m.entries()].filter(([, l]) => l.length > 1).map(([site, lists]) => ({ site, lists }));
}
async function setLevel(site, level) {
  const S = await get();
  const sites = (S.sites || []).filter(x => x !== site), grey = (S.greylist || []).filter(x => x !== site), white = (S.whitelist || []).filter(x => x !== site);
  if (level === "clear") sites.push(site);
  else if (level === "grey") grey.push(site);
  else if (level === "white") white.push(site);
  await api.storage.local.set({ sites, greylist: grey, whitelist: white });
}

// ---------- the rules table
async function renderRules() {
  const S = await get();
  const body = $("rules-body"); body.textContent = "";
  const q = (Q.rules || "").trim().toLowerCase();
  const sites = everySite(S).filter(s => !q || s.toLowerCase().includes(q));
  for (const site of sites) {
    const level = levelOf(S, site);
    const tr = document.createElement("tr");

    const td1 = document.createElement("td"); const n = document.createElement("span"); n.className = "n"; n.textContent = site; td1.append(n);

    const td2 = document.createElement("td");
    const lv = document.createElement("select"); lv.className = "lv"; lv.title = T("tipLevel");
    for (const k of Object.keys(LEVEL_KEYS)) { const o = document.createElement("option"); o.value = k; o.textContent = T(LEVEL_KEYS[k]); lv.append(o); }
    lv.value = level;
    lv.onchange = () => setLevel(site, lv.value);
    td2.append(lv);

    const td3 = document.createElement("td");
    if (level === "clear") {
      const md = document.createElement("select"); md.className = "md"; md.title = T("tipMode");
      for (const k of Object.keys(MODE_KEYS)) { const o = document.createElement("option"); o.value = k; o.textContent = T(MODE_KEYS[k]); md.append(o); }
      md.value = S.modes[site] || S.defaultMode || "all";
      md.onchange = async () => { const x = await get(); x.modes[site] = md.value; await api.storage.local.set({ modes: x.modes }); };
      td3.append(md);
    } else { const s = document.createElement("span"); s.className = "m"; s.textContent = "—"; td3.append(s); }

    const td4 = document.createElement("td");
    const dl = document.createElement("input"); dl.type = "number"; dl.min = "0"; dl.max = "1440"; dl.className = "dl"; dl.title = T("tipSiteDelay");
    const per = (S.siteDelay || {})[site];
    dl.value = per === undefined || per === null || per === "" ? "" : per;
    dl.placeholder = String(S.delay || 0);
    dl.onchange = async () => {
      const x = await get(); const map = { ...(x.siteDelay || {}) };
      const v = dl.value.trim();
      if (v === "") delete map[site]; else map[site] = Math.max(0, Math.min(1440, parseInt(v) || 0));
      await api.storage.local.set({ siteDelay: map });
    };
    td4.append(dl);

    const td5 = document.createElement("td");
    const lk = document.createElement("input"); lk.type = "checkbox"; lk.title = T("tipSiteLock");
    lk.checked = (S.siteLock || []).includes(site);
    lk.onchange = async () => {
      const x = await get(); const l = (x.siteLock || []).filter(v => v !== site);
      if (lk.checked) l.push(site);
      await api.storage.local.set({ siteLock: l });
    };
    td5.append(lk);

    const td6 = document.createElement("td"); const act = document.createElement("div"); act.className = "row";
    const w = document.createElement("button"); w.className = "s tiny"; w.textContent = T("wipeNow"); w.title = T("tipWipeRow");
    w.onclick = async () => { const r = await send({ type: "wipe", site, mode: S.modes[site] || S.defaultMode || "all" }); $("msg-rules").textContent = T("wipedN", { n: r.removed || 0 }); refreshUndo(); };
    const d = document.createElement("button"); d.className = "s tiny"; d.textContent = T("del"); d.title = T("tipDelRow");
    d.onclick = async () => {
      const x = await get();
      const o = { sites: (x.sites || []).filter(v => v !== site), whitelist: (x.whitelist || []).filter(v => v !== site), greylist: (x.greylist || []).filter(v => v !== site), siteLock: (x.siteLock || []).filter(v => v !== site) };
      const map = { ...(x.siteDelay || {}) }; delete map[site]; o.siteDelay = map;
      await api.storage.local.set(o);
    };
    act.append(w, d); td6.append(act);

    tr.append(td1, td2, td3, td4, td5, td6); body.append(tr);
  }
  if (!sites.length) {
    const tr = document.createElement("tr"); const td = document.createElement("td"); td.colSpan = 6; td.className = "m"; td.textContent = T("noMatch"); tr.append(td); body.append(tr);
  }
  renderConflicts(S);
}

function renderConflicts(S) {
  const box = $("conflicts"); box.textContent = "";
  const list = conflictsOf(S);
  if (!list.length) { box.hidden = true; return; }
  box.hidden = false;
  const h = document.createElement("div"); h.className = "ctitle"; h.textContent = T("conflictTitle", { n: list.length });
  const help = document.createElement("p"); help.className = "m"; help.textContent = T("conflictHelp");
  box.append(h, help);
  for (const c of list) {
    const row = document.createElement("div"); row.className = "crow";
    const s = document.createElement("span"); s.className = "n"; s.textContent = c.site;
    row.append(s);
    const order = ["white", "grey", "clear"];
    const winner = order.find(k => c.lists.includes(k));
    for (const lv of c.lists.filter(x => x !== winner)) {
      const b = document.createElement("button"); b.className = "s tiny";
      b.textContent = T("conflictRemove", { list: T(LEVEL_KEYS[lv]) });
      b.onclick = () => setLevel(c.site, winner);
      row.append(b);
    }
    box.append(row);
  }
}

// ---------- pause and presets
async function renderPause(S) {
  const u = S.pauseUntil || 0;
  const on = u === -1 || (u > 0 && Date.now() < u);
  $("pausestate").textContent = !on ? T("pauseOff") : u === -1 ? T("pauseForever") : T("pauseUntil", { when: fmtTime(u) });
  $("pause-r").hidden = !on;
  $("pausebox").classList.toggle("on", on);
}
async function setPause(until, key) {
  await api.storage.local.set({ pauseUntil: until });
  $("gmsg").textContent = T(key);
  refresh();
}
$("pause-h").onclick = () => setPause(Date.now() + 3600000, "pausedSetHour");
$("pause-t").onclick = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return setPause(d.getTime(), "pausedSetTomorrow"); };
$("pause-f").onclick = () => setPause(-1, "pausedSetForever");
$("pause-r").onclick = () => setPause(0, "resumed");

async function applyPreset(name) {
  await api.storage.local.set({ ...PRESETS[name], preset: name });
  $("gmsg").textContent = T("presetApplied", { name: T(PRESET_KEYS[name]) });
  refresh();
}
$("p-strict").onclick = () => applyPreset("strict");
$("p-balanced").onclick = () => applyPreset("balanced");
$("p-relaxed").onclick = () => applyPreset("relaxed");

function renderPreset(S) {
  const name = PRESET_KEYS[S.preset] ? S.preset : "balanced";
  $("presetnow").textContent = T("presetNow", { name: T(PRESET_KEYS[name]) });
  $("presetdesc").textContent = T(PRESET_DESC[name]);
  for (const k of Object.keys(PRESET_KEYS)) $("p-" + k).classList.toggle("on", k === name);
}

// ---------- statistics
function renderStats(S) {
  const st = S.stats || {};
  $("st-cleared").textContent = st.cleared || 0;
  $("st-bytes").textContent = fmtBytes(st.bytes || 0);
  $("st-since").textContent = st.since ? T("statSince", { date: fmtDate(st.since) }) : "";
  const top = Object.entries(st.bySite || {}).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const ol = $("st-top"); ol.textContent = "";
  if (!top.length) { const li = document.createElement("li"); li.className = "m"; li.textContent = T("statEmpty"); ol.append(li); return; }
  for (const [site, n] of top) {
    const li = document.createElement("li"); const a = document.createElement("span"); a.className = "n"; a.textContent = site;
    const b = document.createElement("span"); b.className = "m"; b.textContent = n;
    li.append(a, b); ol.append(li);
  }
}
$("st-reset").onclick = async () => {
  await api.storage.local.set({ stats: { cleared: 0, bytes: 0, bySite: {}, since: 0 } });
  $("stmsg").textContent = T("statsResetDone");
};

// ---------- log
async function renderLog() {
  const { log = [] } = await api.storage.local.get("log"); const ul = $("log"); ul.textContent = "";
  const q = (Q.log || "").trim().toLowerCase();
  let shown = 0;
  for (const e of log) {
    const r = reasonText(e), site = siteText(e);
    if (q && !(site + " " + r).toLowerCase().includes(q)) continue;
    const li = document.createElement("li"); const a = document.createElement("span"); a.className = "n"; a.textContent = site;
    const b = document.createElement("span"); b.className = "m";
    b.textContent = fmtTime(e.t) + " | " + r + " | " + (e.code === "undo" && e.restored ? T("undoDone", { n: e.restored }) : T("logRemoved", { n: e.removed })) + (e.kept ? " | " + T("logKept", { k: e.kept }) : "");
    li.append(a, b); ul.append(li); shown++;
  }
  if (!shown && q) { const li = document.createElement("li"); li.className = "m"; li.textContent = T("noMatch"); ul.append(li); }
}
$("clog").onclick = async () => { await api.storage.local.set({ log: [] }); renderLog(); };
$("q-log").addEventListener("input", () => { Q.log = $("q-log").value; renderLog(); });

// ---------- the take-it-back strip
let undoFlash = null;
async function refreshUndo() {
  const box = $("undobox");
  if (undoFlash && Date.now() < undoFlash.until) { box.hidden = false; $("undoinfo").textContent = undoFlash.text; return; }
  undoFlash = null;
  const { lastWipe } = await api.storage.local.get("lastWipe");
  const ok = lastWipe && lastWipe.t && Date.now() - lastWipe.t <= UNDO_MS && (lastWipe.cookies || []).length;
  if (!ok) { box.hidden = true; return; }
  box.hidden = false;
  const secs = Math.max(0, Math.round((Date.now() - lastWipe.t) / 1000));
  let info = T("undoInfo", { site: lastWipe.site, n: lastWipe.cookies.length, ago: T("agoS", { n: secs }) });
  if (lastWipe.mode && lastWipe.mode !== "cookies") info += " " + T("undoCookiesOnly");
  if (lastWipe.partial) info += " " + T("undoPartial");
  $("undoinfo").textContent = info;
}
$("undoBtn").onclick = async () => {
  const r = await send({ type: "undo" });
  const ok = r && r.ok;
  undoFlash = { text: ok ? T("undoDone", { n: r.restored }) : T("undoExpired"), until: Date.now() + (ok ? 6000 : 4000) };
  refreshUndo(); renderLog(); setTimeout(refreshUndo, 6200);
};

// ---------- controls
$("lang").onchange = async () => {
  const v = $("lang").value === "en" ? "en" : "ar";
  await api.storage.local.set({ lang: v });
  applyLang(v);
  refresh();
};
$("theme").onchange = async () => {
  const v = ["auto", "light", "dark"].includes($("theme").value) ? $("theme").value : "auto";
  await api.storage.local.set({ theme: v });
  applyTheme(v);
};
$("wall").onchange = () => { if ($("wall").checked && !confirm(T("confirmWall"))) { $("wall").checked = false; return; } api.storage.local.set({ wipeAll: $("wall").checked }); };
$("en").onchange = () => api.storage.local.set({ enabled: $("en").checked });
function saveDelay() { const u = $("dunit").value, mx = u === "s" ? 3600 : 1440; const v = Math.max(0, Math.min(mx, parseInt($("delay").value) || 0)); $("delay").value = v; api.storage.local.set({ delay: v, delayUnit: u }); $("gmsg").textContent = T("saved"); }
$("delay").onchange = saveDelay; $("dunit").onchange = saveDelay;
$("idleclean").onchange = () => api.storage.local.set({ idleClean: $("idleclean").checked });
$("idlesec").onchange = () => { const v = Math.max(15, Math.min(3600, parseInt($("idlesec").value) || 60)); $("idlesec").value = v; api.storage.local.set({ idleSeconds: v }); };
$("odays").onchange = () => { const v = Math.max(1, Math.min(365, parseInt($("odays").value) || 7)); $("odays").value = v; api.storage.local.set({ orphanDays: v }); };
$("oauto").onchange = () => api.storage.local.set({ orphanAuto: $("oauto").checked });

$("add-site").onclick = async () => {
  const n = normalize($("in-site").value); if (!n) return;
  const S = await get();
  if (levelOf(S, n) === "off") await api.storage.local.set({ sites: [...(S.sites || []), n] });
  $("in-site").value = "";
};
$("in-site").addEventListener("keydown", e => { if (e.key === "Enter") $("add-site").click(); });
$("q-rules").addEventListener("input", () => { Q.rules = $("q-rules").value; renderRules(); });
$("wipeall").onclick = async () => { if (!confirm(T("confirmWipeAll"))) return; const r = await send({ type: "wipeAllListed" }); $("msg-rules").textContent = T("wipedAllN", { n: r.removed }); refreshUndo(); };

$("rules-export").onclick = async () => { const S = await get(); $("rulestext").value = rulesText(S); $("msg-text").textContent = T("rulesExported"); };
$("rules-apply").onclick = async () => {
  const parsed = parseRules($("rulestext").value);
  await api.storage.local.set({ sites: parsed.sites, whitelist: parsed.whitelist, greylist: parsed.greylist });
  $("msg-text").textContent = T("rulesApplied", { c: parsed.sites.length, g: parsed.greylist.length, w: parsed.whitelist.length }) + (parsed.bad.length ? " — " + T("rulesBadLines", { n: parsed.bad.length }) : "");
};

$("oscan").onclick = async () => {
  const r = await send({ type: "orphanScan" }); const ul = $("olist"); ul.textContent = "";
  if (r.error) { $("omsg").textContent = T("noHistoryPerm"); return; }
  $("omsg").textContent = T("orphanCount", { n: r.count, m: r.domains.length });
  for (const [d, n] of r.domains) { const li = document.createElement("li"); const a = document.createElement("span"); a.className = "n"; a.textContent = d; const b = document.createElement("span"); b.textContent = n; li.append(a, b); ul.append(li); }
};
$("oclean").onclick = async () => {
  if (!confirm(T("confirmOrphan", { n: $("odays").value }))) return;
  const r = await send({ type: "orphanClean" });
  $("omsg").textContent = r.error ? T("noHistory") : T("wipedAllN", { n: r.removed }); $("olist").textContent = "";
  refreshUndo();
};
$("ex-go").onclick = async () => { const r = await send({ type: "exportCookies", site: $("ex-site").value }); $("exmsg").textContent = r.ok ? T("exportedN", { n: r.count }) : T("noCookies"); };
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
  const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); return ok;
}
$("ex-copy").onclick = async () => { const r = await send({ type: "cookiesText", site: $("ex-site").value }); if (!r.ok) { $("exmsg").textContent = T("noCookies"); return; } $("exmsg").textContent = (await copyText(r.text)) ? T("copiedN", { n: r.count }) : T("copyFail"); };
$("sexp").onclick = () => send({ type: "exportSettings" });
$("simp").onclick = () => $("sfile").click();
$("sfile").onchange = async () => {
  try {
    const j = JSON.parse(await $("sfile").files[0].text()); const s = j.settings;
    if (j.app !== "cookie-sweeper" || !s) throw 0;
    const o = {};
    for (const k of ["sites", "whitelist", "greylist"]) o[k] = (s[k] || []).map(normalize).filter(Boolean);
    o.modes = s.modes && typeof s.modes === "object" ? s.modes : {};
    o.siteDelay = s.siteDelay && typeof s.siteDelay === "object" ? s.siteDelay : {};
    o.siteLock = (s.siteLock || []).map(normalize).filter(Boolean);
    o.locked = (s.locked || []).filter(l => l && l.domain && l.name);
    o.enabled = s.enabled !== false; o.wipeAll = !!s.wipeAll; o.delay = Math.max(0, parseInt(s.delay) || 0); o.delayUnit = s.delayUnit === "s" ? "s" : "m"; o.orphanDays = Math.max(1, parseInt(s.orphanDays) || 7); o.orphanAuto = !!s.orphanAuto;
    o.lang = s.lang === "en" ? "en" : "ar";
    o.theme = ["auto", "light", "dark"].includes(s.theme) ? s.theme : "auto";
    o.preset = PRESET_KEYS[s.preset] ? s.preset : "balanced";
    o.defaultMode = ["cookies", "storage", "all"].includes(s.defaultMode) ? s.defaultMode : "all";
    o.pauseUntil = typeof s.pauseUntil === "number" ? s.pauseUntil : 0;
    o.idleClean = !!s.idleClean; o.idleSeconds = Math.max(15, parseInt(s.idleSeconds) || 60);
    await api.storage.local.set(o);
    $("smsg").textContent = T("imported");
    applyTheme(o.theme); applyLang(o.lang); refresh();
  } catch (e) { $("smsg").textContent = T("badFile"); }
  $("sfile").value = "";
};
$("reset").onclick = async () => {
  if (!confirm(T("confirmReset"))) return;
  const S = await get();
  const o = {
    ...DEFAULTS,
    sites: S.sites || [], whitelist: S.whitelist || [], greylist: S.greylist || [],
    modes: S.modes || {}, siteDelay: S.siteDelay || {}, siteLock: S.siteLock || [], locked: S.locked || [],
    stats: S.stats || DEFAULTS.stats, seenVersion: S.seenVersion || "", firstRunDone: !!S.firstRunDone,
    greyDirty: false, pending: []
  };
  await api.storage.local.set(o);
  $("rmsg").textContent = T("resetDone");
  applyTheme(o.theme); applyLang(o.lang); refresh();
};

// ---------- one pass over everything
async function refresh() {
  const S = await get();
  applyLang(S.lang);
  applyTheme(S.theme);
  $("lang").value = S.lang === "en" ? "en" : "ar";
  $("theme").value = ["auto", "light", "dark"].includes(S.theme) ? S.theme : "auto";
  $("en").checked = S.enabled !== false;
  $("wall").checked = !!S.wipeAll;
  $("delay").value = S.delay;
  $("dunit").value = S.delayUnit || "m";
  $("idleclean").checked = !!S.idleClean;
  $("idlesec").value = S.idleSeconds || 60;
  $("odays").value = S.orphanDays;
  $("oauto").checked = !!S.orphanAuto;
  renderPause(S); renderPreset(S); renderStats(S);
  await renderRules(); renderLog(); refreshUndo();
}

api.storage.onChanged.addListener(() => { refresh(); });
(async () => { const el = document.getElementById("anim"); const r = await api.storage.local.get({ animIcon: true }); el.checked = r.animIcon !== false; el.onchange = () => api.storage.local.set({ animIcon: el.checked }); })();
refresh();
