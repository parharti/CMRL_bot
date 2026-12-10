/* Every call to a CMRL system goes through this file.
   LIVE      = real public feed, with a saved copy if it cannot be reached
   SIMULATED = stands in for an API CMRL has not given us yet. To go live, replace the body
               of that one function and return the same shape; no card or form changes. */
const API={
  parking:"https://commuters-dataapi.chennaimetrorail.org/api/ParkingArea/getParkingAreaAvailability",
  flow:"https://commuters-dataapi.chennaimetrorail.org/api/PassengerFlow/hourlybaseddata/0",
  planner:"https://apiprod.chennaimetrorail.org/v4/api/TravelPlannerWithRoute/TravelPlanner"
};
const snapWhen=()=>{const[,y,m,d,h,mi]=SNAP_TIME.match(/(\d+)-(\d+)-(\d+)T(\d+):(\d+)/).map(Number);const t=new Date(y,m-1,d,h,mi);return `${hhmm(t)}, ${d} ${t.toLocaleDateString("en-IN",{month:"short"})}`};

async function liveGet(url,snap,label,valid){
  const t0=performance.now(),c=new AbortController(),to=setTimeout(()=>c.abort(),CFG.feedTimeoutMs);
  try{const r=await fetch(url,{signal:c.signal});if(!r.ok)throw new Error("HTTP "+r.status);
    const j=await r.json();if(!valid(j))throw new Error("unexpected data");
    log("live",label+" · live",`GET ${url}  ${r.status} · ${Math.round(performance.now()-t0)} ms`,"Real call to CMRL's public feed");return{data:j,live:true}}
  catch(e){log("cache",label+" · saved copy",`GET ${url}  ${e.name==="AbortError"?"timed out":e.message}`,`Live feed not reachable. Showing the copy saved at ${snapWhen()}`);return{data:snap,live:false}}
  finally{clearTimeout(to)}
}
async function simulate(kind,title,code,why){const ms=200+Math.floor(Math.random()*250);log(kind,title+" · SIMULATED",code,why);await new Promise(r=>setTimeout(r,ms))}

const CMRL={
  /* ---- LIVE ---- */
  /* -> {live, rows:[{name,code,area,bikeCap,bike,carCap,car,hBike,hCar,hBikeCap,hCarCap}]} */
  async parking(){
    const r=await liveGet(API.parking,PARK_SNAP,"Parking availability",j=>Array.isArray(j)&&j.length>0&&"stationName"in j[0]);
    const n=v=>Math.max(0,Number(v)||0);
    return{live:r.live,rows:r.data.map(x=>({name:String(x.stationName).trim(),code:x.stationCode,area:x.parkingAreaName,bikeCap:n(x.twoWheelerCapacity),bike:n(x.twoWheelerAvailable),
      carCap:n(x.threeNFourWheelerCapacity),car:n(x.threeNFourWheelerAvailable),hBikeCap:n(x.hTwoWheelerCapacity),hBike:n(x.hTwoWheelerAvailable),hCarCap:n(x.hFourWheelerCapacity),hCar:n(x.hFourWheelerAvailable)}))};
  },
  /* -> {live, hours:[{h,v}]}. The feed leaves out hours with no riders, so read the hour from "categories", never from the position */
  async crowd(){
    const r=await liveGet(API.flow,FLOW_SNAP,"Passenger flow",j=>j?.series?.[0]?.data?.length>0&&j.categories?.length===j.series[0].data.length);
    const got=new Map(r.data.categories.map((c,i)=>[Number(String(c).slice(11,13)),Number(r.data.series[0].data[i])||0]));
    const max=Math.max(...got.keys());return{live:r.live,hours:Array.from({length:max+1},(_,h)=>({h,v:got.get(h)||0}))};
  },

  /* ---- SIMULATED ---- */
  /* Real one: POST API.planner, once CMRL issues us our own credentials (never the SecretKey in their website's JavaScript).
     -> {from,to,legs:[{l,a,b,stations,stops}],stops,km,mins,fare,cardFare,next:[Date],other:[legs],simulated}
     opt: {prefer:"fastest"|"fewest_changes", id:one exact route} */
  async travelPlanner(from,to,opt){
    await simulate("sim","CMRL travel planner",`Would be: POST ${API.planner} {from:"${from}", to:"${to}"}`,"Route from our own engine, fare from CMRL's Fare Table, next trains worked out from the timetable. Needs CMRL to give us access");
    return this.tripOffline(from,to,opt);
  },
  tripOffline(from,to,opt){
    const{legs,other}=plan(from,to,opt),stops=legs.reduce((s,x)=>s+x.stops,0),km=legs.reduce((s,x)=>s+legKm(x),0);
    const f=fareBetween(from,to,stops),running=legs.every(s=>legFreq(s));
    return{from,to,legs,other,stops,km,mins:Math.round(routeMins(legs)),fare:f.fare,fareExact:f.exact,cardFare:cardFare(f.fare),next:running?nextTrains(legs[0]):[],running,simulated:true};
  },
  /* Real one: CMRL Customer Care form backend. payload has the citizen's details; the simulation keeps none of them. -> {ref} */
  async submitWriteToUs(payload){
    await simulate("act","Write to Us · submit",`Would be: POST customer care {category:"${payload.category}", relatedTo:"${payload.relatedTo}", name, mobile, email: not logged}`,"Nothing was sent to CMRL. Their form backend would return a reference");
    return{ref:saveRef("WTU",10000+rand(90000),{type:"wtu",about:payload.relatedTo})};
  },
  async submitLostFound(payload){
    await simulate("act","Lost & Found · submit",`Would be: POST lost and found {place:"${payload.place}", date:"${payload.date}", contact details: not logged}`,"Nothing was sent to CMRL. Their Lost & Found system would return a reference");
    return{ref:saveRef("LF",1000+rand(9000),{type:"lost",about:payload.place})};
  },
  /* -> {ref,type,at,about} or null */
  async status(ref){
    await simulate("act","Status lookup",`Would be: GET status/${ref}`,"Reads the demo reference saved in this browser. CMRL would need to add a status API");
    return savedRefs().find(r=>r.ref===ref)||null;
  }
};
/* Demo references: number, kind, time and topic only. No personal details are stored. */
const rand=n=>Math.floor(Math.random()*n);
const savedRefs=()=>store.get("mn_refs",[]);
let sessionRefs=[];
function saveRef(p,n,extra){const ref=`${p}-${n}`,r={ref,at:Date.now(),...extra};sessionRefs.push(r);store.set("mn_refs",[...savedRefs(),r].slice(-20));return ref}

/* Crowd level from the last full hour. The current hour is still filling up, so it would always look quiet.
   Compared with a normal weekday peak: the busiest hour was 44,090 on 3 Dec and 44,397 on 10 Dec 2026. */
const TYPICAL_PEAK=44000;
function crowdLevel(hours,d=now()){
  const full=hours.filter(x=>x.h<d.getHours()),last=full.at(-1)||hours.at(-1),max=Math.max(TYPICAL_PEAK,...hours.map(x=>x.v)),r=last.v/max;
  return{hour:last.h,level:r>.7?"busy":r>.4?"moderate":"low"};
}
