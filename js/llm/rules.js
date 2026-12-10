/* Public demo: a question made only of station names and everyday trip, parking or timing words needs no AI, so it is answered at once.
   Anything else, and a bare station name that may answer an earlier question, returns null and goes to the AI. */
const NEAR_WORDS=/\b(nearest|closest|nearby|near|which)\b|அருகில்/gi;
const PLAIN_WORDS=/\b(where|located|details?|about|facilities|info|address|parking|park|free|spaces?|available|last|first|timings?|any|there's|of|for|in|on|me|tell|show)\b/gi;
function plainQuestion(raw){
  const m=ruleMatch(raw);if(!m?.tool)return null;
  const said=spell(raw),ends=[...findStations(said),...findAreas(said)],near=said.search(NEAR_WORDS)>-1,only=t=>onlyTrip(t);
  if(m.tool==="plan_trip")return only(said)&&(ends.length>1||ends[0]?.o||ends[0]?.d||st.pending?.to||st.pending?.from)?m:null;
  if(m.tool==="find_station")return m.args.place&&near&&only(said.replace(NEAR_WORDS," "))?m:null;
  if(m.tool==="station_info"||m.tool==="get_parking"&&m.args.station)return ends.length===1&&only(said.replace(PLAIN_WORDS," "))?m:null;
  if(m.tool==="get_train_timings")return!ends.length&&only(said.replace(PLAIN_WORDS," "))?m:null;
  return null;
}
/* Built-in rules, used when Qwen cannot be reached. Same tools, chosen by keywords.
   ruleMatch(text) -> {tool,args}, {chat:"hello"|"thanks"}, or null (then the library is searched by keyword) */
function ruleMatch(raw){
  raw=spell(raw);const ars=findAreas(raw),area=ars[0]?.k;
  const t=raw.toLowerCase().replace(/’/g,"'").trim(),sts=findStations(raw),k=sts[0]?.k,is=re=>re.test(t),prefer=is(/fastest|quickest/)?{route_preference:"fastest"}:is(/(don'?t|do not|without|avoid|no) (want to |wish to )?chang|fewe(r|st) changes|direct train/)?{route_preference:"fewest_changes"}:{},go=(tool,args={})=>({tool,args});
  if(isSafety(raw)||is(/wom[ae]n'?s? safety|பெண்கள் பாதுகாப்பு/))return go("women_safety");
  if(REF.test(raw)||is(/\b(track|status)\b/)&&is(/\b(my|complaint|reference|lost|enquiry)\b/)||is(/குறிப்பு எண்|புகார் நிலை/))return go("check_reference_status");
  if(is(/\blost\b|\bleft (my|our|a|the)\b|\b(forgot|missed) (my|our)\b|\bmissing\b|kaan(om|ala|um)|tholanj|marandhu|தொலை(ந்|த்)|காணவில்லை|காணோம்|விட்டுவிட்ட|மறந்து/))return go("report_lost_item",{where_and_when:k||""});
  if(is(/complain|\breport\b|feedback|\bsuggestion|(didn'?t|did not|won'?t|doesn'?t|not) (open|work)|deducted|took my money|\bproblem\b|write to us|grievance|appreciat|not working|\bdirty\b|\brude\b|புகார்|பணம் (பிடி|எடு|போ)/))return go("start_complaint",{what_happened:is(/^(i want to |make a |file a )?(complain|complaint|feedback|write to us|report)\.?$/)?"":raw});
  if(is(/\b(card|ncmc).*(balance|transaction|history)|\bbalance\b|அட்டை இருப்பு/))return go("not_connected_yet",{service:"card_balance"});
  if(is(/where is (the|my) train|live train|train location/))return go("not_connected_yet",{service:"live_trains"});
  if(is(/\bdelay|disrupt|service alert|platform change|\bstopped running/))return go("not_connected_yet",{service:"service_alerts"});
  if(k&&is(/phone|number|toilet|rest ?room|\batm\b|entrance|\bexit|facilit|address|details|\babout\b|where is|located|landmark|விவரம்|கழிப்பறை|எங்கே/))return go("station_info",{station:k});
  if(is(/\bhuman\b|helpline|talk to|customer care|\bcall\b|\be-?mail\b|மின்னஞ்சல்|phone number|contact number|உதவி எண்/))return go("call_helpline");
  if((k||area)&&is(/(nearest|closest|nearby|which) (metro|station)|near(est|by)?\b.*\b(metro|station)|(metro|station) (is )?near|pakkath?ula|அருகில்/)&&sts.length+ars.length<2)return go("find_station",{place:area||k});
  if(k&&sts.length<2&&is(/\bdirections?\b|google maps?/))return go("station_info",{station:k});
  if(is(/recharge|top.?up|ரீசார்ஜ்/)&&!is(/\bsvp\b|store value|\bpass\b/))return go("tickets_and_passes",{topic:"singara_chennai_card"});
  if(is(/(nearest|closest|nearby) (metro|station)|near (me|my (home|house|place))|from (my )?(home|house)\b|\bdirections?\b|google maps?|station locator|find a station|ve+t+[iu]?la? ?(irund?hu|r?u?ndhu|lerndhu)|(pakkath?ula|kitta).*(metro|station)|அருகில்|வீட்டிலிருந்து/)&&!k)return go("find_station");
  if(is(/\bpark(ing)?\b|பார்க்கிங்|வண்டி நிறுத்த/)){
    const back=is(/\b(there|here|anga|inga|angey)\b[\s?.!]*$|அங்கே|அங்கு|இங்கே|இங்கு/),cost=is(/charge|tariff|\bfees?\b|\bcosts?\b|\brates?\b|how much|price|evlo|evvalavu|கட்டணம்|எவ்வளவு/);return go(cost?"parking_charges":"get_parking",k||area?{station:k||area}:back&&st.lastStation?{station:st.lastStation}:{})}
  if(is(/over ?stay|stay (too )?long/))return go("rules",{topic:"overstay_penalty"});
  if(is(/\bfined?\b.*(for|if|without|amount|how much)|(what|how much|any).*\bfines?\b|\bfines\b|penalt|punish|(without|no|don'?t have) (a |any )?(valid )?ticket|ticketless|அபராதம்|தண்டனை/))return go("rules",{topic:"penalties"});
  if(is(/how (to|do i|can i|does).*\b(change|switch)\b.*\b(lines?|trains?)\b|where.*\b(change|switch)\b.*\blines?\b|interchange|வழித்தடம் மாற/)&&sts.length<2)return go("metro_guide",{topic:"change_lines"});
  if(is(/how (to|do i|can i|does).*\b(use|scan)\b.*\bqr\b|QR.*(எப்படி|பயன்படுத்த)/i))return go("metro_guide",{topic:"qr_ticket"});
  if(is(/how (to|do i|can i|does).*\b(use|tap|activate)\b.*\b(card|ncmc)\b|அட்டை.*பயன்படுத்த/))return go("metro_guide",{topic:"travel_card"});
  {const l=["blue","green","yellow"].find(c=>LINE_WORD[c].test(t));
   if(sts.length<2&&(l&&is(/stations|\bmap\b|\blist\b|^\S+ lines?[\s?.!]*$|நிலையங்கள்|வரைபடம்|பட்டியல்/)||is(/(metro|route|network|line) map|all (the )?(lines|stations)|வரைபடம்/)))return go("line_stations",{line:l||"all"})}
  if(is(/crowd|\brush\b|\bbusy\b|nerisal|kootta|நெரிசல்|கூட்டம்|passenger flow/))return go("get_crowd");
  if(is(/\brti\b|right to information|தகவல் உரிமை/))return go("rti_jobs_tenders",{topic:"rti"});
  if(is(/\bjobs?\b|career|vacanc|recruit|வேலை/))return go("rti_jobs_tenders",{topic:"jobs"});
  if(is(/\btenders?\b|\bnit\b|டெண்டர்/))return go("rti_jobs_tenders",{topic:"tenders"});
  if(is(/refund|ticket rule|cancel.*ticket|பணம் திரும்ப/))return go("tickets_and_passes",{topic:"ticket_rules_and_refund"});
  if(is(/\bgroup\b|\bfamily\b|\bstudents\b|குழு|குடும்ப/))return go("tickets_and_passes",{topic:"group_or_family_ticket"});
  if(is(/singara|ncmc|\b(travel |metro |smart )?card\b|சிங்கார|அட்டை/))return go("tickets_and_passes",{topic:"singara_chennai_card"});
  if(is(/\bsvp\b|store value|\bpass(es)?\b|discount|தள்ளுபடி|பாஸ்/))return go("tickets_and_passes",{topic:"store_value_pass"});
  if(is(/\bbook(ing)?\b|\bbuy\b|whatsapp|paytm|phone ?pe|phone pay|\bg ?pay\b|google pay|rapido|\btickets?\b|டிக்கெட்/)&&sts.length<2)return go("tickets_and_passes",{topic:"how_to_book"});
  if(is(/wheel ?chair|\blifts?\b|accessib|disab|differently abled|elderly|\bblind\b|escalator|சக்கர|லிஃப்ட்|அணுகல்|மாற்றுத்திறன/))return go("accessibility_help");
  if(is(/feeder|\bbus(es)?\b|last mile|பஸ்|பேருந்து/)){const s=sts.at(-1)?.k;return go("feeder_bus",s?{station:s}:{})}
  if(is(/(last|first|next) train|timings?\b|time ?table|frequency|how often|(closing|opening) time|kadaisi|eppo.*train|கடைசி ரயில்|முதல் ரயில்|மணிக்கு|நேரம்/))return go("get_train_timings");
  if(ars.length&&sts.length+ars.length>1){const all=[...sts,...ars].sort((a,b)=>a.i-b.i),o=all.find(f=>f.o)||all.find(f=>!f.d)||all[0],d=all.find(f=>f.k!==o.k);return go("plan_trip",{from_station:o.k,to_station:d.k})}
  if(area)return onlyTrip(raw)?is(/^\S+( nagar)?[\s?.!]*$/)?go("find_station",{place:area}):go("plan_trip",ars[0].o?{from_station:area}:{to_station:area}):null;
  if(sts.length>1){const o=sts.find(f=>f.o)||sts.find(f=>!f.d)||sts[0],d=sts.find(f=>f.k!==o.k)||sts[1];return go("plan_trip",{from_station:o.k,to_station:d.k,...prefer})}
  if(prefer.route_preference&&st.lastRoute&&!k)return go("plan_trip",{from_station:st.lastRoute.from,to_station:st.lastRoute.to,...prefer});
  if(k){
    /* "to Phoenix Mall from Egmore": the other end is a place the rules don't know, so search */
    if(is(/\bfrom\b/)&&is(/\b(to|reach)\b/)&&!onlyTrip(raw))return null;
    if(st.pending?.to&&!sts[0].d)return go("plan_trip",{from_station:k,to_station:st.pending.to});
    if(st.pending?.from&&!sts[0].o)return go("plan_trip",{from_station:st.pending.from,to_station:k});
    /* one station and no sign of a trip ("does Guindy connect to the suburban train?"): search instead */
    if(t.split(/\s+/).length>4&&!is(/\b(go|going|get|reach|travel|route|trip|way|come|fare|take me|from|i'm at|i am at)\b|\bpo(ga|ganum|radhu|ren|lam)|irund?hu|lerndhu|போக|போவ|செல்ல (வேண்டும்|எப்படி)|எப்படி|கட்டணம்/))return null;
    return go("plan_trip",sts[0].o?{from_station:k}:{to_station:k});
  }
  if(is(/(items|things|what).*(not allowed|can'?t|cannot|banned|prohibited)|அனுமதியில்லா/))return go("rules",{topic:"items_not_allowed"});
  if(is(/do'?s and don|^rules$|விதிகள்/))return go("rules",{topic:"dos_and_donts"});
  if(is(/first time|how to use the metro|metro guide|வழிகாட்டி/))return go("metro_guide",{topic:"first_time"});
  if(is(/\bfares?\b|ticket price|கட்டணம்/))return st.lastRoute&&!is(/calculat/)?go("plan_trip",{from_station:st.lastRoute.from,to_station:st.lastRoute.to}):go("fare_calculator");
  if(is(/\bplan\b|journey|\broute\b|how (to|do i|can i) (go|get|reach)|\btrip\b|eppadi po|பயணம்|எப்படி (போ|செல்)/))return go("trip_form");
  if(is(/^(hi|hello|hey|vanakkam)\b|வணக்கம்/))return{chat:"hello"};
  if(is(/\bthank|nandri|நன்றி/))return{chat:"thanks"};
  return null;
}
