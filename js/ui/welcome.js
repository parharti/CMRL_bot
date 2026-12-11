/* Welcome screen: live strip, service tiles, and the services that wait for CMRL */
/* First what a rider needs before and during a trip. "More services" groups the rest so each is easy to find. */
const TILES=[["rupee","Fare calculator","fare_calculator"],["pin","Find a station","find_station"],["route","Plan a trip","trip_form"],["clock","Train timings","get_train_timings"],
  ["parking","Parking now","get_parking"],["ticket","Tickets & passes","tickets_and_passes",{topic:"store_value_pass"}],["shield","Women's safety","women_safety"],["bag","Lost & Found","report_lost_item"]];
const MORE_GROUPS=[
  [()=>L("On the way","பயணத்தில்"),[["route","Lines & map","line_stations",{line:"all"}],["people","How crowded","get_crowd"],["bus","Feeder buses","feeder_bus"],["parking","Parking charges","parking_charges"],["access","Accessibility","accessibility_help"],["train","Metro guide","metro_guide"]]],
  [()=>L("Tickets and cards","டிக்கெட், அட்டை"),[["card","Singara Chennai Card","tickets_and_passes",{topic:"singara_chennai_card"}],["ticket","Ticket rules & refund","tickets_and_passes",{topic:"ticket_rules_and_refund"}],["rules","Rules & fines","rules",{topic:"penalties"}]]],
  [()=>L("Help","உதவி"),[["msg","Write to Us","start_complaint"],["info","Track a reference","check_reference_status"],["phone","Call the helpline","call_helpline"]]],
  [()=>L("About CMRL","CMRL பற்றி"),[["doc","Tenders","rti_jobs_tenders",{topic:"tenders"}],["case","Careers","rti_jobs_tenders",{topic:"jobs"}],["info","RTI","rti_jobs_tenders",{topic:"rti"}]]]];
const MORE_TILES=MORE_GROUPS.flatMap(g=>g[1]);
const WAITING_TILES=[["card","Card balance"],["bell","Service alerts"],["train","Live trains"]];

const tiles=(list,from=0)=>list.map((t,i)=>`<button class="act" data-go="${from+i}"><span class="ic">${ic(t[0])}</span>${esc(T(t[1]))}</button>`).join("");
const tileChips=list=>list.map(t=>chip(T(t[1]),t[2],t[3]));
async function welcome(){
  conv.innerHTML="";lastWasBot=false;
  const d=document.createElement("div");d.className="hi";
  d.innerHTML=`<span class="ta" lang="ta">வணக்கம்!</span><p>${L("I'm Metro Nanban. Ask me anything you'd normally look up on the CMRL website.","நான் மெட்ரோ நண்பன். CMRL இணையதளத்தில் தேடும் எதையும் என்னிடம் கேளுங்கள்.")}</p>
   <div class="now"><div class="h"><i class="dot d-doc"></i><span>${L("On the network now","இப்போது மெட்ரோவில்")}</span></div><ul><li><span>${L("Loading…","ஏற்றுகிறது…")}</span><b></b></li></ul></div>
   <div class="acts">${tiles(TILES)}</div><button class="more">${T("More services")}</button>`;
  conv.appendChild(d);conv.scrollTop=0;wire(d,tileChips(TILES));
  d.querySelector(".more").onclick=e=>{e.target.remove();const all=[...TILES,...MORE_TILES];let at=TILES.length;const more=document.createElement("div");more.className="moreg";
    more.innerHTML=MORE_GROUPS.map(([h,list])=>{const s=`<div class="soon-h">${h()}</div><div class="acts">${tiles(list,at)}</div>`;at+=list.length;return s}).join("");
    d.querySelector(".acts").after(more);wire(d,tileChips(all));
    d.insertAdjacentHTML("beforeend",`<div class="soon-h">${T("Once CMRL connects")}</div><div class="acts">${WAITING_TILES.map(t=>`<button class="act" disabled><span class="ic">${ic(t[0])}</span>${esc(T(t[1]))}</button>`).join("")}</div>`)};
  startChips();
  const[fl,pk]=await Promise.all([CMRL.crowd(),CMRL.parking()]);if(!d.isConnected)return;
  const f=lineFreq("blue"),live=fl.live&&pk.live,n=pk.rows.reduce((s,x)=>s+x.car,0),cap=s=>s[0].toUpperCase()+s.slice(1);
  const when=r=>r.live?"":` <small>${L("saved","சேமித்தது")} ${snapWhen()}</small>`;
  d.querySelector(".now .dot").className="dot "+(live?"d-live":"d-cache");
  d.querySelector(".now ul").innerHTML=`<li><span>${L("Blue Line trains, by timetable","நீல வழித்தடம் (அட்டவணை)")}</span><b>${f?L(`every ${f} min`,`${f} நிமிடத்திற்கு ஒன்று`):L("resume at 5 am","காலை 5 மணிக்கு")}</b></li>
   <li><span>${L("Crowd level","நெரிசல்")}</span><b>${!fl.live?L("not available","கிடைக்கவில்லை"):f?cap(CROWD_WORD[crowdLevel(fl.hours).level]()):L("closed","மூடப்பட்டுள்ளது")}</b></li>
   <li><span>${L("Free car spaces, all stations","காலி கார் இடங்கள்")}</span><b>${n.toLocaleString("en-IN")}${when(pk)}</b></li>`;
}
const startChips=()=>sugg([chips.go("Vadapalani","Airport"),chips.park("Guindy"),chips.crowd(),chips.last()]);
