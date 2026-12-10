/* Stations: S(name, Tamil, code, lat, lng, aliases, feedKey)
   code     = station code on CMRL's station page, also "stationCode" in the parking feed
   lat/lng  = from CMRL's route map KML files (phase1-extn and c4-phase-2). Wimco Nagar Depot is not in them; taken from the map on its station page
   feedKey  = text to look for in the feed's stationName when the code does not match
   Tamil    = ta.chennaimetrorail.org; Yellow Line names from the bilingual Fare Table PDF */
const S=(en,ta,code,lat,lng,al,pk)=>({en,ta,code,lat,lng,al:al||[],pk:(pk||en).toLowerCase()});
const BLUE=[
  S("Wimco Nagar Depot","விம்கோ நகர் பணிமனை","SWD",13.1820,80.3048,["wimco depot"],"depot"),
  S("Wimco Nagar","விம்கோ நகர்","SWN",13.17927,80.30737,["wimco"],"wimco nagar metro"),
  S("Thiruvotriyur","திருவொற்றியூர்","STV",13.17181,80.30531,["thiruvottiyur","tiruvottiyur","thiruvottriyur","tiruvottriyur"],"thiruvotriyur metro"),
  S("Thiruvotriyur Theradi","திருவொற்றியூர் தேரடி","STT",13.15989,80.30242,["theradi","thiruvottriyur theradi","thiruvottiyur theradi"],"theradi"),
  S("Kaladipet","காலடிப்பேட்டை","SKP",13.15087,80.29952,["kaladipettai"]),
  S("Tollgate","சுங்கச்சாவடி","STG",13.14326,80.29641,["toll gate"]),
  S("New Washermenpet","புது வண்ணாரப்பேட்டை","SNW",13.13428,80.29296,["new washermanpet"]),
  S("Tondiarpet","தண்டையார்பேட்டை","STR",13.12415,80.28858,["tondiarpettai","thandaiyarpet"]),
  S("Sir Theagaraya College","சர் தியாகராயா கல்லூரி","STC",13.1163,80.28496,["theagaraya college","thiyagaraya college","thiagaraya college","sir thiyagaraya college"],"thiagaraya"),
  S("Washermanpet","வண்ணாரப்பேட்டை","SWA",13.1076,80.28095,["washermenpet","vannarapettai"]),
  S("Mannadi","மண்ணடி","SMA",13.09542,80.28616),
  S("High Court","உயர் நீதிமன்றம்","SHC",13.08736,80.28509,["highcourt"]),
  S("Chennai Central","சென்ட்ரல்","SCC",13.08151,80.27275,["mgr central","central station","central metro","puratchi thalaivar","central"],"central"),
  S("Government Estate","அரசினர் தோட்டம்","SGE",13.06954,80.27288,["govt estate","govt. estate"]),
  S("LIC","எல்.ஐ.சி","SLI",13.06466,80.26618),
  S("Thousand Lights","ஆயிரம் விளக்கு","STL",13.05841,80.25853,["thousand light","aayiram vilakku"]),
  S("AG-DMS","ஏ.ஜி-டி.எம்.எஸ்","SGM",13.04528,80.24816,["ag dms","ag – dms","dms"]),
  S("Teynampet","தேனாம்பேட்டை","STE",13.03735,80.24654,["thenampet","teynampettai"]),
  S("Nandanam","நந்தனம்","SCR",13.03164,80.24098),
  S("Saidapet","சைதாப்பேட்டை","SSA",13.02362,80.22829,["saidapettai"]),
  S("Little Mount","சின்னமலை","SLM",13.01446,80.22391,["chinnamalai"]),
  S("Guindy","கிண்டி","SGU",13.00934,80.21312,["gindi"]),
  S("Alandur","ஆலந்தூர்","SAL",13.00427,80.20153,["arignar anna alandur","alandhur"]),
  S("OTA – Nanganallur Road","நங்கநல்லூர் சாலை","SOT",12.99992,80.19407,["ota-nanganallur road","ota - nanganallur road","nanganallur road","nanganallur","ota"],"nanganallur"),
  S("Meenambakkam","மீனம்பாக்கம்","SME",12.98783,80.17657),
  S("Airport","விமான நிலையம்","SAP",12.9809,80.16412,["chennai international airport","chennai airport","air port","vimana nilayam"],"airport")];
const GREEN_ONLY=[
  S("Egmore","எழும்பூர்","SEG",13.07895,80.26091,["ezhumbur","egmor"]),
  S("Nehru Park","நேரு பூங்கா","SNP",13.07862,80.25006),
  S("Kilpauk","கீழ்ப்பாக்கம்","SKM",13.07761,80.24289,["kmc","kilpauk medical college"]),
  S("Pachaiyappa's College","பச்சையப்பன் கல்லூரி","SPC",13.0755,80.23259,["pachaiyappas college","pachaiyappas","pachaiyappa’s college","pachaiyappa"],"pachaiyappa"),
  S("Shenoy Nagar","செனாய் நகர்","SSN",13.07858,80.22507),
  S("Anna Nagar East","அண்ணா நகர் கிழக்கு","SAE",13.08463,80.21948),
  S("Anna Nagar Tower","அண்ணா நகர் டவர்","SAT",13.08503,80.20884,["anna nagar","அண்ணா நகர்","அண்ணா நகர் கோபுரம்"]),
  S("Thirumangalam","திருமங்கலம்","STI",13.08538,80.20162,["tirumangalam"]),
  S("Koyambedu","கோயம்பேடு","SKO",13.07356,80.19499,["koyembedu","koyambedu market"]),
  S("CMBT","சி.எம்.பி.டி","SCM",13.06854,80.20397,["jayalalithaa cmbt","koyambedu bus stand","mofussil bus"]),
  S("Arumbakkam","அரும்பாக்கம்","SAR",13.06203,80.21168),
  S("Vadapalani","வடபழனி","SVA",13.05079,80.21204,["vadapazhani","vadpalani","vadapalli"]),
  S("Ashok Nagar","அசோக் நகர்","SAN",13.03555,80.21109),
  S("Ekkattuthangal","ஈக்காட்டுத்தாங்கல்","SSI",13.0168,80.20534,["ekkatuthangal","ekkaduthangal","ஈக்காட்டுதாங்கல்"]),
  S("St. Thomas Mount","பரங்கிமலை","SMM",12.99506,80.19844,["st thomas mount","st.thomas mount","parangimalai","thomas mount"],"thomas")];
const YELLOW_ONLY=[
  S("Poonamallee Bypass","பூவிருந்தவல்லி புறவழிச்சாலை","POB",13.0481,80.08205,["poonamallee by-pass"]),
  S("Poonamallee Bus Stand","பூவிருந்தவல்லி பேருந்து நிலையம்","POO",13.05096,80.09472,["poonamallee","poonamalle","poonthamalli","பூந்தமல்லி","பூவிருந்தவல்லி"]),
  S("Poonamallee Government Hospital","பூவிருந்தவல்லி அரசு மருத்துவமனை","MUL",13.04976,80.10205,["poonamallee govt hospital","poonamallee govt. hospital","poonamallee hospital","mullaithottam"],"government hospital"),
  S("Karayanchavadi","கரையான்சாவடி","KAC",13.04677,80.11082),
  S("Kumananchavadi","குமணன்சாவடி","KUC",13.04487,80.11841),
  S("Kattupakkam","காட்டுப்பாக்கம்","KPM",13.04206,80.12523),
  S("Iyyapanthangal","அய்யப்பன்தாங்கல்","IYP",13.03825,80.13485,["iyappanthangal","ayyappanthangal"]),
  S("Thelliyaragaram","தெள்ளியாரகரம்","THL",13.03693,80.14164),
  S("Porur Bypass","போரூர் புறவழிச்சாலை","PBP",13.03627,80.15016,["porur by-pass"]),
  S("Porur Junction","போரூர் சந்திப்பு","PRJ",13.03605,80.1569,["porur","போரூர்"])];

const ST={};[...BLUE,...GREEN_ONLY,...YELLOW_ONLY].forEach(s=>ST[s.en]=s);
const LINES={
  blue:{n:"Blue Line",short:"Blue",ta:"நீல வழித்தடம்",c:"var(--blue)",list:BLUE.map(s=>s.en)},
  green:{n:"Green Line",short:"Green",ta:"பச்சை வழித்தடம்",c:"var(--green)",list:["Chennai Central",...GREEN_ONLY.slice(0,-1).map(s=>s.en),"Alandur","St. Thomas Mount"]},
  /* Runs Poonamallee Bypass to Vadapalani. Stations between Porur Junction and Vadapalani are not open. */
  yellow:{n:"Yellow Line",short:"Yellow",ta:"மஞ்சள் வழித்தடம்",c:"var(--yellow)",list:[...YELLOW_ONLY.map(s=>s.en),"Vadapalani"]}
};
const CENTRAL_AIRPORT=[...LINES.green.list.slice(0,-1),"OTA – Nanganallur Road","Meenambakkam","Airport"]; // direct inter-corridor trains

/* [route, from, via, to] from the Metro Connect (Feeder Service) page */
const FEEDER=[["S51","Koyambedu","Nerkundram, Mogappair West","Nolambur Sakthi Nagar"],["S60","CMBT","Koyambedu, Nerkundram","Maduravoyal Erikarai"],["S70K","Thirumangalam","Anna Nagar West depot, Padi","Korattur"],["S82","Alandur","OTA–Nanganallur Road, Thillai Ganga Nagar","Madipakkam Bus Stand"],["S83","Alandur","Adambakkam PS, Velachery MRTS","Gurunanak College, Velachery"],["S84","Alandur","DLF, Saravana Stores","Porur Junction"],["S69","Airport","Pammal, Anakaputhur","Kundrathur B.S."],["S56","Wimco Nagar","Jothi Nagar, Sathyamurthy Nagar","MFL, Manali"],["S97","Guindy","Guindy Racecourse, Phoenix Mall","Vijayanagar B.S., Velachery"],["S98","Little Mount","Saidapet Court, Anna University, Tidel Park","Taramani"],["S100","Airport","Pallavaram, Chrompet, MIT","Tambaram East (MCC)"]];
