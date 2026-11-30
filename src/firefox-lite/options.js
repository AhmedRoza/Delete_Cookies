const api = typeof browser !== "undefined" ? browser : chrome;
const $ = id => document.getElementById(id);
function norm(s){s=(s||"").trim().toLowerCase();if(!s)return null;if(!/^[a-z]+:\/\//.test(s))s="http://"+s;try{return new URL(s).hostname.replace(/^www\./,"")||null}catch(e){return null}}
async function get(){const r=await api.storage.local.get({sites:[],enabled:true});return r}
async function render(){
  const {sites,enabled}=await get(); $("en").checked=enabled!==false;
  const ul=$("ls"); ul.textContent="";
  for(const s of sites){const li=document.createElement("li");const sp=document.createElement("span");sp.textContent=s;
    const d=document.createElement("button");d.textContent="حذف";d.className="s";
    d.onclick=async()=>{await api.storage.local.set({sites:sites.filter(x=>x!==s)});render()};
    const w=document.createElement("button");w.textContent="امسح دلوقتي";w.className="s";
    w.onclick=async()=>{const r=await api.runtime.sendMessage({type:"wipe",site:s});$("msg").textContent="اتمسح ("+(r&&r.removed||0)+" كوكي)"};
    const b=document.createElement("div");b.append(w,d);li.append(sp,b);ul.append(li)}
}
$("add").onclick=async()=>{const n=norm($("in").value);if(!n){$("msg").textContent="اكتب دومين صح، مثال: example.com";return}
  const {sites}=await get(); if(!sites.includes(n)) sites.push(n); await api.storage.local.set({sites}); $("in").value=""; $("msg").textContent="اتضاف: "+n; render()};
$("in").addEventListener("keydown",e=>{if(e.key==="Enter")$("add").click()});
$("en").onchange=()=>api.storage.local.set({enabled:$("en").checked});
render();
async function snapshot(){const r=await get();return JSON.stringify({app:"cookie-sweeper",version:1,settings:{sites:r.sites,enabled:r.enabled!==false}},null,2)}
function applyText(t){
  try{const j=JSON.parse(t);const s=j.settings;if(j.app!=="cookie-sweeper"||!s||!Array.isArray(s.sites))throw 0;
    const sites=[...new Set(s.sites.map(norm).filter(Boolean))];
    return api.storage.local.set({sites,enabled:s.enabled!==false}).then(()=>{render();$("en").checked=s.enabled!==false;$("bmsg").textContent="اتستورد "+sites.length+" موقع";});
  }catch(e){$("bmsg").textContent="الإعدادات مش صالحة";}
}
$("bexp").onclick=async()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([await snapshot()],{type:"application/json"}));a.download="delete-cookies-lite-settings.json";document.body.append(a);a.click();a.remove();$("bmsg").textContent="اتصدّر"};
$("bcopy").onclick=async()=>{const t=await snapshot();let ok=false;try{await navigator.clipboard.writeText(t);ok=true}catch(e){const a=document.createElement("textarea");a.value=t;document.body.append(a);a.select();try{ok=document.execCommand("copy")}catch(e2){}a.remove()}$("bmsg").textContent=ok?"اتنسخت الإعدادات":"النسخ فشل"};
$("bimp").onclick=()=>$("bfile").click();
$("bfile").onchange=async()=>{await applyText(await $("bfile").files[0].text());$("bfile").value=""};
$("bpimp").onclick=()=>applyText($("bpaste").value);

(async () => { const el = document.getElementById("anim"); if (!el) return; const r = await api.storage.local.get({ animIcon: true }); el.checked = r.animIcon !== false; el.onchange = () => api.storage.local.set({ animIcon: el.checked }); })();
