// Delete Cookies Full
let S = { ...DEFAULTS };
const tabHost = new Map();
const timers = new Map();

async function load() {
  S = { ...DEFAULTS, ...(await api.storage.local.get(null)) };
  syncMenu();
  try { api.idle.setDetectionInterval(Math.max(15, Number(S.idleSeconds) || 60)); } catch (e) {}
  // a pause, a new whitelist entry or a locked site must show on the icon at once
  scheduleBadge(350);
}
api.storage.onChanged.addListener(load);

// ---- right-click entry, so a site can be handled without the popup
const CTX = { white: "dc-white", clear: "dc-clear", lock: "dc-lock" };
let menuLang = null;
function syncMenu() {
  const lang = S.lang === "en" ? "en" : "ar";
  if (lang === menuLang) return;
  menuLang = lang;
  // the browser draws these three, so their titles live here
  const t = lang === "en"
    ? { white: "Add to whitelist", clear: "Clear this site's cookies now", lock: "Lock this site's cookies" }
    : { white: "ضيفه للقايمة البيضاء", clear: "امسح كوكيز الموقع ده دلوقتي", lock: "اقفل كوكيز الموقع ده" };
  try {
    api.menus.removeAll(() => {
      const mk = (id, title, extra) => api.menus.create(Object.assign({
        id, title, contexts: ["page", "selection", "link", "image"],
        documentUrlPatterns: ["http://*/*", "https://*/*"]
      }, extra || {}), () => { void api.runtime.lastError; });
      mk(CTX.clear, t.clear);
      mk(CTX.white, t.white);
      mk(CTX.lock, t.lock);
    });
  } catch (e) {}
}
api.menus.onClicked.addListener(async (info, tab) => {
  const host = hostOf(info.pageUrl || (tab && tab.url) || "");
  if (!host) return;
  const site = stripHost(host);
  if (info.menuItemId === CTX.clear) await wipeSite(site, { ar: "قائمة الزر الأيمن", en: "right-click menu", code: "menu" });
  else if (info.menuItemId === CTX.white) {
    const w = (S.whitelist || []).slice();
    if (!inList(w, site)) w.push(site);
    await api.storage.local.set({ whitelist: w });
    scheduleBadge(200);
  } else if (info.menuItemId === CTX.lock) {
    const l = (S.siteLock || []).slice();
    const i = l.findIndex(x => hostMatches(site, x) || x === site);
    if (i >= 0) l.splice(i, 1); else l.push(site);
    await api.storage.local.set({ siteLock: l });
    scheduleBadge(200);
  }
});

const inList = (list, host) => (list || []).find(s => hostMatches(host, s)) || null;
const isWhite = h => !!inList(S.whitelist, h) || !!inList(S.siteLock, h);
const isLocked = c => (S.locked || []).some(l => l.name === c.name && l.domain === stripHost(c.domain));
const kindOf = host => {
  if (!host || isWhite(host)) return null;
  let s = inList(S.greylist, host); if (s) return { site: s, kind: "grey" };
  s = inList(S.sites, host); if (s) return { site: s, kind: "wipe" };
  if (S.wipeAll) return { site: baseDomain(host), kind: "wipe" };
  return null;
};

async function log(entry) {
  const { log: l = [] } = await api.storage.local.get("log");
  l.unshift({ t: Date.now(), ...entry });
  await api.storage.local.set({ log: l.slice(0, 100) });
}

async function addStats(site, removed, bytes) {
  if (!removed) return;
  const st = Object.assign({ cleared: 0, bytes: 0, bySite: {}, since: 0 }, S.stats || {});
  st.cleared += removed;
  st.bytes += bytes || 0;
  st.bySite[site] = (st.bySite[site] || 0) + 1;
  if (!st.since) st.since = Date.now();
  const pairs = Object.entries(st.bySite).sort((a, b) => b[1] - a[1]).slice(0, 60);
  st.bySite = Object.fromEntries(pairs);
  await api.storage.local.set({ stats: st });
}

async function allCookies(extra) {
  let stores = [{ id: undefined }];
  try { stores = await api.cookies.getAllCookieStores(); } catch (e) {}
  const out = [];
  for (const st of stores) {
    const base = st.id ? { storeId: st.id } : {};
    const tries = [
      { ...base, firstPartyDomain: null, partitionKey: {} },
      { ...base, firstPartyDomain: null },
      { ...base }
    ];
    for (const q of tries) { try { out.push(...(await api.cookies.getAll(q))); break; } catch (e) {} }
  }
  return out;
}
const topHost = c => { try { return new URL(c.partitionKey.topLevelSite).hostname; } catch (e) { return c.partitionKey && c.partitionKey.topLevelSite; } };
function belongsTo(c, site) {
  return hostMatches(c.domain, site) || (c.firstPartyDomain && hostMatches(c.firstPartyDomain, site)) || (c.partitionKey && hostMatches(topHost(c), site));
}
async function removeCookie(c) {
  const url = (c.secure ? "https://" : "http://") + c.domain.replace(/^\./, "") + c.path;
  const d = { url, name: c.name, storeId: c.storeId };
  if (c.firstPartyDomain !== undefined) d.firstPartyDomain = c.firstPartyDomain;
  if (c.partitionKey) d.partitionKey = c.partitionKey;
  try { return !!(await api.cookies.remove(d)); } catch (e) { return false; }
}

// A clear can be taken back: what came out is kept for half a minute.
const UNDO_MS = 30 * 1000;
const SNAP_MAX = 800;
function snapCookie(c) {
  return {
    name: c.name, value: c.value, domain: c.domain, path: c.path, secure: !!c.secure, httpOnly: !!c.httpOnly,
    sameSite: c.sameSite, expirationDate: c.expirationDate || null, storeId: c.storeId || null,
    firstPartyDomain: c.firstPartyDomain || null, partitionKey: c.partitionKey || null
  };
}
async function saveSnapshot(site, r, mode, cookies, siteEn) {
  if (!cookies.length) return;
  const keep = []; let bytes = 0;
  for (const c of cookies) {
    if (keep.length >= SNAP_MAX) break;
    const sz = (c.name || "").length + (c.value || "").length;
    if (bytes + sz > 1500000) break;
    bytes += sz; keep.push(c);
  }
  const snap = { site, siteEn: siteEn || site, t: Date.now(), mode, reason: r.ar, reasonEn: r.en, code: r.code || "", cookies: keep, partial: keep.length < cookies.length };
  try { await api.storage.local.set({ lastWipe: snap }); } catch (e) {}
}
async function undoLastWipe() {
  const { lastWipe } = await api.storage.local.get("lastWipe");
  if (!lastWipe || !(lastWipe.cookies || []).length) return { ok: false, error: "none" };
  if (Date.now() - lastWipe.t > UNDO_MS) { await api.storage.local.remove("lastWipe"); return { ok: false, error: "expired" }; }
  let restored = 0, failed = 0;
  for (const c of lastWipe.cookies) {
    const d = { url: (c.secure ? "https://" : "http://") + c.domain.replace(/^\./, "") + c.path, name: c.name, value: c.value, path: c.path, secure: !!c.secure, httpOnly: !!c.httpOnly };
    if (c.storeId) d.storeId = c.storeId;
    if (c.expirationDate) d.expirationDate = c.expirationDate;
    if (c.sameSite && c.sameSite !== "unspecified") d.sameSite = c.sameSite;
    if (c.firstPartyDomain) d.firstPartyDomain = c.firstPartyDomain;
    if (c.partitionKey) d.partitionKey = c.partitionKey;
    try { await api.cookies.set(d); restored++; } catch (e) { failed++; }
  }
  await api.storage.local.remove("lastWipe");
  await log({ site: lastWipe.site, siteEn: lastWipe.siteEn, reason: "تراجع", reasonEn: "undo", code: "undo", removed: 0, kept: 0, mode: lastWipe.mode, restored });
  scheduleBadge(200);
  return { ok: true, restored, failed, site: lastWipe.site, partial: !!lastWipe.partial };
}

// mode: cookies | storage | all
async function wipeSite(site, r, mode) {
  mode = mode || S.modes[site] || S.defaultMode || "all";
  const R = typeof r === "string" ? { ar: r, en: r, code: "" } : (r || {});
  const all = (await allCookies()).filter(c => belongsTo(c, site));
  let removed = 0, kept = 0, hasProtected = false, bytes = 0;
  const hosts = new Set(isWild(site) ? [] : [site, "www." + site]);
  const snap = [];
  for (const c of all) {
    if (isLocked(c) || isWhite(c.domain)) { kept++; hasProtected = true; continue; }
    snap.push(snapCookie(c));
    if (await removeCookie(c)) { removed++; bytes += sizeOf(c); }
    hosts.add(stripHost(c.domain));
  }
  for (const h of tabHost.values()) if (h && hostMatches(h, site)) hosts.add(h);
  // browsingData بتمسح بالاسم الكامل بس (مش بالدومين الأب)، فنجمع كل الهوستات اللي زرتها تحت الموقع
  try { for (const it of await api.history.search({ text: site, startTime: 0, maxResults: 5000 })) { const h = hostOf(it.url); if (h && hostMatches(h, site)) hosts.add(h); } } catch (e) {}
  if (mode !== "cookies") {
    const dt = { localStorage: true, indexedDB: true };
    if (mode === "all") Object.assign(dt, { serviceWorkers: true, cache: true, pluginData: true });
    if (!hasProtected) dt.cookies = true;
    try { await api.browsingData.remove({ hostnames: [...hosts] }, dt); } catch (e) {}
  }
  if (removed) flashIcon();
  if (removed) await saveSnapshot(site, R, mode, snap);
  await addStats(site, removed, bytes);
  await log({ site, reason: R.ar, reasonEn: R.en, code: R.code || "", removed, kept, mode });
  if (removed) scheduleBadge(300);
  return { removed, kept };
}

const siteOpen = async (site, except) => (await api.tabs.query({})).some(t => t.id !== except && hostMatches(hostOf(t.url) || "", site));

async function scheduleLeave(site, except) {
  if (!S.enabled || isPaused(S)) return;
  if (await siteOpen(site, except)) return;
  const ms = delayMsOf(S, site);
  if (!ms) return wipeSite(site, { ar: "خروج", en: "left site", code: "leave" });
  clearTimeout(timers.get(site));
  timers.set(site, setTimeout(async () => {
    timers.delete(site);
    await unpend(site);
    if (!(await siteOpen(site))) await wipeSite(site, { ar: "مؤقت " + Math.round(ms / 60000) + " د", en: "timer " + Math.round(ms / 60000) + " min", code: "timer" });
  }, ms));
  const p = new Set(S.pending || []); p.add(site); await api.storage.local.set({ pending: [...p] });
}
async function unpend(site) {
  const { pending = [] } = await api.storage.local.get("pending");
  await api.storage.local.set({ pending: pending.filter(x => x !== site) });
}
function cancelTimer(site) {
  if (timers.has(site)) { clearTimeout(timers.get(site)); timers.delete(site); unpend(site); }
}

api.tabs.onUpdated.addListener(async (id, info) => {
  if (!info.url) return;
  const oldK = kindOf(tabHost.get(id)), newHost = hostOf(info.url), newK = kindOf(newHost);
  tabHost.set(id, newHost);
  if (newK) { cancelTimer(newK.site); if (newK.kind === "grey" && !S.greyDirty) api.storage.local.set({ greyDirty: true }); }
  if (oldK && oldK.kind === "wipe" && (!newK || newK.site !== oldK.site)) await scheduleLeave(oldK.site, id);
  scheduleBadge(400);
});
api.tabs.onRemoved.addListener(async (id) => {
  const k = kindOf(tabHost.get(id));
  tabHost.delete(id);
  if (k && k.kind === "wipe") await scheduleLeave(k.site, id);
  scheduleBadge(400);
});
api.tabs.onActivated.addListener(() => scheduleBadge(200));

async function wipeGrey(reason) {
  if (!S.enabled || isPaused(S)) return;
  const r = reason || { ar: "قفل المتصفح", en: "browser closed", code: "close" };
  for (const s of S.greylist || []) if (!isWhite(s)) await wipeSite(s, r);
  await api.storage.local.set({ greyDirty: false });
}
api.windows.onRemoved.addListener(async () => {
  const w = await api.windows.getAll();
  if (w.length === 0) await wipeGrey({ ar: "قفل المتصفح", en: "browser closed", code: "close" });
});

// ---- idle cleanup: the machine has been left alone
api.idle.onStateChanged.addListener(async (state) => {
  if (state !== "idle" || !S.idleClean || !S.enabled || isPaused(S)) return;
  const open = (await api.tabs.query({})).map(t => hostOf(t.url)).filter(Boolean);
  const isOpen = s => open.some(h => hostMatches(h, s));
  const R = { ar: "الجهاز ساكت", en: "machine idle", code: "idle" };
  for (const s of [...S.sites, ...S.greylist]) if (!isWhite(s) && !isOpen(s)) await wipeSite(s, R);
  if (S.greyDirty) await wipeGrey(R);
});

// ---- the number on the toolbar icon
let badgeT = null;
function scheduleBadge(ms) { clearTimeout(badgeT); badgeT = setTimeout(updateBadge, ms || 500); }
async function updateBadge() {
  try {
    const act = api.action || api.browserAction;
    if (!act || !act.setBadgeText) return;
    const [t] = await api.tabs.query({ active: true, currentWindow: true });
    const host = t ? hostOf(t.url) : null;
    if (!host) { act.setBadgeText({ text: "" }); return; }
    const site = stripHost(host);
    const n = (await allCookies()).filter(c => belongsTo(c, site)).length;
    const paused = isPaused(S);
    act.setBadgeText({ text: paused ? "||" : String(n) });
    act.setBadgeBackgroundColor({ color: paused ? "#8a7350" : isWhite(site) ? "#4c6b2f" : "#6b1d1a" });
    try { act.setBadgeTextColor({ color: "#fbf3e2" }); } catch (e) {}
  } catch (e) {}
}
try { api.cookies.onChanged.addListener(() => scheduleBadge(900)); } catch (e) {}

// ---- كوكيز الجهات اللي مزرتهاش (يتيمة)
async function visitedBases() {
  const set = new Set();
  for (const t of await api.tabs.query({})) { const h = hostOf(t.url); if (h) set.add(baseDomain(h)); }
  const start = Date.now() - (S.orphanDays || 7) * 86400000;
  try {
    for (const it of await api.history.search({ text: "", startTime: start, maxResults: 100000 })) { const h = hostOf(it.url); if (h) set.add(baseDomain(h)); }
  } catch (e) { return null; }
  return set;
}
async function orphanScan() {
  const vis = await visitedBases();
  if (!vis) return { error: "no-history" };
  const list = (await allCookies()).filter(c => !vis.has(baseDomain(c.domain)) && !isWhite(c.domain) && !isLocked(c));
  const by = {};
  for (const c of list) by[baseDomain(c.domain)] = (by[baseDomain(c.domain)] || 0) + 1;
  return { count: list.length, domains: Object.entries(by).sort((a, b) => b[1] - a[1]), list };
}
async function orphanClean() {
  const r = await orphanScan();
  if (r.error) return r;
  let n = 0, bytes = 0; const snap = [];
  for (const c of r.list) { snap.push(snapCookie(c)); if (await removeCookie(c)) { n++; bytes += sizeOf(c); } }
  const R = { ar: "يتيمة", en: "orphaned", code: "orphan" };
  if (n) await saveSnapshot("(كوكيز الجهات اللي مزرتهاش)", R, "cookies", snap, "orphaned cookies");
  await addStats("(orphaned)", n, bytes);
  await log({ site: "(كوكيز الجهات اللي مزرتهاش)", siteEn: "orphaned cookies", reason: R.ar, reasonEn: R.en, code: R.code, removed: n, kept: 0, mode: "cookies" });
  if (n) scheduleBadge(300);
  return { removed: n };
}

// ---- فحص / تصدير
async function inspect(host) {
  const site = stripHost(host);
  const list = (await allCookies()).filter(c => belongsTo(c, site) || hostMatches(site, stripHost(c.domain)));
  return list.map(c => ({
    name: c.name, value: c.value, domain: c.domain, path: c.path, secure: c.secure, httpOnly: c.httpOnly,
    sameSite: c.sameSite, session: !!c.session, expires: c.expirationDate || null, size: sizeOf(c), locked: isLocked(c),
    thirdParty: !hostMatches(c.domain, site) && !hostMatches(site, stripHost(c.domain)),
    storeId: c.storeId, firstPartyDomain: c.firstPartyDomain, partitionKey: c.partitionKey
  })).sort((a, b) => a.domain.localeCompare(b.domain) || a.name.localeCompare(b.name));
}
function netscape(cookies) {
  const L = ["# Netscape HTTP Cookie File", "# This file is generated by Delete Cookies. Do not share it: it contains your login sessions.", ""];
  for (const c of cookies) {
    L.push([(c.httpOnly ? "#HttpOnly_" : "") + c.domain, c.domain.startsWith(".") ? "TRUE" : "FALSE", c.path,
      c.secure ? "TRUE" : "FALSE", c.expirationDate ? Math.floor(c.expirationDate) : 0, c.name, c.value].join("\t"));
  }
  return L.join("\n") + "\n";
}
async function saveText(text, filename, mime) {
  const url = URL.createObjectURL(new Blob([text], { type: mime || "text/plain" }));
  await api.downloads.download({ url, filename, saveAs: true });
  setTimeout(() => URL.revokeObjectURL(url), 120000);
}
async function cookiesText(site) {
  site = normalize(site);
  if (!site) return { ok: false, count: 0 };
  const list = (await allCookies()).filter(c => hostMatches(c.domain, site) && !c.partitionKey);
  const seen = new Set(), uniq = [];
  for (const c of list) { const k = c.domain + "|" + c.path + "|" + c.name; if (!seen.has(k)) { seen.add(k); uniq.push(c); } }
  if (!uniq.length) return { ok: false, count: 0 };
  return { ok: true, count: uniq.length, text: netscape(uniq), site };
}
async function exportCookies(site) {
  site = normalize(site);
  if (!site) return { ok: false };
  const list = (await allCookies()).filter(c => hostMatches(c.domain, site) && !c.partitionKey);
  const seen = new Set(), uniq = [];
  for (const c of list) { const k = c.domain + "|" + c.path + "|" + c.name; if (!seen.has(k)) { seen.add(k); uniq.push(c); } }
  if (!uniq.length) return { ok: false, count: 0 };
  await saveText(netscape(uniq), "cookies-" + site + ".txt");
  return { ok: true, count: uniq.length };
}
async function exportSettings() {
  const o = {}; for (const k of Object.keys(DEFAULTS)) if (!["greyDirty", "pending", "stats"].includes(k)) o[k] = S[k];
  await saveText(JSON.stringify({ app: "cookie-sweeper", version: 2, settings: o }, null, 2), "cookie-sweeper-settings.json", "application/json");
  return { ok: true };
}

api.runtime.onMessage.addListener((m) => {
  switch (m && m.type) {
    case "wipe": { const s = normalize(m.site); return s ? wipeSite(s, { ar: "يدوي", en: "manual", code: "manual" }, m.mode || "all") : Promise.resolve({ removed: 0 }); }
    case "wipeAllListed": return (async () => { let n = 0; for (const s of [...S.sites, ...S.greylist]) if (!isWhite(s)) n += (await wipeSite(s, { ar: "يدوي (الكل)", en: "manual (all)", code: "manualAll" })).removed; return { removed: n }; })();
    case "inspect": return inspect(m.host);
    case "removeCookie": return removeCookie(m.cookie).then(ok => ({ ok }));
    case "lock": return (async () => {
      let l = (S.locked || []).filter(x => !(x.domain === stripHost(m.domain) && x.name === m.name));
      if (m.on) l.push({ domain: stripHost(m.domain), name: m.name });
      await api.storage.local.set({ locked: l }); return { ok: true };
    })();
    case "cookiesText": return cookiesText(m.site);
    case "exportCookies": return exportCookies(m.site);
    case "exportSettings": return exportSettings();
    case "orphanScan": return orphanScan().then(r => r.error ? r : { count: r.count, domains: r.domains.slice(0, 40) });
    case "orphanClean": return orphanClean();
    case "undo": return undoLastWipe();
    case "lastWipe": return api.storage.local.get("lastWipe").then(o => o.lastWipe || null);
    case "badge": return updateBadge().then(() => ({ ok: true }));
  }
});

api.runtime.onInstalled.addListener(async (info) => {
  await load();
  const ver = api.runtime.getManifest().version;
  if (info.reason === "install") {
    await api.storage.local.set({ firstRunDone: true, seenVersion: ver });
    try { api.tabs.create({ url: api.runtime.getURL("welcome.html") }); } catch (e) {}
  } else if (info.reason === "update") {
    const { seenVersion = "" } = await api.storage.local.get("seenVersion");
    if (seenVersion !== ver) { try { api.tabs.create({ url: api.runtime.getURL("whatsnew.html") }); } catch (e) {} }
  }
});

(async () => {
  await load();
  for (const t of await api.tabs.query({})) tabHost.set(t.id, hostOf(t.url));
  // أول تشغيل بعد فتح المتصفح: نفّذ اللي كان معلّق
  if (!isPaused(S)) for (const s of S.pending || []) if (!(await siteOpen(s))) await wipeSite(s, { ar: "معلّق من قبل القفل", en: "pending from before close", code: "pending" });
  await api.storage.local.set({ pending: [] });
  if (S.greyDirty && !isPaused(S) && !(await api.tabs.query({})).some(t => kindOf(hostOf(t.url)) && kindOf(hostOf(t.url)).kind === "grey")) await wipeGrey({ ar: "بدء المتصفح", en: "browser start", code: "start" });
  if (S.orphanAuto && !isPaused(S)) await orphanClean();
  scheduleBadge(600);
})();


// ---- أنيميشن أيقونة شريط الأدوات عند المسح (8 إطارات، قابل للإيقاف من الإعدادات animIcon)
let _flashing = false;
async function flashIcon() {
  if (_flashing) return;
  try {
    const act = api.action || api.browserAction;
    if (!act || !act.setIcon) return;
    const { animIcon = true } = await api.storage.local.get("animIcon");
    if (animIcon === false) return;
    _flashing = true;
    const K = [48, 96], P = (pre) => { const o = {}; for (const k of K) o[k] = "icons/" + pre + "-" + k + ".png"; return o; };
    for (let i = 1; i <= 8; i++) { await act.setIcon({ path: P("f" + i) }); await new Promise(r => setTimeout(r, 85)); }
    await act.setIcon({ path: (() => { const o = {}; for (const k of K) o[k] = "icons/icon-" + k + ".png"; return o; })() });
  } catch (e) {} finally { _flashing = false; }
}
