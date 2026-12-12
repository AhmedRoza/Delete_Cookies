const $ = id => document.getElementById(id);
(async () => {
  const S = { ...DEFAULTS, ...(await api.storage.local.get(null)) };
  applyLang(S.lang); applyTheme(S.theme);
  await api.storage.local.set({ seenVersion: api.runtime.getManifest().version });
  $("close").onclick = () => window.close();
})();
