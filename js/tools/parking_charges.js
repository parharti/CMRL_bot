/* parking_charges: the Parking Tariff PDF as a card. Hours are read from the citizen's own words, never from Qwen. */
const isCar=t=>/\bcars?\b|\b(4|four)[\s-]?wheeler|கார்|நான்கு சக்கர/i.test(t),isBike=t=>/\bbikes?\b|\b(2|two)[\s-]?wheeler|scooter|scooty|motor ?cycle|பைக்|இருசக்கர|இரு சக்கர|ஸ்கூட்டர்/i.test(t);
function hoursIn(t){const m=String(t).match(/(\d+(?:\.\d+)?)\s*-?\s*(?:hours?\b|hrs?\b|h\b|mani ?ner\w*|மணி ?நேர)/i);return m&&+m[1]>0?+m[1]:null}
const slabLabel=(s,i)=>{const a=i?s[i-1][0]:0,b=s[i][0];return b===Infinity?L(`Over ${a} hours`,`${a} மணி நேரத்திற்கு மேல்`):i?L(`${a}–${b} hours`,`${a}–${b} மணி நேரம்`):L(`Up to ${b} hours`,`${b} மணி நேரம் வரை`)};
/* A stay this long runs into the night charge, so no single row is the answer */
const LONG_STAY=18;
const slabFor=(t,h)=>h&&h<=LONG_STAY?t.slabs.find(s=>h<=s[0]):null;

defineTool({name:"parking_charges",description:"What parking COSTS at a metro station (parking fee, charge, tariff, rate), for a car or two-wheeler. For free spaces use get_parking instead.",
  props:{station:STR("metro station name in English; leave out if none is meant"),vehicle:ENUM(["car","two_wheeler"])},
  run(x,ctx={}){
    const k=stationKey(x.station);if(x.station&&!k)return unknownStation(x.station);
    const raw=ctx.raw||"",car=isCar(raw),bike=isBike(raw),want=car!==bike?(car?"car":"two_wheeler"):car?"":x.vehicle||"",h=hoursIn(raw);
    logPage("Parking Tariff PDF",TARIFF_URL);
    const money=(a,b)=>`<b>₹${a}</b> / ₹${b}`,hrs=n=>L(`${n} hour${n===1?"":"s"}`,`${n} மணி நேரம்`);
    const key=L("First figure: normal charge. Second: if you used a CMRL or NCMC card at the metro gates that day.","முதல் தொகை: வழக்கமான கட்டணம். இரண்டாவது: அன்று மெட்ரோவில் CMRL / NCMC அட்டை பயன்படுத்தியிருந்தால்.");
    const extra=`<p class="note">${L("Differently abled people park free during service hours. So do electric vehicles of metro passengers.","சேவை நேரத்தில் மாற்றுத்திறனாளிகளுக்கு இலவசம். மெட்ரோ பயணிகளின் மின் வாகனங்களுக்கும் இலவசம்.")}</p>`;
    const line=src("doc",L("Parking Tariff PDF, checked on 10 Dec 2026","பார்க்கிங் கட்டண PDF, 10 Dec 2026"),TARIFF_URL);
    if(!k){
      const n=h&&h<=LONG_STAY?h:6,cell=(t,i)=>{const s=slabFor(t,n);return s[i]===undefined?"–":money(s[i],s[i+1])};
      const name=t=>t.at.length>1?L(`${t.at.length} stations, such as ${t.eg.map(nm).join(", ")}`,`${t.eg.map(nm).join(", ")} உள்ளிட்ட ${t.at.length} நிலையங்கள்`):nm(t.at[0])+(t.lot?.[t.at[0]]?`, ${L(...t.lot[t.at[0]])}`:"");
      const show=want==="car"?TARIFFS.filter(t=>t.slabs[0].length>3):TARIFFS;
      const b=bot(`${say(`Parking charges depend on the station. These are for <b>${hrs(n)}</b>. Pick your station for the full list.`,`கட்டணம் நிலையத்தைப் பொறுத்தது. இவை <b>${hrs(n)}</b> நிறுத்த. முழு விவரத்திற்கு நிலையத்தைத் தேர்ந்தெடுக்கவும்.`)}
        <div class="pnl"><table class="tbl fee"><tr><th>${T("Station")}</th>${want==="two_wheeler"?"":`<th>${T("Car")}</th>`}${want==="car"?"":`<th>${T("2-wheeler")}</th>`}</tr>${show.map(t=>`<tr><td>${name(t)}</td>${want==="two_wheeler"?"":`<td>${cell(t,3)}</td>`}${want==="car"?"":`<td>${cell(t,1)}</td>`}</tr>`).join("")}</table><p class="note">${key}</p>${extra}</div>
        <div class="fld"><label>${T("Station")}<select>${stationOptions()}</select></label></div>${line}`);
      b.querySelector("select").onchange=e=>{if(e.target.value){const c=chips.fee(e.target.value,want);ask(c.label,c)}};
      sugg(["Guindy","Koyambedu","Airport","Chennai Central"].map(s=>chips.fee(s,want)));return{memo:"Showed parking charges by station group"};
    }
    st.lastStation=k;const list=TARIFFS.filter(t=>t.at.includes(k)).sort((a,b)=>(a.lot?.[k]?.[0]||"")<(b.lot?.[k]?.[0]||"")?-1:1);
    if(!list.length){bot(`${say(`CMRL's parking tariff doesn't list ${nm(k)}. Please ask the helpline.`,`CMRL கட்டணப் பட்டியலில் ${nm(k)} இல்லை. உதவி எண்ணைக் கேளுங்கள்.`)}<div class="btnrow">${call(HELPLINE)}</div>${line}`);sugg([chips.park(k),chips.fee()]);return{memo:`No parking charges listed for ${k}`}}
    const hasCar=list.some(t=>!t.bikeOnly.includes(k)),noCar=want==="car"&&!hasCar;
    const table=t=>{const two=!t.bikeOnly.includes(k),cols=[...(two&&want!=="two_wheeler"?[[T("Car"),3]]:[]),...(want==="car"&&two?[]:[[T("2-wheeler"),1]])],hit=slabFor(t,h);
      return`${t.lot?.[k]?`<h4>${L(...t.lot[k])}</h4>`:""}<table class="tbl fee"><tr><th>${L("Time parked","நேரம்")}</th>${cols.map(c=>`<th>${c[0]}</th>`).join("")}</tr>
        ${t.slabs.map((s,i)=>`<tr${s===hit?' class="hit"':""}><td>${slabLabel(t.slabs,i)}</td>${cols.map(c=>`<td>${money(s[c[1]],s[c[1]+1])}</td>`).join("")}</tr>`).join("")}
        <tr><td>${L("Beyond service hours (night)","சேவை நேரத்திற்குப் பின் (இரவு)")}</td>${cols.map(c=>`<td>${money(t.night[c[1]-1],t.night[c[1]])}</td>`).join("")}</tr></table>`};
    /* one lot, one vehicle and a time: say the answer */
    const one=want==="car"?list.filter(t=>!t.bikeOnly.includes(k)):list,hit=one.length===1&&want&&!(k==="Thirumangalam"&&want==="two_wheeler")?slabFor(one[0],h):null,c=want==="car"?3:1;
    const head=noCar?say(`CMRL's tariff lists only two-wheeler parking at ${nm(k)}.`,`${nm(k)}-இல் இருசக்கர வாகன பார்க்கிங் மட்டுமே பட்டியலில் உள்ளது.`)
      :hit?say(`Parking a ${want==="car"?"car":"two-wheeler"} at ${nm(k)} for ${hrs(h)} costs <b>₹${hit[c]}</b>, or <b>₹${hit[c+1]}</b> if you used a ${c===3&&one[0].carCard?"CMRL":"CMRL or NCMC"} card at the metro gates that day.`,`${nm(k)}-இல் ${want==="car"?"கார்":"இருசக்கர வாகனம்"} ${hrs(h)} நிறுத்த <b>₹${hit[c]}</b>. அன்று மெட்ரோவில் ${c===3&&one[0].carCard?"CMRL":"CMRL / NCMC"} அட்டை பயன்படுத்தியிருந்தால் <b>₹${hit[c+1]}</b>.`)
      :say(`These are the parking charges at ${nm(k)}.`,`${nm(k)} பார்க்கிங் கட்டணம்:`);
    const vr=k==="Thirumangalam"&&want!=="car"?`<p class="note">${L(`Two-wheeler lot near VR Mall: ₹${VR_MALL.first} up to ${VR_MALL.hours} hours, then ₹${VR_MALL.next} an hour.`,`VR மால் அருகே இருசக்கர பார்க்கிங்: ${VR_MALL.hours} மணி நேரம் வரை ₹${VR_MALL.first}, பிறகு மணிக்கு ₹${VR_MALL.next}.`)}</p>`:"";
    const com=want?"":`<p class="note">${L(`Tempo, lorry, bus or maxi cab: ₹${COMMERCIAL.first} up to ${COMMERCIAL.hours} hours, then ₹${COMMERCIAL.next} an hour.`,`டெம்போ, லாரி, பஸ், மேக்சி கேப்: ${COMMERCIAL.hours} மணி நேரம் வரை ₹${COMMERCIAL.first}, பிறகு மணிக்கு ₹${COMMERCIAL.next}.`)}</p>`;
    const cmrl=k&&hasCar&&want!=="two_wheeler"&&list.some(t=>t.carCard)?`<p class="note">${L("For cars at this station the PDF names only the CMRL card, not NCMC.","இந்த நிலையத்தில் கார்களுக்கு CMRL அட்டை மட்டுமே PDF-இல் உள்ளது.")}</p>`:"";
    const shown=want==="car"&&hasCar?one:list;
    bot(`${head}<div class="pnl">${shown.map(table).join("")}<p class="note">${key}</p>${cmrl}${vr}${com}${extra}</div>${line}`);
    sugg([chips.park(k),chips.fee(),chip(L(`Trip from ${k}`,`${nm(k)}-இலிருந்து பயணம்`),"plan_trip",{from_station:k})]);return{memo:`Showed parking charges at ${k}`};
  }});
