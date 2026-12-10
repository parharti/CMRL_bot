/* Every call to Ollama: chat, embeddings, warm-up and the connection check. The browser talks to the LAN server directly. */
const qwen={online:false,why:"checking",hint:"",models:[],probe:false,checked:false};

class QwenError extends Error{constructor(kind,msg){super(msg);this.kind=kind}}   // kind: stopped | timeout | http | network
async function ollama(path,{body,timeoutMs=CFG.checkTimeoutMs,signal}={}){
  if(body?.model&&modelBlocked(body.model))throw new QwenError("http","model not allowed");
  const c=new AbortController(),t0=performance.now();let timedOut=false;
  const to=setTimeout(()=>{timedOut=true;c.abort()},timeoutMs),stop=()=>c.abort();
  if(signal?.aborted)c.abort();signal?.addEventListener("abort",stop);
  if(CFG.debug)console.log(`[ollama] → ${path}`,body?{...body,input:body.input&&`${body.input.length} text(s)`,tools:body.tools&&`${body.tools.length} tools`}:"");
  try{
    const r=await fetch(CFG.ollamaUrl+path,{signal:c.signal,...(body?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});
    if(!r.ok&&HOSTED){const b=await r.json().catch(()=>({}));throw new QwenError("http",`HTTP ${r.status}${b.error?": "+b.error:""}`)}
    if(!r.ok)throw new QwenError("http",r.status===404?"model not found":"HTTP "+r.status);
    const j=await r.json(),ms=Math.round(performance.now()-t0);
    if(CFG.debug)console.log(`[ollama] ← ${path} ${ms} ms`,{load_ms:Math.round((j.load_duration||0)/1e6),prompt_tokens:j.prompt_eval_count,prompt_ms:Math.round((j.prompt_eval_duration||0)/1e6),reply_tokens:j.eval_count,reply_ms:Math.round((j.eval_duration||0)/1e6),message:j.message});
    return{j,ms};
  }catch(e){
    const err=e instanceof QwenError?e:signal?.aborted?new QwenError("stopped","stopped"):timedOut?new QwenError("timeout","timed out"):new QwenError("network","can't reach server");
    if(CFG.debug)console.log(`[ollama] ✕ ${path} ${Math.round(performance.now()-t0)} ms: ${err.message}`);
    throw err;
  }finally{clearTimeout(to);signal?.removeEventListener("abort",stop)}
}

async function qwenChat(messages,{tools,signal,why}={}){
  const line=`POST ${CFG.ollamaUrl}/api/chat  model ${CFG.chatModel}`;
  try{
    const send=()=>ollama("/api/chat",{signal,timeoutMs:CFG.chatTimeoutMs,body:{model:CFG.chatModel,stream:false,think:false,keep_alive:CFG.keepAlive,options:{temperature:CFG.temperature},messages,...(tools?{tools}:{})}});
    const{j,ms}=await send().catch(e=>{if(!/^HTTP 5(?!04)/.test(e.message))throw e;log("cache","Qwen · "+e.message+", trying once more",line,"");return send()});
    const m=j.message||{},calls=(m.tool_calls||[]).map(c=>{let a=c.function?.arguments;if(typeof a==="string"){try{a=JSON.parse(a)}catch(e){a={}}}return{name:c.function?.name,args:a&&typeof a==="object"?a:{},raw:c}});
    log("qwen","Qwen · "+(calls.length?"chose "+calls.map(c=>c.name).join(", "):"replied"),`${line}  ${ms} ms`,calls.length?"Arguments: "+JSON.stringify(calls.map(c=>c.args)):why||"Conversation reply, no tool needed");
    return{text:String(m.content||"").replace(/<think>[\s\S]*?<\/think>/g,"").trim(),calls};
  }catch(e){if(e.kind!=="stopped")log("cache","Qwen · "+e.message,line,"");throw e}
}

async function embed(texts,signal){
  const out=[];
  for(let i=0;i<texts.length;i+=32){const{j}=await ollama("/api/embed",{signal,timeoutMs:30000,body:{model:CFG.embedModel,keep_alive:CFG.keepAlive,input:texts.slice(i,i+32)}});
    if(!Array.isArray(j.embeddings))throw new QwenError("http","no embeddings");out.push(...j.embeddings)}
  return out;
}

/* ---------- connection ---------- */
function setStatus(ok,why="",hint=""){
  qwen.online=ok;qwen.why=why;qwen.hint=hint;const p=$("qstat");
  p.className="qstat "+(ok?"on":why==="checking"?"":"off");
  p.innerHTML=aiName(`<i></i>${ok?`Qwen connected · ${esc(CFG.chatModel)}`:why==="checking"?"Qwen: checking…":`Qwen offline · built-in rules (${esc(hint||why)})`}`);
  p.title=hint?`${why}. ${hint}, then restart Ollama.`:HOSTED?"Questions are sent to Google Gemini":"Change the Ollama address or model";
}
/* The server answers but refuses this page: a normal fetch fails while an opaque one works */
async function corsBlocked(url){
  const c=new AbortController(),to=setTimeout(()=>c.abort(),CFG.checkTimeoutMs);
  try{await fetch(url+"/api/tags",{mode:"no-cors",signal:c.signal});return true}catch(e){return false}finally{clearTimeout(to)}
}
const hasModel=m=>qwen.models.some(n=>n===m||n===m+":latest");
const warm=timeoutMs=>ollama("/api/generate",{timeoutMs,body:{model:CFG.chatModel,keep_alive:CFG.keepAlive}});
let checkNo=0;
async function checkQwen(){
  const n=++checkNo,url=CFG.ollamaUrl,done=(...a)=>{if(n===checkNo){setStatus(...a);qwen.checked=true}};
  if(HOSTED){
    try{const{j}=await ollama("/api/chat",{timeoutMs:9000});CFG.chatModel=String(j.model||"Gemini");return done(!!j.ready,j.ready?"":j.why||"not ready")}
    catch(e){return done(false,e.message)}
  }
  try{
    const{j,ms}=await ollama("/api/tags");if(n!==checkNo)return;
    qwen.models=(j.models||[]).map(m=>m.name);
    if(!hasModel(CFG.chatModel))return done(false,`model ${CFG.chatModel} not found`);
    if(qwen.probe){await warm(20000);qwen.probe=false}             // it timed out last time, so make sure it really answers
    else warm(CFG.chatTimeoutMs).catch(()=>{});
    if(n===checkNo&&!qwen.online)log("qwen","Qwen · connected",`GET ${url}/api/tags  ${ms} ms`,"Loading the model so the first answer is quick");
    done(true);
  }catch(e){
    if(e.kind==="network"&&await corsBlocked(url))return done(false,"the server refuses this page (CORS)","set OLLAMA_ORIGINS=* on the server");
    done(false,e.message);
  }
}
/* call after a failed chat, before falling back to the rules */
function qwenFailed(e){if(HOSTED){setStatus(false,e.message);return}qwen.probe=e.kind==="timeout";setStatus(false,e.message);if(e.kind!=="timeout")checkQwen()}
setInterval(()=>{if(!qwen.online&&qwen.checked&&!document.hidden)checkQwen()},CFG.recheckMs);
