const parkingAt=(all,k)=>{const c=all.filter(r=>r.code===ST[k].code);return c.length?c:all.filter(r=>r.name.toLowerCase().includes(ST[k].pk))};
defineTool({name:"get_parking",
  description:"Live free parking SPACES (car and two-wheeler) at a metro station. For what parking costs, use parking_charges. With no station, lists the stations with the most free car parking. If the citizen says 'there' or 'here' after planning a trip, use the station where the trip starts (last station in the context), because that is where they would park.",
  props:{station:STR("metro station name in English; leave out if none is meant")},
  async run(x){
    const k=stationKey(x.station);if(x.station&&!k)return unknownStation(x.station);
    const w=waiting(L("Checking live parking","பார்க்கிங் பார்க்கிறேன்"));let r;try{r=await CMRL.parking()}finally{w.remove()}
    const line=src(r.live?"live":"cache",r.live?L("Live from CMRL's parking feed, ","CMRL நேரடி தரவு, ")+hhmm(now()):L(`Live feed not reachable. Saved copy from ${snapWhen()}`,`நேரடி தரவு இல்லை. சேமித்தது: ${snapWhen()}`),LINK.parkPage);
    const at=r.live?L("right now","இப்போது"):L(`as of ${snapWhen()}`,`(${snapWhen()})`);
    const col=(v,c)=>v===0?"var(--red)":v/c>.5?"var(--live)":v/c>.25?"#9A6B00":"#B4540A";
    const meter=(lab,c,v)=>c?`<div class="meter"><span class="w">${lab}</span><span class="bar"><i style="width:${Math.max(3,Math.min(100,v/c*100))}%;background:${col(v,c)}"></i></span><b style="color:${col(v,c)}">${v?`${v} ${T("free")}`:T("Full")}</b></div>`:"";
    if(!k){
      const by={};r.rows.forEach(p=>{const key=Object.keys(ST).find(s=>ST[s].code===p.code);if(key)by[key]=(by[key]||0)+p.car});
      const top=Object.entries(by).sort((p,q)=>q[1]-p[1]).slice(0,5);
      bot(`${say(`Which station are you driving to? These have the most free car spaces ${at}:`,`எந்த நிலையம்? அதிக கார் இடம் உள்ளவை ${at}:`)}<div class="pnl">${rows(top.map(([s,v])=>[nm(s),`${v} ${T("free")}`]))}</div>${line}`);
      sugg([...["Guindy","Koyambedu","Airport"].map(k=>chips.park(k)),chips.fee()]);return{memo:"Showed stations with the most free car parking"};
    }
    st.lastStation=k;const mine=parkingAt(r.rows,k).filter(p=>p.carCap+p.bikeCap>0),sum=f=>mine.reduce((s,p)=>s+p[f],0);
    if(!mine.length){bot(`${say(`CMRL doesn't list a parking area at ${nm(k)}.`,`${nm(k)}-இல் பார்க்கிங் இல்லை.`)}${line}`);sugg([chips.park(),chips.bus(k)]);return{memo:`No parking listed at ${k}`}}
    const car=sum("car"),carCap=sum("carCap"),bike=sum("bike"),bikeCap=sum("bikeCap");
    const bEn=bikeCap?(bike?`<b>${bike} two-wheeler spaces</b> are free ${at}.`:`Two-wheeler parking is full ${at}.`):"There is no two-wheeler parking.";
    const bTa=bikeCap?(bike?`<b>${bike} இருசக்கர</b> இடங்கள் காலி ${at}.`:`இருசக்கர பார்க்கிங் நிரம்பியுள்ளது ${at}.`):"";
    const head=!carCap?say(`${nm(k)} has no car parking. ${bEn}`,`${nm(k)}-இல் கார் பார்க்கிங் இல்லை. ${bTa}`)
      :car?say(`Yes. <b>${car} car ${car===1?"space is":"spaces are"}</b> free at ${nm(k)} ${at}. ${bikeCap?(bike?`<b>${bike}</b> two-wheeler spaces are free too.`:"Two-wheeler parking is full."):""}`,`ஆம். ${nm(k)}-இல் <b>${car} கார்</b> இடங்கள் காலி ${at}. ${bTa}`)
      :say(`Car parking at ${nm(k)} is full ${at}. ${bEn}`,`${nm(k)}-இல் கார் பார்க்கிங் நிரம்பியுள்ளது. ${bTa}`);
    const h=sum("hCar"),hb=sum("hBike"),hc=sum("hCarCap")+sum("hBikeCap");
    bot(`${head}<div class="pnl"><h4>${L(`Parking at ${nm(k)}`,`${nm(k)} பார்க்கிங்`)}</h4>${mine.map(p=>`<div class="lot"><div class="ln">${esc(p.area)}</div>${meter(T("Car"),p.carCap,p.car)}${meter(T("2-wheeler"),p.bikeCap,p.bike)}</div>`).join("")}
      ${hc?`<p class="note">${L(`Reserved for differently abled: ${h} car and ${hb} two-wheeler free`,`மாற்றுத்திறனாளிகளுக்கு: ${h} கார், ${hb} இருசக்கர இடம் காலி`)}</p>`:""}</div>${line}`);
    const others=car||!carCap&&bike?[]:nearest(ST[k].lat,ST[k].lng,9).map(n=>n.k).filter(s=>s!==k&&parkingAt(r.rows,s).some(p=>p.car>0)).slice(0,3);
    sugg(others.length?others.map(chips.park):[chips.fee(k),chip(L(`Plan a trip from ${k}`,`${nm(k)}-இலிருந்து பயணம்`),"plan_trip",{from_station:k}),chips.last(),chips.about(k)]);
    return{memo:`Showed parking at ${k}`};
  }});
