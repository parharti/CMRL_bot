/* Welcome screen: live strip, service tiles, and the services that wait for CMRL */
const TILES=[["route","Plan a trip","trip_form"],["parking","Parking now","get_parking"],["clock","Train timings","get_train_timings"],["ticket","Tickets & passes","tickets_and_passes",{topic:"store_value_pass"}],
  ["msg","Write to Us","start_complaint"],["bag","Lost & Found","report_lost_item"],["shield","Women's safety","women_safety"],["access","Accessibility","accessibility_help"]];
const MORE_TILES=[["rupee","Fare calculator","fare_calculator"],["pin","Find a station","find_station"],["route","Lines & map","line_stations",{line:"all"}],["parking","Parking charges","parking_charges"],["people","How crowded","get_crowd"],["bus","Feeder buses","feeder_bus"],
  ["card","Singara Chennai Card","tickets_and_passes",{topic:"singara_chennai_card"}],["ticket","Ticket rules & refund","tickets_and_passes",{topic:"ticket_rules_and_refund"}],["train","Metro guide","metro_guide"],["rules","Rules & fines","rules",{topic:"penalties"}],
  ["info","Track a reference","check_reference_status"],["phone","Call the helpline","call_helpline"],["doc","Tenders","rti_jobs_tenders",{topic:"tenders"}],["case","Careers","rti_jobs_tenders",{topic:"jobs"}],["info","RTI","rti_jobs_tenders",{topic:"rti"}]];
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
  d.querySelector(".more").onclick=e=>{e.target.remove();const all=[...TILES,...MORE_TILES];d.querySelector(".acts").insertAdjacentHTML("beforeend",tiles(MORE_TILES,TILES.length));wire(d,tileChips(all));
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
