document.addEventListener("click", e => { const b = e.target.closest && e.target.closest("button"); if (b && (b.id === "wipe" || b.id === "w")) { const l = document.querySelector(".logo"); if (l) { l.classList.remove("burst"); void l.offsetWidth; l.classList.add("burst"); } } });
const api = typeof browser !== "undefined" ? browser : chrome;
const $ = id => document.getElementById(id);
(async()=>{
  const [t]=await api.tabs.query({active:true,currentWindow:true}); let host=null;
  try{const u=new URL(t.url); if(/^https?:$/.test(u.protocol)) host=u.hostname.replace(/^www\./,"")}catch(e){}
  $("t").textContent=host||"الصفحة دي مش موقع عادي"; $("t").style.direction="ltr";
  $("a").onclick=async()=>{if(!host)return;const r=await api.storage.local.get({sites:[]});if(!r.sites.includes(host))r.sites.push(host);await api.storage.local.set({sites:r.sites});$("msg").textContent="اتضاف"};
  $("w").onclick=async()=>{if(!host)return;const r=await api.runtime.sendMessage({type:"wipe",site:host});$("msg").textContent="اتمسح ("+(r&&r.removed||0)+" كوكي)";api.tabs.reload(t.id)};
  $("o").onclick=()=>{api.runtime.openOptionsPage();window.close()};
})();
