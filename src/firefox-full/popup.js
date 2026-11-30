document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("button"); if (b && (b.id === "wipe" || b.id === "w")) { const l = document.querySelector(".logo"); if (l) { l.classList.remove("burst"); void l.offsetWidth; l.classList.add("burst"); } } });
const $ = id => document.getElementById(id);
const send = m => api.runtime.sendMessage(m);
(async () => {
  const [t] = await api.tabs.query({ active: true, currentWindow: true });
  const qh = new URLSearchParams(location.search).get("host");
  const host = qh || (t && hostOf(t.url));
  if (!host) { $("h").textContent = "الصفحة دي مش موقع عادي"; for (const b of document.querySelectorAll("button.big,#white,#addw,#grey,#exp,#cp")) b.disabled = true; $("opt").onclick = () => { api.runtime.openOptionsPage(); window.close(); }; return; }
  const site = stripHost(host); $("h").textContent = site;
  async function status() {
    const S = { ...DEFAULTS, ...(await api.storage.local.get(null)) };
    const w = S.whitelist.find(s => hostMatches(site, s)), g = S.greylist.find(s => hostMatches(site, s)), m = S.sites.find(s => hostMatches(site, s));
    $("st").textContent = w ? "في القايمة البيضاء (محمي)" : g ? "في القايمة الرمادية (يتمسح لما تقفل المتصفح)" : m ? "في قايمة المسح (يتمسح لما تسيبه)" : S.wipeAll ? "وضع كل المواقع شغال: يتمسح لما تسيبه" : "مش في أي قايمة";
    return S;
  }
  async function add(key) { const S = await status(); if (!S[key].includes(site)) S[key].push(site); await api.storage.local.set({ [key]: S[key] }); status(); $("msg").textContent = "اتضاف"; }
  $("white").onclick = () => add("whitelist"); $("addw").onclick = () => add("sites"); $("grey").onclick = () => add("greylist");
  $("wipe").onclick = async () => {
    const S = await status();
    if (S.whitelist.find(s => hostMatches(site, s)) && !confirm("الموقع ده في القايمة البيضاء. تمسحه برضه؟")) return;
    const r = await send({ type: "wipe", site, mode: "all" }); $("msg").textContent = "اتمسح " + r.removed + " كوكي" + (r.kept ? " (" + r.kept + " محمي)" : ""); api.tabs.reload(t.id); setTimeout(load, 600);
  };
  $("exp").onclick = async () => { const r = await send({ type: "exportCookies", site: baseSite() }); $("msg").textContent = r.ok ? "اتصدّر " + r.count + " كوكي" : "مفيش كوكيز"; };
  $("cp").onclick = async () => {
    const r = await send({ type: "cookiesText", site });
    if (!r.ok) { $("msg").textContent = "مفيش كوكيز"; return; }
    let ok = false; try { await navigator.clipboard.writeText(r.text); ok = true; } catch (e) {
      const a = document.createElement("textarea"); a.value = r.text; document.body.append(a); a.select(); try { ok = document.execCommand("copy"); } catch (e2) {} a.remove(); }
    $("msg").textContent = ok ? "اتنسخ " + r.count + " كوكي" : "النسخ فشل";
  };
  $("opt").onclick = () => { api.runtime.openOptionsPage(); window.close(); };
  const baseSite = () => site;
  async function load() {
    const list = await send({ type: "inspect", host: site }); $("cnt").textContent = list.length; const box = $("list"); box.textContent = "";
    for (const c of list) {
      const li = document.createElement("li"); li.className = "ck"; const left = document.createElement("div"); left.style.flex = "1";
      const n = document.createElement("div"); n.textContent = c.name; n.style.direction = "ltr"; n.style.textAlign = "left"; n.style.fontWeight = "600";
      const d = document.createElement("div"); d.className = "d";
      const exp = c.session ? "جلسة" : c.expires ? new Date(c.expires * 1000).toLocaleDateString("ar-EG") : "-";
      d.textContent = c.domain + c.path + " | " + c.size + "B | ينتهي: " + exp;
      const tg = document.createElement("div");
      for (const [on, txt] of [[c.httpOnly, "HttpOnly"], [c.secure, "Secure"], [c.thirdParty, "طرف تالت"], [c.sameSite && c.sameSite !== "unspecified" && c.sameSite !== "no_restriction", "SameSite " + c.sameSite]]) if (on) { const s = document.createElement("span"); s.className = "tag"; s.textContent = txt; tg.append(s); }
      const v = document.createElement("div"); v.className = "d"; v.textContent = c.value.length > 60 ? c.value.slice(0, 60) + "…" : c.value;
      left.append(n, d, tg, v);
      const lk = document.createElement("button"); lk.className = c.locked ? "" : "s"; lk.textContent = c.locked ? "مقفول" : "اقفل";
      lk.onclick = async () => { await send({ type: "lock", domain: c.domain, name: c.name, on: !c.locked }); load(); };
      const rm = document.createElement("button"); rm.className = "s"; rm.textContent = "حذف";
      rm.onclick = async () => { await send({ type: "removeCookie", cookie: { name: c.name, domain: c.domain, path: c.path, secure: c.secure, storeId: c.storeId, firstPartyDomain: c.firstPartyDomain, partitionKey: c.partitionKey } }); load(); };
      const b = document.createElement("div"); b.append(lk, rm); li.append(left, b); box.append(li);
    }
  }
  status(); load();
})();
