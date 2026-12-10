/* station_info and find_station */
/* Google Maps directions. No start point is sent: Google Maps uses the phone's own location, or asks for an address. */
const dirUrl=k=>`https://www.google.com/maps/dir/?api=1&destination=${ST[k].lat},${ST[k].lng}`;
/* Typed area, for computers that cannot find their location. Opens Google's list of metro stations there. */
const nearUrl=area=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(area?`metro station near ${area}, Chennai`:"Chennai Metro station");
const mapsUrl=k=>`https://www.google.com/maps/search/?api=1&query=${ST[k].lat},${ST[k].lng}`;
/* Pins drawn from CMRL's own coordinates. No map service, so nothing about the citizen leaves the page. */
/* hi = named stations. opt: height; fit = stations that must be in view; only = draw one line strongly; legs = draw a trip strongly, with A and B pins; quiet = name only hi */
function pinMap(hi,me,{height:H=190,fit,only,legs,quiet}={}){
  const trip=legs?.flatMap(s=>s.stations),ks=Object.keys(ST),focus=(fit||trip||hi).map(k=>ST[k]).concat(me?[me]:[]),W=360;
  const mid=f=>{const v=focus.map(f);return(Math.min(...v)+Math.max(...v))/2},cx=mid(p=>p.lng),cy=mid(p=>p.lat);
  const span=Math.max(.035,...focus.map(p=>Math.max(Math.abs(p.lng-cx)*1.5,Math.abs(p.lat-cy)*2.6*190/H))),sc=W/2/span;
  const px=p=>[W/2+(p.lng-cx)*sc,H/2-(p.lat-cy)*sc*1.026],at=k=>px(ST[k]);
  const path=list=>list.map((k,i)=>(i?"L":"M")+at(k).map(v=>v.toFixed(1)).join(" ")).join("");
  const inside=k=>{const[x,y]=at(k);return x>8&&x<W-8&&y>10&&y<H-10};
  const on=k=>trip?trip.includes(k):!only||LINES[only].list.includes(k);
  const used=ks.filter(k=>inside(k)&&on(k)).map(k=>{const[x,y]=at(k);return[x-5,y-5,x+5,y+5]});let lab="";
  [...hi,...(quiet?[]:ks.filter(k=>!hi.includes(k)))].filter(inside).forEach(k=>{
    const[x,y]=at(k),big=hi.includes(k),t=nm(k),w=t.length*(big?7.4:6),r=big?12:10;
    /* right, left, then (named stations only) above and below. [left edge, baseline, anchor x, anchor] */
    const mx=Math.min(W-4-w/2,Math.max(4+w/2,x)),spots=[[x+r,y+4,x+r,"start"],[x-r-w,y+4,x-r,"end"],...(big?[[mx-w/2,y-14,mx,"middle"],[mx-w/2,y+22,mx,"middle"]]:[])];
    const fits=spots.filter(([l,v])=>l>=2&&l+w<=W-2&&v>=12&&v<=H-3),free=fits.find(([l,v])=>!used.some(u=>!(l+w<u[0]||l>u[2]||v+2<u[1]||v-12>u[3])));
    const p=free||(big&&quiet?fits.find(s=>s[3]==="middle"):null);if(!p)return;
    used.push([p[0],p[1]-12,p[0]+w,p[1]+2]);lab+=`<text x="${p[2]}" y="${p[1]}" text-anchor="${p[3]}" class="${big?"hi":""}">${esc(t)}</text>`;
  });
  const dots=ks.filter(k=>inside(k)&&on(k)).map(k=>{const[x,y]=at(k);return`<circle cx="${x}" cy="${y}" ${hi.includes(k)?'r="7" class="on"':'r="3.5"'}/>`}).join("");
  const ends=legs?[[hi[0],"A"],[hi.at(-1),"B"]].map(([k,t])=>{const[x,y]=at(k);return`<circle cx="${x}" cy="${y}" r="9" class="end"/><text x="${x}" y="${y+4}" text-anchor="middle" class="ab">${t}</text>`}).join(""):"";
  const you=me?(([x,y])=>`<circle cx="${x}" cy="${y}" r="6" class="me"/>`)(px(me)):"";
  return`<svg class="map" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L("Map: ","வரைபடம்: ")+hi.map(nm).join(", "))}">${Object.keys(LINES).map(l=>`<path d="${path(LINES[l].list)}" class="mp-${l}${legs||only&&only!==l?" dim":""}"/>`).join("")}${(legs||[]).map(s=>`<path d="${path(s.stations)}" class="mp-${s.l}"/>`).join("")}${dots}${you}${lab}${ends}</svg>`;
}
const FAC_SHOW=["Lift / Escalator","Wheel Chair","Rest Room","Drinking Water","First Aid Box","Customer Care Office","Differently Abled Parking","Feeding Room","ATM","Food / Restaurant","Shops","EV Charging Points"];
/* CMRL's station pages name the same facility in different ways, most of all on the Yellow Line */
const FAC_SAME={"restroom":"Rest Room","lift/escalator":"Lift / Escalator","first aid":"First Aid Box","accessible parking":"Differently Abled Parking","differently abled parking":"Differently Abled Parking","feed room":"Feeding Room","pd shops":"Shops","e-vehicle charging station":"EV Charging Points"};
const facilities=list=>new Set(list.map(f=>FAC_SAME[f.toLowerCase()]||f));
const phoneFmt=p=>p.length===11&&p.startsWith("044")?`044 ${p.slice(3,7)} ${p.slice(7)}`:p.replace(/^(\d{5})(\d{5})$/,"$1 $2");
defineTool({name:"station_info",description:"Details of one metro station: where it is, Google Maps directions to it from the citizen's home or current place, its phone number, entrances and landmarks, lines and facilities such as toilets, lifts and ATMs.",props:{station:STR("metro station name in English")},required:["station"],
  run(x){
    const k=stationKey(x.station);if(!k)return x.station?unknownStation(x.station):runTool("find_station");
    const i=STATION_INFO[k]||{entr:[],yes:[],no:[],plat:[],u:SITE+"/"},ls=linesOf(k),bus=FEEDER.filter(f=>f[1]===k).map(f=>f[0]);st.lastStation=k;
    log("doc","Official page: "+k+" station",i.u,"Saved from the station page by build_library.py");
    const yes=facilities(i.yes),no=facilities(i.no),has=FAC_SHOW.filter(f=>yes.has(f)),not=FAC_SHOW.filter(f=>no.has(f)&&!yes.has(f));
    const b=bot(`${say(`<b>${nm(k)}</b> is on the ${ls.map(l=>LINES[l].n).join(" and ")}${ls.length>1?", so you can change lines here":""}.`,`<b>${nm(k)}</b> – ${ls.map(l=>LINES[l].ta).join(", ")}${ls.length>1?". இங்கு வழித்தடம் மாறலாம்":""}.`)}
      <div class="pnl">${pinMap([k])}<div class="btnrow dir">${linkBtn(dirUrl(k),`${ic("pin",16)} ${L("Directions from my place","என் இடத்திலிருந்து வழி")}`)}</div>
      <h4>${L("Facilities","வசதிகள்")}</h4><p>${has.map(f=>esc(T(f))).join(" · ")||"–"}</p>${not.length?`<p class="note">${L("Not here: ","இங்கு இல்லை: ")}${not.map(f=>esc(T(f))).join(", ")}</p>`:""}${bus.length?`<p class="note">${L("Feeder buses: ","இணைப்பு பஸ்: ")}${bus.join(", ")}</p>`:""}</div>
      ${i.entr.length?`<div class="pnl"><h4>${L("Entrances","நுழைவாயில்கள்")}</h4><ul class="rows entr">${i.entr.slice(0,8).map(e=>`<li><span class="k"><b>${esc(e.n)}</b>${e.lift?` · ${L("lift","லிஃப்ட்")}`:""}${e.wc?` · ${L("wheelchair","சக்கர நாற்காலி")}`:""}</span><span>${esc(e.near.slice(0,3).join(", ")||"–")}</span></li>`).join("")}</ul></div>`:""}
      <div class="btnrow">${i.phone?call(i.phone,phoneFmt(i.phone),"solid"):call(HELPLINE,"","solid")}${linkBtn(mapsUrl(k),L("Open in Maps","வரைபடத்தில் காண"))}<button class="btn" data-go="0">${T("Parking now")}</button></div>
      ${src("doc",L(`${k} station page, read on ${KB_DATE}`,`${nm(k)} நிலையப் பக்கம், ${KB_DATE}`),i.u)}`);
    wire(b,[chips.park(k)]);sugg([chips.park(k),chip(L(`Trip from ${k}`,`${nm(k)}-இலிருந்து பயணம்`),"plan_trip",{from_station:k}),chips.bus(k)]);return{memo:`Showed details of ${k} station`};
  }});

/* An area such as T. Nagar: say it has no station and show the nearest ones. other = the station at the other end of the trip */
const an=a=>lang==="ta"?AREA[a].ta:a;
function areaCard(a,{start=false,other=null}={}){
  const p=AREA[a],n=nearest(p.lat,p.lng),k=n[0].k,km=x=>x.km.toFixed(1),bus=FEEDER.filter(f=>(f[2]+", "+f[3]).toLowerCase().includes(a.toLowerCase()));
  const at=o=>`${o.lat},${o.lng}`,walk=x=>`https://www.google.com/maps/dir/?api=1&origin=${at(start?p:ST[x])}&destination=${at(start?ST[x]:p)}`;
  log("doc","Nearest stations worked out in the page",`${a} → ${n.map(x=>`${x.k} ${km(x)} km`).join(" · ")}`,"Straight line from the middle of the area. Qwen not used");
  const b=bot(`${say(`<b>${a}</b> has no metro station of its own. The nearest is <b>${k}</b>, about ${km(n[0])} km away in a straight line.${k===other?` That is the station you named, so you don't need a train.`:""}`,`<b>${p.ta}</b> பகுதியில் மெட்ரோ நிலையம் இல்லை. அருகில் உள்ளது <b>${nm(k)}</b>, நேர்கோட்டில் சுமார் ${km(n[0])} கி.மீ.${k===other?" நீங்கள் சொன்ன நிலையமே அது; ரயில் தேவையில்லை.":""}`)}
    <div class="pnl">${pinMap(n.map(x=>x.k),p)}${rows(n.map((x,i)=>[`<button class="lnk" data-go="${i}">${nm(x.k)}</button>`,`${km(x)} ${T("km")} <span class="sm">${L("straight line","நேர்கோட்டில்")}</span><br><a href="${walk(x.k)}" target="_blank" rel="noopener">${L("Directions","வழி")}</a>`]))}${bus.length?`<p class="note">${L("Feeder bus: ","இணைப்பு பஸ்: ")}${bus.map(f=>L(`${f[0]} from ${f[1]}`,`${f[0]}, ${nm(f[1])}`)).join("; ")}</p>`:""}</div>
    ${src("doc",L("Distances are from the middle of the area; by road another station can be closer. Area positions © OpenStreetMap contributors","தூரம் பகுதியின் மையத்திலிருந்து. © OpenStreetMap contributors"),"https://www.openstreetmap.org/copyright")}`);
  wire(b,n.map(x=>chips.about(x.k)));
  const trip=x=>start?chip(L(`Trip from ${x}`,`${nm(x)}-இலிருந்து பயணம்`),"plan_trip",{from_station:x}):chip(L(`Trip to ${x}`,`${nm(x)} செல்ல`),"plan_trip",{to_station:x});
  st.pending=null;sugg(n.filter(x=>x.k!==other).map(x=>other?start?chips.go(x.k,other):chips.go(other,x.k):trip(x.k)));
  return{memo:`${a} is an area, not a metro station. Showed the nearest stations: ${n.map(x=>x.k).join(", ")}`};
}
/* A landmark such as Phoenix Mall: search CMRL's pages if they mention it, else offer Google Maps */
function landmark(n,ctx){
  const w=placeWords(n);
  return w.length&&kbLow.some(t=>w.every(x=>t.includes(x)))?runTool("search_cmrl_website",{query:String(n),note:`"${n}" is a landmark, not a metro station. Tell the citizen which metro station, and which feeder bus if any, the passages list for it. `},ctx):unknownPlace(n);
}
function unknownPlace(n){
  const t=String(n).trim().slice(0,60);
  bot(`${say(`I don't know an open metro station called <b>${esc(t)}</b>. Find the closest one in Google Maps, or pick a station below.`,`<b>${esc(t)}</b> என்ற மெட்ரோ நிலையம் எனக்குத் தெரியவில்லை. Google Maps-இல் அருகிலுள்ளதைத் தேடவும், அல்லது கீழே தேர்ந்தெடுக்கவும்.`)}
    <div class="btnrow">${linkBtn(nearUrl(t),`${ic("pin",16)} ${L("Find in Google Maps","Google Maps-இல் தேடு")}`,"solid")}</div>`);
  sugg([chip(T("Find a station"),"find_station"),chips.trip(),chips.line(),chips.help()]);return{memo:`"${t}" is not a known open metro station. Offered to search in Google Maps`};
}

defineTool({name:"find_station",description:"Finds the nearest metro station. Give place when the citizen names an area, locality or landmark (T. Nagar, Velachery, Marina Beach). Leave place out for their own home or current place: it then uses their device location with permission. Opens Google Maps directions.",
  props:{place:STR("the area or landmark, exactly as the citizen wrote it; leave out for 'near me' or 'my home'")},
  run(x,ctx={}){
    const raw=spell(ctx.raw||""),named=findAreas(raw)[0]?.k||findStations(raw)[0]?.k,own=x?.place&&!areaKey(x.place)&&!stationKey(x.place)&&placeWords(x.place).some(w=>raw.toLowerCase().includes(w)),place=!own&&named||(/^(my |the )?(home|house|place|here|me|current.*|location|near me)$/i.test(String(x?.place||"").trim())?"":x?.place);
    if(place){const a=areaKey(place),k=stationKey(place);if(a)return areaCard(a,{start:/\bfrom\b/.test(raw)});if(k)return runTool("station_info",{station:k},ctx);
      if(!/\b(my|me)\b|veetu|veetla|வீட்டி/i.test(raw))return landmark(place,ctx)}
    const b=bot(`${say("Find the nearest station from your location or your area, then tap Directions to see the way in Google Maps.","உங்கள் இருப்பிடம் அல்லது பகுதியை வைத்து அருகிலுள்ள நிலையத்தைக் கண்டறியலாம். பிறகு வழியை Google Maps-இல் பார்க்கலாம்.")}
      <div class="btnrow"><button class="btn solid" data-loc>${ic("pin",16)} ${L("Use my location","என் இருப்பிடம்")}</button></div>
      <form class="near"><div class="fld"><label>${L("Or type your area","அல்லது உங்கள் பகுதி")}<input name="area" maxlength="60" autocomplete="off" placeholder="${L("Example: Velachery","உதாரணம்: வேளச்சேரி")}"></label></div><button class="btn" type="submit">${L("Find in Google Maps","Google Maps-இல் தேடு")}</button></form>
      <p class="note">${L("Your location stays on this device. An area you type is sent to Google Maps, so the area name is enough, not your full address.","உங்கள் இருப்பிடம் இந்தக் கருவியிலேயே இருக்கும். நீங்கள் எழுதும் பகுதி Google Maps-க்கு செல்லும்; முழு முகவரி வேண்டாம்.")}</p>
      <div class="fld"><label>${L("Or pick a station","அல்லது நிலையத்தைத் தேர்ந்தெடுக்கவும்")}<select>${stationOptions()}</select></label></div><div class="out" aria-live="polite"></div>
      ${src("doc",L("Station positions from CMRL's route map files","CMRL வழித்தட வரைபடக் கோப்புகள்"))}`),out=b.querySelector(".out");
    b.querySelector("select").onchange=e=>{if(e.target.value){const c=chips.about(e.target.value);ask(c.label,c)}};
    const area=b.querySelector("[name=area]");
    b.querySelector(".near").onsubmit=e=>{e.preventDefault();window.open(nearUrl(area.value.trim()),"_blank","noopener")};
    b.querySelector("[data-loc]").onclick=()=>{
      const fail=e=>{const no=e?.code===1;out.innerHTML=`<p class="note">${no?L("Location is blocked for this page. Allow it from the icon beside the web address, or type your area above.","இந்தப் பக்கத்திற்கு இருப்பிட அனுமதி இல்லை. முகவரிப் பட்டியில் அனுமதிக்கவும், அல்லது மேலே உங்கள் பகுதியை எழுதவும்."):L("This device couldn't find your location. Type your area above instead.","இந்தக் கருவியால் இருப்பிடத்தைக் கண்டறிய முடியவில்லை. மேலே உங்கள் பகுதியை எழுதவும்.")}</p>`;area.focus()};
      if(!navigator.geolocation)return fail();out.innerHTML=`<p class="note">${L("Finding you…","தேடுகிறேன்…")}</p>`;
      navigator.geolocation.getCurrentPosition(p=>{
        const me={lat:p.coords.latitude,lng:p.coords.longitude},n=nearest(me.lat,me.lng),far=n[0].km>40;
        out.innerHTML=`<div class="pnl">${far?`<p>${L("You seem to be outside Chennai. The nearest stations are:","நீங்கள் சென்னைக்கு வெளியே இருப்பது போல் தெரிகிறது. அருகிலுள்ளவை:")}</p>`:pinMap(n.map(x=>x.k),me)}<div class="btnrow dir">${linkBtn(dirUrl(n[0].k),`${ic("pin",16)} ${L(`Directions to ${n[0].k}`,`${nm(n[0].k)} செல்லும் வழி`)}`,"solid")}</div>${rows(n.map((x,i)=>[`<button class="lnk" data-go="${i}">${nm(x.k)}</button>`,`${x.km.toFixed(1)} ${T("km")} <span class="sm">${L("straight line","நேர்கோட்டில்")}</span><br><a href="${dirUrl(x.k)}" target="_blank" rel="noopener">${L("Directions","வழி")}</a>`]))}<p class="note">${L("Google Maps shows the road distance and time, for walking, driving or bus.","சாலை தூரம், நேரம் Google Maps-இல் தெரியும்: நடை, வாகனம், பஸ்.")}</p></div>`;
        wire(out,n.map(x=>chips.about(x.k)));
      },fail,{timeout:10000,maximumAge:60000});
    };
    sugg(["Chennai Central","Airport","Guindy","Vadapalani"].map(chips.about));return{memo:"Opened the station finder"};
  }});
