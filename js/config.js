/* Settings. Plain scripts, not ES modules, because index.html must also work when opened as a local file. */
const DEFAULTS={ollamaUrl:"http://localhost:11434",chatModel:"qwen3.8:27b",embedModel:"nomic-embed-text-v2-moe:latest",...(window.MN_LOCAL||{})};
/* The public demo on https (Vercel) uses Gemini through api/chat.js and never looks for Ollama. Opened as a file or from http://localhost it uses Qwen only.
   http://localhost/?hosted=1 tries the public demo on this computer. */
const HOSTED=location.protocol==="https:"||location.protocol==="http:"&&/^(localhost|127[.]0[.]0[.]1)$/.test(location.hostname)&&new URLSearchParams(location.search).get("hosted")==="1";
const aiName=t=>HOSTED?String(t).replace(/Qwen/g,"Gemini"):t;
const CFG={
  ...DEFAULTS,
  chatTimeoutMs:120000,        // then fall back to the built-in rules
  checkTimeoutMs:5000,
  recheckMs:30000,             // while offline, look for Qwen again this often
  feedTimeoutMs:6000,
  keepAlive:"2h",
  temperature:0.2,
  memoryMessages:12,
  memoryIdleMs:30*60*1000,
  debug:new URLSearchParams(location.search).get("debug")==="1"
};

const store={
  get(k,d=null){try{const v=localStorage.getItem(k);return v===null?d:JSON.parse(v)}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}},
  del(k){try{localStorage.removeItem(k)}catch(e){}}
};

/* These models send data outside TNEGA. Covers "x:cloud" and "x:31b-cloud" names. */
const modelBlocked=m=>/[:-]cloud$/i.test(m.trim())||/^gemini-3-flash-preview/i.test(m.trim());
const cleanUrl=u=>u.trim().replace(/\/+$/,"");

function applySettings(s){
  for(const k of Object.keys(DEFAULTS))if(typeof s?.[k]==="string"&&s[k].trim()&&!(k!=="ollamaUrl"&&modelBlocked(s[k])))CFG[k]=k==="ollamaUrl"?cleanUrl(s[k]):s[k].trim();
}
if(HOSTED)Object.assign(CFG,{ollamaUrl:"",chatModel:"Gemini",chatTimeoutMs:45000});else applySettings(store.get("mn_settings",{}));

const SITE="https://chennaimetrorail.org";
const LINK={
  time:SITE+"/time-table/",  fare:SITE+"/cmrl-fare-table/",svp:SITE+"/store-value-pass-svp-online-qr/",scc:SITE+"/singara-chennai-card/",group:SITE+"/group-ticket/",
  lost:SITE+"/lost-and-found-enquiry/",wtu:SITE+"/complaint-form/",feeder:SITE+"/feeder-service/",women:SITE+"/facilities-for-women-passengers/",
  da:SITE+"/facilities-for-differently-abled-people/",overstay:SITE+"/overstay-penalty-for-metro-travel/",items:SITE+"/items-not-to-carry/",
  dos:SITE+"/dos-and-donts/",rti:SITE+"/rti/",rtiHow:SITE+"/how-to-file-an-rti-application/",jobs:SITE+"/job-notifications/",
  careers:"https://careers.chennaimetrorail.org/",nitP:SITE+"/nit-project/",nitO:SITE+"/nit-o-and-m/",awarded:SITE+"/awarded-tenders/",
  cppp:"https://eprocure.gov.in/cppp/searchbyorg/Chennai%20Metro%20Rail%20Limited",contact:SITE+"/contact-us/",offences:SITE+"/offence-and-contraventions/",
  book:"https://tickets.chennaimetrorail.org/onlineticket",wa:"https://wa.me/918300086000/?text=Hi",paytm:"https://paytm.com/metro-card-recharge/chennai-metro",
  phonepe:SITE+"/phonepe/",app:SITE+"/mobile-applications/",sbi:"https://prepaid.sbi.bank.in/",sbiCard:"https://sbi.bank.in/web/personal-banking/card/prepaid/singara-chennai-card",rapido:"https://www.rapido.bike/",
  gpay:"", /* no official Google Pay link for Chennai Metro found yet. Put CMRL's link here and the button appears. */
  parkPage:"https://commuters-data.chennaimetrorail.org/parkingavailability",flowPage:"https://commuters-data.chennaimetrorail.org/passengerflow",
  planner:"https://travelplanner.chennaimetrorail.org/"
};
const HELPLINE="1860-425-1515",WOMEN_HELPLINE="155370",SUPPORT_EMAIL="chennaimetrorail@cmrl.in";
