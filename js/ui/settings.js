/* Settings popover behind the status pill. Saved in localStorage. */
(()=>{
  const box=$("settings"),f=box.querySelector("form"),err=box.querySelector(".err"),pill=$("qstat");
  const show=on=>{box.hidden=!on;pill.setAttribute("aria-expanded",on);if(!on)return;
    fill(f,{url:CFG.ollamaUrl,chat:CFG.chatModel,embed:CFG.embedModel});err.textContent="";
    $("models").innerHTML=qwen.models.filter(m=>!modelBlocked(m)).map(m=>`<option value="${esc(m)}">`).join("");
    box.querySelector(".state").textContent=qwen.online?"Connected.":qwen.hint?`Offline: ${qwen.why}. To fix it, ${qwen.hint} and restart Ollama.`:`Offline: ${qwen.why}.`;
    f.elements.url.focus()};
  if(HOSTED){pill.removeAttribute("aria-haspopup");pill.style.cursor="default";return}
  pill.onclick=()=>show(box.hidden);
  box.querySelector("[data-close]").onclick=()=>{show(false);pill.focus()};
  box.onkeydown=e=>{if(e.key==="Escape"){show(false);pill.focus()}};
  const use=s=>{applySettings(s);kbVec=null;qwen.probe=false;setStatus(false,"checking");show(false);pill.focus();return checkQwen()};
  f.onsubmit=e=>{e.preventDefault();
    const s={ollamaUrl:cleanUrl(val(f,"url")),chatModel:val(f,"chat"),embedModel:val(f,"embed")};
    if(!/^https?:\/\/[^\s/]+/.test(s.ollamaUrl)){err.textContent="Enter a full address, like http://localhost:11434";return}
    if(!s.chatModel||!s.embedModel){err.textContent="Enter both model names.";return}
    const bad=[s.chatModel,s.embedModel].find(modelBlocked);
    if(bad){err.textContent=`${bad} sends data outside TNEGA, so it can't be used here.`;return}
    store.set("mn_settings",s);use(s)};
  box.querySelector("[data-reset]").onclick=()=>{store.del("mn_settings");use(DEFAULTS)};
})();
