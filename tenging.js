// Tengir appið við gagnagrunninn. Hópkóðinn er í hlekknum á eftir # og fer aldrei til vefþjónsins sem hýsir síðuna.
{
const geymt=(k,v)=>{try{if(v!==undefined)localStorage.setItem(k,v);return localStorage.getItem(k)}catch{return null}};
const [h,s,m]=location.hash.slice(1).split(".");
addEventListener("hashchange",()=>{if(location.hash.length>1)location.reload()}); // nýr hlekkur límdur í opinn flipa
if(h)geymt("rolt.hopur",h);if(s)geymt("rolt.stjorn",s);
if(s)history.replaceState(null,"","#"+h); // stjórnkóðinn hverfur úr slóðinni svo honum sé ekki deilt óvart
const hopur=h||geymt("rolt.hopur")||"",stjorn=s||geymt("rolt.stjorn")||null;
const taeki=geymt("rolt.taeki")||geymt("rolt.taeki",[...crypto.getRandomValues(new Uint8Array(18))].map(x=>x.toString(36).padStart(2,"0")).join(""))||Math.random().toString(36).slice(2)+Date.now().toString(36);
const kalla=async(fall,gogn)=>{
  let r;try{r=await fetch(SUPABASE_SLOD.replace(/\/+$/,"")+"/rest/v1/rpc/"+fall,{method:"POST",headers:{"Content-Type":"application/json",apikey:SUPABASE_LYKILL,...(SUPABASE_LYKILL.startsWith("eyJ")?{Authorization:"Bearer "+SUPABASE_LYKILL}:{})},body:JSON.stringify(gogn),signal:AbortSignal.timeout?.(12000)})}catch(e){throw{code:"unavailable",message:String(e)}}
  if(!r.ok)throw{code:"unavailable",message:r.status+" "+(await r.text().catch(()=>""))};return r.json()};
// Einkahlekkur stjórnanda (#hopur.stjorn.figura) opnar figúruna beint, líka í vafra sem man ekkert
const beint=s&&/^[A-Za-z0-9_-]{1,60}$/.test(m||"")?m:null;
const takaStj=pid=>kalla("rolt_eigna_stjorn",{kodi:hopur,stjornkodi:stjorn,taeki,pid});
let beintLoford=null;
if(beint){geymt("rolt.pid",JSON.stringify(beint));geymt("rolt.minn",beint);beintLoford=takaStj(beint).then(r=>{if(r.svar=="ok")geymt("rolt.pin",r.pin);else console.warn(r)},e=>console.warn(e))}
// Skráir tækið og IP-tölu þess og fær til baka hver notaði það síðast
const hver=pid=>kalla("rolt_hver",{kodi:hopur,taeki,pid:pid||null}).catch(e=>{console.warn(e);return null});
let minnPid=null;try{minnPid=JSON.parse(geymt("rolt.pid"))}catch{}
const thekkt=hopur?hver(minnPid):Promise.resolve(null);
let skjol=new Map(),fra=null,klar=false,hlust=new Set(),timi=null,iGangi=null,bilanir=0;
const mynd=(id,d)=>({id,exists:d!==undefined,data:()=>d,metadata:{fromCache:!klar,hasPendingWrites:false}});
const safn=c=>({docs:[...skjol].filter(([k])=>k.startsWith(c+"/")&&!k.slice(c.length+1).includes("/")).map(([k,d])=>mynd(k.slice(c.length+1),d)),metadata:{fromCache:!klar,hasPendingWrites:false}});
function saekja(){return iGangi||(iGangi=(async()=>{try{
    const r=await kalla("rolt_lesa",{kodi:hopur,sidan:fra});
    if(!r||r.villa)throw{code:"revoked",message:"rangur hlekkur"};
    const fyrst=!klar,b=new Set();for(const x of r.skjol){const ny=JSON.stringify(x.gogn);if(JSON.stringify(skjol.get(x.slod))!==ny){skjol.set(x.slod,x.gogn);b.add(x.slod)}}
    {const t=JSON.stringify((r.teknir||[]).sort());if(t!==teknirS){teknirS=t;teknir=new Set(r.teknir);breytt()}}fra=r.nuna;klar=true;bilanir=0;if(fyrst||b.size)for(const l of [...hlust])l.f(b,fyrst)
  }catch(e){bilanir++;if(e.code=="revoked"){for(const l of [...hlust])l.v?.(e);hlust.clear()}else console.warn(e)}finally{iGangi=null}})())}
function aftur(){clearTimeout(timi);if(!hlust.size)return;timi=setTimeout(async()=>{if(!document.hidden)await saekja();aftur()},Math.min(20000,3000*(1+bilanir)))}
document.addEventListener("visibilitychange",()=>{if(!document.hidden)saekja()});addEventListener("online",()=>saekja());
// Eignarhald: gagnagrunnurinn tekur aðeins við skráningum á figúru frá símanum sem valdi hana
let teknir=new Set(),teknirS="[]",breytt=()=>{};
const eign={get minn(){return geymt("rolt.minn")},get pin(){return geymt("rolt.pin")},er:p=>teknir.has(p),stjorn:!!stjorn,onBreyting:f=>{breytt=f},
  gleyma(){geymt("rolt.minn","")},
  async nyjast(){if(iGangi)await iGangi;await saekja()},
  async taka(pid,pin){const r=await kalla("rolt_eigna",{kodi:hopur,taeki,pid,...(pin?{pin}:{})});if(r.svar=="ok"){geymt("rolt.minn",pid);geymt("rolt.pin",r.pin);teknir.add(pid);await saekja()}return r.svar},
  async takaStj(pid){const r=await takaStj(pid);if(r.svar=="ok"){geymt("rolt.minn",pid);geymt("rolt.pin",r.pin);teknir.add(pid);await saekja()}return r.svar},
  async losa(pid){const r=await kalla("rolt_losa",{kodi:hopur,stjornkodi:stjorn,pid});if(r!="ok")throw{code:"unavailable",message:r};if(iGangi)await iGangi;await saekja()}};
async function skrifa(slod,gogn,adferd){
  if(slod.startsWith("data/users/")){geymt("rolt."+slod,JSON.stringify(gogn));await hver(gogn.pid);return}
  await beintLoford;const r=await kalla("rolt_skrifa",{kodi:hopur,stjornkodi:stjorn,slod,gogn,adferd,taeki});
  if(r!=="ok")throw{code:r=="ekki thinn"?"ekki_thinn":"invalid_argument",message:r};if(iGangi)await iGangi;await saekja()}
function hlusta(passar,gefa,v){let fyrst=true;const l={v,f:(b,f0)=>{if(f0||fyrst||[...b].some(passar)){fyrst=false;gefa()}}};hlust.add(l);if(klar)setTimeout(()=>l.f(new Set(),true));else saekja();aftur();return()=>hlust.delete(l)}
const db={eign,
  doc:p=>({id:p.split("/").pop(),path:p,
    get:async()=>{if(p.startsWith("data/users/")){const x=geymt("rolt."+p),h=x?null:await thekkt;return mynd("",x?JSON.parse(x):h?{pid:h}:undefined)}await saekja();if(!klar)throw{code:"unavailable"};return mynd(p.split("/").pop(),skjol.get(p))},
    set:d=>skrifa(p,d,"setja"),update:d=>skrifa(p,d,"sameina"),
    onSnapshot:(f,v)=>hlusta(k=>k===p,()=>f(mynd(p.split("/").pop(),skjol.get(p))),v)}),
  collection:c=>({path:c,onSnapshot:(f,v)=>hlusta(k=>k.startsWith(c+"/"),()=>f(safn(c)),v)})};
const user={id:async()=>taeki,isOwner:async()=>!!stjorn,can:async()=>true,canEdit:async()=>!!stjorn};
window.claude={use:async n=>n=="user"?user:n=="db"?(hopur&&!/SETTU/.test(SUPABASE_SLOD)?db:null):null};
}
