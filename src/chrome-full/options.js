const $ = id => document.getElementById(id);
const MODES = { cookies: "كوكيز بس", storage: "كوكيز + تخزين الموقع", all: "كل حاجة" };
async function get() { return { ...DEFAULTS, ...(await api.storage.local.get(null)) }; }
const send = m => api.runtime.sendMessage(m);
const fmtT = t => new Date(t).toLocaleString("ar-EG");

function listUI(key, withMode) {
  async function render() {
    const S = await get(); const ul = $("ls-" + key); ul.textContent = "";
    for (const s of S[key]) {
      const li = document.createElement("li"); const n = document.createElement("span"); n.className = "n"; n.textContent = s;
      const act = document.createElement("div"); act.className = "row";
      if (withMode) {
        const sel = document.createElement("select");
        for (const [k, v] of Object.entries(MODES)) { const o = document.createElement("option"); o.value = k; o.textContent = v; sel.append(o); }
        sel.value = S.modes[s] || "all";
        sel.onchange = async () => { const x = await get(); x.modes[s] = sel.value; await api.storage.local.set({ modes: x.modes }); };
        act.append(sel);
        const w = document.createElement("button"); w.className = "s"; w.textContent = "امسح دلوقتي";
        w.onclick = async () => { const r = await send({ type: "wipe", site: s, mode: sel.value }); $("msg-sites").textContent = "اتمسح (" + (r.removed || 0) + " كوكي)"; };
        act.append(w);
      }
      const d = document.createElement("button"); d.className = "s"; d.textContent = "حذف";
      d.onclick = async () => { const x = await get(); await api.storage.local.set({ [key]: x[key].filter(v => v !== s) }); render(); };
      act.append(d); li.append(n, act); ul.append(li);
    }
  }
  $("add-" + key).onclick = async () => {
    const n = normalize($("in-" + key).value); if (!n) return;
    const x = await get(); if (!x[key].includes(n)) x[key].push(n);
    await api.storage.local.set({ [key]: x[key] }); $("in-" + key).value = ""; render();
  };
  $("in-" + key).addEventListener("keydown", e => { if (e.key === "Enter") $("add-" + key).click(); });
  render(); return render;
}
const renders = [listUI("sites", true), listUI("whitelist"), listUI("greylist")];
api.storage.onChanged.addListener(() => { renders.forEach(r => r()); renderLog(); });

async function init() {
  const S = await get();
  $("en").checked = S.enabled !== false; $("wall").checked = !!S.wipeAll; $("delay").value = S.delay; $("dunit").value = S.delayUnit || "m"; $("odays").value = S.orphanDays; $("oauto").checked = !!S.orphanAuto;
}
$("wall").onchange = () => { if ($("wall").checked && !confirm("هتتمسح كوكيز كل موقع تسيبه ما عدا القايمة البيضاء. متأكد؟")) { $("wall").checked = false; return; } api.storage.local.set({ wipeAll: $("wall").checked }); };
$("en").onchange = () => api.storage.local.set({ enabled: $("en").checked });
function saveDelay() { const u = $("dunit").value, mx = u === "s" ? 3600 : 1440; const v = Math.max(0, Math.min(mx, parseInt($("delay").value) || 0)); $("delay").value = v; api.storage.local.set({ delay: v, delayUnit: u }); $("gmsg").textContent = "اتحفظ"; }
$("delay").onchange = saveDelay; $("dunit").onchange = saveDelay;
$("odays").onchange = () => { const v = Math.max(1, Math.min(365, parseInt($("odays").value) || 7)); $("odays").value = v; api.storage.local.set({ orphanDays: v }); };
$("oauto").onchange = () => api.storage.local.set({ orphanAuto: $("oauto").checked });
$("wipeall").onclick = async () => { if (!confirm("تمسح كل مواقع قايمة المسح والرمادية دلوقتي؟")) return; const r = await send({ type: "wipeAllListed" }); $("msg-sites").textContent = "اتمسح " + r.removed + " كوكي"; };

$("oscan").onclick = async () => {
  const r = await send({ type: "orphanScan" }); const ul = $("olist"); ul.textContent = "";
  if (r.error) { $("omsg").textContent = "مش قادر أقرا سجل التصفح (الصلاحية أو سجل التصفح مقفول)."; return; }
  $("omsg").textContent = r.count + " كوكي يتيم من " + r.domains.length + " دومين (أول 40 معروضين)";
  for (const [d, n] of r.domains) { const li = document.createElement("li"); const a = document.createElement("span"); a.className = "n"; a.textContent = d; const b = document.createElement("span"); b.textContent = n; li.append(a, b); ul.append(li); }
};
$("oclean").onclick = async () => {
  if (!confirm("هيمسح كوكيز كل المواقع اللي ما زرتهاش في آخر " + $("odays").value + " يوم (ما عدا البيضاء والمقفولة). متأكد؟")) return;
  const r = await send({ type: "orphanClean" });
  $("omsg").textContent = r.error ? "مش قادر أقرا سجل التصفح." : "اتمسح " + r.removed + " كوكي"; $("olist").textContent = "";
};
$("ex-go").onclick = async () => { const r = await send({ type: "exportCookies", site: $("ex-site").value }); $("exmsg").textContent = r.ok ? "اتصدّر " + r.count + " كوكي" : "مفيش كوكيز للموقع ده (أو الدومين غلط)"; };
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
  const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); return ok;
}
$("ex-copy").onclick = async () => { const r = await send({ type: "cookiesText", site: $("ex-site").value }); if (!r.ok) { $("exmsg").textContent = "مفيش كوكيز للموقع ده (أو الدومين غلط)"; return; } $("exmsg").textContent = (await copyText(r.text)) ? "اتنسخ " + r.count + " كوكي (بصيغة cookies.txt)" : "النسخ فشل، استخدم تصدير ملف"; };
$("sexp").onclick = () => send({ type: "exportSettings" });
$("simp").onclick = () => $("sfile").click();
$("sfile").onchange = async () => {
  try {
    const j = JSON.parse(await $("sfile").files[0].text()); const s = j.settings;
    if (j.app !== "cookie-sweeper" || !s) throw 0;
    const o = {};
    for (const k of ["sites", "whitelist", "greylist"]) o[k] = (s[k] || []).map(normalize).filter(Boolean);
    o.modes = s.modes && typeof s.modes === "object" ? s.modes : {};
    o.locked = (s.locked || []).filter(l => l && l.domain && l.name);
    o.enabled = s.enabled !== false; o.wipeAll = !!s.wipeAll; o.delay = Math.max(0, parseInt(s.delay) || 0); o.delayUnit = s.delayUnit === "s" ? "s" : "m"; o.orphanDays = Math.max(1, parseInt(s.orphanDays) || 7); o.orphanAuto = !!s.orphanAuto;
    await api.storage.local.set(o); await init(); $("smsg").textContent = "اتستورد";
  } catch (e) { $("smsg").textContent = "الملف مش صالح"; }
  $("sfile").value = "";
};
async function renderLog() {
  const { log = [] } = await api.storage.local.get("log"); const ul = $("log"); ul.textContent = "";
  for (const e of log) { const li = document.createElement("li"); const a = document.createElement("span"); a.className = "n"; a.textContent = e.site; const b = document.createElement("span"); b.className = "m"; b.textContent = fmtT(e.t) + " | " + e.reason + " | " + e.removed + " اتمسح" + (e.kept ? " | " + e.kept + " محمي" : ""); li.append(a, b); ul.append(li); }
}
$("clog").onclick = async () => { await api.storage.local.set({ log: [] }); renderLog(); };
init(); renderLog();

(async () => { const el = document.getElementById("anim"); if (!el) return; const r = await api.storage.local.get({ animIcon: true }); el.checked = r.animIcon !== false; el.onchange = () => api.storage.local.set({ animIcon: el.checked }); })();
