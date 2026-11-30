// Delete Cookies Android (Lite / Full modes)
let S = { ...DEFAULTS };
const tabHost = new Map();
const timers = new Map();

async function load() {
  try { S = { ...DEFAULTS, ...(await api.storage.local.get(null)) }; } catch (e) { S = { ...DEFAULTS }; }
  // حماية من إعدادات تالفة
  for (const k of ["sites", "whitelist", "greylist", "locked", "once"]) if (!Array.isArray(S[k])) S[k] = [];
  for (const k of ["modes", "skip", "seen", "pending"]) if (!S[k] || typeof S[k] !== "object" || Array.isArray(S[k])) S[k] = {};
  if (S.mode !== "full") S.mode = "lite";
  if (!(S.delay >= 0)) S.delay = 0;
  if (S.delayUnit !== "s") S.delayUnit = "m";
  if (!["cookies", "storage", "all"].includes(S.preset)) S.preset = "all";
  const now = Date.now(); let dirty = false;
  for (const [k, v] of Object.entries(S.skip)) if (!(v > now)) { delete S.skip[k]; dirty = true; }
  if (dirty) try { await api.storage.local.set({ skip: S.skip }); } catch (e) {}
}
api.storage.onChanged.addListener(load);

const isFull = () => S.mode === "full";
const inList = (list, host) => (list || []).find(s => hostMatches(host, s)) || null;
const isWhite = h => isFull() && !!inList(S.whitelist, h);
const isLocked = c => isFull() && (S.locked || []).some(l => l.name === c.name && l.domain === stripHost(c.domain));
const skipActive = host => Object.entries(S.skip || {}).some(([k, until]) => until > Date.now() && hostMatches(host, k));
const kindOf = host => {
  if (!host || isWhite(host) || skipActive(host)) return null;
  const o = inList(S.once, host); if (o) return { site: o, kind: "wipe", once: true };
  let s = isFull() && inList(S.greylist, host); if (s) return { site: s, kind: "grey" };
  s = inList(S.sites, host); if (s) return { site: s, kind: "wipe" };
  if (isFull() && S.wipeAll) return { site: baseDomain(host), kind: "wipe" };
  return null;
};

async function log(entry) {
  const { log: l = [] } = await api.storage.local.get("log");
  l.unshift({ t: Date.now(), ...entry });
  await api.storage.local.set({ log: l.slice(0, 100) });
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

// mode: cookies | storage | all
async function notifyWipe(site, removed) {
  if (!S.notify || !removed) return;
  try { if (api.notifications) await api.notifications.create("dc-wipe", { type: "basic", title: "Delete Cookies", message: "اتمسح " + removed + " كوكي من " + site }); } catch (e) {}
}
async function clearOnce(site) {
  if (!(S.once || []).some(o => o === site || hostMatches(site, o))) return;
  const once = (S.once || []).filter(o => !(o === site || hostMatches(site, o)));
  S.once = once; try { await api.storage.local.set({ once }); } catch (e) {}
}
async function wipeSite(site, reason, mode) {
  try { return await wipeSiteInner(site, reason, mode); }
  catch (e) { try { await log({ site, reason: "فشل: " + (e && e.message || e), removed: 0, kept: 0, mode: mode || "all" }); } catch (e2) {} return { removed: 0, kept: 0, error: String(e && e.message || e) }; }
}
async function wipeSiteInner(site, reason, mode) {
  mode = mode || S.modes[site] || "all";
  const all = (await allCookies()).filter(c => belongsTo(c, site));
  let removed = 0, kept = 0, hasProtected = false;
  const hosts = new Set([site, "www." + site]);
  for (const c of all) {
    if (isLocked(c) || isWhite(c.domain)) { kept++; hasProtected = true; continue; }
    if (await removeCookie(c)) removed++;
    hosts.add(stripHost(c.domain)); // الساب دومينز بنلاقيها من الكوكيز المخزنة نفسها (من غير history)
  }
  for (const h of tabHost.values()) if (h && hostMatches(h, site)) hosts.add(h);
  // browsingData بتمسح بالاسم الكامل بس (مش بالدومين الأب)، فنجمع كل الهوستات اللي زرتها تحت الموقع
  // أندرويد مفيهوش history: بنستخدم الهوستات اللي شفناها في التبويبات من وقت التثبيت
  const { seen = {} } = await api.storage.local.get("seen");
  for (const h of seen[site] || []) hosts.add(h);
  if (seen[site]) { delete seen[site]; await api.storage.local.set({ seen }); }
  if (mode !== "cookies") {
    const dt = { localStorage: true, indexedDB: true };
    if (mode === "all") Object.assign(dt, { serviceWorkers: true, cache: true, pluginData: true });
    if (!hasProtected) dt.cookies = true;
    try { await api.browsingData.remove({ hostnames: [...hosts] }, dt); } catch (e) {}
  }
  await log({ site, reason, removed, kept, mode });
  if (removed) flashIcon();
  await notifyWipe(site, removed);
  return { removed, kept };
}

const siteOpen = async (site, except) => (await api.tabs.query({})).some(t => t.id !== except && hostMatches(hostOf(t.url) || "", site));

async function rememberHost(site, host) {
  if (!host) return;
  const { seen = {} } = await api.storage.local.get("seen");
  const a = seen[site] || [];
  if (a.includes(host)) return;
  a.push(host); seen[site] = a.slice(-40);
  await api.storage.local.set({ seen });
}
async function scheduleLeave(site, except) {
  if (!S.enabled) return;
  if (await siteOpen(site, except)) return;
  if (!S.delay) { const r = await wipeSite(site, "خروج"); await clearOnce(site); return r; }
  const ms = S.delay * (S.delayUnit === "s" ? 1000 : 60000);
  const { pending = {} } = await api.storage.local.get("pending");
  pending[site] = Date.now() + ms;
  await api.storage.local.set({ pending });
  clearTimeout(timers.get(site));
  timers.set(site, setTimeout(processDue, ms + 200));
  try { api.alarms.create("sweep", { periodInMinutes: 1 }); } catch (e) {}
}
// بينفّذ أي مسح معلّق ميعاده جه. بيشتغل من المؤقت ومن المنبّه (لو أندرويد قفل الإضافة وفتحها)
async function processDue() {
  const { pending = {} } = await api.storage.local.get("pending");
  const now = Date.now(); let changed = false;
  for (const [site, due] of Object.entries(pending)) {
    if (due > now) continue;
    delete pending[site]; changed = true; timers.delete(site);
    if (!(await siteOpen(site))) { await wipeSite(site, "مؤقت " + S.delay + (S.delayUnit === "s" ? " ث" : " د")); await clearOnce(site); }
  }
  if (changed) await api.storage.local.set({ pending });
  if (!Object.keys(pending).length) { try { api.alarms.clear("sweep"); } catch (e) {} }
}
async function cancelTimer(site) {
  if (timers.has(site)) { clearTimeout(timers.get(site)); timers.delete(site); }
  const { pending = {} } = await api.storage.local.get("pending");
  if (site in pending) { delete pending[site]; await api.storage.local.set({ pending }); }
}
try { api.alarms.onAlarm.addListener(a => { if (a.name === "sweep") processDue(); }); } catch (e) {}

api.tabs.onUpdated.addListener(async (id, info) => { try {
  if (!info.url) return;
  const oldK = kindOf(tabHost.get(id)), newHost = hostOf(info.url), newK = kindOf(newHost);
  tabHost.set(id, newHost);
  if (newK) { rememberHost(newK.site, newHost); cancelTimer(newK.site); if (newK.kind === "grey" && !S.greyDirty) api.storage.local.set({ greyDirty: true }); }
  if (oldK && oldK.kind === "wipe" && (!newK || newK.site !== oldK.site)) await scheduleLeave(oldK.site, id);
} catch (e) {} });
api.tabs.onRemoved.addListener(async (id) => { try {
  const k = kindOf(tabHost.get(id));
  tabHost.delete(id);
  if (k && k.kind === "wipe") await scheduleLeave(k.site, id);
} catch (e) {} });

async function wipeGrey(reason) {
  if (!S.enabled || !isFull()) return;
  for (const s of S.greylist || []) if (!isWhite(s)) await wipeSite(s, reason);
  await api.storage.local.set({ greyDirty: false });
}
// أندرويد مفيهوش windows: مسح الرمادية بيحصل أول ما الإضافة تشتغل تاني بعد قفل المتصفح (تحت)
if (api.windows && api.windows.onRemoved) api.windows.onRemoved.addListener(async () => {
  const w = await api.windows.getAll();
  if (w.length === 0) await wipeGrey("قفل المتصفح");
});


// ---- مراجعة الكوكيز المخزنة (بديل الكوكيز اليتيمة على أندرويد: مفيش history)
async function storedDomains() {
  const open = new Set();
  for (const t of await api.tabs.query({})) { const h = hostOf(t.url); if (h) open.add(baseDomain(h)); }
  const by = {};
  for (const c of await allCookies()) {
    const b = baseDomain(c.domain);
    const e = by[b] || (by[b] = { domain: b, count: 0, size: 0, hosts: new Set(), prot: 0 });
    e.count++; e.size += sizeOf(c); e.hosts.add(stripHost(c.domain));
    if (isLocked(c) || isWhite(c.domain)) e.prot++;
  }
  return Object.values(by).map(e => ({
    domain: e.domain, count: e.count, size: e.size, hosts: e.hosts.size, prot: e.prot,
    open: open.has(e.domain), listed: !!(inList(S.sites, e.domain) || inList(S.greylist, e.domain)), white: isWhite(e.domain)
  })).sort((a, b) => b.count - a.count || a.domain.localeCompare(b.domain));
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
  try { await api.downloads.download({ url, filename, saveAs: true }); } catch (e) { await api.downloads.download({ url, filename }); }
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
// ---- معاينة قبل المسح (من غير ما يتمسح حاجة)
async function preview(host) {
  const site = stripHost(host);
  const k = kindOf(site);
  const target = (k && k.site) || (inList(S.sites, site)) || site;
  const mode = S.modes[target] || "all";
  const all = (await allCookies()).filter(c => belongsTo(c, target));
  const prot = all.filter(c => isLocked(c) || isWhite(c.domain));
  const del = all.filter(c => !(isLocked(c) || isWhite(c.domain)));
  const hosts = new Set([target]);
  for (const c of del) hosts.add(stripHost(c.domain));
  for (const h of (S.seen || {})[target] || []) hosts.add(h);
  return {
    site: target, mode, cookies: del.length, protectedCount: prot.length, bytes: del.reduce((n, c) => n + sizeOf(c), 0),
    hosts: [...hosts].slice(0, 12), hostCount: hosts.size, storage: mode !== "cookies", whiteListed: isWhite(site), skipped: skipActive(site),
    names: [...new Set(del.map(c => c.name))].slice(0, 15)
  };
}
const SETTINGS_KEYS = ["mode", "sites", "whitelist", "greylist", "modes", "locked", "enabled", "wipeAll", "delay", "delayUnit", "notify", "preset"];
function settingsText() {
  const o = {}; for (const k of SETTINGS_KEYS) o[k] = S[k];
  return JSON.stringify({ app: "cookie-sweeper", version: 1, settings: o }, null, 2);
}

async function exportSettings() {
  await saveText(settingsText(), "cookie-sweeper-settings.json", "application/json");
  return { ok: true };
}

api.runtime.onMessage.addListener((m) => handle(m).catch(e => ({ error: String(e && e.message || e) })));
async function handle(m) {
  switch (m && m.type) {
    case "wipe": { const s = normalize(m.site); return s ? wipeSite(s, "يدوي", m.mode || "all") : Promise.resolve({ removed: 0 }); }
    case "wipeAllListed": return (async () => { let n = 0; for (const s of [...S.sites, ...(isFull() ? S.greylist : [])]) if (!isWhite(s)) n += (await wipeSite(s, "يدوي (الكل)")).removed; return { removed: n }; })();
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
    case "storedDomains": return storedDomains();
    case "preview": return preview(m.host);
    case "settingsText": return { text: settingsText() };
    case "once": return (async () => {
      const s2 = stripHost(m.site); let once = (S.once || []).filter(x => x !== s2);
      if (m.on) once.push(s2);
      await api.storage.local.set({ once }); return { ok: true };
    })();
    case "skip": return (async () => {
      const s2 = stripHost(m.site); const skip = { ...(S.skip || {}) };
      if (m.on) { const d = new Date(); d.setHours(24, 0, 0, 0); skip[s2] = d.getTime(); cancelTimer(s2); } else delete skip[s2];
      await api.storage.local.set({ skip }); return { ok: true, until: skip[s2] || 0 };
    })();
    case "wipeDomains": return (async () => { let n = 0; for (const d of (m.domains || []).slice(0, 500)) { const r = await wipeSite(baseDomain(d), "مراجعة يدوية", "all"); n += r.removed; } return { removed: n }; })();
  }
}

(async () => {
  await load();
  for (const t of await api.tabs.query({})) tabHost.set(t.id, hostOf(t.url));
  // أول تشغيل: نفّذ اللي معلّق (أندرويد بيقفل الإضافة كتير) وجدول الباقي
  await processDue();
  const { pending = {} } = await api.storage.local.get("pending");
  for (const [site, due] of Object.entries(pending)) timers.set(site, setTimeout(processDue, Math.max(0, due - Date.now()) + 200));
  if (Object.keys(pending).length) { try { api.alarms.create("sweep", { periodInMinutes: 1 }); } catch (e) {} }
  if (S.greyDirty && !(await api.tabs.query({})).some(t => kindOf(hostOf(t.url)) && kindOf(hostOf(t.url)).kind === "grey")) await wipeGrey("بدء المتصفح");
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
