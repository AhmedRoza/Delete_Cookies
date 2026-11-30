// Delete Cookies Full
let S = { ...DEFAULTS };
const tabHost = new Map();
const timers = new Map();

async function load() { S = { ...DEFAULTS, ...(await api.storage.local.get(null)) }; }
api.storage.onChanged.addListener(load);

const inList = (list, host) => (list || []).find(s => hostMatches(host, s)) || null;
const isWhite = h => !!inList(S.whitelist, h);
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
async function wipeSite(site, reason, mode) {
  mode = mode || S.modes[site] || "all";
  const all = (await allCookies()).filter(c => belongsTo(c, site));
  let removed = 0, kept = 0, hasProtected = false;
  const hosts = new Set([site, "www." + site]);
  for (const c of all) {
    if (isLocked(c) || isWhite(c.domain)) { kept++; hasProtected = true; continue; }
    if (await removeCookie(c)) removed++;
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
  await log({ site, reason, removed, kept, mode });
  return { removed, kept };
}

const siteOpen = async (site, except) => (await api.tabs.query({})).some(t => t.id !== except && hostMatches(hostOf(t.url) || "", site));

async function scheduleLeave(site, except) {
  if (!S.enabled) return;
  if (await siteOpen(site, except)) return;
  if (!S.delay) return wipeSite(site, "خروج");
  const ms = S.delay * (S.delayUnit === "s" ? 1000 : 60000);
  clearTimeout(timers.get(site));
  timers.set(site, setTimeout(async () => {
    timers.delete(site);
    await unpend(site);
    if (!(await siteOpen(site))) await wipeSite(site, "مؤقت " + S.delay + (S.delayUnit === "s" ? " ث" : " د"));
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
});
api.tabs.onRemoved.addListener(async (id) => {
  const k = kindOf(tabHost.get(id));
  tabHost.delete(id);
  if (k && k.kind === "wipe") await scheduleLeave(k.site, id);
});

async function wipeGrey(reason) {
  if (!S.enabled) return;
  for (const s of S.greylist || []) if (!isWhite(s)) await wipeSite(s, reason);
  await api.storage.local.set({ greyDirty: false });
}
api.windows.onRemoved.addListener(async () => {
  const w = await api.windows.getAll();
  if (w.length === 0) await wipeGrey("قفل المتصفح");
});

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
  let n = 0;
  for (const c of r.list) if (await removeCookie(c)) n++;
  await log({ site: "(كوكيز الجهات اللي مزرتهاش)", reason: "يتيمة", removed: n, kept: 0, mode: "cookies" });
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
  const o = {}; for (const k of Object.keys(DEFAULTS)) if (!["greyDirty", "pending"].includes(k)) o[k] = S[k];
  await saveText(JSON.stringify({ app: "cookie-sweeper", version: 1, settings: o }, null, 2), "cookie-sweeper-settings.json", "application/json");
  return { ok: true };
}

api.runtime.onMessage.addListener((m) => {
  switch (m && m.type) {
    case "wipe": { const s = normalize(m.site); return s ? wipeSite(s, "يدوي", m.mode || "all") : Promise.resolve({ removed: 0 }); }
    case "wipeAllListed": return (async () => { let n = 0; for (const s of [...S.sites, ...S.greylist]) if (!isWhite(s)) n += (await wipeSite(s, "يدوي (الكل)")).removed; return { removed: n }; })();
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
  }
});

(async () => {
  await load();
  for (const t of await api.tabs.query({})) tabHost.set(t.id, hostOf(t.url));
  // أول تشغيل بعد فتح المتصفح: نفّذ اللي كان معلّق
  for (const s of S.pending || []) if (!(await siteOpen(s))) await wipeSite(s, "معلّق من قبل القفل");
  await api.storage.local.set({ pending: [] });
  if (S.greyDirty && !(await api.tabs.query({})).some(t => kindOf(hostOf(t.url)) && kindOf(hostOf(t.url)).kind === "grey")) await wipeGrey("بدء المتصفح");
  if (S.orphanAuto) await orphanClean();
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
