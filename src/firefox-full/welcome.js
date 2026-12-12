const $ = id => document.getElementById(id);
(async () => {
  const S = { ...DEFAULTS, ...(await api.storage.local.get(null)) };
  applyLang(S.lang); applyTheme(S.theme);
  $("lang").value = S.lang === "en" ? "en" : "ar";
  $("theme").value = ["auto", "light", "dark"].includes(S.theme) ? S.theme : "auto";
  const p = $("preset-" + (S.preset || "balanced")) || document.querySelector('input[name="preset"][value="balanced"]');
  if (p) p.checked = true;
  $("sites").value = [...(S.sites || [])].join("\n");

  $("lang").onchange = async () => {
    const v = $("lang").value === "en" ? "en" : "ar";
    await api.storage.local.set({ lang: v }); applyLang(v);
  };
  $("theme").onchange = async () => {
    const v = ["auto", "light", "dark"].includes($("theme").value) ? $("theme").value : "auto";
    await api.storage.local.set({ theme: v }); applyTheme(v);
  };
  async function save() {
    const name = (document.querySelector('input[name="preset"]:checked') || {}).value || "balanced";
    const parsed = parseRules($("sites").value);
    const o = { preset: name, ...PRESETS[name] };
    if ($("sites").value.trim()) Object.assign(o, { sites: parsed.sites, whitelist: parsed.whitelist, greylist: parsed.greylist });
    o.firstRunDone = true;
    await api.storage.local.set(o);
  }
  $("done").onclick = async () => { await save(); api.runtime.openOptionsPage(); setTimeout(() => window.close(), 300); };
  $("skip").onclick = async () => { await api.storage.local.set({ firstRunDone: true }); api.runtime.openOptionsPage(); setTimeout(() => window.close(), 300); };
})();
