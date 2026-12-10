const buyButtons=()=>`<div class="btnrow">${linkBtn(LINK.book,L("CMRL online ticket","ஆன்லைன் டிக்கெட்"),"solid")}${linkBtn(LINK.wa,"WhatsApp 83000 86000")}${linkBtn(LINK.paytm,"Paytm")}${linkBtn(LINK.phonepe,"PhonePe")}${linkBtn(LINK.rapido,"Rapido")}${LINK.gpay?linkBtn(LINK.gpay,"Google Pay"):""}${linkBtn(LINK.app,L("CMRL app","CMRL செயலி"))}</div>`;
const TICKETS={
  store_value_pass(){
    logPage("Store Value Pass (SVP) online QR",LINK.svp);
    bot(`${say("If you travel often, the <b>Store Value Pass</b> in the CMRL app saves you <b>20%</b> on every journey.","அடிக்கடி பயணம் செய்தால் CMRL செயலியில் <b>SVP</b> சிறந்தது. ஒவ்வொரு பயணத்திலும் <b>20% தள்ளுபடி</b>.")}
      <div class="pnl">${rows([[L("Deposit","வைப்பு"),"₹40, "+L("non-refundable","திரும்பப் பெற முடியாது")],[L("Top-up","ரீசார்ஜ்"),"₹50 – ₹3,000"],[L("Valid for","செல்லுபடி"),L("5 years from purchase or last recharge","வாங்கிய / கடைசி ரீசார்ஜிலிருந்து 5 ஆண்டுகள்")],[L("Also pays for","இதற்கும்"),L("CMRL parking","CMRL பார்க்கிங்")]])}</div>
      <p class="note sp">${L("One-off ticket? Buy a QR here:","ஒருமுறை டிக்கெட்:")}</p>${buyButtons()}${src("doc",L("SVP online QR page","SVP பக்கம்"),LINK.svp)}`);
    sugg([chips.ticket("Group discount","group_or_family_ticket"),chips.ticket("Singara Chennai Card","singara_chennai_card"),chips.ticket("Ticket rules & refund","ticket_rules_and_refund")]);
  },
  group_or_family_ticket(){
    logPage("Group Ticket / Family Ticket",LINK.group);
    bot(`${say("Groups of <b>20 or more</b> get <b>20% off</b> with a group QR ticket from the CMRL app, and children under 90 cm travel free.","20 அல்லது அதற்கு மேற்பட்டோருக்கு <b>20% தள்ளுபடி</b>. 90 செ.மீ-க்கு கீழ் குழந்தைகள் இலவசம்.")}
      <div class="pnl">${rows([[L("Group ticket","குழு டிக்கெட்"),L("20+ people, 20% off, book in the CMRL app","20+ பேர், 20% தள்ளுபடி, CMRL செயலியில்")],[L("Family ticket","குடும்ப டிக்கெட்"),L("2–5 people on one QR, no discount","2–5 பேர், ஒரே QR, தள்ளுபடி இல்லை")]])}</div>${src("doc",L("Group Ticket / Family Ticket page","குழு டிக்கெட் பக்கம்"),LINK.group)}`);
    sugg([chip(T("Fare calculator"),"fare_calculator"),chips.trip(),chips.crowd()]);
  },
  singara_chennai_card(){
    logPage("Singara Chennai Card",LINK.scc);
    bot(`${say("The <b>Singara Chennai Card</b> is the SBI–CMRL tap-and-go card (NCMC). You get <b>20% off</b> metro fares and can also use it in shops and online.","<b>சிங்கார சென்னை அட்டை</b> SBI–CMRL தட்டி-செல் அட்டை (NCMC). மெட்ரோவில் <b>20% தள்ளுபடி</b>; கடைகளிலும் பயன்படுத்தலாம்.")}
      <div class="pnl"><h4>${L("Recharge","ரீசார்ஜ்")}</h4>${rows([[L("At stations: cash, card or any UPI app","நிலையங்களில்: பணம், அட்டை அல்லது UPI செயலி")],[L("Online on SBI's portal","SBI இணையதளத்தில்")],[L("In the PhonePe, BHIM UPI or SBI Unipay app","PhonePe, BHIM UPI அல்லது SBI Unipay செயலியில்")],[L("At specified SBI branches","குறிப்பிட்ட SBI கிளைகளில்")]])}</div>
      <div class="pnl"><h4>${L("Charges","கட்டணம்")}</h4>${rows([[L("New card","புதிய அட்டை"),L("No fee","கட்டணம் இல்லை")],[L("Top-up","ரீசார்ஜ்"),L("No SBI fee, ₹10 minimum","SBI கட்டணம் இல்லை, குறைந்தது ₹10")],[L("Replacement","மாற்று அட்டை"),"₹100"],[L("Lost card, SBI","தொலைந்தால், SBI"),"1800-1234 / 1800-2100"]])}</div>
      <div class="btnrow">${linkBtn(LINK.sbi,L("Recharge on SBI","SBI-இல் ரீசார்ஜ்"),"solid")}${linkBtn(LINK.scc,L("Forms and user manual","படிவங்கள், கையேடு"))}</div>
      ${src("doc",L("SBI's card page (updated 8 January 2026) and CMRL's card page. Charges can change.","SBI அட்டை பக்கம் (8 ஜனவரி 2026), CMRL அட்டை பக்கம். கட்டணம் மாறலாம்."),LINK.sbiCard)}`);
    sugg([chip(T("Card balance"),"not_connected_yet",{service:"card_balance"}),chips.ticket("Store Value Pass","store_value_pass"),chips.wtu()]);
  },
  how_to_book(){
    const r=st.lastRoute;logPage("Ticket booking",LINK.book);
    bot(`${r?say(`Choose where to buy your ticket for <b>${nm(r.from)} to ${nm(r.to)}</b>. Once CMRL connects its ticketing system, the stations will be filled in for you.`,`<b>${nm(r.from)} – ${nm(r.to)}</b> டிக்கெட் வாங்கும் இடத்தைத் தேர்ந்தெடுக்கவும்.`):say("Choose where you'd like to buy your ticket. Station counters sell them too.","டிக்கெட் வாங்கும் இடத்தைத் தேர்ந்தெடுக்கவும். நிலைய கவுண்டரிலும் வாங்கலாம்.")}
      ${buyButtons()}<p class="note sp">${L("In Rapido, look for Metro Ticket inside the app.","Rapido செயலியில் Metro Ticket-ஐத் தேர்ந்தெடுக்கவும்.")}${LINK.gpay?"":" "+L("I don't have a Google Pay booking link yet.","Google Pay பதிவு இணைப்பு இன்னும் இல்லை.")}</p>${src("doc",L("Opens CMRL's and its partners' own booking pages","CMRL மற்றும் கூட்டாளர்களின் பதிவு பக்கங்கள்"),LINK.book)}`);
    sugg([chips.ticket("Store Value Pass","store_value_pass"),chips.ticket("Group discount","group_or_family_ticket"),chip(T("Fare calculator"),"fare_calculator")]);
  },
  ticket_rules_and_refund(){
    logPage("SVP, Overstay Penalty, Offences pages",LINK.svp);
    const b=bot(`${say("Here is what CMRL publishes about ticket rules and refunds. It has no page on refunds for single QR tickets, so ask the helpline about those.","டிக்கெட் விதிகள், பணம் திரும்பப் பெறுதல் பற்றி CMRL வெளியிட்டவை. ஒற்றை QR டிக்கெட்டுக்கு உதவி எண்ணைக் கேளுங்கள்.")}
      <div class="pnl"><h4>${L("Refunds","பணம் திரும்ப")}</h4>${rows([[L("Store Value Pass","SVP பாஸ்"),L("Can't be cancelled; balance isn't refunded","ரத்து செய்ய முடியாது; இருப்பு திரும்பாது")],[L("Singara Chennai Card","சிங்கார சென்னை அட்டை"),L("SBI refunds the balance within 7 working days of surrender","ஒப்படைத்தால் 7 வேலை நாட்களில் SBI திருப்பித் தரும்")]])}</div>
      <div class="pnl"><h4>${L("Rules","விதிகள்")}</h4>${rows([[L("No valid ticket","டிக்கெட் இல்லை"),L("Single fare + ₹50","பயணக் கட்டணம் + ₹50")],[L("Past your station","கூடுதல் தூரம்"),L("Fare difference + ₹50","கட்டண வித்தியாசம் + ₹50")],[L("Children under 90 cm","90 செ.மீ-க்கு கீழ் குழந்தைகள்"),L("Free","இலவசம்")]])}</div>
      <div class="btnrow">${call(HELPLINE)}<button class="btn" data-go="0">${T("Overstay penalty")}</button></div>${src("doc",L("SVP page, card user manual, Offences and Contraventions","SVP பக்கம், அட்டை கையேடு, குற்றங்கள் பட்டியல்"),LINK.offences)}`);
    wire(b,[chips.rule("Overstay penalty","overstay_penalty")]);
    sugg([chips.wtu(),chips.rule("Overstay penalty","overstay_penalty"),chips.help()]);
  }
};
defineTool({name:"tickets_and_passes",description:"Ticket and pass information cards: passes, group discounts, the Singara Chennai (NCMC) card with benefits and where to recharge it (SBI portal, UPI apps, stations), where to book (CMRL, WhatsApp, Paytm, PhonePe, Rapido, Google Pay), ticket rules and refunds.",
  props:{topic:ENUM(Object.keys(TICKETS))},required:["topic"],
  run(x){const t=Object.hasOwn(TICKETS,x.topic)?x.topic:"how_to_book";TICKETS[t]();return{memo:`Showed ticket information: ${t}`}}});
