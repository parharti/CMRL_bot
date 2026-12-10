/* Messages that match go straight to the safety card. Nothing is sent to Qwen and nothing waits. */
const SAFETY=/harass|molest|stalk|grop(e|ing)|eve.?teas|unsafe|\bfollow(ing|s|ed)?\s+(me|us|her)\b|being followed|some(one|body)('s| is)? following|touch(ing|ed|es)\s+(me|her)\b|misbehav|\bscared\b|in danger|help me now|(attack|threaten)(ing|ed)?\s+(me|her|us)|thollai|pin ?thodar|follow pan(raan|raanga|ranga|nran|ran)|தொல்லை|பின்தொடர|பின் தொடர|சீண்ட|பயமாக|பயமா |ஆபத்து/i;
const isSafety=t=>SAFETY.test(t);
defineTool({name:"women_safety",description:"Immediate safety help: harassment, being followed, feeling unsafe or in danger. Call at once.",
  run(){
    logPage("Facilities for Women Passengers",LINK.women);
    const b=bot(`<div class="alert" role="alert"><h4>${L("If you feel unsafe right now","இப்போது பாதுகாப்பற்றதாக உணர்ந்தால்")}</h4>
      <ol>${L(`<li>Call the Women's Helpline, <b>${WOMEN_HELPLINE}</b>.</li><li>Inside the train, press the <b>emergency talk-back button</b> by the doors to speak to the driver.</li><li>At the next station, go to the <b>security staff</b> or the <b>Pink Squad</b>, CMRL's women security team.</li>`,`<li><b>${WOMEN_HELPLINE}</b> அழைக்கவும்.</li><li>ரயிலில் கதவு அருகே உள்ள <b>அவசர பொத்தானை</b> அழுத்தி ஓட்டுநரிடம் பேசவும்.</li><li>அடுத்த நிலையத்தில் <b>பாதுகாப்பு ஊழியர்</b> அல்லது <b>பிங்க் ஸ்குவாட்</b> குழுவிடம் செல்லவும்.</li>`)}</ol>
      <div class="btnrow">${call(WOMEN_HELPLINE,L("Call 155370","155370 அழை"),"danger")}<button class="btn" data-go="0">${L("Report what happened","புகார் செய்")}</button></div></div>
      <p class="note sp">${L("Trains have a women-only coach, and CCTV and security staff cover the stations.","ரயில்களில் பெண்கள் பெட்டி உண்டு. நிலையங்களில் CCTV, பாதுகாப்பு ஊழியர் உண்டு.")}</p>
      ${src("doc",L("Facilities for Women Passengers page","பெண்கள் வசதிகள் பக்கம்"),LINK.women)}`);
    const r=chip(T("Report a safety issue"),"start_complaint",{about:"Safety"});wire(b,[r]);sugg([r,chips.help()]);return{memo:"Showed women's safety help and 155370"};
  }});
