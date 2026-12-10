/* Language. Card prose is written in pairs, L(english, tamil). Short labels and chips come from the TA dictionary through T(). */
let lang="en",langChosen=false;
const L=(en,ta)=>lang==="ta"&&ta?ta:en;
const T=en=>lang==="ta"&&TA[en]||en;
const nm=k=>lang==="ta"?ST[k].ta:k;
const isTamil=t=>/[஀-௿]/.test(t);
const TA={
  "Plan a trip":"பயணம் திட்டமிடு","Parking now":"பார்க்கிங் நிலை","Train timings":"ரயில் நேரம்","Tickets & passes":"டிக்கெட் & பாஸ்","Write to Us":"புகார் / கருத்து",
  "Lost & Found":"தொலைந்த பொருள்","Women's safety":"பெண்கள் பாதுகாப்பு","Accessibility":"அணுகல் வசதி","How crowded":"நெரிசல் நிலை","Feeder buses":"இணைப்பு பஸ்",
  "Rules & fines":"விதிகள் & அபராதம்","Tenders":"டெண்டர்கள்","Careers":"வேலை வாய்ப்பு","RTI":"RTI தகவல் உரிமை","Call the helpline":"உதவி எண்","Fare calculator":"கட்டணம் கணக்கிடு",
  "Find a station":"நிலையம் தேடு","Metro guide":"மெட்ரோ வழிகாட்டி","Singara Chennai Card":"சிங்கார சென்னை அட்டை","Track a reference":"குறிப்பு எண் நிலை","Ticket rules & refund":"டிக்கெட் விதிகள் & பணம் திரும்ப",
  "Card balance":"அட்டை இருப்பு","Service alerts":"சேவை அறிவிப்பு","Live trains":"நேரடி ரயில் நிலை","Once CMRL connects":"CMRL இணைந்த பிறகு","More services":"மேலும் சேவைகள்",
  "Parking charges":"பார்க்கிங் கட்டணம்","Lines & map":"வழித்தடங்கள் & வரைபடம்","Fines and penalties":"அபராதம் & தண்டனை","Using a travel card":"பயண அட்டை பயன்பாடு","Using a QR ticket":"QR டிக்கெட் பயன்பாடு","Changing lines":"வழித்தடம் மாறுதல்","First time on the metro":"முதல் மெட்ரோ பயணம்",
  "Last train":"கடைசி ரயில்","Is it crowded now?":"இப்போது நெரிசலா?","Lift access":"லிஃப்ட் வசதி","Group discount":"குழு தள்ளுபடி","Overstay penalty":"கூடுதல் நேர அபராதம்","Items not allowed":"அனுமதியில்லாதவை",
  "Do's and Don'ts":"செய்ய வேண்டியவை / கூடாதவை","Report a safety issue":"பாதுகாப்பு புகார்","Book a ticket":"டிக்கெட் எடுக்க","Store Value Pass":"SVP பாஸ்","How to apply":"விண்ணப்பிக்கும் முறை",
  "Car":"கார்","2-wheeler":"இருசக்கர","free":"காலி","Full":"நிரம்பியது","to":"→","min":"நிமிடம்","km":"கி.மீ","stop":"நிறுத்தம்","stops":"நிறுத்தங்கள்","Name":"பெயர்","Mobile":"கைபேசி எண்","Email":"மின்னஞ்சல்","Address":"முகவரி","Date":"தேதி",
  "filled in":"நிரப்பப்பட்டது","From":"எங்கிருந்து","To":"எங்கு","Yes":"ஆம்","No":"இல்லை","view page":"பக்கம்","Choose a station":"நிலையத்தைத் தேர்ந்தெடுக்கவும்",
  "General Enquiry":"பொது விசாரணை","Suggestion":"ஆலோசனை","Complaint":"புகார்","Appreciation":"பாராட்டு","Ticket/Card":"டிக்கெட்/அட்டை","Station":"நிலையம்","Train":"ரயில்","General":"பொது","Safety":"பாதுகாப்பு",
  "First Aid Box":"முதலுதவி பெட்டி","CCTV surveillance":"CCTV கண்காணிப்பு","Rest Room":"கழிப்பறை","Drinking Water":"குடிநீர்","Lift / Escalator":"லிஃப்ட் / நகரும் படி","Wheel Chair":"சக்கர நாற்காலி","Customer Care Office":"வாடிக்கையாளர் மையம்",
  "Differently Abled Parking":"மாற்றுத்திறனாளி பார்க்கிங்","EV Charging Points":"மின் வாகன சார்ஜிங்","Shops":"கடைகள்","Food / Restaurant":"உணவகம்","ATM":"ATM","Feeding Room":"பாலூட்டும் அறை","Luggage Ramp":"சாமான் சாய்தளம்"
};
