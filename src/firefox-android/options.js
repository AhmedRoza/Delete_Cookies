const $ = id => document.getElementById(id);
const MODES = { cookies: "كوكيز بس", storage: "كوكيز + تخزين الموقع", all: "كل حاجة" };
async function get() { return { ...DEFAULTS, ...(await api.storage.local.get(null)) }; }
const send = m => api.runtime.sendMessage(m).then(r => r || {}, e => ({ error: String(e && e.message || e) }));
const ERR = "حصلت مشكلة: ";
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
        w.onclick = async () => { const r = await send({ type: "wipe", site: s, mode: sel.value }); $("msg-sites").textContent = r.error ? ERR + r.error : "اتمسح (" + (r.removed || 0) + " كوكي)"; };
        const pv = document.createElement("button"); pv.className = "s"; pv.textContent = "معاينة";
        pv.onclick = async () => { const r = await send({ type: "preview", host: s }); $("pvmsg").textContent = r.error ? ERR + r.error : s + ": هيتمسح " + r.cookies + " كوكي (" + (r.bytes / 1024).toFixed(1) + " KB)، محمي " + r.protectedCount + "، هوستات " + r.hostCount + (r.storage ? "، + تخزين الموقع" : "") + ". (معاينة بس)"; };
        act.append(w, pv);
      }
      const d = document.createElement("button"); d.className = "s"; d.textContent = "حذف";
      d.onclick = async () => { const x = await get(); await api.storage.local.set({ [key]: x[key].filter(v => v !== s) }); render(); };
      act.append(d); li.append(n, act); ul.append(li);
    }
  }
  $("add-" + key).onclick = async () => {
    const n = normalize($("in-" + key).value); if (!n) return;
    const x = await get(); const fresh = !x[key].includes(n); if (fresh) x[key].push(n);
    const up = { [key]: x[key] }; if (key === "sites" && fresh && !x.modes[n]) up.modes = { ...x.modes, [n]: x.preset || "all" };
    await api.storage.local.set(up); $("in-" + key).value = ""; render();
  };
  $("in-" + key).addEventListener("keydown", e => { if (e.key === "Enter") $("add-" + key).click(); });
  render(); return render;
}
function applyMode(m) { for (const el of document.querySelectorAll(".fullonly")) el.style.display = m === "full" ? "" : "none"; }
for (const r of document.querySelectorAll('input[name=mode]')) r.onchange = () => { if (r.checked) { api.storage.local.set({ mode: r.value }); applyMode(r.value); } };
const renders = [listUI("sites", true), listUI("whitelist"), listUI("greylist")];
api.storage.onChanged.addListener(() => { renders.forEach(r => r()); renderLog(); renderTemp(); });

async function init() {
  const S = await get();
  for (const r of document.querySelectorAll('input[name=mode]')) r.checked = r.value === (S.mode || "lite");
  applyMode(S.mode || "lite");
  $("notify").checked = S.notify !== false; $("preset").value = S.preset || "all"; $("en").checked = S.enabled !== false; $("wall").checked = !!S.wipeAll; $("delay").value = S.delay; $("dunit").value = S.delayUnit || "m";
}
$("wall").onchange = () => { if ($("wall").checked && !confirm("هتتمسح كوكيز كل موقع تسيبه ما عدا القايمة البيضاء. متأكد؟")) { $("wall").checked = false; return; } api.storage.local.set({ wipeAll: $("wall").checked }); };
$("notify").onchange = () => api.storage.local.set({ notify: $("notify").checked });
$("preset").onchange = () => api.storage.local.set({ preset: $("preset").value });
$("en").onchange = () => api.storage.local.set({ enabled: $("en").checked });
function saveDelay() { const u = $("dunit").value, mx = u === "s" ? 3600 : 1440; const v = Math.max(0, Math.min(mx, parseInt($("delay").value) || 0)); $("delay").value = v; api.storage.local.set({ delay: v, delayUnit: u }); $("gmsg").textContent = "اتحفظ"; }
$("delay").onchange = saveDelay; $("dunit").onchange = saveDelay;
$("wipeall").onclick = async () => { if (!confirm("تمسح كل مواقع قايمة المسح والرمادية دلوقتي؟")) return; const r = await send({ type: "wipeAllListed" }); $("msg-sites").textContent = r.error ? ERR + r.error : "اتمسح " + r.removed + " كوكي"; };

$("ex-go").onclick = async () => { const r = await send({ type: "exportCookies", site: $("ex-site").value }); if (r.error) { $("exmsg").textContent = ERR + r.error; return; } $("exmsg").textContent = r.ok ? "اتصدّر " + r.count + " كوكي" : "مفيش كوكيز للموقع ده (أو الدومين غلط)"; };
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; } catch (e) {}
  const a = document.createElement("textarea"); a.value = t; document.body.append(a); a.select();
  let ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); return ok;
}
$("ex-copy").onclick = async () => { const r = await send({ type: "cookiesText", site: $("ex-site").value }); if (r.error) { $("exmsg").textContent = ERR + r.error; return; } if (!r.ok) { $("exmsg").textContent = "مفيش كوكيز للموقع ده (أو الدومين غلط)"; return; } $("exmsg").textContent = (await copyText(r.text)) ? "اتنسخ " + r.count + " كوكي (بصيغة cookies.txt)" : "النسخ فشل، استخدم تصدير ملف"; };
$("sexp").onclick = async () => { const r = await send({ type: "exportSettings" }); $("smsg").textContent = r.error ? ERR + r.error : "اتصدّر الملف"; };
$("scopy").onclick = async () => { const r = await send({ type: "settingsText" }); if (r.error) { $("smsg").textContent = ERR + r.error; return; } $("smsg").textContent = (await copyText(r.text)) ? "اتنسخت الإعدادات" : "النسخ فشل، استخدم تصدير لملف"; };
$("simp").onclick = () => $("sfile").click();
$("spaste").onclick = () => { const on = $("stxt").style.display === "none"; $("stxt").style.display = on ? "block" : "none"; $("sgo").style.display = on ? "inline-block" : "none"; };
async function importText(txt) {
  try {
    if (txt.length > 2000000) throw 0;
    const j = JSON.parse(txt); const s = j && j.settings;
    if (!j || j.app !== "cookie-sweeper" || !s || typeof s !== "object") throw 0;
    const o = {}, got = [];
    for (const k of ["sites", "whitelist", "greylist"]) if (Array.isArray(s[k])) { o[k] = [...new Set(s[k].map(x => normalize(String(x))).filter(Boolean))]; got.push(k); }
    if (s.modes && typeof s.modes === "object" && !Array.isArray(s.modes)) { o.modes = {}; for (const [k, v] of Object.entries(s.modes)) if (normalize(k) && MODES[v]) o.modes[normalize(k)] = v; }
    if (Array.isArray(s.locked)) o.locked = s.locked.filter(l => l && typeof l.domain === "string" && typeof l.name === "string");
    if ("enabled" in s) o.enabled = s.enabled !== false;
    if ("wipeAll" in s) o.wipeAll = !!s.wipeAll;
    if ("notify" in s) o.notify = s.notify !== false;
    if (MODES[s.preset]) o.preset = s.preset;
    if ("delay" in s) o.delay = Math.max(0, Math.min(3600, parseInt(s.delay) || 0));
    if (s.delayUnit === "s" || s.delayUnit === "m") o.delayUnit = s.delayUnit;
    if (s.mode === "full" || s.mode === "lite") o.mode = s.mode;
    if (!Object.keys(o).length) throw 0;
    await api.storage.local.set(o); await init(); $("smsg").textContent = "اتستورد (" + Object.keys(o).length + " إعداد)";
  } catch (e) { $("smsg").textContent = "الملف مش صالح"; }
}
$("sfile").onchange = async () => { try { await importText(await $("sfile").files[0].text()); } catch (e) { $("smsg").textContent = "الملف مش صالح"; } $("sfile").value = ""; };
$("sgo").onclick = async () => { await importText($("stxt").value); };
async function renderTemp() {
  const S = await get(); const ul = $("ls-temp"); ul.textContent = "";
  const items = [...(S.once || []).map(s => ["once", s, "مرة واحدة"]), ...Object.entries(S.skip || {}).filter(([, t]) => t > Date.now()).map(([s]) => ["skip", s, "متخطّى النهاردة"])];
  if (!items.length) { const li = document.createElement("li"); li.className = "m"; li.textContent = "مفيش"; ul.append(li); return; }
  for (const [t, s, lab] of items) {
    const li = document.createElement("li"); const n = document.createElement("span"); n.className = "n"; n.textContent = s + " | " + lab;
    const d = document.createElement("button"); d.className = "s"; d.textContent = "إلغاء"; d.onclick = async () => { await send({ type: t, site: s, on: false }); renderTemp(); };
    li.append(n, d); ul.append(li);
  }
}
async function renderLog() {
  const { log = [] } = await api.storage.local.get("log"); const ul = $("log"); ul.textContent = "";
  for (const e of log) { const li = document.createElement("li"); const a = document.createElement("span"); a.className = "n"; a.textContent = e.site; const b = document.createElement("span"); b.className = "m"; b.textContent = fmtT(e.t) + " | " + e.reason + " | " + e.removed + " اتمسح" + (e.kept ? " | " + e.kept + " محمي" : ""); li.append(a, b); ul.append(li); }
}
$("clog").onclick = async () => { await api.storage.local.set({ log: [] }); renderLog(); };
init(); renderLog(); renderTemp();

// ---- كل الكوكيز المخزنة
let SD = [];
const sel = new Set();
function renderSD() {
  const q = $("sd-q").value.trim().toLowerCase(); const ul = $("sd-list"); ul.textContent = "";
  const rows = SD.filter(d => !q || d.domain.includes(q)).slice(0, 300);
  for (const d of rows) {
    const li = document.createElement("li");
    const lab = document.createElement("label"); lab.style.margin = "0";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = sel.has(d.domain); cb.disabled = d.prot === d.count;
    cb.onchange = () => { cb.checked ? sel.add(d.domain) : sel.delete(d.domain); };
    const n = document.createElement("span"); n.className = "n"; n.textContent = d.domain;
    lab.append(cb, n);
    const info = document.createElement("span"); info.className = "m";
    const tags = [d.open ? "مفتوح دلوقتي" : "", d.listed ? "في قايمة المسح" : "", d.white ? "بيضاء" : "", d.prot && !d.white ? d.prot + " مقفول" : ""].filter(Boolean).join(" | ");
    info.textContent = d.count + " كوكي | " + (d.size / 1024).toFixed(1) + " KB" + (d.hosts > 1 ? " | " + d.hosts + " هوست" : "") + (tags ? " | " + tags : "");
    li.append(lab, info); ul.append(li);
  }
  $("sd-msg").textContent = SD.length + " دومين مخزّن" + (rows.length < SD.filter(d => !q || d.domain.includes(q)).length ? " (أول 300 معروضين، استخدم البحث)" : "");
}
async function loadSD() { const r0 = await send({ type: "storedDomains" }); if (!Array.isArray(r0)) { $("sd-msg").textContent = ERR + (r0.error || ""); return; } SD = r0; sel.clear(); renderSD(); }
$("sd-load").onclick = loadSD; $("sd-q").oninput = renderSD;
$("sd-all").onclick = () => { const q = $("sd-q").value.trim().toLowerCase(); for (const d of SD) if ((!q || d.domain.includes(q)) && d.prot !== d.count) sel.add(d.domain); renderSD(); };
$("sd-none").onclick = () => { sel.clear(); renderSD(); };
$("sd-del").onclick = async () => {
  if (!sel.size) { $("sd-msg").textContent = "اختار دومين الأول"; return; }
  const open = SD.filter(d => sel.has(d.domain) && d.open).map(d => d.domain);
  if (!confirm("هتمسح كوكيز وبيانات " + sel.size + " دومين" + (open.length ? " (منهم مفتوح دلوقتي: " + open.join("، ") + ")" : "") + ". متأكد؟")) return;
  const r = await send({ type: "wipeDomains", domains: [...sel] });
  if (r.error) { $("sd-msg").textContent = ERR + r.error; return; } await loadSD(); $("sd-msg").textContent = "اتمسح " + r.removed + " كوكي. " + $("sd-msg").textContent;
};

(async () => { const el = document.getElementById("anim"); if (!el) return; const r = await api.storage.local.get({ animIcon: true }); el.checked = r.animIcon !== false; el.onchange = () => api.storage.local.set({ animIcon: el.checked }); })();
