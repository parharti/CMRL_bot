/* Search over CMRL's website text (KB, built by tools/build_library.py): cosine similarity + 0.15 x keyword overlap, top 3 */
const STOP=new Set("a an and any are at be by can could do does for from get give how i if in into is it know me metro my need of on or per please station tell that the there this to train trains was we what when where which who will with would you your chennai cmrl about metros stations allow allowed permitted inside want have has bring carry take im ll ve re am so ok hi yes no".split(" "));
const SYN={luggage:["baggage"],suitcase:["baggage"],bag:["baggage"],bags:["baggage"],toilet:["rest room","toilet"],restroom:["rest room"],food:["eatables"],eat:["eatables"],dog:["pets","animals"],cat:["pets","animals"],dogs:["pets","animals"],cats:["pets","animals"],puppy:["pets","animals"],kitten:["pets","animals"],parrot:["pets","birds"],pet:["pets","animals"],pets:["pets","animals"],charge:["tariff","charge"],charges:["tariff","charge"],fee:["tariff","fee"],price:["tariff","fare"],fine:["penalty","fine"],fines:["penalty","fine"],smoke:["smok"],smoking:["smok"],kg:["kg"]};
const kbLow=KB.map(d=>(d.t+" "+d.x).toLowerCase());
const keywords=q=>[...new Set(String(q).toLowerCase().match(/[a-z஀-௿]{2,}/g)||[])].filter(w=>!STOP.has(w)&&!slip(w));
const stem=w=>{const s=w.replace(/(ing|ies|es|s|ed)$/,"");return s.length>=4?s:w};
const hasWord=(low,w)=>(SYN[w]||[stem(w)]).some(x=>{if(x.length<4&&x!=="kg")return new RegExp(`(^|[^a-z])${x}([^a-z]|$)`).test(low);const i=low.indexOf(x);return i>-1&&(i===0||!/[a-z]/.test(low[i-1])||x.length>4)});
const keywordScore=(words,low)=>words.length?words.filter(w=>hasWord(low,w)).length/words.length:0;

/* a slip in "station" or "metro" is not a search word */
const slip=w=>["station","stations","metro"].some(x=>w!==x&&Math.abs(w.length-x.length)<2&&w.length>4&&([...x].filter((c,i)=>w[i]!==c).length<2||[...x].some((c,i)=>x.slice(0,i)+x.slice(i+1)===w)));
/* public demo: no embeddings there. Gemini gives the words an official page would use; a rare word counts more than a common one */
const rareScore=words=>{const s=KB.map(()=>0);for(const w of words){const hit=kbLow.map(l=>hasWord(l,w)),n=hit.filter(Boolean).length,v=Math.log((KB.length+1)/(n+1));hit.forEach((h,i)=>{if(h)s[i]+=v})}return s};

const norm=v=>Math.hypot(...v)||1;
let kbVec=null;   // {v,n} per chunk
async function libraryVectors(signal){
  if(kbVec)return kbVec;let v;
  if(KB.every(d=>d.e)&&KB_EMBED_MODEL===CFG.embedModel)v=KB.map(d=>d.e);
  else{                                             // no vectors in the file, or a different model: embed once and keep
    const key="mn_vec",tag=`${CFG.embedModel}|${KB_DATE}|${KB.length}`,saved=store.get(key);
    if(saved?.tag===tag)v=saved.v;
    else{const t0=performance.now();v=(await embed(KB.map(d=>`search_document: ${d.t}. ${d.x}`),signal)).map(e=>{const n=norm(e);return e.map(x=>+(x/n).toFixed(4))});
      const kept=store.set(key,{tag,v});log("qwen","Library embedded in the browser",`POST ${CFG.ollamaUrl}/api/embed  ${KB.length} chunks  ${Math.round(performance.now()-t0)} ms`,kept?"Cached in this browser":"Too big to cache here, so it will be repeated next time")}
  }
  return kbVec=v.map(e=>({v:e,n:norm(e)}));
}
async function searchLibrary(q,offline,signal){
  const t0=performance.now(),words=keywords(q),kw=kbLow.map(l=>keywordScore(words,l));let s=kw,how="keywords only";
  if(!offline&&!HOSTED){
    try{const V=await libraryVectors(signal),[e]=await embed(["search_query: "+q],signal),n=norm(e);
      if(e.length!==V[0].v.length)throw new Error("vector sizes differ");
      s=V.map((d,i)=>e.reduce((t,x,k)=>t+x*d.v[k],0)/(n*d.n)+.15*kw[i]);how="meaning + keywords"}
    catch(err){if(err.kind==="stopped")throw err;log("cache","Library search without embeddings",err.message,"Using keywords only")}
  }
  if(!offline&&HOSTED){s=rareScore(words);how="words chosen by Gemini"}
  const top=KB.map((d,i)=>({t:d.t,u:d.u,x:d.x,s:s[i],kw:kw[i]})).sort((a,b)=>b.s-a.s).slice(0,!offline&&HOSTED?8:3);
  log("doc",`Library search (${how})`,`"${q}" → ${top.map(d=>`${d.t} ${d.s.toFixed(2)}`).join(" · ")}  ${Math.round(performance.now()-t0)} ms`,`${KB.length} passages from chennaimetrorail.org, read on ${KB_DATE}`);
  return top;
}
/* the two or three sentences of a passage that best match the question, word for word */
function extract(q,d,max=320){
  const words=keywords(q),parts=d.x.split(/(?<=[.;?!])\s+/),sc=parts.map(p=>keywordScore(words,p.toLowerCase()));
  let i=sc.indexOf(Math.max(...sc)),out=parts[i].slice(0,max);
  while(++i<parts.length&&out.length+parts[i].length<max*.7)out+=" "+parts[i];
  return out;
}
