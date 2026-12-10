defineTool({name:"search_cmrl_website",description:"Search CMRL's website pages and documents. Use for every other question about CMRL: whether something is allowed, baggage limits, parking charges, fines, connections to suburban trains and buses, contacts, Phase II, vigilance, officials, business and news.",
  props:{query:STR(HOSTED?"4 to 8 English search words for what the citizen means, not just what they typed. Fix spelling, and add the words an official rules page would use. Example: for 'can my cat come' write 'pets animals live animals birds'":"what to look for, as an English search phrase")},required:["query"],
  async run(x,ctx){
    const q=String(x.query||ctx.text||"").trim(),w=waiting(L("Searching CMRL pages…","CMRL பக்கங்களில் தேடுகிறேன்…"));let top;try{top=await searchLibrary(q,ctx.offline,ctx.signal)}finally{w.remove()}
    return{needsReply:true,query:q,sources:top,result:{passages:top.map(d=>({title:d.t,text:d.x})),note:(x.note||"")+"Answer only from these passages. If they do not answer the question, say you could not find it and give the helpline 1860-425-1515."}};
  }});
