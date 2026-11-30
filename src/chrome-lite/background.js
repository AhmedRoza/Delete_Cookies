// Delete Cookies Chrome Lite (Manifest V3 service worker)
// الـ service worker بيتقفل ويتفتح، فكل حالة مهمة بتتحفظ في storage (tabHost في storage.session).
const api = chrome;
function hostOf(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase() : null; } catch (e) { return null; }
}
function normalize(s) {
  s = (s || "").trim().toLowerCase();
  if (!s) return null;
  if (!/^[a-z]+:\/\//.test(s)) s = "http://" + s;
  try { return new URL(s).hostname.replace(/^www\./, "") || null; } catch (e) { return null; }
}
async function cfg() {
  const r = await api.storage.local.get({ sites: [], enabled: true });
  return { sites: (Array.isArray(r.sites) ? r.sites : []).map(normalize).filter(Boolean), enabled: r.enabled !== false };
}
const matchIn = (sites, host) => { if (!host) return null; const h = host.replace(/^www\./, ""); return sites.find(s => h === s || h.endsWith("." + s)) || null; };

// ---- tabId -> host، محفوظ عشان يعدّي على إعادة تشغيل الـ worker
let chain = Promise.resolve();
const serial = fn => (chain = chain.then(fn, fn).catch(e => console.warn("dc", e)));
async function getHosts() { const r = await api.storage.session.get({ tabHost: null }); if (r.tabHost) return r.tabHost; return await rebuild(); }
async function rebuild() { const o = {}; for (const t of await api.tabs.query({})) { const h = hostOf(t.url); if (h) o[t.id] = h; } await api.storage.session.set({ tabHost: o }); return o; }
async function putHosts(o) { await api.storage.session.set({ tabHost: o }); }

const isUnder = (h, site) => { h = (h || "").replace(/^\./, "").replace(/^www\./, "").toLowerCase(); return h === site || h.endsWith("." + site); };
async function allCookies() {
  let stores = [{ id: undefined }];
  try { stores = await api.cookies.getAllCookieStores(); } catch (e) {}
  const out = [];
  for (const st of stores) {
    const base = st.id ? { storeId: st.id } : {};
    for (const q of [{ ...base, partitionKey: {} }, { ...base }]) { try { out.push(...(await api.cookies.getAll(q))); break; } catch (e) {} }
  }
  return out;
}
const topHost = c => { try { return new URL(c.partitionKey.topLevelSite).hostname; } catch (e) { return c.partitionKey && c.partitionKey.topLevelSite; } };

async function wipeSite(site) {
  let removed = 0;
  const origins = new Set();
  const addHost = h => { origins.add("https://" + h); origins.add("http://" + h); };
  addHost(site); addHost("www." + site);
  const list = (await allCookies()).filter(c => isUnder(c.domain, site) || (c.partitionKey && isUnder(topHost(c), site)));
  for (const c of list) {
    const dom = c.domain.replace(/^\./, "").toLowerCase();
    addHost(dom);
    const url = (c.secure ? "https://" : "http://") + dom + c.path;
    const d = { url, name: c.name, storeId: c.storeId };
    if (c.partitionKey) d.partitionKey = c.partitionKey;
    try { if (await api.cookies.remove(d)) removed++; } catch (e) {}
  }
  // browsingData في كروم بتشتغل بالـ origin (البروتوكول + الهوست + البورت)، فنجمع كل origin اتزار تحت الموقع
  try { for (const t of await api.tabs.query({})) { const h = hostOf(t.url); if (h && isUnder(h, site)) origins.add(new URL(t.url).origin); } } catch (e) {}
  try { for (const it of await api.history.search({ text: site, startTime: 0, maxResults: 5000 })) { const h = hostOf(it.url); if (h && isUnder(h, site)) origins.add(new URL(it.url).origin); } } catch (e) {}
  const o = [...origins];
  for (let i = 0; i < o.length; i += 200) {
    try { await api.browsingData.remove({ origins: o.slice(i, i + 200) }, { cookies: true, localStorage: true, indexedDB: true, serviceWorkers: true, cacheStorage: true, fileSystems: true }); } catch (e) { console.warn("browsingData", e); }
  }
  if (removed) flashIcon();
  return removed;
}
async function maybeWipe(site, exceptTabId) {
  const c = await cfg();
  if (!c.enabled || !site) return;
  if ((await api.tabs.query({})).some(t => t.id !== exceptTabId && matchIn(c.sites, hostOf(t.url)) === site)) return;
  await wipeSite(site);
}

api.tabs.onUpdated.addListener((id, info) => { if (!info.url) return; serial(async () => {
  const hosts = await getHosts(); const oldHost = hosts[id]; const newHost = hostOf(info.url);
  if (newHost) hosts[id] = newHost; else delete hosts[id];
  await putHosts(hosts);
  const c = await cfg(); const oldSite = matchIn(c.sites, oldHost), newSite = matchIn(c.sites, newHost);
  if (oldSite && oldSite !== newSite) await maybeWipe(oldSite, id);
}); });
api.tabs.onRemoved.addListener(id => { serial(async () => {
  const hosts = await getHosts(); const h = hosts[id]; delete hosts[id]; await putHosts(hosts);
  const c = await cfg(); const site = matchIn(c.sites, h);
  if (site) await maybeWipe(site, id);
}); });
api.commands.onCommand.addListener(cmd => { if (cmd !== "wipe-current") return; serial(async () => {
  const [t] = await api.tabs.query({ active: true, lastFocusedWindow: true });
  const c = await cfg(); const site = t && matchIn(c.sites, hostOf(t.url));
  if (site) { await wipeSite(site); try { await api.tabs.reload(t.id); } catch (e) {} }
}); });
api.runtime.onMessage.addListener((msg, sender, send) => {
  if (msg && msg.type === "wipe") {
    const s = normalize(msg.site);
    if (!s) { send({ ok: false }); return; }
    wipeSite(s).then(n => send({ ok: true, removed: n }), e => send({ ok: false, error: String(e) }));
    return true;
  }
});
api.runtime.onStartup.addListener(() => serial(rebuild));
api.runtime.onInstalled.addListener(() => serial(rebuild));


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
    const K = [16, 32, 48, 128], P = (pre) => { const o = {}; for (const k of K) o[k] = "icons/" + pre + "-" + k + ".png"; return o; };
    for (let i = 1; i <= 8; i++) { await act.setIcon({ path: P("f" + i) }); await new Promise(r => setTimeout(r, 85)); }
    await act.setIcon({ path: (() => { const o = {}; for (const k of K) o[k] = "icons/icon-" + k + ".png"; return o; })() });
  } catch (e) {} finally { _flashing = false; }
}
