document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("button"); if (b && (b.id === "wipe" || b.id === "w")) { const l = document.querySelector(".logo"); if (l) { l.classList.remove("burst"); void l.offsetWidth; l.classList.add("burst"); } } });
const $ = id => document.getElementById(id);
const send = m => api.runtime.sendMessage(m).then(r => r || {}, e => ({ error: String(e && e.message || e) }));
const fail = r => { if (r && r.error) { $("msg").textContent = "حصلت مشكلة: " + r.error; return true; } return false; };
(async () => {
  const MODE = ({ ...DEFAULTS, ...(await api.storage.local.get("mode")) }).mode;
  for (const el of document.querySelectorAll(".fullonly")) el.style.display = MODE === "full" ? "" : "none";
  const [t] = await api.tabs.query({ active: true, currentWindow: true });
  const qh = new URLSearchParams(location.search).get("host");
  const host = qh || (t && hostOf(t.url));
  if (!host) { $("h").textContent = "الصفحة دي مش موقع عادي"; for (const b of document.querySelectorAll("button.big,#white,#addw,#grey,#exp,#cp,#prev,#once,#skip")) b.disabled = true; $("opt").onclick = () => { api.runtime.openOptionsPage(); window.close(); }; return; }
  const site = stripHost(host); $("h").textContent = site;
  async function status() {
    const S = { ...DEFAULTS, ...(await api.storage.local.get(null)) };
    const F = S.mode === "full"; const w = F && S.whitelist.find(s => hostMatches(site, s)), g = F && S.greylist.find(s => hostMatches(site, s)), m = S.sites.find(s => hostMatches(site, s));
    $("st").textContent = w ? "في القايمة البيضاء (محمي)" : g ? "في القايمة الرمادية (يتمسح لما تقفل المتصفح)" : m ? "في قايمة المسح (يتمسح لما تسيبه)" : S.mode === "full" && S.wipeAll ? "وضع كل المواقع شغال: يتمسح لما تسيبه" : "مش في أي قايمة";
    const on = (S.once || []).includes(site), sk = S.skip && S.skip[site] > Date.now();
    if (on) $("st").textContent += " | مرة واحدة: هيتمسح لما تسيبه"; if (sk) $("st").textContent += " | متخطّى النهاردة";
    $("addw").textContent = m ? "شيله من المسح التلقائي" : "أضف للمسح التلقائي";
    $("once").textContent = on ? "الغِ المسح لمرة واحدة" : "امسحه أول ما أقفله (مرة واحدة)";
    $("skip").textContent = sk ? "الغِ التخطي" : "متمسحوش النهاردة";
    return S;
  }
  async function add(key) {
    const S = await status(); const has = S[key].find(s => s === site);
    if (has) S[key] = S[key].filter(s => s !== site); else S[key].push(site);
    const o = { [key]: S[key] };
    if (key === "sites" && !has) { o.modes = { ...S.modes, [site]: S.preset || "all" }; }
    await api.storage.local.set(o); await status(); $("msg").textContent = has ? "اتشال من القايمة" : "اتضاف";
  }
  $("white").onclick = () => add("whitelist"); $("addw").onclick = () => add("sites"); $("grey").onclick = () => add("greylist");
  async function lastLine() {
    const { log = [] } = await api.storage.local.get("log"); const e = log[0];
    $("last").textContent = e ? "آخر مسح: " + e.site + " | " + new Date(e.t).toLocaleString("ar-EG") + " | " + e.removed + " كوكي" : "لسه مفيش مسح اتسجل";
  }
  $("prev").onclick = async () => {
    const r = await send({ type: "preview", host: site }); const b = $("pv"); b.hidden = false;
    if (fail(r)) { b.hidden = true; return; }
    b.textContent = "المسح هيشمل: " + r.site + "\nكوكيز هتتمسح: " + r.cookies + " (" + (r.bytes / 1024).toFixed(1) + " KB)\nمحمي (مش هيتمسح): " + r.protectedCount +
      "\nتخزين الموقع: " + (r.storage ? "هيتمسح كمان" : "لأ") + "\nمواقع/هوستات: " + r.hostCount + (r.hosts.length ? "\n" + r.hosts.join("، ") : "") +
      (r.names.length ? "\nأسماء: " + r.names.join("، ") : "") + (r.whiteListed ? "\nتنبيه: الموقع في القايمة البيضاء" : "") + (r.skipped ? "\nتنبيه: متخطّى النهاردة" : "") + "\n(معاينة بس، مفيش حاجة اتمسحت)";
  };
  $("once").onclick = async () => { const S = await status(); const on = !(S.once || []).includes(site); const r = await send({ type: "once", site, on }); if (!fail(r)) { $("msg").textContent = on ? "هيتمسح أول ما تسيب الموقع (مرة واحدة)" : "اتلغى"; refreshBtns(S, on); } };
  $("skip").onclick = async () => { const S = await status(); const on = !(S.skip && S.skip[site] > Date.now()); const r = await send({ type: "skip", site, on }); if (!fail(r)) { $("msg").textContent = on ? "مش هيتمسح لحد آخر النهاردة" : "رجع للمسح العادي"; await status(); } };
  function refreshBtns() {}
  $("wipe").onclick = async () => {
    const S = await status();
    if (S.mode === "full" && S.whitelist.find(s => hostMatches(site, s)) && !confirm("الموقع ده في القايمة البيضاء. تمسحه برضه؟")) return;
    const r = await send({ type: "wipe", site, mode: "all" }); if (fail(r)) return;
    $("msg").textContent = "اتمسح " + (r.removed || 0) + " كوكي" + (r.kept ? " (" + r.kept + " محمي)" : "");
    try { if (t && !qh) await api.tabs.reload(t.id); } catch (e) {} setTimeout(() => { load(); lastLine(); }, 600);
  };
  $("exp").onclick = async () => { const r = await send({ type: "exportCookies", site: baseSite() }); if (fail(r)) return; $("msg").textContent = r.ok ? "اتصدّر " + r.count + " كوكي" : "مفيش كوكيز"; };
  $("cp").onclick = async () => {
    const r = await send({ type: "cookiesText", site });
    if (fail(r)) return; if (!r.ok) { $("msg").textContent = "مفيش كوكيز"; return; }
    let ok = false; try { await navigator.clipboard.writeText(r.text); ok = true; } catch (e) {
      const a = document.createElement("textarea"); a.value = r.text; document.body.append(a); a.select(); try { ok = document.execCommand("copy"); } catch (e2) {} a.remove(); }
    $("msg").textContent = ok ? "اتنسخ " + r.count + " كوكي" : "النسخ فشل";
  };
  $("opt").onclick = () => { api.runtime.openOptionsPage(); window.close(); };
  const baseSite = () => site;
  async function load() {
    if (MODE !== "full") return;
    const list = await send({ type: "inspect", host: site }); if (!Array.isArray(list)) { fail(list); return; } $("cnt").textContent = list.length; const box = $("list"); box.textContent = "";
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
  status(); load(); lastLine();
})();
