/* Wires the page to the assistant. Loaded last. */

/* ---------- language ---------- */
function setLang(l){
  lang=l;document.querySelectorAll(".lng button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.l===l));$("bot").lang=l;
  $("inp").placeholder=L("Where do you want to go?","எங்கு செல்ல வேண்டும்?");
  $("foot").textContent=HOSTED?L(`Demo, not CMRL. Questions go to Google Gemini, so don't share personal details · Helpline ${HELPLINE}`,`மாதிரி, CMRL அல்ல. கேள்விகள் Google Gemini-க்கு செல்லும்; சொந்த விவரம் வேண்டாம் · உதவி ${HELPLINE}`):L(`Answers use CMRL's website and live feeds · Helpline ${HELPLINE}`,`CMRL இணையதளம், நேரடி தரவு · உதவி ${HELPLINE}`);
}
/* Tamil script switches the page to Tamil. English switches it back, unless the citizen picked Tamil with the button. */
function autoLang(text,intent){
  if(intent)return;
  if(isTamil(text)){if(lang!=="ta"){langChosen=false;setLang("ta")}}
  else if(lang==="ta"&&!langChosen&&/[a-z]{3,}/i.test(text))setLang("en");
}
function pickLang(l){langChosen=l==="ta";setLang(l);if(conv.querySelector(".turn"))startChips();else welcome()}
document.querySelectorAll(".lng button").forEach(b=>b.onclick=()=>pickLang(b.dataset.l));

/* ---------- window ---------- */
const openBot=()=>{$("bot").hidden=false;$("launch").hidden=true};
$("homeB").innerHTML=ic("restart",18);$("fullB").innerHTML=ic("expand",18);$("closeB").innerHTML=ic("close",18);$("mic").innerHTML=ic("mic");$("send").innerHTML=ic("send");
$("launch").onclick=()=>{openBot();$("inp").focus()};
$("closeB").onclick=()=>{$("bot").hidden=true;$("launch").hidden=false;$("launch").focus()};
$("homeB").onclick=async()=>{await stopTurn();forget();welcome()};
$("fullB").onclick=()=>{const f=$("bot").classList.toggle("full"),t=f?"Make smaller":"Expand";$("fullB").innerHTML=ic(f?"shrink":"expand",18);$("fullB").title=t;$("fullB").setAttribute("aria-label",t)};
$("send").onclick=()=>{const v=$("inp").value;$("inp").value="";ask(v)};
$("inp").onkeydown=e=>{if(e.key==="Enter"&&!e.isComposing)$("send").click()};

/* ---------- speech: the browser's own recogniser ---------- */
$("mic").onclick=()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition,m=$("mic");
  const fail=()=>{bot(say("I couldn't hear that. Please check the microphone permission, or type your question.","கேட்க முடியவில்லை. மைக் அனுமதியைச் சரிபார்க்கவும், அல்லது எழுதவும்."))};
  if(!SR)return bot(say("This browser can't take spoken questions. Please type instead.","இந்த உலாவியில் பேச முடியாது. எழுதவும்."));
  if(m.rec){m.rec.stop();return}
  const r=m.rec=new SR(),stop=()=>{m.classList.remove("rec");m.rec=null};r.lang=lang==="ta"?"ta-IN":"en-IN";
  r.onresult=e=>ask(e.results[0][0].transcript);r.onerror=e=>{if(e.error!=="aborted")fail()};r.onend=stop;
  m.classList.add("rec");try{r.start()}catch(e){stop();fail()}
};

/* ---------- home page ---------- */
/* data-ask = a question for Qwen; data-tool (+ data-args) = opens that service directly */
document.querySelectorAll("[data-ask]").forEach(el=>el.addEventListener("click",e=>{e.preventDefault();ask(el.dataset.ask)}));
document.querySelectorAll("[data-tool]").forEach(el=>el.addEventListener("click",e=>{e.preventDefault();ask(el.dataset.label||el.textContent.trim(),{tool:el.dataset.tool,args:JSON.parse(el.dataset.args||"{}")})}));
$("siteTa").onclick=e=>{e.preventDefault();openBot();pickLang("ta")};
const TRACK_COLOUR={blue:"#0047E1",green:"#3a8a1f",yellow:"#E5C800"};
function drawTrack(l){
  const t=$("track");t.innerHTML="";t.scrollLeft=0;t.style.setProperty("--lc",TRACK_COLOUR[l]);
  LINES[l].list.forEach(k=>{const b=document.createElement("button");b.className="hp-stn";b.innerHTML=`<i></i><span>${esc(k)}</span>`;b.onclick=()=>{const c=chips.about(k);ask(c.label,c)};t.appendChild(b)});
}
document.querySelectorAll(".hp-tabs button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".hp-tabs button").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-selected",x===b)});drawTrack(b.dataset.line)});
drawTrack("blue");

/* ---------- public demo: say plainly that this is not CMRL's website ---------- */
if(HOSTED){
  document.body.classList.add("hosted");document.body.classList.toggle("debug",CFG.debug);document.title="DEMO, not the official CMRL website";
  document.querySelector(".proto").firstChild.textContent="DEMO. This is not the official Chennai Metro website. Don't enter personal details. Questions are sent to Google Gemini. ";
  const [a,b]=document.querySelectorAll(".hp-brand p");a.textContent="Concept mock-up for discussion";b.innerHTML=`Official website: <a href="${SITE}/">chennaimetrorail.org</a>`;
}
setLang("en");welcome();checkQwen();
