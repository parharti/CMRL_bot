/* Small DOM helpers, icons, chat bubbles, chips and the source line */
const $=id=>document.getElementById(id);
const esc=t=>String(t??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
/* Qwen's text: **bold** and line breaks only, everything else escaped */
const fmt=t=>esc(t).replace(/\*\*(.+?)\*\*/g,"<b>$1</b>").replace(/\n/g,"<br>");
const P={
 route:'<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M6 15.8V10a4 4 0 0 1 4-4h5.8M18 8.2V14a4 4 0 0 1-4 4H8.2"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 ticket:'<path d="M3.5 7.5h17v3a1.8 1.8 0 0 0 0 3.6v3.4h-17v-3.4a1.8 1.8 0 0 0 0-3.6Z"/><path d="M14 7.5v10" stroke-dasharray="2 2"/>',
 parking:'<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M10 16.5v-9h3.2a2.7 2.7 0 0 1 0 5.4H10"/>',
 people:'<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><path d="M15.5 5.6a3 3 0 0 1 0 5.8M20.5 19a5.5 5.5 0 0 0-3.5-5.1"/>',
 bus:'<rect x="5" y="3.5" width="14" height="14" rx="2.5"/><path d="M5 11h14M8 20.5v-3M16 20.5v-3"/><circle cx="8.5" cy="14.3" r=".6"/><circle cx="15.5" cy="14.3" r=".6"/>',
 msg:'<path d="M4 5h16v11H9.5L4 20Z"/>',
 bag:'<path d="M5.5 8.5h13l-1 11.5h-11Z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>',
 shield:'<path d="M12 3.2 19.5 6v5.6c0 4.6-3.2 7.8-7.5 9.2-4.3-1.4-7.5-4.6-7.5-9.2V6Z"/>',
 access:'<circle cx="12" cy="4.6" r="1.7"/><path d="M6.5 8.5h11M12 8.5v5.5M8.8 20.5 12 14l3.2 6.5"/>',
 rules:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5.5M12 16.2v.3"/>',
 phone:'<path d="M5.5 4h3.6l1.7 4.4-2.3 1.4a10.5 10.5 0 0 0 5.7 5.7l1.4-2.3 4.4 1.7v3.6a1.2 1.2 0 0 1-1.3 1.2A15.7 15.7 0 0 1 4.3 5.3 1.2 1.2 0 0 1 5.5 4Z"/>',
 doc:'<path d="M7 3.5h7l4.5 4.5v12.5H7Z"/><path d="M14 3.5V8h4.5M9.5 12.5h6M9.5 16h6"/>',
 case:'<rect x="3.5" y="7.5" width="17" height="12" rx="2.2"/><path d="M9 7.5V5.6h6v1.9M3.5 12.8h17"/>',
 info:'<path d="M6 3.5h9l3.5 3.5v13.5H6Z"/><path d="M9 11h6M9 14.5h6M9 7.5h3"/>',
 mic:'<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>',
 send:'<path d="M5 12h13M13 6.5l5.5 5.5-5.5 5.5"/>',
 expand:'<path d="M4.5 9V4.5H9M19.5 15v4.5H15M4.5 4.5 10 10M19.5 19.5 14 14"/>',
 shrink:'<path d="M10 4.5V10H4.5M14 19.5V14h5.5M10 10 4 4M14 14l6 6"/>',
 close:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
 restart:'<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>',
 card:'<rect x="3.5" y="6" width="17" height="12" rx="2.2"/><path d="M3.5 10h17M7 14.5h4"/>',
 pin:'<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11Z"/><circle cx="12" cy="10" r="2.3"/>',
 rupee:'<path d="M7 5h10M7 9h10M7 5h3.5a4 4 0 0 1 0 8H7l6.5 6.5"/>',
 bell:'<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15ZM10 20.5h4"/>',
 train:'<rect x="6" y="3.5" width="12" height="13" rx="3"/><path d="M6 11h12M8.5 20.5 10 16.5M15.5 20.5 14 16.5"/>'
};
const ic=(n,s)=>`<svg class="i" viewBox="0 0 24 24"${s?` style="width:${s}px;height:${s}px"`:""} aria-hidden="true">${P[n]}</svg>`;

const conv=$("conv");
let lastWasBot=false;
const toEnd=()=>requestAnimationFrame(()=>conv.scrollTop=conv.scrollHeight);
function user(t){const d=document.createElement("div");d.className="turn u";d.innerHTML=`<div class="ubub">${esc(t)}</div>`;conv.appendChild(d);lastWasBot=false;toEnd()}
function bot(html){const d=document.createElement("div");d.className="turn";d.innerHTML=`<div class="av ${lastWasBot?"ghost":""}" aria-hidden="true">MN</div><div class="body">${html}</div>`;conv.appendChild(d);lastWasBot=true;
  requestAnimationFrame(()=>{conv.scrollTop=Math.min(d.offsetTop-conv.offsetTop-14,conv.scrollHeight)});return d.querySelector(".body")}
const say=(en,ta)=>`<p class="say">${L(en,ta)}</p>`;
function waiting(t){const d=document.createElement("div");d.className="turn";d.innerHTML=`<div class="av ${lastWasBot?"ghost":""}" aria-hidden="true">MN</div><div class="body"><div class="wait"><i></i><i></i><i></i><span>${esc(t||"")}</span></div></div>`;conv.appendChild(d);toEnd();
  return{remove:()=>d.remove(),text:s=>{d.querySelector(".wait span").textContent=s}}}

/* A chip or tile carries a fixed intent {tool,args}, so a click never waits for Qwen */
const chip=(label,tool,args)=>({label,tool,args:args||{}});
function sugg(list){const s=$("sugg");s.innerHTML="";list.forEach(c=>{const b=document.createElement("button");b.className="sg";b.textContent=c.label;b.onclick=()=>ask(c.label,{tool:c.tool,args:c.args});s.appendChild(b)})}
/* buttons inside a card: put data-go="0" in the html and pass the chips in the same order */
function wire(root,chips){root.querySelectorAll("[data-go]").forEach(b=>{const c=chips[b.dataset.go];b.onclick=()=>ask(c.label,{tool:c.tool,args:c.args})})}

const chips={
  trip:()=>chip(T("Plan a trip"),"trip_form"),last:()=>chip(T("Last train"),"get_train_timings"),crowd:()=>chip(T("Is it crowded now?"),"get_crowd"),
  park:k=>k?chip(L(`Parking at ${k}`,`${nm(k)} பார்க்கிங்`),"get_parking",{station:k}):chip(T("Parking now"),"get_parking"),
  fee:(k,v)=>k?chip(L(`Parking charges at ${k}`,`${nm(k)} பார்க்கிங் கட்டணம்`),"parking_charges",{station:k,...(v?{vehicle:v}:{})}):chip(T("Parking charges"),"parking_charges"),
  line:l=>l?chip(L(LINES[l].n,LINES[l].ta),"line_stations",{line:l}):chip(T("Lines & map"),"line_stations",{line:"all"}),
  guide:(label,topic)=>chip(T(label),"metro_guide",{topic}),
  go:(a,b)=>chip(L(`${a} to ${b}`,`${nm(a)} → ${nm(b)}`),"plan_trip",{from_station:a,to_station:b}),
  lift:()=>chip(T("Lift access"),"accessibility_help"),bus:k=>k?chip(L(`Feeder bus from ${k}`,`${nm(k)} இணைப்பு பஸ்`),"feeder_bus",{station:k}):chip(T("Feeder buses"),"feeder_bus"),
  about:k=>chip(L(`About ${k} station`,`${nm(k)} நிலைய விவரம்`),"station_info",{station:k}),wtu:()=>chip(T("Write to Us"),"start_complaint"),lost:()=>chip(T("Lost & Found"),"report_lost_item"),
  help:()=>chip(T("Call the helpline"),"call_helpline"),book:()=>chip(T("Book a ticket"),"tickets_and_passes",{topic:"how_to_book"}),
  ticket:(label,topic)=>chip(T(label),"tickets_and_passes",{topic}),rule:(label,topic)=>chip(T(label),"rules",{topic}),corp:(label,topic)=>chip(T(label),"rti_jobs_tenders",{topic}),
  status:ref=>chip(L(`Status of ${ref}`,`${ref} நிலை`),"check_reference_status",{reference:ref})
};

/* source line: live = public feed, sim = simulated, act = form (simulated), doc = website page */
function src(kind,text,url){
  return `<div class="src" data-kind="${kind}"><i class="dot d-${kind}"></i><span>${text}${url?` · <a href="${esc(url)}" target="_blank" rel="noopener">${T("view page")}</a>`:""}</span></div>`}
const linkBtn=(url,label,cls="")=>`<a class="btn ${cls}" href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`;
const call=(n,label,cls="")=>`<a class="btn ${cls}" href="tel:${n.replace(/\D/g,"")}">${ic("phone",16)} ${label||n}</a>`;
const rows=list=>`<ul class="rows">${list.map(([k,v])=>v===undefined?`<li>${k}</li>`:`<li><span class="k">${k}</span><span class="v">${v}</span></li>`).join("")}</ul>`;
const lineChip=l=>`<span class="chip-ln ln-${l}">${L(LINES[l].short,LINES[l].ta.split(" ")[0])}</span>`;
