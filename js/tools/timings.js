defineTool({name:"get_train_timings",description:"First and last trains and how often trains run on each line today. Use for any question about train times, last train, first train or frequency.",
  run(){
    logPage("Time Table w.e.f. 24.11.2026",TIMETABLE_URL);
    const f=lineFreq("blue"),k=dayKey(),sun=k==="sun",B=SERVICES.blue[k];
    const range=x=>{const c=x.map(clock);return c[0]===c[1]?c[0]:c.join(" / ")};
    const row=(l,label)=>{const s=SERVICES[l],d=s[k];return`<tr><td>${label}<div class="sm">${s.ends.map(nm).join(" / ")}</div></td><td>${range(d.first)}</td><td>${range(d.last)}</td></tr>`};
    const every=n=>L(`every ${n} min`,`${n} நிமிடத்திற்கு ஒன்று`);
    bot(`${f?say(`Blue Line trains are running every <b>${f} minutes</b> right now. The last ones leave the terminals at <b>${clock(B.last[0])}</b>. The Yellow Line stops at <b>9:00 pm</b>.`,`இப்போது நீல வழித்தடத்தில் <b>${f} நிமிடத்திற்கு</b> ஒரு ரயில். கடைசி ரயில் <b>இரவு 11:00</b>. மஞ்சள் வழித்தடம் <b>இரவு 9:00</b> வரை.`)
        :say(`Blue and Green Line trains aren't running right now. The first ones start at about <b>5:00 am</b>.`,`இப்போது ரயில் இல்லை. முதல் ரயில் சுமார் <b>காலை 5:00</b>.`)}
      <div class="pnl"><h4>${sun?L("From the terminals, Sundays and holidays","முனையங்களிலிருந்து, ஞாயிறு / விடுமுறை"):L("From the terminals, Monday to Saturday","முனையங்களிலிருந்து, திங்கள் – சனி")}</h4>
      <table class="tbl"><tr><th>${L("Line","வழித்தடம்")}</th><th>${L("First","முதல்")}</th><th>${L("Last","கடைசி")}</th></tr>
      ${row("blue",lineChip("blue"))}${row("green",lineChip("green"))}${row("direct",`<span class="chip-ln ln-direct">${L("Direct","நேரடி")}</span>`)}${row("yellow",lineChip("yellow"))}</table></div>
      <div class="pnl"><h4>${L("How often","எத்தனை நிமிடத்திற்கு ஒன்று")}</h4>${rows(sun?[[L("12 – 8 pm","மதியம் 12 – இரவு 8"),every(7)],[L("Other times","மற்ற நேரம்"),every(10)],[L("10 – 11 pm","இரவு 10 – 11"),every(15)],[L("Yellow Line","மஞ்சள் வழித்தடம்"),every(15)]]
        :[[L("Rush (8–11 am, 5–8 pm)","உச்ச நேரம் (காலை 8–11, மாலை 5–8)"),every(6)],[L("Other times","மற்ற நேரம்"),every(7)],[L("10 – 11 pm","இரவு 10 – 11"),every(15)],[L("Yellow Line","மஞ்சள் வழித்தடம்"),every("10–15")]])}
      <p class="note">${L("For the Blue Line and Central to Alandur. Trains to St. Thomas Mount run about half as often.","நீல வழித்தடம் மற்றும் சென்ட்ரல் – ஆலந்தூர். பரங்கிமலைக்கு ரயில்கள் குறைவு.")}</p></div>
      ${src("doc",L(`Time Table, effective ${TIMETABLE_DATE}. Two times mean one from each end.`,`நேர அட்டவணை ${TIMETABLE_DATE}. இரண்டு நேரம்: ஒவ்வொரு முனையிலிருந்தும்.`),TIMETABLE_URL)}`);
    sugg([chips.trip(),chips.crowd(),chips.bus()]);return{memo:"Showed first and last trains and frequency"};
  }});
