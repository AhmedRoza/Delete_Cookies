document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("button"); if (b && (b.id === "wipe" || b.id === "w")) { const l = document.querySelector(".logo"); if (l) { l.classList.remove("burst"); void l.offsetWidth; l.classList.add("burst"); } } });
const $ = id => document.getElementById(id);
const send = m => api.runtime.sendMessage(m);
const UNDO_MS = 30 * 1000;
(async () => {
  const S0 = { ...DEFAULTS, ...(await api.storage.local.get(null)) };
  applyLang(S0.lang); applyTheme(S0.theme);
  const [t] = await api.tabs.query({ active: true, currentWindow: true });
  const qh = new URLSearchParams(location.search).get("host");
  const host = qh || (t && hostOf(t.url));

  if (isPaused(S0)) {
    const u = S0.pauseUntil;
    $("paused").hidden = false;
    $("paused").textContent = u === -1 ? T("pauseForever") : T("pauseUntil", { when: fmtTime(u) });
  }

  async function refreshUndo() {
    const { lastWipe } = await api.storage.local.get("lastWipe");
    const ok = lastWipe && lastWipe.t && Date.now() - lastWipe.t <= UNDO_MS && (lastWipe.cookies || []).length;
    $("undorow").hidden = !ok;
    if (!ok) return;
    const ago = T("agoS", { n: Math.max(0, Math.round((Date.now() - lastWipe.t) / 1000)) });
    $("undoinfo").textContent = T("undoInfo", { site: lastWipe.site, n: lastWipe.cookies.length, ago });
  }
  $("undo").onclick = async () => {
    const r = await send({ type: "undo" });
    const ok = r && r.ok;
    $("undoinfo").textContent = ok ? T("undoDone", { n: r.restored }) : T("undoExpired");
    if (ok && host) { $("undorow").hidden = false; load(); }
    setTimeout(refreshUndo, 4000);
  };
  refreshUndo();

  if (!host) { $("h").textContent = T("pNotSite"); for (const b of document.querySelectorAll("button.big,#white,#addw,#grey,#lock,#exp,#cp")) b.disabled = true; $("opt").onclick = () => { api.runtime.openOptionsPage(); window.close(); }; return; }
  const site = stripHost(host); $("h").textContent = site;

  async function status() {
    const S = { ...DEFAULTS, ...(await api.storage.local.get(null)) };
    const w = S.whitelist.find(s => hostMatches(site, s)), g = S.greylist.find(s => hostMatches(site, s)), m = S.sites.find(s => hostMatches(site, s));
    const locked = (S.siteLock || []).some(s => hostMatches(site, s) || s === site);
    $("st").textContent = locked ? T("stLocked") : w ? T("stWhite") : g ? T("stGrey") : m ? T("stWipe") : S.wipeAll ? T("stWipeAll") : T("stNone");
    $("lock").textContent = locked ? T("unlockSite") : T("lockSite");
    return S;
  }
  async function add(key) { const S = await status(); if (!S[key].includes(site)) S[key].push(site); await api.storage.local.set({ [key]: S[key] }); status(); $("msg").textContent = T("added"); }
  $("white").onclick = () => add("whitelist"); $("addw").onclick = () => add("sites"); $("grey").onclick = () => add("greylist");
  $("lock").onclick = async () => {
    const S = await status();
    const has = (S.siteLock || []).some(s => hostMatches(site, s) || s === site);
    const l = (S.siteLock || []).filter(s => s !== site && !hostMatches(site, s));
    if (!has) l.push(site);
    await api.storage.local.set({ siteLock: l });
    status(); $("msg").textContent = T(has ? "siteUnlocked" : "siteLocked");
  };
  $("wipe").onclick = async () => {
    const S = await status();
    if (S.whitelist.find(s => hostMatches(site, s)) && !confirm(T("confirmWhiteWipe"))) return;
    const r = await send({ type: "wipe", site, mode: "all" }); $("msg").textContent = T("pWiped", { n: r.removed }) + (r.kept ? T("pWipedKept", { k: r.kept }) : ""); api.tabs.reload(t.id); setTimeout(load, 600); refreshUndo();
  };
  $("exp").onclick = async () => { const r = await send({ type: "exportCookies", site: baseSite() }); $("msg").textContent = r.ok ? T("exportedN", { n: r.count }) : T("pNoCookies"); };
  $("cp").onclick = async () => {
    const r = await send({ type: "cookiesText", site });
    if (!r.ok) { $("msg").textContent = T("pNoCookies"); return; }
    let ok = false; try { await navigator.clipboard.writeText(r.text); ok = true; } catch (e) {
      const a = document.createElement("textarea"); a.value = r.text; document.body.append(a); a.select(); try { ok = document.execCommand("copy"); } catch (e2) {} a.remove(); }
    $("msg").textContent = ok ? T("copiedN", { n: r.count }) : T("pCopyFail");
  };
  $("opt").onclick = () => { api.runtime.openOptionsPage(); window.close(); };
  const baseSite = () => site;
  async function load() {
    const list = await send({ type: "inspect", host: site }); $("cnt").textContent = list.length; const box = $("list"); box.textContent = "";
    for (const c of list) {
      const li = document.createElement("li"); li.className = "ck"; const left = document.createElement("div"); left.style.flex = "1"; left.style.minWidth = "0";
      const n = document.createElement("div"); n.textContent = c.name; n.style.direction = "ltr"; n.style.textAlign = "left"; n.style.fontWeight = "600"; n.className = "nm";
      const d = document.createElement("div"); d.className = "d";
      const exp = c.session ? T("pSession") : c.expires ? new Date(c.expires * 1000).toLocaleDateString(LANG === "en" ? "en-GB" : "ar-EG") : "-";
      d.textContent = c.domain + c.path + " | " + c.size + "B | " + T("pExpires") + exp;
      const tg = document.createElement("div");
      for (const [on, txt] of [[c.httpOnly, "HttpOnly"], [c.secure, "Secure"], [c.thirdParty, T("pThirdParty")], [c.sameSite && c.sameSite !== "unspecified" && c.sameSite !== "no_restriction", "SameSite " + c.sameSite]]) if (on) { const s = document.createElement("span"); s.className = "tag"; s.textContent = txt; tg.append(s); }
      const v = document.createElement("div"); v.className = "d v"; v.textContent = c.value.length > 60 ? c.value.slice(0, 60) + "…" : c.value;
      left.append(n, d, tg, v);
      const lk = document.createElement("button"); lk.className = c.locked ? "" : "s"; lk.textContent = c.locked ? T("pLocked") : T("pLock"); lk.title = T("tipCookieLock");
      lk.onclick = async () => { await send({ type: "lock", domain: c.domain, name: c.name, on: !c.locked }); load(); };
      const rm = document.createElement("button"); rm.className = "s"; rm.textContent = T("del"); rm.title = T("tipCookieDel");
      rm.onclick = async () => { await send({ type: "removeCookie", cookie: { name: c.name, domain: c.domain, path: c.path, secure: c.secure, storeId: c.storeId, firstPartyDomain: c.firstPartyDomain, partitionKey: c.partitionKey } }); load(); };
      const b = document.createElement("div"); b.append(lk, rm); li.append(left, b); box.append(li);
    }
  }
  status(); load();
})();
