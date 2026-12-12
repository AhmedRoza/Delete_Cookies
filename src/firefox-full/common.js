var api = typeof browser !== "undefined" ? browser : chrome;
const DEFAULTS = {
  sites: [], whitelist: [], greylist: [], modes: {}, locked: [],
  enabled: true, wipeAll: false, delay: 0, delayUnit: "m", orphanDays: 7, orphanAuto: false, greyDirty: false, pending: [], lang: "ar",
  // rules, beyond the three lists
  siteDelay: {}, siteLock: [], defaultMode: "all",
  // a pause stops automatic clearing only; a manual clear always works
  pauseUntil: 0,
  preset: "balanced",
  theme: "auto",
  idleClean: false, idleSeconds: 60,
  stats: { cleared: 0, bytes: 0, bySite: {}, since: 0 },
  seenVersion: "", firstRunDone: false
};

const PRESETS = {
  strict: { wipeAll: true, delay: 0, orphanAuto: true, orphanDays: 3, defaultMode: "all", idleClean: true },
  balanced: { wipeAll: false, delay: 0, orphanAuto: false, orphanDays: 7, defaultMode: "all", idleClean: false },
  relaxed: { wipeAll: false, delay: 0, orphanAuto: false, orphanDays: 30, defaultMode: "cookies", idleClean: false }
};

function normalize(s) {
  s = (s || "").trim().toLowerCase();
  if (!s) return null;
  // *.example.com covers every subdomain of example.com
  const wild = /^\*\./.test(s);
  if (wild) s = s.slice(2);
  if (!/^[a-z]+:\/\//.test(s)) s = "http://" + s;
  if (wild) {
    try { const h = new URL(s).hostname.replace(/^www\./, ""); return h && h.includes(".") || h === "localhost" || /\.localhost$/.test(h) ? "*." + h : null; } catch (e) { return null; }
  }
  try { const h = new URL(s).hostname.replace(/^www\./, ""); return h && h.includes(".") || h === "localhost" || /\.localhost$/.test(h) ? h : null; } catch (e) { return null; }
}
function stripHost(h) { return (h || "").replace(/^\./, "").replace(/^www\./, "").toLowerCase(); }
function isWild(site) { return /^\*\./.test(site || ""); }
function hostMatches(h, site) {
  h = stripHost(h); site = (site || "").toLowerCase();
  if (!h || !site) return false;
  if (isWild(site)) { const base = site.slice(2); return h !== base && h.endsWith("." + base); }
  return h === site || h.endsWith("." + site);
}
function baseDomain(h) {
  h = stripHost(h); const p = h.split(".");
  if (p.length <= 2 || /^[\d.]+$/.test(h) || h.includes(":")) return h;
  const sl = p[p.length - 2];
  if (p[p.length - 1].length === 2 && ["co", "com", "org", "net", "gov", "edu", "ac"].includes(sl)) return p.slice(-3).join(".");
  return p.slice(-2).join(".");
}
function hostOf(url) { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase() : null; } catch (e) { return null; } }
function sizeOf(c) { return new TextEncoder().encode((c.name || "") + (c.value || "")).length; }

// ---- rules shared by the page and the background
function isPaused(S) { const u = (S && S.pauseUntil) || 0; return u === -1 || (u > 0 && Date.now() < u); }
function delayMsOf(S, site) {
  const per = S && S.siteDelay ? S.siteDelay[site] : undefined;
  if (per !== undefined && per !== null && per !== "") return Math.max(0, Number(per) || 0) * 60000;
  if (!S || !S.delay) return 0;
  return S.delay * (S.delayUnit === "s" ? 1000 : 60000);
}
function rulesText(S) {
  const L = ["# Delete Cookies rules",
    "# one site per line, optionally a second column: white | grey (no column = clear list)",
    "# *.example.com covers every subdomain", ""];
  for (const s of S.sites || []) L.push(s);
  for (const s of S.greylist || []) L.push(s + "  grey");
  for (const s of S.whitelist || []) L.push(s + "  white");
  return L.join("\n") + "\n";
}
function parseRules(text) {
  const out = { sites: [], whitelist: [], greylist: [], bad: [] };
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === "#" || line.slice(0, 2) === "//") continue;
    const parts = line.split(/[\s,\t]+/).filter(Boolean);
    const site = normalize(parts[0]);
    if (!site) { out.bad.push(line); continue; }
    const lvl = (parts[1] || "").toLowerCase();
    const kind = /^(white|whitelist|w|محمي|ابيض|بيضاء)$/.test(lvl) ? "whitelist"
      : /^(grey|gray|g|رمادي|رمادية|جلسة)$/.test(lvl) ? "greylist" : "sites";
    if (!out[kind].includes(site)) out[kind].push(site);
  }
  return out;
}
function fmtBytes(n) {
  n = Number(n) || 0;
  if (n < 1024) return n + " B";
  if (n < 1048576) return (n / 1024).toFixed(1) + " KB";
  return (n / 1048576).toFixed(1) + " MB";
}
function resolveTheme(t) {
  if (t === "dark" || t === "light") return t;
  try { return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"; } catch (e) { return "light"; }
}
function applyTheme(t) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.theme = resolveTheme(t);
}
