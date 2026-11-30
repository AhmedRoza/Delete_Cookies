// يمسح كوكيز + بيانات المواقع المحددة فقط، عند مغادرة الموقع أو قفل آخر تاب له.
const api = typeof browser !== "undefined" ? browser : chrome;
let sites = [];
const tabHost = new Map(); // tabId -> hostname

function hostOf(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase() : null; } catch (e) { return null; }
}
function normalize(s) {
  s = (s || "").trim().toLowerCase();
  if (!s) return null;
  if (!/^[a-z]+:\/\//.test(s)) s = "http://" + s;
  try { return new URL(s).hostname.replace(/^www\./, "") || null; } catch (e) { return null; }
}
function matchSite(host) {
  if (!host) return null;
  const h = host.replace(/^www\./, "");
  return sites.find(s => h === s || h.endsWith("." + s)) || null;
}
async function loadSites() {
  const r = await api.storage.local.get({ sites: [], enabled: true });
  sites = (r.sites || []).map(normalize).filter(Boolean);
  enabled = r.enabled !== false;
}
let enabled = true;
api.storage.onChanged.addListener(loadSites);

async function wipeSite(site) {
  let removed = 0;
  const hosts = new Set([site, "www." + site]);
  const under = h => { h = h.replace(/^www\./, ""); return h === site || h.endsWith("." + site); };
  let stores = [{ id: undefined }];
  try { stores = await api.cookies.getAllCookieStores(); } catch (e) {}
  for (const st of stores) {
    let all = [];
    const base = st.id ? { storeId: st.id } : {};
    const tries = [
      { ...base, firstPartyDomain: null, partitionKey: {} },
      { ...base, firstPartyDomain: null },
      { ...base }
    ];
    for (const q of tries) { try { all = await api.cookies.getAll(q); break; } catch (e) {} }
    const isSite = h => { h = (h || "").replace(/^\./, "").replace(/^www\./, "").toLowerCase(); return h === site || h.endsWith("." + site); };
    const topHost = c => { try { return new URL(c.partitionKey.topLevelSite).hostname; } catch (e) { return c.partitionKey && c.partitionKey.topLevelSite; } };
    // الكوكيز بتاعة الدومين + بتاعة السبدومينات + أي كوكي طرف تالت متخزن تحت الموقع ده
    const list = all.filter(c => isSite(c.domain) || isSite(c.firstPartyDomain) || (c.partitionKey && isSite(topHost(c))));
    for (const c of list) {
      hosts.add(c.domain.replace(/^\./, "").toLowerCase());
      const url = (c.secure ? "https://" : "http://") + c.domain.replace(/^\./, "") + c.path;
      const d = { url, name: c.name, storeId: c.storeId };
      if (c.firstPartyDomain !== undefined) d.firstPartyDomain = c.firstPartyDomain;
      if (c.partitionKey) d.partitionKey = c.partitionKey;
      try { if (await api.cookies.remove(d)) removed++; } catch (e) {}
    }
  }
  // browsingData بتمسح بالاسم الكامل بس، فنجمع كل الهوستات تحت الموقع (تبويبات + سجل التصفح)
  try { for (const t of await api.tabs.query({})) { const h = hostOf(t.url); if (h && under(h)) hosts.add(h); } } catch (e) {}
  try { for (const it of await api.history.search({ text: site, startTime: 0, maxResults: 5000 })) { const h = hostOf(it.url); if (h && under(h)) hosts.add(h); } } catch (e) {}
  try {
    await api.browsingData.remove(
      { hostnames: [...hosts] },
      { cookies: true, localStorage: true, indexedDB: true, serviceWorkers: true, cache: true, pluginData: true }
    );
  } catch (e) {}
  if (removed) flashIcon();
  return removed;
}

async function siteStillOpen(site, exceptTabId) {
  const tabs = await api.tabs.query({});
  return tabs.some(t => t.id !== exceptTabId && matchSite(hostOf(t.url)) === site);
}
async function maybeWipe(site, exceptTabId) {
  if (!enabled || !site) return;
  if (await siteStillOpen(site, exceptTabId)) return;
  await wipeSite(site);
}

api.tabs.onUpdated.addListener(async (id, info, tab) => {
  if (!info.url) return;
  const oldHost = tabHost.get(id);
  const newHost = hostOf(info.url);
  tabHost.set(id, newHost);
  const oldSite = matchSite(oldHost), newSite = matchSite(newHost);
  if (oldSite && oldSite !== newSite) await maybeWipe(oldSite, id);
});
api.tabs.onRemoved.addListener(async (id) => {
  const site = matchSite(tabHost.get(id));
  tabHost.delete(id);
  if (site) await maybeWipe(site, id);
});
api.commands.onCommand.addListener(async (cmd) => {
  if (cmd !== "wipe-current") return;
  const [t] = await api.tabs.query({ active: true, currentWindow: true });
  const site = t && matchSite(hostOf(t.url));
  if (site) { await wipeSite(site); api.tabs.reload(t.id); }
});
api.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "wipe") { const s = normalize(msg.site); return s ? wipeSite(s).then(n => ({ ok: true, removed: n })) : Promise.resolve({ ok: false }); }
});

(async () => {
  await loadSites();
  const tabs = await api.tabs.query({});
  for (const t of tabs) tabHost.set(t.id, hostOf(t.url));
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
