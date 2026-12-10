/* Station matching, route planning and timetable arithmetic. No DOM, no network. */

/* Chennai time, whatever the computer is set to */
const now=()=>{const d=new Date();return new Date(d.getTime()+(330+d.getTimezoneOffset())*60000)};
const hhmm=d=>{const h=d.getHours(),m=d.getMinutes();return `${h%12||12}:${String(m).padStart(2,"0")} ${h<12?"am":"pm"}`};
const toMin=s=>{const[h,m]=s.split(":").map(Number);return h*60+m};
const clock=s=>{const m=toMin(s);return `${Math.floor(m/60)%12||12}:${String(m%60).padStart(2,"0")} ${m<720?"am":"pm"}`};
const isoDate=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const dayKey=(d=now())=>d.getDay()===0?"sun":"week";
const minsOf=d=>d.getHours()*60+d.getMinutes();

/* ---------- station matching ---------- */
/* Tamil endings change when a case is added (ஆலந்தூர் -> ஆலந்தூரில், திருமங்கலம் -> திருமங்கலத்தில்), so match on the stem */
const taStem=t=>/[஀-௿]/.test(t)?t.replace(/(ம்|[ு்])$/,""):t;
const ALIAS=[];
Object.values(ST).forEach(s=>[s.en,s.ta,...s.al].forEach(a=>ALIAS.push([taStem(a.toLowerCase()),s.en])));
ALIAS.sort((a,b)=>b[0].length-a[0].length);
/* Areas without a metro station of their own, such as T. Nagar */
const AREA={},AREA_ALIAS=[];
AREAS.forEach(([en,ta,lat,lng,al])=>{AREA[en]={en,ta,lat,lng};[en,ta,...al].forEach(a=>AREA_ALIAS.push([taStem(a.toLowerCase()),en]))});
AREA_ALIAS.sort((a,b)=>b[0].length-a[0].length);

/* every station named in a sentence, in order; o = it is where the trip starts, d = it is where the trip ends */
const findStations=text=>findNames(text,ALIAS),findAreas=text=>findNames(text,AREA_ALIAS);
function findNames(text,names){
  const tl=" "+String(text).toLowerCase()+" ";let t=tl;const found=[];
  for(const[a,k]of names){let i=t.indexOf(a);
    while(i>-1){const lat=/^[a-z]/.test(a),okB=!lat||!/[a-z]/.test(t[i-1]),okA=!lat||!/[a-z]/.test(t[i+a.length]||"");
      if(okB&&okA){found.push({k,i,e:i+a.length});t=t.slice(0,i)+"#".repeat(a.length)+t.slice(i+a.length)}
      i=t.indexOf(a,i+1)}}
  found.sort((x,y)=>x.i-y.i);
  found.forEach(f=>{const af=tl.slice(f.e,f.e+18),bf=tl.slice(Math.max(0,f.i-12),f.i);
    f.o=/^[^\s]*\s?(irundhu|irunthu|lerndhu|lendhu|laendhu)|^\S*(லிருந்து|லேருந்து|ருந்து)/.test(af)||/(from|i'm at|i’m at|im at|i am at|now at|near|leave|leaving)\s*$/.test(bf);
    f.d=!f.o&&(/\b(to|reach|towards)\s*$/.test(bf)||/^(\s?(ku|kku)\b|\S*(க்கு|ிற்கு))/.test(af))});
  const seen=new Set();return found.filter(f=>!seen.has(f.k)&&seen.add(f.k));
}
function editDistance(a,b){let p=[...Array(b.length+1).keys()];
  for(let i=1;i<=a.length;i++){const c=[i];for(let j=1;j<=b.length;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]!==b[j-1]));p=c}return p[b.length]}
/* Corrects a misspelt station or area in the citizen's own words ("nandnam" -> "Nandanam"), only if it points to one name */
const ONE_WORD=[...ALIAS,...AREA_ALIAS].filter(([a])=>/^[a-z]{6,}$/.test(a));
const KNOWN_WORDS=new Set([...ALIAS,...AREA_ALIAS].flatMap(([a])=>a.split(/[^a-z]+/)));
const spell=text=>String(text).replace(/[A-Za-z]{6,}/g,w=>{
  const l=w.toLowerCase();if(KNOWN_WORDS.has(l))return w;
  const near=ONE_WORD.filter(([a])=>a[0]===l[0]&&Math.abs(a.length-l.length)<3).map(([a,k])=>[editDistance(l,a),k]).filter(([d])=>d<=(l.length>9?2:1)).sort((a,b)=>a[0]-b[0]);
  const best=new Set(near.filter(x=>x[0]===near[0][0]).map(x=>x[1]));return best.size===1?[...best][0]:w});
const areaKey=name=>name?findAreas(spell(name))[0]?.k||null:null;
/* a message that only asks to go somewhere: nothing is left once the places and the travel words are taken out */
const TRIP_WORDS=/\b(i|we|me|my|want|wanna|need|would|like|have|to|go|going|get|reach|travel|from|at|am|i'm|im|now|how|do|can|the|a|by|metro|station|train|please|pls|trip|route|way|take|plan|ok|okay|then|no|and|is|what|fare|near|po|poga|poganum|ponum|poradhu|porathu|eppadi|epdi|irundhu|irunthu|lerndhu|la|ku|kku|naan|enakku)\b/g;
const TRIP_WORDS_TA=/செல்ல|வேண்டும்|வேணும்|எப்படி|போகணும்|போவது|போறது|போக|நான்|எனக்கு|ிலிருந்து|லிருந்து|இருந்து|ிற்கு|க்கு|மெட்ரோ|நிலையம்|ரயில்/g;
function onlyTrip(text){let t=" "+spell(text).toLowerCase()+" ";[...ALIAS,...AREA_ALIAS].forEach(([a])=>{t=t.split(a).join(" ")});return!t.replace(TRIP_WORDS," ").replace(TRIP_WORDS_TA," ").replace(/[ா-்]/g,"").replace(/[^a-z\u0B80-\u0BFF]/g,"")}

/* a single name, e.g. from Qwen. Allows a small spelling slip, only if it points to one station */
function stationKey(name){
  if(!name)return null;const f=findStations(name);if(f.length)return f[0].k;
  const n=String(name).toLowerCase().replace(/\b(metro|station|stn)\b/g,"").replace(/\s+/g," ").trim();if(n.length<6)return null;
  const near=ALIAS.filter(([a])=>a.length>=6).map(([a,k])=>[editDistance(n,a),k]).filter(([d])=>d<=(n.length>8?2:1)).sort((a,b)=>a[0]-b[0]);
  if(!near.length)return null;const best=new Set(near.filter(x=>x[0]===near[0][0]).map(x=>x[1]));
  return best.size===1?[...best][0]:null;
}

/* ---------- planning ---------- */
const linesOf=k=>Object.keys(LINES).filter(l=>LINES[l].list.includes(k));
const INTERCHANGES=Object.keys(ST).filter(k=>linesOf(k).length>1);   // Chennai Central, Alandur, Vadapalani
function seg(l,a,b){const A=LINES[l].list,i=A.indexOf(a),j=A.indexOf(b);const s=i<j?A.slice(i,j+1):A.slice(j,i+1).reverse();return{l,a,b,stations:s,stops:s.length-1}}
/* every route that uses a line once and passes no station twice */
function allRoutes(a,b){
  const out=[];
  (function walk(at,legs){
    for(const l of linesOf(at)){
      if(legs.some(s=>s.l===l))continue;
      if(LINES[l].list.includes(b))out.push([...legs,seg(l,at,b)]);
      for(const x of INTERCHANGES)if(x!==at&&x!==b&&LINES[l].list.includes(x))walk(x,[...legs,seg(l,at,x)]);
    }
  })(a,[]);
  return out.filter(r=>{const v=r.flatMap((s,i)=>i?s.stations.slice(1):s.stations);return new Set(v).size===v.length}).sort((x,y)=>routeMins(x)-routeMins(y));
}
const routeId=legs=>legs.map(s=>s.l+":"+s.b).join(">");
/* A direct train if there is one, else the quickest. prefer = "fastest" | "fewest_changes"; id = one exact route, from routeId().
   other = routes worth offering: quicker, or as few changes and at most 15 minutes longer */
function plan(a,b,{prefer,id}={}){
  const all=allRoutes(a,b),few=[...all].sort((x,y)=>x.length-y.length||routeMins(x)-routeMins(y))[0];
  const legs=all.find(r=>routeId(r)===id)||(prefer==="fastest"?all[0]:prefer==="fewest_changes"||few.length===1?few:all[0]),m=routeMins(legs);
  return{legs,other:all.filter(r=>r!==legs&&(routeMins(r)<m-.5||r.length<legs.length||r.length===legs.length&&routeMins(r)<=m+15)).slice(0,2)};
}
function distKm(a,b){const R=6371,r=Math.PI/180,x=ST[a],y=ST[b],p=(y.lat-x.lat)*r,q=(y.lng-x.lng)*r;
  const h=Math.sin(p/2)**2+Math.cos(x.lat*r)*Math.cos(y.lat*r)*Math.sin(q/2)**2;return 2*R*Math.asin(Math.sqrt(h))}
const legKm=s=>s.stations.slice(1).reduce((t,k,i)=>t+distKm(s.stations[i],k)*1.05,0);
/* about 40 km/h between stations plus a 36 s stop: gives 43 min for Washermanpet to Airport, as CMRL quotes */
const legMins=s=>legKm(s)*1.5+s.stops*0.6;
const CHANGE_MINS=6;
const routeMins=legs=>legs.reduce((t,s)=>t+legMins(s),0)+(legs.length-1)*CHANGE_MINS;

/* ---------- timetable ---------- */
function serviceFreq(svc,d=now()){const m=minsOf(d),r=SERVICES[svc][dayKey(d)].freq.find(([a,b])=>m>=toMin(a)&&m<toMin(b));return r?r[2]:null}
/* minutes between trains you can use on this leg */
function legFreq(s,d=now()){
  if(s.l==="green"&&s.a!=="St. Thomas Mount"&&s.b!=="St. Thomas Mount")return serviceFreq("blue",d);
  return serviceFreq(s.l,d);
}
const lineFreq=(l,d=now())=>serviceFreq(l,d);
/* direction: 0 = towards the second terminal */
const legDir=s=>{const A=LINES[s.l].list;return A.indexOf(s.a)<A.indexOf(s.b)?0:1};
/* Next departures worked out from the first train and the frequency. Not live. */
function nextTrains(s,n=3,d=now()){
  const svc=SERVICES[s.l][dayKey(d)],dir=legDir(s),A=LINES[s.l].list,start=dir?A.at(-1):A[0];
  const offset=s.a===start?0:Math.round(legMins(seg(s.l,start,s.a)));
  const out=[],base=new Date(d);base.setHours(0,0,0,0);let t=toMin(svc.first[dir]);const last=toMin(svc.last[dir]),cur=minsOf(d);
  for(let guard=0;t<=last&&out.length<n&&guard<600;guard++){
    if(t+offset>cur)out.push(new Date(base.getTime()+(t+offset)*60000));
    const at=new Date(base.getTime()+Math.max(t,toMin(svc.freq[0][0]))*60000);const f=legFreq(s,at);if(!f)break;t+=f;
  }
  return out;
}
/* latest safe time to board the first leg so the last connection is still running */
function boardBy(legs,d=now()){
  if(legs.length<2)return null;let spent=0,limit=Infinity;
  legs.forEach(s=>{limit=Math.min(limit,toMin(SERVICES[s.l][dayKey(d)].last[legDir(s)])-spent);spent+=legMins(s)+CHANGE_MINS});
  const m=Math.floor(limit/5)*5;return `${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;
}
const nearest=(lat,lng,n=3)=>{ST.__me={lat,lng};const r=Object.keys(ST).filter(k=>k!=="__me").map(k=>({k,km:distKm("__me",k)})).sort((a,b)=>a.km-b.km).slice(0,n);delete ST.__me;return r};
