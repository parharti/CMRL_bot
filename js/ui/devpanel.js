/* "Show system calls": what the assistant called, newest first. Never log what a citizen types into a form. */
let nCalls=0;
function log(kind,title,code,why){
  title=aiName(title);why=aiName(why||"");
  nCalls++;$("devCount").textContent=nCalls+(nCalls===1?" call":" calls");
  const lg=$("devLog");if(nCalls===1)lg.innerHTML="";
  const e=document.createElement("div");e.className="e";e.dataset.kind=kind;
  e.innerHTML=`<div class="t"><i class="dot d-${kind}"></i>${esc(title)}</div><code>${esc(code)}</code>${why?`<div class="why">${esc(why)}</div>`:""}`;
  lg.prepend(e);while(lg.children.length>200)lg.lastChild.remove();
  if(CFG.debug)console.log(`[nanban] ${title}\n  ${code}${why?"\n  "+why:""}`);
}
const logPage=(name,url)=>log("doc","Official page: "+name,url,"Card text prepared from this page");
$("devToggle").onclick=e=>{const b=e.currentTarget,on=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",on);$("dev").hidden=!on};
