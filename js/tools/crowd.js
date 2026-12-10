const CROWD_WORD={busy:()=>L("very busy","மிகவும் நெரிசல்"),moderate:()=>L("moderately busy","மிதமான நெரிசல்"),low:()=>L("comfortable","நெரிசல் குறைவு")};
const hr=h=>`${h%12||12} ${h%24<12?"am":"pm"}`;
defineTool({name:"get_crowd",description:"How crowded the metro is, from live passenger counts per hour today.",
  async run(){
    const w=waiting(L("Reading passenger flow","பயணிகள் தரவு"));let r;try{r=await CMRL.crowd()}finally{w.remove()}
    const H=r.hours,t=now(),max=Math.max(...H.map(x=>x.v),1),pk=H.find(x=>x.v===max).h,tot=H.reduce((s,x)=>s+x.v,0),n=x=>x.toLocaleString("en-IN");
    const c=crowdLevel(H),word=CROWD_WORD[c.level](),closed=!lineFreq("blue");
    const tip=t.getHours()>=14&&t.getHours()<17&&t.getDay()>0?" The evening rush starts around 5 pm, so leaving before then will be easier.":"";
    const head=!r.live?say(`I can't reach the live count, so I can't tell how busy it is right now. These are the saved figures from ${snapWhen()}.`,`நேரடி தரவு கிடைக்கவில்லை. இது ${snapWhen()} சேமித்த தரவு.`)
      :closed?say("Trains aren't running at this hour. Here is today's count so far.","இப்போது ரயில்கள் இல்லை. இன்றைய எண்ணிக்கை:")
      :say(`It's <b>${word}</b>, going by ${hr(c.hour)} to ${hr(c.hour+1)}. Today's busiest hour so far began at ${hr(pk)}, with ${n(max)} people entering.${tip}`,`<b>${word}</b> (${hr(c.hour)} – ${hr(c.hour+1)} கணக்கின்படி). இன்றைய உச்சம் ${hr(pk)}, ${n(max)} பயணிகள்.`);
    bot(`${head}<div class="pnl"><h4>${r.live?L("People entering per hour, today","இன்று மணிநேர பயணிகள்"):L("People entering per hour (saved)","மணிநேர பயணிகள் (சேமித்தது)")}</h4>
      <div class="spark" role="img" aria-label="${L(`Hourly riders, peak ${n(max)} at ${hr(pk)}`,`உச்சம் ${n(max)}, ${hr(pk)}`)}">${H.map(x=>`<i class="${x.h===c.hour?"nw":x.h===pk?"pk":""}" style="height:${Math.max(2,x.v/max*100)}%" title="${hr(x.h)}: ${n(x.v)}"></i>`).join("")}</div>
      <div class="axis" aria-hidden="true">${H.map(x=>`<span>${x.h%4===0?hr(x.h).replace(" ",""):""}</span>`).join("")}</div>
      <p class="sp">${n(tot)} ${L("journeys so far. The darkest bar is the last full hour.","பயணங்கள் இதுவரை. கருமையான பட்டை கடைசி முழு மணிநேரம்.")}</p></div>
      ${src(r.live?"live":"cache",r.live?L("Live from CMRL's passenger flow feed","CMRL நேரடி தரவு"):L(`Saved copy from ${snapWhen()}`,`சேமித்தது: ${snapWhen()}`),LINK.flowPage)}`);
    sugg([chips.trip(),chips.last(),chips.park()]);return{memo:r.live?`Showed crowd level: ${c.level}`:"Showed saved crowd figures; live count unavailable"};
  }});
