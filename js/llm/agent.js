/* The turn loop: memory, tool calls, and a second Qwen call only when the answer needs words */

/* ---------- memory: plain text only, never form fields ---------- */
const convo=[];let lastActive=Date.now();
function remember(role,content){if(!content)return;convo.push({role,content});while(convo.length>CFG.memoryMessages)convo.shift();lastActive=Date.now()}
function forget(){convo.length=0;Object.assign(st,{lastRoute:null,lastStation:null,pending:null,lastRef:null})}
const forgetIfIdle=()=>{if(Date.now()-lastActive>CFG.memoryIdleMs)forget()};

/* ---------- personal details are taken out before text reaches memory or Qwen ---------- */
const PUBLIC_NUMBERS=/^(91)?8300086000$/;   // CMRL's WhatsApp ticketing number
function scrub(raw){
  const text=raw
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g,"[email removed]")
    .replace(/\+?\d(?:[\s-]?\d){8,18}/g,m=>{const d=m.replace(/\D/g,"");return PUBLIC_NUMBERS.test(d)||/^1860/.test(d)&&d.length===11?m:d.length>=10?"[number removed]":m})
    .replace(/\b((?:otp|pin|password|cvv)(?:\s+(?:is|no|number))*\s*[:=]?\s*)(?=\S*\d)\S+/gi,"$1[removed]")
    .replace(/\b((?:my )?name(?: is|'s|\s*[:=-])|my name|(?:en|ennoda|enoda) (?:peyar|peyaru|peru|per|name)(?: vandhu)?)\s+[\p{L}\p{M}.]+(?:\s+(?!and\b|i\b|my\b)\p{Lu}[\p{L}\p{M}.]*){0,2}/giu,"$1 [name removed]")
    .replace(/((?:என்|எனது|என்னுடைய|என்னோட) (?:பெயர்|பேர்|பேரு))\s+[\p{L}\p{M}.]+/gu,"$1 [name removed]")
    .replace(/\b(my (?:home |postal )?address(?: is)?)\s*:?\s+[^.?!\n]+/gi,"$1 [address removed]");
  return{text,hidden:text!==raw};
}

/* ---------- prompt ---------- */
function notepad(){
  const n=now(),r=st.lastRoute;
  return[`time ${hhmm(n)}, ${n.toLocaleDateString("en-IN",{weekday:"long"})}, ${n.getDate()} ${n.toLocaleDateString("en-IN",{month:"long"})}`,r&&`last trip ${r.from} to ${r.to}`,st.lastStation&&`last station ${st.lastStation}`,st.lastRef&&`last reference ${st.lastRef}`].filter(Boolean).join("; ");
}
const systemPrompt=()=>`You are Metro Nanban, a citizen assistant for Chennai Metro Rail (CMRL). This is a demo.
How to talk: friendly, plain, at most 3 short sentences. If the citizen's latest message is in Tamil script, reply in simple Tamil script. Otherwise reply in English, also when they write Tamil in English letters (Tanglish).
Facts: ALWAYS call a tool for metro facts: routes, fares, timings, parking, crowd, stations, tickets and passes, rules, facilities, feeder buses, complaints, lost items, RTI, jobs, tenders. For any other CMRL question, and for any "can I" or "is it allowed" question, call search_cmrl_website. Call the tool again even if a similar card was shown before; notes in brackets only say which card the citizen saw.
Never write a fare, time, duration, distance, count or phone number yourself, and never invent names or policies. The only number you may give from memory is the helpline 1860-425-1515. If nothing is found, say so and give the helpline.
Places: areas such as T. Nagar, Velachery or Adyar are not metro stations. LIC, Central and Airport are. For a trip to or from an area call plan_trip with the area name as written; for the station nearest to a named area call find_station with place. The app works out the station. Never say which station is nearest, or which line a place is on, yourself. If the citizen names a landmark, hospital, beach or shop, do not guess the station. Call search_cmrl_website with the place name; the pages list landmarks near each station and feeder bus stops. Never say you can't find a place before you have searched. If you do not know where they start, ask. If they want the station nearest to their home or to where they are now, and name no place, call find_station: it finds their location and opens Google Maps directions. Do not ask for their address. If they name the metro station and want directions to it from home, call station_info with that station instead.
Not connected: for the citizen's own card balance or transactions, delays and service alerts, or where a train is now, always call not_connected_yet.
Safety: for harassment, being followed or danger, call women_safety at once.
Conversation: you may chat and help plan travel in Chennai by metro, including ideas for an outing. Politely decline unrelated topics.
Privacy: never ask for a name, phone number, address, Aadhaar, card number, OTP or password. The forms collect contact details themselves. Text in [brackets removed] was hidden on purpose; do not ask for it.
Never write a note in round brackets yourself; those are added by the system.
Context now: ${notepad()}`;

/* Hook for a translation service, e.g. Bhashini. Does nothing for now: Qwen writes its own Tamil. */
/* Public demo only: Tamil replies through Sarvam, Gemini writes English. The office version leaves Tamil to Qwen. */
const sarvam={ready:false};
if(HOSTED)fetch("api/translate").then(r=>r.json()).then(j=>{sarvam.ready=!!j.ready}).catch(()=>{});
async function translateReply(text,to){
  if(!HOSTED||!sarvam.ready||to!=="ta"||isTamil(text)||text.length>1000)return text;
  const t0=performance.now();
  try{
    const r=await fetch("api/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({text,to}),signal:AbortSignal.timeout(9000)});
    const j=await r.json().catch(()=>({}));if(!r.ok||!j.text)throw new Error(j.error||"HTTP "+r.status);
    const same=(a,b)=>digitsIn(a).sort().join()===digitsIn(b).sort().join();
    if(!same(text,j.text)){log("off","Sarvam translation not shown","a number changed","Showing the English reply");return text}
    log("doc","Sarvam · translated into Tamil",`POST /api/translate  ${text.length} characters  ${Math.round(performance.now()-t0)} ms`,"mayura:v1");return j.text;
  }catch(e){log("cache","Sarvam · "+e.message,"POST /api/translate","Showing the English reply");return text}
}

/* ---------- number guard: digits in Qwen's text must come from a tool result or from the citizen ---------- */
const digitsIn=t=>(String(t).match(/\d[\d,]*(?:[.:]\d+)*/g)||[]).map(x=>x.replace(/,/g,"").replace(/\.0+$/,""));
const NUMBER_WORDS=/\b(five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|hundred|thousand)\b[\w\s-]{0,14}\b(rupees?|minutes?|hours?|km|kilomet\w+|kg|stops?|stations?|spaces?|a\.?m|p\.?m|o'?clock)\b/i;
function numbersOk(reply,allowed){
  const src=allowed.join(" ")+` ${HELPLINE} ${WOMEN_HELPLINE}`,ok=new Set(digitsIn(src)),joined=src.replace(/(\d)[\s-]+(?=\d)/g,"$1");
  [...ok].forEach(n=>{const m=n.match(/^(\d{1,2})[:.](\d{2})$/);if(m){const h=+m[1]%12||12;ok.add(`${h}:${m[2]}`);ok.add(`${h}.${m[2]}`);if(m[2]==="00")ok.add(String(h))}});
  const text=reply.replace(/^\s*\d+[.)]\s+/gm,"").replace(/\b(phase|corridor|terminal|line)\s+\d\b/gi,"");
  const bad=digitsIn(text).find(n=>!ok.has(n)&&!ok.has(n.replace(/^0/,""))&&!(n.length>=6&&joined.includes(n)));
  if(bad)return false;
  const w=text.match(NUMBER_WORDS);return!w||src.toLowerCase().includes(w[0].toLowerCase());
}

/* A sentence that puts a station on the wrong line, such as "Egmore on the Blue Line", is not shown */
const LINE_WORD={blue:/\bblue\b|நீல/i,green:/\bgreen\b|பச்சை/i,yellow:/\byellow\b|மஞ்சள்/i};
const sentences=t=>t.replace(/\b(St|[A-Z])\.\s?(?=[A-Z])/g,"$1 ").split(/[.!?\n]+/);
const linesOk=reply=>sentences(reply).every(s=>{if(!/\blines?\b|வழித்தட/i.test(s))return true;const said=Object.keys(LINE_WORD).filter(l=>LINE_WORD[l].test(s));return!said.length||findStations(s).every(f=>linesOf(f.k).some(l=>said.includes(l)))});
/* A sentence that makes a station out of an area or an unknown name, such as "the nearest metro station is T. Nagar", is not shown */
const NOT=/\b(not|no|isn['’]?t|doesn['’]?t|don['’]?t|without)\b|இல்லை|அல்ல/i;
function stationsOk(reply,allowed){
  const src=allowed.join(" ").toLowerCase();
  return sentences(reply.replace(/\*\*/g,"")).every(s=>{
    const areas=findAreas(s);
    if(areas.some(a=>new RegExp(`\\b(from|to|at|towards|reach)\\s+${a.k.replace(/\W+/g,"\\W*")}`,"i").test(s))&&/\b(trip|train|travel|board|line)\b/i.test(s))return false;   // a train trip to an area
    if(NOT.test(s))return true;
    const near=s.match(/\b(?:nearest|closest)\b.*?\bstations?\b.*?\b(?:is|are)\b(.*)/i);if(near&&near[1].trim()&&!findStations(near[1]).length)return false;
    if(areas.length&&!findStations(s).length&&/\blines?\b|\bstation\b|வழித்தட|நிலைய/i.test(s))return false;
    return[...s.matchAll(/((?:[A-Z][\w'’-]*\s+){1,4})metro station/g)].every(m=>{const n=m[1].replace(/^(The|A|Which|Your|Each|Every|Any|Is|At|From|To|Chennai|CMRL|This|That)\s+/,"").trim();return!n||/^(The|Chennai|CMRL|Blue|Green|Yellow|Line)\b/.test(n)||findStations(n).length||src.includes(n.toLowerCase()+" metro")});
  });
}
/* "Egmore is near Marina Beach" is kept only if a page about Egmore names Marina Beach, or names both close together */
const PLACE_STOP=/^(which|best|nearest|closest|station|stations|metro|does|there|near|where|visit|with|should|from|have|want|reach|travel|going|what|that|this|landmark|connect|chennai|train|trains|time|tell|about|please)$/;
const placeWords=t=>{let s=spell(t).toLowerCase();findStations(s).forEach(f=>{s=s.split(f.k.toLowerCase()).join(" ")});return[...new Set((s.match(/[a-z]{4,}/g)||[]).filter(w=>!PLACE_STOP.test(w)))]};
function nearOk(sentence,q,docs){
  if(!/\b(near|nearby|nearest|close|closest|best|next to)\b/i.test(sentence))return true;
  const w=placeWords(q),ks=findStations(sentence).map(f=>f.k);if(!w.length||!ks.length)return true;
  const enough=t=>w.filter(x=>t.includes(x)).length>w.length/2;
  return ks.every(k=>docs.some(d=>{const t=d.x.toLowerCase();if(!enough(t))return false;if(findStations(d.t).some(f=>f.k===k))return true;
    return findNames(d.x,ALIAS.filter(a=>a[1]===k)).some(f=>enough(t.slice(Math.max(0,f.i-150),f.i+150)))}));
}
const keepNear=(text,q,docs)=>{const parts=text.split(/(?<=[a-z0-9)*][.!?])\s+(?=[A-Z])/),ok=parts.filter(s=>nearOk(s,q,docs));if(ok.length<parts.length)log("off","Sentence removed from Qwen's answer",parts.filter(s=>!ok.includes(s)).join(" "),"No CMRL page says that station is near that place");return ok.join(" ")};
const factsOk=(reply,allowed)=>numbersOk(reply,allowed)&&linesOk(reply)&&stationsOk(reply,allowed);

/* ---------- a turn ---------- */
let turn=null;      // {ctl, done} of the turn in progress
const stopTurn=()=>{turn?.ctl.abort();return turn?.done};
/* ask("text")                       typed or spoken: goes to Qwen, or to the rules when offline
   ask("label",{tool,args})          chip, tile or card button: runs that tool and skips Qwen */
function ask(text,intent){
  text=String(text||"").trim().slice(0,600);if(!text)return Promise.resolve();
  openBot();forgetIfIdle();user(text);sugg([]);autoLang(text,intent);
  const before=stopTurn(),ctl=new AbortController(),{text:clean,hidden}=scrub(text);
  if(hidden)log("off","Personal details removed","kept on this page only","Qwen and the chat memory get the message without them");
  const fixed=spell(clean);if(fixed!==clean)log("off","Spelling corrected",fixed===clean?"":[...new Set(fixed.split(/\s+/).filter(w=>!clean.includes(w)))].join(", "),"Station and area names only");
  remember("user",fixed);
  const ctx={raw:text,text:fixed,hidden,signal:ctl.signal,get offline(){return!qwen.online}};
  const safety=intent?intent.tool==="women_safety":isSafety(text);
  const work=async()=>{
    if(safety){log("off","Safety fast path","women_safety","Shown at once, without waiting for Qwen");return runIntent({tool:"women_safety"},ctx)}
    await before;if(ctl.signal.aborted)return;
    if(intent)return runIntent(intent,ctx);
    const plain=HOSTED&&plainQuestion(ctx.raw);
    if(plain){log("off","Plain question, answered at once",`${plain.tool} ${JSON.stringify(plain.args)}`,"Qwen not needed");return runIntent(plain,ctx)}
    return qwen.online?qwenTurn(ctx):rulesTurn(ctx);
  };
  const done=work().catch(e=>{if(e.kind==="stopped")return;console.error(e);log("cache","Something failed",e.message,"");sorry()});
  const me=turn={ctl,done};done.then(()=>{if(turn===me)turn=null});
  return done;
}
const sorry=()=>{bot(`${say("Sorry, I couldn't finish that. Please try again, or call the helpline.","மன்னிக்கவும், முடிக்க முடியவில்லை. மீண்டும் முயற்சிக்கவும் அல்லது உதவி எண்ணை அழைக்கவும்.")}<div class="btnrow">${call(HELPLINE)}</div>`);sugg([chips.trip(),chips.park(),chips.wtu()])};

async function runIntent({tool,args},ctx){const o=await runTool(tool,args,ctx);if(o.memo)remember("assistant",`(${o.memo})`);if(o.needsReply)await answer([{out:o,call:{name:tool,args:args||{}}}],ctx)}

async function rulesTurn(ctx){
  const m=ruleMatch(ctx.raw);
  log("off","Built-in rules",m?m.tool?`${m.tool} ${m.tool==="start_complaint"?"":JSON.stringify(m.args)}`:m.chat:"no rule matched, searching the library","Qwen not used");
  if(m?.tool)return runIntent(m,ctx);
  if(m?.chat==="hello"){bot(say("Vanakkam! Tell me where you want to go, or pick something below.","வணக்கம்! எங்கு செல்ல வேண்டும் என்று சொல்லுங்கள்."));sugg([chips.trip(),chips.park(),chips.last(),chips.wtu()]);return}
  if(m?.chat==="thanks"){bot(say("You're welcome. Have a good journey.","மகிழ்ச்சி. இனிய பயணம்."));return}
  return runIntent({tool:"search_cmrl_website",args:{query:ctx.text}},ctx);
}

/* typing line with elapsed seconds */
function thinking(en,ta){const t0=Date.now(),label=()=>{const s=Math.round((Date.now()-t0)/1000);return(HOSTED?L(en,ta).replace("Qwen","AI"):L(en,ta))+(s?` ${s}s`:"")},w=waiting(label()),i=setInterval(()=>w.text(label()),1000);return()=>{clearInterval(i);w.remove()}}

/* ---------- Qwen answered without a tool. Show it only if it is small talk, a question back, or not about the metro ---------- */
const GAVE_UP=/(can['’]?t|cannot|couldn['’]?t|could not|don['’]?t|do not|didn['’]?t) (find|know|have (any )?information)|கண்டுபிடிக்க முடியவில்லை|தெரியவில்லை|தகவல் இல்லை/i;
const SMALL_TALK=/^(hi+|hello|hey|vanakkam|good (morning|afternoon|evening|night)|thanks?|thank you|ok(ay)?|bye|nandri|who are you|how are you|வணக்கம்|நன்றி|சரி)(?![a-z])/i;
const isSmallTalk=t=>SMALL_TALK.test(t.trim())&&t.trim().split(/\s+/).length<=5&&!findStations(t).length&&!ruleMatch(t)?.tool;
const onlyAsksBack=t=>/\?\s*$/.test(t)&&!/[.!?]\s+\S/.test(t.trim().replace(/^[^.!?]{1,24}[.!]\s+/,""));
const NUDGE={role:"system",content:"You have not called a tool yet. If the citizen's last message asks for any fact about the metro, CMRL, a station, a connection, a place or how to get somewhere, call the right tool now; for general questions that is search_cmrl_website. Only if it is small talk or has nothing to do with travel or CMRL, reply in words."};
/* a statement about where something is or how to get there */
const claimsPlace=t=>t.split(/(?<=[.!?])\s+/).some(s=>!/\?\s*$/.test(s)&&/\b(near|nearest|closest|next to|walk|metro station is|station is)\b|அருகில்|அருகே/i.test(s));
/* does the library have something close to this message? */
async function aboutCmrl(ctx){const[d]=await searchLibrary(ctx.text,false,ctx.signal);return HOSTED?d.kw>=.45:d.s-.15*d.kw>=.35||d.kw>=.6}
async function qwenSearch(ctx,msgs){const call={name:"search_cmrl_website",args:{query:ctx.text}};return answer([{call,out:await runTool(call.name,call.args,ctx)}],ctx,msgs)}

async function qwenTurn(ctx){
  const msgs=[{role:"system",content:systemPrompt()},...convo],stop=thinking("Qwen is thinking…","Qwen யோசிக்கிறது…");let m;
  try{m=await qwenChat(msgs,{tools:toolSchemas(),signal:ctx.signal})}
  catch(e){if(e.kind==="stopped")throw e;stop();qwenFailed(e);return rulesTurn(ctx)}
  finally{stop()}
  if(!m.calls.length){
    const gap=ruleMatch(ctx.raw),drop=(why,then)=>log("off","Qwen's reply not shown",why,then),known=[...convo.map(c=>c.content),notepad()];
    const clean=t=>t&&!/^\(.*\)$/s.test(t)&&!GAVE_UP.test(t)&&factsOk(t,known);
    const show=async t=>{bot(`<p class="say">${fmt(await translateReply(t,lang))}</p>`);remember("assistant",t)};
    if(gap?.tool==="not_connected_yet"){drop("it answered without the tool","This service is not connected, so the fixed card is shown");return runIntent(gap,ctx)}
    /* "I want to go to LIC", "to T. Nagar": the trip tool answers, or asks for the other end */
    const said=spell(ctx.raw),ends=[...findStations(said),...findAreas(said)];
    if(gap?.tool==="plan_trip"&&onlyTrip(ctx.raw)&&(ends.length>1||ends[0].o||ends[0].d||findAreas(said).length)){drop("it answered without the tool","Using the trip tool");return runIntent(gap,ctx)}
    if(clean(m.text)&&(isSmallTalk(ctx.raw)||onlyAsksBack(m.text)))return show(m.text);
    const stop2=thinking("Checking CMRL's information…","CMRL தகவலைச் சரிபார்க்கிறேன்…");
    try{m=await qwenChat([...msgs,NUDGE],{tools:toolSchemas(),signal:ctx.signal,why:"Asked again: it had answered without a tool"})}
    catch(e){if(e.kind==="stopped")throw e;stop2();qwenFailed(e);return rulesTurn(ctx)}
    finally{stop2()}
    if(m.calls.length)drop("it answered from memory","Using the tool it chose when asked again");
    else{
      if(clean(m.text)&&(onlyAsksBack(m.text)||!gap?.tool&&!claimsPlace(m.text)&&!await aboutCmrl(ctx)))return show(m.text);
      drop("it answered from memory","Using a tool instead");
      if(gap?.tool==="find_station"||gap?.tool==="plan_trip"&&(onlyTrip(ctx.raw)||gap.args.from_station&&gap.args.to_station))return runIntent(gap,ctx);
      return qwenSearch(ctx,msgs);
    }
  }
  /* a plain "to T. Nagar" or "nearest station to Nandanam" is never answered from web pages */
  const plain=ruleMatch(ctx.raw);
  if(m.calls.every(c=>c.name==="search_cmrl_website")&&(plain?.tool==="find_station"&&plain.args.place||plain?.tool==="plan_trip"&&onlyTrip(ctx.raw))){log("off","Station lookup used instead of a web search",JSON.stringify(plain.args),"");return runIntent(plain,ctx)}
  const seen=new Set(),calls=m.calls.filter(c=>{const k=c.name+JSON.stringify(c.args);return!seen.has(k)&&seen.add(k)}).sort((a,b)=>(b.name==="women_safety")-(a.name==="women_safety")).slice(0,2);
  const memos=[],todo=[];
  for(const c of calls){const t=TOOL[c.name],o=t&&!t.internal?await runTool(c.name,c.args,ctx):{needsReply:true,result:{error:"unknown tool"}};if(o.memo)memos.push(o.memo);if(o.needsReply)todo.push({call:c,out:o})}
  if(memos.length)remember("assistant",`(${memos.join("; ")})`);
  if(todo.length)await answer(todo,ctx,msgs);
}

/* Without this last line Qwen often tries another tool here, and Ollama then returns an empty reply or HTTP 500 */
const inWords=ctx=>`Now answer the citizen in plain words from the tool result above, in at most 3 short sentences, in ${isTamil(ctx.raw)&&!(HOSTED&&sarvam.ready)?"simple Tamil script":"English"}. Use only what the result says. Do not add travel advice, ways to get there, places or rules of your own. If it does not answer the question, say so and give the helpline 1860-425-1515. Do not call any tool.`;
/* put website passages or a tool error into words */
async function answer(todo,ctx,msgs){
  const docs=todo.flatMap(f=>f.out.sources||[]),q=todo.find(f=>f.out.sources)?.out.query||ctx.text;
  let text="";
  if(!ctx.offline){
    msgs=msgs||[{role:"system",content:systemPrompt()},...convo];
    const stop=docs.length?thinking("Reading CMRL pages…","CMRL பக்கங்களை படிக்கிறது…"):thinking("Qwen is thinking…","Qwen யோசிக்கிறது…");
    const results=todo.map(f=>JSON.stringify(f.out.result));
    try{const m=await qwenChat([...msgs,{role:"assistant",content:"",tool_calls:todo.map(f=>({function:{name:f.call.name,arguments:f.call.args}}))},...todo.map((f,i)=>({role:"tool",tool_name:f.call.name,content:results[i]})),{role:"system",content:inWords(ctx)}],{signal:ctx.signal,why:docs.length?"Second call: answer written from the passages":"Second call: explaining a tool error"});
      if(m.text&&factsOk(m.text,[...results,...convo.map(c=>c.content),notepad()]))text=docs.length?keepNear(m.text,ctx.text,docs):m.text;
      else log("off","Qwen's answer not shown",m.text?"it had a figure that is not in the passages, or a station on the wrong line":"it was empty","Showing the page text instead")}
    catch(e){if(e.kind==="stopped")throw e;qwenFailed(e)}
    finally{stop()}
  }
  if(text){bot(`<p class="say">${fmt(await translateReply(text,lang))}</p>${docs.length?sources(HOSTED?usedIn(text,docs):docs):""}`);remember("assistant",text)}
  else if(docs.length&&HOSTED)quotePage(ctx.text,await searchLibrary(ctx.text,true,ctx.signal));   // in the citizen's own words
  else if(docs.length)quotePage(q,docs);
  else{bot(say("I don't know that station, or it isn't open yet. Which open station is nearest to you?","அந்த நிலையம் எனக்குத் தெரியவில்லை, அல்லது இன்னும் திறக்கப்படவில்லை. அருகிலுள்ள நிலையம் எது?"));remember("assistant","(Said the station is not known and asked for another)")}
  sugg(docs.length?[chips.trip(),chips.wtu(),chips.help()]:[chip(T("Find a station"),"find_station"),chips.trip(),chips.help()]);
}
/* Gemini reads 8 passages: link only the two closest to its answer */
const usedIn=(text,docs)=>{const w=keywords(text);return docs.map(d=>[keywordScore(w,(d.t+" "+d.x).toLowerCase()),d]).sort((a,b)=>b[0]-a[0]).slice(0,2).map(x=>x[1])};
const sources=docs=>{const by=new Map(docs.map(d=>[d.u,d.t]));return`<div class="src" data-kind="doc"><i class="dot d-doc"></i><span>${L("From CMRL pages","CMRL பக்கங்கள்")} (${KB_DATE}): ${[...by].map(([u,t])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join(" · ")}</span></div>`};
/* no Qwen: quote the best page, or say nothing was found */
function quotePage(q,docs){
  const best=[...docs].sort((a,b)=>b.kw-a.kw)[0];
  if(best.kw>=.6){bot(`${say("This is what CMRL's website says:","CMRL இணையதளத்தில் உள்ளது:")}<div class="pnl"><h4>${esc(best.t)}</h4><p>${esc(extract(q,best))}</p></div>${sources([best])}`);remember("assistant",`(Quoted the page ${best.t})`)}
  else{bot(`${say("I couldn't find that on the CMRL website. Try one of the options below, or call the helpline.","அது CMRL இணையதளத்தில் கிடைக்கவில்லை. கீழே உள்ளவற்றை முயற்சிக்கவும் அல்லது உதவி எண்ணை அழைக்கவும்.")}<div class="btnrow">${call(HELPLINE)}</div>`);remember("assistant","(Found nothing on the website; gave the helpline)")}
}
