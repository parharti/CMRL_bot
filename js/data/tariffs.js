/* Parking charges and penalties, copied by hand from two CMRL PDFs and checked against the originals on 10 Dec 2026.
   tools/build_library.py warns when either PDF changes: update the figures here, then its fingerprint in HAND_COPIED. */

/* Parking Tariff PDF. Rupees.
   slabs: [up to this many hours, 2-wheeler, 2-wheeler with card, car, car with card]. Infinity = longer than the slab before it
   night: the same four figures for "beyond service hours". bikeOnly = stations the PDF marks as two-wheeler only
   carCard: for cars this table names only the CMRL card; the others say CMRL/NCMC */
const TARIFF_URL="https://chennaimetrorail.org/wp-content/uploads/2026/10/Parking-Tariff.pdf";
const TARIFFS=[
  {from:"1 Feb 2025",carCard:"CMRL",slabs:[[6,20,10,30,20],[12,30,15,40,30],[Infinity,40,20,60,40]],night:[50,50,100,100],
    at:["Wimco Nagar Depot","Wimco Nagar","Tollgate","Tondiarpet","Sir Theagaraya College","Thousand Lights","AG-DMS","Teynampet","Saidapet","Little Mount","Nehru Park","Kilpauk","Pachaiyappa's College","Shenoy Nagar","Anna Nagar East","Anna Nagar Tower","Ekkattuthangal","Koyambedu","Arumbakkam","St. Thomas Mount"],
    bikeOnly:["AG-DMS","Anna Nagar Tower","Tondiarpet","Thousand Lights","Kilpauk","Ekkattuthangal"],eg:["Koyambedu","Saidapet"]},
  {from:"1 Feb 2025",slabs:[[6,25,10,40,20],[12,40,15,50,30],[Infinity,55,20,65,40]],night:[70,50,125,100],
    at:["Thiruvotriyur","Thiruvotriyur Theradi","Kaladipet","New Washermenpet","High Court","Washermanpet","Government Estate","LIC","Nandanam","Guindy","OTA – Nanganallur Road","Meenambakkam","Airport","Thirumangalam","Ashok Nagar","Alandur","Poonamallee Bypass","Poonamallee Government Hospital","Karayanchavadi","Kumananchavadi","Kattupakkam","Iyyapanthangal","Thelliyaragaram","Porur Junction"],
    bikeOnly:["Thiruvotriyur","Thiruvotriyur Theradi","Kaladipet","New Washermenpet","High Court","Meenambakkam","Karayanchavadi","Kumananchavadi","Iyyapanthangal","Porur Junction"],eg:["Guindy","Alandur"],
    lot:{Airport:["Parking Lot 2 (near Pallavaram)","பார்க்கிங் 2 (பல்லாவரம் அருகில்)"]}},
  {from:"1 Feb 2025",slabs:[[4,10,5,40,30],[8,20,10,80,60],[12,30,15,150,120],[Infinity,40,20,250,200]],night:[100,50,150,100],at:["Chennai Central"],bikeOnly:[]},
  {from:"1 Feb 2025",slabs:[[6,25,10,50,20],[12,40,15,75,30],[Infinity,55,20,90,40]],night:[70,50,125,100],at:["Mannadi"],bikeOnly:[]},
  /* the PDF prints the second slab as "0-6hrs" */
  {from:"1 May 2024",slabs:[[3,40,10],[6,80,15],[12,120,20],[Infinity,160,30]],night:[100,50],at:["Vadapalani"],bikeOnly:["Vadapalani"]},
  {from:"1 May 2024",slabs:[[3,50,20],[6,100,30],[12,150,50],[Infinity,200,100]],night:[125,50],at:["Airport"],bikeOnly:["Airport"],lot:{Airport:["Parking Lot 1","பார்க்கிங் 1"]}}
];
const VR_MALL={first:30,hours:2,next:20};                  // Thirumangalam, near VR Mall: two-wheelers
const COMMERCIAL={first:150,hours:6,next:20};              // tempo, lorry, bus, maxi cab

/* Offences and Contraventions PDF, CMRL's own English and Tamil. Amounts are the most that can be charged.
   s = section of the Metro Railways (O&M) Act, 2002. re = words in a question that point to this entry */
const OFFENCES_URL="https://chennaimetrorail.org/wp-content/uploads/2026/12/Offences-and-Contraventions-CMRL.pdf";
const OFFENCES=[
  {s:69,en:"Travelling without a valid ticket",ta:"சரியான பயணச்சீட்டு இல்லாமல் பயணம் செய்தல்",p:"Single fare + ₹50",pt:"ஒரு வழிப் பயணக் கட்டணம் + ₹50",common:1,re:/(without|no|not having|don'?t have|invalid).{0,12}ticket|ticketless|ticket illa|டிக்கெட் (இல்லா|இல்லை|எடுக்கா)|பயணச்சீட்டு இல்லா/i},
  {s:69,en:"Travelling beyond the distance paid for",ta:"அனுமதிக்கப்பட்ட பயணத் தூரத்தைத் தாண்டிப் பயணம் செய்தல்",p:"Fare difference + ₹50",pt:"கட்டண வித்தியாசம் + ₹50",common:1,re:/beyond|past my (stop|station)|missed my (stop|station)|wrong station/i},
  {s:59,en:"Drunkenness or creating nuisance",ta:"மது அருந்தியிருத்தல் அல்லது அநாகரீகமாக நடந்து கொள்ளுதல்",p:"Up to ₹2,500, and loss of fare or removal from the train",pt:"₹2,500 வரை அபராதம், பயணக் கட்டணம் பறிமுதல் அல்லது வெளியேற்றம்",common:1,re:/drunk|drink(ing)? alcohol|alcohol|nuisance|மது|குடித்து/i},
  {s:70,en:"Misusing the alarm bell or train communication",ta:"தகவல் தொடர்பு சாதனங்கள் அல்லது எச்சரிக்கை மணியைத் தவறாகப் பயன்படுத்துதல்",p:"Up to ₹10,000",pt:"₹10,000 வரை அபராதம்",common:1,re:/alarm|emergency button|எச்சரிக்கை மணி/i},
  {s:62,en:"Demonstrating, pasting posters, writing or drawing without permission, or refusing to leave",ta:"அனுமதியின்றி ஆர்ப்பாட்டம் நடத்துதல், சுவரொட்டி ஒட்டுதல், எழுதுதல், வரைதல் அல்லது வெளியேற மறுத்தல்",p:"Up to ₹10,000",pt:"₹10,000 வரை அபராதம்",common:1,re:/poster|graffiti|protest|demonstrat|(writ|draw)ing on|சுவரொட்டி|ஆர்ப்பாட்டம்/i},
  {s:64,en:"Walking on the metro track",ta:"அனுமதியின்றி மெட்ரோ ரயில் பாதையில் நடப்பது",p:"Prison up to 6 months or a fine up to ₹20,000",pt:"6 மாதங்கள் வரை சிறை அல்லது ₹20,000 வரை அபராதம் அல்லது இரண்டும்",common:1,re:/\btracks?\b|பாதையில் நட/i},
  {s:60,en:"Taking offensive material on the metro",ta:"பாதிப்பு உண்டாக்கும் பொருட்கள் எடுத்துச் செல்லுதல்",p:"Up to ₹2,500, and liability for any damage",pt:"₹2,500 வரை அபராதம், சேதத்திற்குப் பொறுப்பு",re:/offensive/i},
  {s:61,en:"Taking dangerous material on the metro",ta:"அபாயகரமான பொருட்களை எடுத்துச் செல்லுதல்",p:"Prison up to 4 years, a fine up to ₹5,000, and liability for any damage",pt:"4 ஆண்டுகள் வரை சிறை, ₹5,000 வரை அபராதம், சேதத்திற்குப் பொறுப்பு",re:/dangerous|explosive|petrol|gas cylinder|fire ?crackers?|பெட்ரோல்|வெடி|அபாயகரமான/i},
  {s:63,en:"Travelling on the roof of a train",ta:"இரயிலின் மேற்கூரையில் பயணம் செய்தல்",p:"Up to ₹5,000, and removal from the train",pt:"₹5,000 வரை அபராதம், வெளியேற்றம்",re:/\broof\b|மேற்கூரை/i},
  {s:64,en:"Unlawfully entering or staying on the metro",ta:"சட்டவிரோதமாக நுழைதல் அல்லது தங்கியிருத்தல்",p:"Up to ₹5,000",pt:"₹5,000 வரை அபராதம்",re:/trespass|unlawful|சட்டவிரோத/i},
  {s:67,en:"Obstructing the running of a train",ta:"மெட்ரோ இரயில் இயக்கத்திற்கு இடையூறு விளைவித்தல்",p:"Prison up to 4 years or a fine up to ₹5,000 or both, and removal",pt:"4 ஆண்டுகள் வரை சிறை அல்லது ₹5,000 வரை அபராதம் அல்லது இரண்டும்",re:/(obstruct|block|stop)\w* .{0,12}train/i},
  {s:68,en:"Obstructing a metro official on duty",ta:"அதிகாரியின் கடமைகளுக்கு இடையூறு விளைவிப்பது",p:"Prison up to 1 year or a fine up to ₹1,000 or both",pt:"1 ஆண்டு வரை சிறை அல்லது ₹1,000 வரை அபராதம் அல்லது இரண்டும்",re:/obstruct\w* .{0,16}(official|officer|staff)/i},
  {s:71,en:"Altering, defacing or forging a pass or ticket",ta:"பயணச்சீட்டை மாற்றுதல், சிதைத்தல் அல்லது போலி பயணச்சீட்டு தயாரித்தல்",p:"Up to ₹20,000",pt:"₹20,000 வரை அபராதம்",re:/(fake|forg\w+|counterfeit\w*|duplicate) .{0,8}(ticket|pass)|போலி/i},
  {s:72,en:"Defacing a public notice",ta:"பொது அறிவிப்பைச் சிதைத்தல்",p:"Up to ₹20,000",pt:"₹20,000 வரை அபராதம்",re:/(public )?notice/i},
  {s:73,en:"Selling articles without permission",ta:"அனுமதியின்றி பொருட்களை விற்பனை செய்தல்",p:"Up to ₹5,000",pt:"₹5,000 வரை அபராதம்",re:/(sell|sale|hawk|vend)(?!.*ticket)|விற்பனை/i},
  {s:75,en:"Selling tickets without authority",ta:"அங்கீகரிக்கப்படாத பயணச்சீட்டு விற்பனை",p:"Up to ₹25,000, and the tickets are taken",pt:"₹25,000 வரை அபராதம், பயணச்சீட்டுகள் பறிமுதல்",re:/(sell|sale).*ticket/i},
  {s:78,en:"Damaging or destroying metro property",ta:"மெட்ரோ இரயில் சொத்துக்களைச் சேதப்படுத்துதல் அல்லது அழித்தல்",p:"Prison up to 10 years",pt:"10 ஆண்டுகள் வரை சிறை",re:/damag|vandal|destroy|சேதப்படுத்த/i},
  {s:77,en:"Endangering people by a rash or negligent act",ta:"பொறுப்பற்ற அல்லது கவனக்குறைவான செயலால் ஆபத்தை விளைவித்தல்",p:"Prison up to 1 year or a fine or both",pt:"1 ஆண்டு வரை சிறை அல்லது அபராதம் அல்லது இரண்டும்",re:/negligen|\brash\b/i},
  {s:79,en:"Endangering people by a wilful act or omission",ta:"திட்டமிட்ட செயல் அல்லது அலட்சியத்தினால் பயணிகளின் பாதுகாப்பை ஆபத்துக்கு உள்ளாக்குவது",p:"Prison up to 7 years",pt:"7 ஆண்டுகள் வரை சிறை",re:/wilful|endanger/i},
  {s:76,en:"Maliciously hurting or trying to hurt passengers",ta:"பயணம் செய்யும் மக்களை உள்நோக்கத்துடன் காயப்படுத்துதல் அல்லது முயற்சித்தல்",p:"Prison up to 10 years",pt:"10 ஆண்டுகள் வரை சிறை",re:/hurt|attack/i},
  {s:74,en:"Maliciously wrecking a train or sabotage",ta:"உள்நோக்கத்துடன் இரயிலைச் சிதைத்தல் அல்லது நாசவேலை",p:"Life imprisonment or rigorous imprisonment up to 10 years. If meant to cause death: death penalty or life imprisonment",pt:"ஆயுள் தண்டனை அல்லது 10 ஆண்டுகள் வரை கடுங்காவல். மரணம் விளைவிக்கும் நோக்கம் எனில்: மரண தண்டனை அல்லது ஆயுள் தண்டனை",re:/sabotag|wreck|நாசவேலை/i}
];
/* Not allowed by the Do's and Don'ts page, but with no amount of their own in the penalties PDF */
const NO_AMOUNT=[
  {re:/smok|cigar|புகை/i,en:"smoking",ta:"புகைபிடித்தல்"},
  {re:/\b(eat|eating|food|snacks?)\b|சாப்பிட|உணவு/i,en:"eating",ta:"உண்ணுதல்"},
  {re:/\b(pets?|dogs?|cats?)\b|நாய்|பூனை|செல்லப்பிராணி/i,en:"bringing pets",ta:"செல்லப்பிராணி கொண்டு வருதல்"},
  {re:/litter|குப்பை/i,en:"littering",ta:"குப்பை போடுதல்"}
];
