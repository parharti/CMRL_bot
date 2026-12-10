/* plan_trip, plus the From/To form behind "Plan a trip" and "Fare calculator" */
defineTool({name:"plan_trip",
  description:"Route, change point, fare, duration, next trains and arrival time between two Chennai Metro stations. Use for any 'how do I get from A to B' or fare question. Give station names in English. If the citizen names an area such as T. Nagar, give that area; never swap it for a station yourself.",
  props:{from_station:STR("station the trip starts from"),to_station:STR("station the trip ends at"),route_preference:{type:"string",enum:["fastest","fewest_changes"],description:"only if the citizen asks for the quickest route or for fewer changes"}},required:["from_station","to_station"],
  async run(x,ctx={}){
    x=tripFromWords(x,ctx.raw);
    const f=stationKey(x.from_station),t=stationKey(x.to_station),fa=!f&&areaKey(x.from_station),ta=!t&&areaKey(x.to_station);
    if(ta)return areaCard(ta,{other:f});
    if(fa)return areaCard(fa,{start:true,other:t});
    if(x.from_station&&!f)return landmark(x.from_station,ctx);
    if(x.to_station&&!t)return landmark(x.to_station,ctx);
    if(!f||!t)return askOtherEnd(f,t);
    st.pending=null;
    if(f===t){bot(say("That's the same station. Where would you like to go?","இரண்டும் ஒரே நிலையம். எங்கு செல்ல வேண்டும்?"));return{memo:"Both stations were the same; asked where to go"}}
    const w=waiting(L("Finding the best route","வழி தேடுகிறேன்"));let r;
    try{r=await CMRL.travelPlanner(f,t,{prefer:x.route_preference,id:x.route})}finally{w.remove()}
    st.lastRoute=r;st.lastStation=f;tripCard(r,x.route_preference);
    sugg([chips.park(f),chips.last(),chips.lift(),chips.bus(t)]);
    return{memo:`Showed trip ${f} to ${t}${r.legs.length>1?", change at "+r.legs.slice(0,-1).map(s=>s.b).join(" and "):""}, fare ₹${r.fare}`};
  }});

/* The citizen's own words win over Qwen's arguments: a place they name in a plain trip request must be in the trip */
function tripFromWords(x,raw){
  if(!raw||!onlyTrip(raw))return x;
  const t=spell(raw),said=[...findStations(t),...findAreas(t)].sort((a,b)=>a.i-b.i).slice(0,2);if(!said.length)return x;
  const key=n=>stationKey(n)||areaKey(n),out={...x},has=k=>key(out.from_station)===k||key(out.to_station)===k,names=said.map(s=>s.k);
  for(const s of said)if(!has(s.k)){const slot=s.o?"from_station":s.d||names.includes(key(out.from_station))?"to_station":names.includes(key(out.to_station))?"from_station":"to_station";
    log("off","Trip corrected from the citizen's words",`${slot}: ${out[slot]||"empty"} → ${s.k}`,"");out[slot]=s.k}
  /* a name from nowhere at the other end is dropped, so the bot asks */
  for(const s of["from_station","to_station"])if(out[s]&&!key(out[s]))out[s]="";
  return out;
}
function askOtherEnd(from,to){
  const k=from||to;
  if(!k)return runTool("trip_form");
  st.pending=from?{from}:{to};
  bot(from?say(`Starting at <b>${nm(k)}</b>. Where are you going?`,`<b>${nm(k)}</b>-இலிருந்து. எங்கு செல்ல வேண்டும்?`):say(`Going to <b>${nm(k)}</b>. Which station are you starting from?`,`<b>${nm(k)}</b> செல்ல. எங்கிருந்து தொடங்குகிறீர்கள்?`));
  sugg([...new Set([st.lastStation,"Chennai Central","Guindy","Koyambedu","Airport","Vadapalani"])].filter(x=>x&&x!==k).slice(0,4).map(x=>chip(nm(x),"plan_trip",from?{from_station:from,to_station:x}:{from_station:x,to_station:to})));
  return{memo:from?`Asked where the trip from ${k} is going`:`Asked where the trip to ${k} starts`};
}

function routeDiagram(legs){
  let h="";
  legs.forEach((s,si)=>{
    const c=LINES[s.l].c,arr=s.stations,show=arr.length<=5?arr:[arr[0],arr[1],"…",arr.at(-1)],lastLeg=si===legs.length-1;
    show.forEach((x,i)=>{
      if(si>0&&i===0)return;                       // the change station is already drawn
      if(x==="…"){h+=`<div class="stn gap" style="--lc:${c}"><i class="n"></i>${arr.length-3} ${L("stations","நிலையங்கள்")}</div>`;return}
      const end=i===show.length-1,first=si===0&&i===0,last=lastLeg&&end,ix=end&&!lastLeg;
      const tag=(si===0&&i===0)||(si>0&&i===1);
      h+=`<div class="stn ${first?"first":""} ${last?"last":""} ${first||last||ix?"":"mid"} ${ix?"ix":""}" style="--lc:${c}"><i class="n"></i><span class="nm">${nm(x)}</span>${tag?`<span class="tag ln-${s.l}">${L(LINES[s.l].n,LINES[s.l].ta)}</span>`:""}</div>`;
      if(ix){const n=LINES[legs[si+1].l];h+=`<div class="chg">${L(`Change here to the ${n.n}, about 5 min on foot`,`இங்கே ${n.ta}-க்கு மாறவும்`)}</div>`}
    });
  });
  return h;
}
/* what makes another route worth a look */
function otherRoute(r,legs){
  const d=Math.round(routeMins(legs))-r.mins,c=legs.length-1,ch=legs.slice(0,-1).map(s=>nm(s.b)).join(", ");
  const time=d<0?L(`${-d} min quicker`,`${-d} நிமிடம் குறைவு`):d?L(`${d} min longer`,`${d} நிமிடம் அதிகம்`):L("same time","அதே நேரம்");
  return`${c?L(`Change at ${ch}`,`${ch}-இல் மாறவும்`):L(`Direct on the ${LINES[legs[0].l].n}`,`${LINES[legs[0].l].ta} நேரடி`)} · ${time}`;
}
function tripCard(r,prefer){
  const{from,to,legs,mins}=r,L0=LINES[legs[0].l],ch=legs.slice(0,-1).map(s=>nm(s.b));
  const intro=ch.length?say(`Take the <b>${L0.n}</b> and change at <b>${ch.join("</b> and <b>")}</b>. It takes about ${mins} minutes.`,`<b>${L0.ta}</b>-இல் சென்று <b>${ch.join("</b>, <b>")}</b>-இல் மாறவும். சுமார் ${mins} நிமிடம்.`)
    :say(`It's a direct train on the <b>${L0.n}</b>, about ${mins} minutes.`,`<b>${L0.ta}</b>-இல் நேரடி ரயில், சுமார் ${mins} நிமிடம்.`);
  const t=now();let deps;
  const until=legs.length>1&&r.running?toMin(boardBy(legs)):Infinity;   // after this the last connection may be gone, so no arrival time
  if(r.next.length)deps=r.next.map((d,i)=>{const arr=minsOf(d)<=until?`<span class="arr">${L("arrive","சேரும்")} ${hhmm(new Date(d.getTime()+mins*60000))}</span>`:"",m=Math.max(1,Math.round((d-t)/60000));return`<div class="${i?"":"soon"}"><b>${hhmm(d)}</b><span>${i?L("then","அடுத்து"):L(`in about ${m} min`,`சுமார் ${m} நிமிடத்தில்`)}</span>${arr}</div>`}).join("");
  else{const late=legs.reduce((x,s)=>toMin(SERVICES[s.l][dayKey()].first[legDir(s)])>toMin(SERVICES[x.l][dayKey()].first[legDir(x)])?s:x),f=SERVICES[late.l][dayKey()].first[legDir(late)];
    deps=`<div><b>${L("Not running now","இப்போது ரயில் இல்லை")}</b><span>${L(`${LINES[late.l].n} starts at ${clock(f)}`,`${LINES[late.l].ta} முதல் ரயில் ${clock(f)}`)}</span></div>`}
  const notes=[];
  if(prefer&&!r.other.length)notes.push(L("This is the only sensible route between these stations.","இந்த நிலையங்களுக்கு இடையே ஏற்ற வழி இது மட்டுமே."));
  if(CENTRAL_AIRPORT.includes(from)&&CENTRAL_AIRPORT.includes(to)&&legs.length>1&&ch.length===1&&legs.some(s=>s.b==="Alandur")){const f=serviceFreq("direct");
    if(f)notes.push(L(`Direct Central–Airport trains also run every ${f} minutes. If yours is one, stay on at Alandur.`,`சென்ட்ரல்–விமான நிலையம் நேரடி ரயில் ${f} நிமிடத்திற்கு ஒன்று. அதில் ஆலந்தூரில் மாற வேண்டாம்.`))}
  if(legs.length>1&&r.running){const b=boardBy(legs);notes.push(L(`Because you change trains, board by about ${clock(b)} to make the last connection.`,`ரயில் மாறுவதால் ${clock(b)}-க்குள் ஏறவும்.`))}
  const b=bot(`${intro}<div class="trip">
    <div class="top"><div class="ft">${nm(from)}<small>${T("to")}</small>${nm(to)}</div><div class="fare"><b>₹${r.fare}</b><span>₹${r.cardFare} ${L("with card / SVP","அட்டை / SVP")}</span></div></div>
    <div class="facts"><span><b>${mins}</b> ${T("min")}</span><span><b>${r.stops}</b> ${T(r.stops===1?"stop":"stops")}</span><span><b>${r.km.toFixed(1)}</b> ${T("km")}</span></div>
    <div class="line">${routeDiagram(legs)}</div><div class="deps">${deps}</div>
    <div class="tmap">${pinMap([from,...legs.slice(0,-1).map(s=>s.b),to],null,{legs,height:170,quiet:true})}<a href="${dirUrl(from)}" target="_blank" rel="noopener"><i>A</i>${L("Directions to start","தொடக்க நிலையத்திற்கு வழி")}</a><a href="${mapsUrl(to)}" target="_blank" rel="noopener"><i>B</i>${L("End in Maps","சேருமிடம்: Maps")}</a></div>
    <a class="cta" href="${LINK.book}" target="_blank" rel="noopener">${L("Book this ticket","இந்த டிக்கெட்டை பதிவு செய்")}</a></div>
    ${r.other.length?`<div class="alt"><span>${L("Other routes, same fare","வேறு வழிகள், அதே கட்டணம்")}</span>${r.other.map((o,i)=>`<button class="btn" data-go="${i}">${otherRoute(r,o)}</button>`).join("")}</div>`:""}
    ${notes.map(n=>`<p class="note sp">${n}</p>`).join("")}
    ${src("sim",L(`Route, duration, next trains and arrival times are simulated from the ${TIMETABLE_DATE} timetable, not live. Fare from CMRL's Fare Table${r.fareExact?"":" (by number of stops)"}.`,`வழி, நேரம், அடுத்த ரயில், சேரும் நேரம்: மாதிரி (${TIMETABLE_DATE} அட்டவணை). கட்டணம்: CMRL கட்டண அட்டவணை.`),LINK.fare)}`);
  wire(b,r.other.map(o=>({...chips.go(from,to),label:L(`${from} to ${to}: `,`${nm(from)} → ${nm(to)}: `)+otherRoute(r,o).split(" · ")[0],args:{from_station:from,to_station:to,route:routeId(o)}})));
}

const stationOptions=sel=>`<option value="">${T("Choose a station")}</option>`+Object.keys(LINES).map(l=>`<optgroup label="${L(LINES[l].n,LINES[l].ta)}">${LINES[l].list.map(k=>`<option value="${esc(k)}" ${k===sel?"selected":""}>${nm(k)}</option>`).join("")}</optgroup>`).join("");
defineTool({name:"trip_form",internal:true,run(x){
  const b=bot(`${say("Where are you starting from, and where are you going? Pick both, or just type it, like <i>Egmore to Airport</i>.","எங்கிருந்து எங்கு? தேர்ந்தெடுக்கவும், அல்லது <i>எழும்பூர் to விமான நிலையம்</i> என்று எழுதவும்.")}
    <form class="frm" novalidate><div class="g2"><div class="fld"><label>${T("From")}<select name="f">${stationOptions(stationKey(x.from_station))}</select></label></div><div class="fld"><label>${T("To")}<select name="t">${stationOptions(stationKey(x.to_station))}</select></label></div></div>
    <div class="acts2"><button class="btn solid" type="submit">${L("Show route","வழி காட்டு")}</button></div></form>`);
  const f=b.querySelector("form");
  f.onsubmit=e=>{e.preventDefault();const A=f.f.value,B=f.t.value;if(!A||!B)return formError(f,[!A&&T("From"),!B&&T("To")].filter(Boolean));const c=chips.go(A,B);ask(c.label,c)};
  sugg([chips.go("Egmore","Airport"),chips.go("Vadapalani","Chennai Central"),chips.go("Koyambedu","Guindy")]);
  return{memo:"Asked for the start and end station"};
}});
defineTool({name:"fare_calculator",internal:true,run(){
  const b=bot(`${say("Pick two stations to see the fare.","கட்டணம் அறிய இரண்டு நிலையங்களைத் தேர்ந்தெடுக்கவும்.")}
    <form class="frm" novalidate><div class="g2"><div class="fld"><label>${T("From")}<select name="f">${stationOptions()}</select></label></div><div class="fld"><label>${T("To")}<select name="t">${stationOptions()}</select></label></div></div>
    <div class="fld"><label>${L("People","பயணிகள்")}<input name="n" type="number" min="1" max="200" value="1"></label></div><div class="calc" aria-live="polite"></div></form>
    ${src("doc",L("Fare Table PDF. Children under 90 cm travel free.","கட்டண அட்டவணை. 90 செ.மீ-க்கு கீழ் குழந்தைகள் இலவசம்."),LINK.fare)}`);
  const f=b.querySelector("form"),out=f.querySelector(".calc");f.onsubmit=e=>e.preventDefault();
  f.oninput=()=>{const A=f.f.value,B=f.t.value,n=Math.min(200,Math.max(1,parseInt(f.n.value)||1));if(!A||!B||A===B){out.innerHTML="";return}
    const r=CMRL.tripOffline(A,B),list=[[L("Single ticket","ஒரு பயணம்"),`₹${r.fare}${n>1?` × ${n} = ₹${r.fare*n}`:""}`],[L("Singara Chennai Card or SVP","சிங்கார சென்னை அட்டை / SVP"),`₹${r.cardFare}${n>1?` × ${n} = ₹${r.cardFare*n}`:""}`]];
    if(n>=20)list.push([L("Group QR ticket (20 or more)","குழு QR டிக்கெட் (20+)"),`₹${r.cardFare*n}`]);out.innerHTML=`<div class="pnl">${rows(list)}</div>`};
  logPage("Fare Table",LINK.fare);sugg([chips.trip(),chips.ticket("Group discount","group_or_family_ticket"),chips.book()]);return{memo:"Opened the fare calculator"};
}});
