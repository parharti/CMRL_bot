/* Write to Us, Lost & Found, reference status.
   What is typed into these fields goes only to CMRL.submit…(). It is never logged, stored or put in the chat history. */
function formError(f,miss){let e=f.querySelector(".err");if(!e){e=document.createElement("div");e.className="err";e.setAttribute("role","alert");f.querySelector(".acts2").after(e)}
  e.textContent=miss.length?L("Please add: ","சேர்க்கவும்: ")+miss.join(", "):""}
const auto=on=>on?`<span class="auto">${T("filled in")}</span>`:"";
const field=(label,input,on)=>`<div class="fld"><label>${label}${auto(on)}${input}</label></div>`;
const opts=(list,sel)=>list.map(o=>`<option value="${o}" ${o===sel?"selected":""}>${T(o)}</option>`).join("");
const contactFields=()=>`<div class="g2">${field(T("Name"),`<input name="n" autocomplete="name">`)}${field(T("Mobile"),`<input name="m" inputmode="numeric" maxlength="10" autocomplete="tel-national">`)}</div>`;
const val=(f,k)=>f.elements[k].value.trim();
const contactMiss=f=>[!val(f,"n")&&T("Name"),!/^[6-9]\d{9}$/.test(val(f,"m"))&&L("a 10-digit mobile number","10 இலக்க கைபேசி எண்"),!/^\S+@\S+\.\S+$/.test(val(f,"e"))&&T("Email")];
const simNote=()=>L("Demo: nothing is sent to CMRL yet. Your details aren't saved or shown to the AI.","மாதிரி: CMRL-க்கு எதுவும் அனுப்பப்படவில்லை. உங்கள் விவரம் சேமிக்கப்படாது, AI-க்கும் காட்டப்படாது.");
const fill=(f,o)=>Object.entries(o).forEach(([k,v])=>{f.elements[k].value=v});
/* check, lock, send, then blank out the personal fields */
/* Public demo: the personal fields hold sample details and cannot be typed in */
const SAMPLE={n:"Sample Person",m:"9000000000",e:"sample@example.com",ref:"SAMPLE-1234",i:"Sample ID",ad:"Sample address, Chennai"};
function onSend(f,missing,send){
  if(HOSTED){
    Object.entries(SAMPLE).forEach(([k,v])=>{const x=f.elements[k];if(x){x.value=v;x.readOnly=true;x.autocomplete="off"}});f.querySelector("[data-demo]")?.remove();
    f.querySelector(".priv").textContent=L("Demo: the contact details are samples and can't be changed. Nothing is sent to CMRL. For a real complaint, call ","மாதிரி: தொடர்பு விவரங்கள் மாதிரி மட்டுமே. CMRL-க்கு எதுவும் அனுப்பப்படாது. உண்மையான புகாருக்கு ")+HELPLINE;
  }
  f.onsubmit=async e=>{
    e.preventDefault();if(f.dataset.busy)return;
    const m=missing().filter(Boolean);formError(f,m);if(m.length)return;
    f.dataset.busy="1";const els=[...f.elements];els.forEach(x=>x.disabled=true);const w=waiting(L("Sending","அனுப்புகிறேன்"));let after;
    try{after=await send();["n","m","e","i","ad","ref"].forEach(k=>{const x=f.elements[k];if(x){x.type="text";x.value=x.value?"•••":""}})}
    catch(err){delete f.dataset.busy;els.forEach(x=>x.disabled=false);after=()=>bot(say(`That didn't go through. Please try again, or call ${HELPLINE}.`,`அனுப்ப முடியவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது ${HELPLINE} அழைக்கவும்.`))}
    w.remove();after();
  };
}
function doneCard(ref,title,steps,url){
  st.lastRef=ref;
  bot(`<div class="done"><h4>${title}</h4><div class="ref">${ref}</div><ul class="prog">${steps.map(([t,on])=>`<li class="${on?"on":""}">${t}</li>`).join("")}</ul><p class="note">${L("Keep this number. You can ask me about it anytime in this browser.","இந்த எண்ணை வைத்துக்கொள்ளுங்கள். இந்த உலாவியில் எப்போது வேண்டுமானாலும் கேட்கலாம்.")}</p></div>${src("act",L("Simulated: a demo reference, nothing was sent to CMRL","மாதிரி: CMRL-க்கு அனுப்பப்படவில்லை"),url)}`);
  sugg([chips.status(ref),chips.trip()]);
}

const guessAbout=t=>/gate|afc|card|ticket|\bqr\b|recharge|money|deduct|refund|fare|டிக்கெட்|அட்டை|பணம்|கட்டண/.test(t)?"Ticket/Card":/safe|harass|follow|touch|பாதுகாப்பு|தொல்லை/.test(t)?"Safety":/\btrain|coach|\bdoor|\bac\b|ரயில்|பெட்டி/.test(t)?"Train":/station|\blift|escalator|toilet|rest ?room|clean|dirty|parking|staff|நிலைய|லிஃப்ட்|கழிப்பறை/.test(t)?"Station":"General";
const guessCategory=t=>/thank|appreciat|great job|excellent|நன்றி|பாராட்டு/.test(t)?"Appreciation":/suggest|should add|would be (nice|good)|ஆலோசனை/.test(t)?"Suggestion":"Complaint";
const DONE_TITLE={Complaint:()=>L("Complaint registered (demo)","புகார் பதிவானது (மாதிரி)"),Suggestion:()=>L("Suggestion registered (demo)","ஆலோசனை பதிவானது (மாதிரி)"),Appreciation:()=>L("Thanks passed on (demo)","பாராட்டு பதிவானது (மாதிரி)"),"General Enquiry":()=>L("Enquiry registered (demo)","விசாரணை பதிவானது (மாதிரி)")};
defineTool({name:"start_complaint",description:"Open the Write to Us form for a complaint, problem, suggestion, feedback or thanks to CMRL. Use whenever something went wrong for the citizen (money deducted, gate, lift, cleanliness, staff).",
  props:{what_happened:STR("what the citizen said happened, in their own words and language")},required:["what_happened"],
  run(x,ctx){
    logPage("Write to Us form",LINK.wtu);
    const pre=String((ctx.hidden?ctx.raw:x.what_happened)||"").trim(),t=`${pre} ${ctx.raw||""}`.toLowerCase(),rel=x.about||guessAbout(t),cat=guessCategory(t),on=!!pre;
    const b=bot(`${pre?say("I've started the form with what you told me. Add your contact details and send it.","நீங்கள் சொன்னதை வைத்து படிவத்தை தொடங்கியுள்ளேன். தொடர்பு விவரங்களை சேர்த்து அனுப்பவும்."):say("Tell CMRL Customer Care what happened:","என்ன நடந்தது என்று சொல்லுங்கள்:")}
      <form class="frm" novalidate data-form="wtu"><h4>${L("Write to Us","எங்களுக்கு எழுதுங்கள்")}</h4><div class="sub">${L("Customer care, feedback and grievance","வாடிக்கையாளர் சேவை, கருத்து, குறை")}</div>
      <div class="g2">${field(L("Category","வகை"),`<select name="cat">${opts(["General Enquiry","Suggestion","Complaint","Appreciation"],cat)}</select>`,on)}${field(L("Related to","தொடர்பு"),`<select name="rel">${opts(["Ticket/Card","Station","Train","General","Safety"],rel)}</select>`,on||x.about)}</div>
      ${field(L("What happened","என்ன நடந்தது"),`<textarea name="c" rows="3">${esc(pre)}</textarea>`,on)}
      ${field(L("Ticket or card reference (optional)","டிக்கெட் / அட்டை எண் (விருப்பம்)"),`<input name="ref" autocomplete="off">`)}${contactFields()}${field(T("Email"),`<input name="e" type="email" autocomplete="email">`)}
      <div class="acts2"><button class="btn solid" type="submit">${L("Send","அனுப்பு")}</button><button class="ghost" type="button" data-demo>${L("Use sample details","மாதிரி விவரம்")}</button></div><div class="priv">${simNote()}</div></form>
      ${src("act",L("Simulated form, same fields as the Write to Us page","மாதிரி படிவம், Write to Us பக்கத்தின் அதே விவரங்கள்"),LINK.wtu)}`),f=b.querySelector("form");
    f.querySelector("[data-demo]").onclick=()=>fill(f,{n:"Priya R",m:"9876543210",e:"priya.r@example.com",ref:"QR 7782 1190",c:val(f,"c")||"AFC gate at Guindy deducted the fare but did not open"});
    onSend(f,()=>[!val(f,"c")&&L("What happened","என்ன நடந்தது"),...contactMiss(f)],async()=>{
      const{ref}=await CMRL.submitWriteToUs({category:val(f,"cat"),relatedTo:val(f,"rel"),comments:val(f,"c"),ticketRef:val(f,"ref"),name:val(f,"n"),mobile:val(f,"m"),email:val(f,"e")});
      return()=>doneCard(ref,DONE_TITLE[val(f,"cat")](),[[`${L("Received at","பெறப்பட்டது")} ${hhmm(now())}`,1],[L("Passed to the right team","உரிய குழுவுக்கு அனுப்புதல்")],[L("Being looked into","பரிசீலனை")],[L("Resolved","தீர்வு")]],LINK.wtu)});
    sugg([]);return{memo:"Opened the Write to Us form"};
  }});

const ITEM=/\b(hand ?bag|school bag|back ?pack|bag|phone|mobile|wallet|purse|laptop|umbrella|keys?|suitcase|watch|id card|spectacles|glasses|headphones|earphones|water bottle|bottle|helmet|documents?|passport)\b/i;
const ITEM_TA=/(கைப்பை|பை(?=\s|யை|$)|செல்போன்|போன்|பர்ஸ்|மடிக்கணினி|லேப்டாப்|குடை|சாவி|கைக்கடிகாரம்)/;
function lostDate(t){const d=now();
  if(/yesterday|nethu|நேற்று/i.test(t))d.setDate(d.getDate()-1);
  else if(!/today|just now|this (morning|evening|afternoon)|tonight|innaiku|inniku|இன்று|இன்னைக்கு|இப்போது/i.test(t))return"";
  return isoDate(d)}
defineTool({name:"report_lost_item",description:"Open the Lost and Found form when the citizen lost or left something in a train or station.",
  props:{what_was_lost:STR("the item, as the citizen described it"),where_and_when:STR("station or train, and the day, e.g. 'Alandur, today'")},
  run(x,ctx){
    logPage("Lost & Found Enquiry form",LINK.lost);
    const raw=ctx.raw||"",s=stationKey(x.where_and_when)||findStations(raw)[0]?.k||"";
    let item=ctx.hidden?"":String(x.what_was_lost||"").trim();if(!item)item=(raw.match(ITEM)||raw.match(ITEM_TA)||[])[0]||"";
    item=item.replace(/^(my|a|an|the)\s+/i,"");if(item)item=item[0].toUpperCase()+item.slice(1);
    const date=lostDate(raw)||lostDate(String(x.where_and_when||"")),today=isoDate(now());
    const b=bot(`${item||s?say("I've started a Lost &amp; Found enquiry with what you told me. Fill in the rest so the staff can contact you.","நீங்கள் சொன்னதை வைத்து விண்ணப்பம் தொடங்கியுள்ளேன். மற்ற விவரங்களை நிரப்பவும்."):say("Let's register a Lost &amp; Found enquiry:","தொலைந்த பொருள் விண்ணப்பம்:")}
      <form class="frm" novalidate data-form="lost"><h4>${L("Lost &amp; Found enquiry","தொலைந்த பொருள் விண்ணப்பம்")}</h4><div class="sub">${L("Same details as CMRL's own form","CMRL படிவத்தின் அதே விவரங்கள்")}</div>
      ${field(L("What did you lose?","என்ன பொருள்?"),`<input name="a" value="${esc(item)}" placeholder="${L("e.g. black backpack with a laptop","எ.கா. கருப்பு பை")}">`,item)}
      <div class="g2">${field(T("Date"),`<input name="d" type="date" max="${today}" value="${date}">`,date)}${field(L("Train or station","ரயில் / நிலையம்"),`<input name="p" value="${esc(s)}">`,s)}</div>
      ${field(L("Cash or valuables inside?","உள்ளே பணம் / மதிப்புள்ள பொருள்?"),`<select name="v"><option value="No">${T("No")}</option><option value="Yes">${T("Yes")}</option></select>`)}${contactFields()}
      <div class="g2">${field(T("Email"),`<input name="e" type="email" autocomplete="email">`)}${field(L("ID proof","அடையாளச் சான்று"),`<input name="i" autocomplete="off" placeholder="${L("e.g. Voter ID","எ.கா. வாக்காளர் அட்டை")}">`)}</div>${field(T("Address"),`<input name="ad" autocomplete="street-address">`)}
      <div class="acts2"><button class="btn solid" type="submit">${L("Register enquiry","பதிவு செய்")}</button><button class="ghost" type="button" data-demo>${L("Use sample details","மாதிரி விவரம்")}</button></div><div class="priv">${simNote()}</div></form>
      ${src("act",L("Simulated form, same fields as the Lost &amp; Found Enquiry page","மாதிரி படிவம், அதே விவரங்கள்"),LINK.lost)}`),f=b.querySelector("form");
    f.querySelector("[data-demo]").onclick=()=>fill(f,{a:val(f,"a")||"Black bag with notebooks",d:val(f,"d")||today,p:val(f,"p")||"Alandur",n:"Karthik S",m:"9840012345",e:"karthik.s@example.com",i:"Voter ID (sample)",ad:"12, 3rd Street, Adambakkam, Chennai 600088"});
    onSend(f,()=>[!val(f,"a")&&L("the item","பொருள்"),(!val(f,"d")||val(f,"d")>today)&&T("Date"),!val(f,"p")&&L("Train or station","ரயில் / நிலையம்"),...contactMiss(f),!val(f,"i")&&L("ID proof","அடையாளச் சான்று"),!val(f,"ad")&&T("Address")],async()=>{
      const{ref}=await CMRL.submitLostFound({item:val(f,"a"),date:val(f,"d"),place:stationKey(val(f,"p"))||"train",placeText:val(f,"p"),valuables:val(f,"v"),name:val(f,"n"),mobile:val(f,"m"),email:val(f,"e"),idProof:val(f,"i"),address:val(f,"ad")});
      return()=>doneCard(ref,L("Enquiry registered (demo)","விண்ணப்பம் பதிவானது (மாதிரி)"),[[`${L("Received at","பெறப்பட்டது")} ${hhmm(now())}`,1],[L("Checked against items handed in","கிடைத்த பொருட்களுடன் ஒப்பீடு")],[L("You get a call to collect it. Bring your ID proof.","அடையாளச் சான்றுடன் பெற அழைப்பு")]],LINK.lost)});
    sugg([]);return{memo:"Opened the Lost and Found form"};
  }});

const REF=/\b(WTU|LF)[\s-]?(\d{4,5})\b/i;
defineTool({name:"check_reference_status",description:"Status of a complaint (WTU-12345) or lost item (LF-1234) reference number.",props:{reference:STR("the reference number, if the citizen gave one")},
  async run(x,ctx){
    const m=String(x.reference||"").match(REF)||String(ctx.raw||"").match(REF),ref=m?`${m[1].toUpperCase()}-${m[2]}`:st.lastRef;
    if(!ref){const saved=savedRefs().slice(-3).reverse();
      bot(saved.length?say("Which one would you like to check?","எதைப் பார்க்க வேண்டும்?"):say("What's your reference number? It looks like WTU-48123 or LF-2156.","உங்கள் குறிப்பு எண் என்ன? எ.கா. WTU-48123, LF-2156."));
      sugg(saved.length?saved.map(r=>chips.status(r.ref)):[chips.wtu(),chips.lost()]);return{memo:"Asked for the reference number"}}
    const w=waiting(L("Looking it up","தேடுகிறேன்"));let r;try{r=await CMRL.status(ref)}finally{w.remove()}
    if(!r){bot(`${say(`I can't find <b>${ref}</b>. In this demo I only know references made in this browser. For a real complaint, call the helpline.`,`<b>${ref}</b> கிடைக்கவில்லை. இந்த மாதிரியில் இந்த உலாவியில் உருவானவை மட்டும் தெரியும்.`)}<div class="btnrow">${call(HELPLINE)}</div>${src("act",L("Simulated lookup","மாதிரி தேடல்"))}`);sugg([chips.wtu(),chips.lost()]);return{memo:`Reference ${ref} was not found`}}
    st.lastRef=ref;const d=new Date(r.at+(330+new Date().getTimezoneOffset())*60000);
    const steps=r.type==="lost"?[L("Checked against items handed in","கிடைத்த பொருட்களுடன் ஒப்பீடு"),L("Ready to collect","பெற்றுக்கொள்ளலாம்")]:[L("With an officer","அதிகாரியிடம்"),L("Being looked into","பரிசீலனை"),L("Resolved","தீர்வு")];
    bot(`${say(`Here is the sample status for <b>${ref}</b>.`,`<b>${ref}</b> – மாதிரி நிலை.`)}<div class="pnl"><ul class="prog flat"><li class="on">${L("Received","பெறப்பட்டது")} ${hhmm(d)}, ${d.getDate()} ${d.toLocaleDateString("en-IN",{month:"short"})}</li>${steps.map(s=>`<li>${s}</li>`).join("")}</ul></div>${src("act",L("Simulated: CMRL would need to add a status API","மாதிரி: CMRL நிலை API தேவை"))}`);
    sugg([chips.trip(),chips.help()]);return{memo:`Showed status of ${ref}`};
  }});
