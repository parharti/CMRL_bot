/* line_stations: the stations of one line, or the whole network, with a map */
defineTool({name:"line_stations",description:"Metro map, and the list of stations on the Blue, Green or Yellow Line in order, with the stations where you can change. Use 'all' for the whole network or the metro map. For one station's details use station_info.",
  props:{line:ENUM([...Object.keys(LINES),"all"])},required:["line"],
  run(x){
    const one=Object.hasOwn(LINES,x.line)?x.line:null,show=one?[one]:Object.keys(LINES),go=[];
    log("doc","Line list","js/data/stations.js","Stations and positions from CMRL's route map files");
    const list=l=>`<ol class="lnlist" style="--lc:${LINES[l].c}">${LINES[l].list.map(k=>{go.push(chips.about(k));const other=linesOf(k).filter(o=>o!==l);return`<li><button class="lnk" data-go="${go.length-1}">${nm(k)}</button>${other.length?` <span class="sm">${L("change for","மாற")}</span> ${other.map(lineChip).join(" ")}`:""}</li>`}).join("")}</ol>`;
    const ends=l=>[LINES[l].list[0],LINES[l].list.at(-1)],focus=one?[...ends(one),...LINES[one].list.filter(k=>linesOf(k).length>1)]:[...new Set([...show.flatMap(ends),...INTERCHANGES])];
    const all=one?LINES[one].list:Object.keys(ST),total=Object.keys(ST).length;
    const head=one?say(`The <b>${LINES[one].n}</b> has <b>${all.length} stations</b>, from ${nm(ends(one)[0])} to ${nm(ends(one)[1])}. Tap a station for its details.`,`<b>${LINES[one].ta}</b>: ${nm(ends(one)[0])} முதல் ${nm(ends(one)[1])} வரை <b>${all.length} நிலையங்கள்</b>. விவரத்திற்கு நிலையத்தைத் தொடவும்.`)
      :say(`Chennai Metro has <b>${show.length} lines</b> and <b>${total} open stations</b>. Open a line to see its stations.`,`சென்னை மெட்ரோவில் <b>${show.length} வழித்தடங்கள்</b>, <b>${total} நிலையங்கள்</b>. நிலையங்களைப் பார்க்க வழித்தடத்தைத் திறக்கவும்.`);
    const b=bot(`${head}<div class="pnl">${pinMap(focus,null,{height:one==="yellow"?190:330,fit:all,only:one,quiet:true})}
      ${one?list(one):show.map(l=>`<details><summary>${lineChip(l)} ${L(`${LINES[l].list.length} stations`,`${LINES[l].list.length} நிலையங்கள்`)} <span class="sm">${ends(l).map(nm).join(" – ")}</span></summary>${list(l)}</details>`).join("")}</div>
      ${src("doc",L("Station list and positions from CMRL's route map files. Not a live train map.","CMRL வழித்தட வரைபடக் கோப்புகள். நேரடி ரயில் வரைபடம் அல்ல."))}`);
    wire(b,go);sugg([...Object.keys(LINES).filter(l=>l!==one).map(l=>chips.line(l)),...(one?[chips.line()]:[]),chips.guide("Changing lines","change_lines")]);
    return{memo:`Showed ${one?"the stations of the "+LINES[one].n:"all lines and the metro map"}`};
  }});
