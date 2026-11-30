var api = typeof browser !== "undefined" ? browser : chrome;
const DEFAULTS = {
  mode: "lite", seen: {}, once: [], skip: {}, notify: true, preset: "all", sites: [], whitelist: [], greylist: [], modes: {}, locked: [],
  enabled: true, wipeAll: false, delay: 0, delayUnit: "m", greyDirty: false, pending: {}
};
function normalize(s) {
  s = (s || "").trim().toLowerCase();
  if (!s) return null;
  if (!/^[a-z]+:\/\//.test(s)) s = "http://" + s;
  try { const h = new URL(s).hostname.replace(/^www\./, ""); return h && h.includes(".") || h === "localhost" || /\.localhost$/.test(h) ? h : null; } catch (e) { return null; }
}
function stripHost(h) { return (h || "").replace(/^\./, "").replace(/^www\./, "").toLowerCase(); }
function hostMatches(h, site) { h = stripHost(h); return h === site || h.endsWith("." + site); }
function baseDomain(h) {
  h = stripHost(h); const p = h.split(".");
  if (p.length <= 2 || /^[\d.]+$/.test(h) || h.includes(":")) return h;
  const sl = p[p.length - 2];
  if (p[p.length - 1].length === 2 && ["co", "com", "org", "net", "gov", "edu", "ac"].includes(sl)) return p.slice(-3).join(".");
  return p.slice(-2).join(".");
}
function hostOf(url) { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase() : null; } catch (e) { return null; } }
function sizeOf(c) { return new TextEncoder().encode((c.name || "") + (c.value || "")).length; }
