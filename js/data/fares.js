/* Fare lookup and timetable. The station-to-station matrix is generated into fare_matrix.js. */

/* Fallback only, if fare_matrix.js is missing: slabs by number of stops, from the prototype */
const fareSlab=stops=>stops<=2?10:stops<=4?20:stops<=9?30:stops<=16?40:50;
function fareBetween(a,b,stops){
  if(typeof FARE_MATRIX!=="undefined"){const i=FARE_STATIONS.indexOf(a),j=FARE_STATIONS.indexOf(b);if(i>-1&&j>-1)return{fare:FARE_MATRIX[i][j],exact:true}}
  return{fare:fareSlab(stops),exact:false};
}
const cardFare=f=>Math.round(f*0.8);   // 20% off with Singara Chennai Card, SVP or group QR

/* Time Table w.e.f. 24.11.2026. Minutes after midnight are written as "HH:MM". Update by hand when CMRL issues a new one.
   freq: [from, to, minutes] */
const TIMETABLE_DATE="24 Nov 2026";
const PEAK=m=>[["05:00","08:00",m[1]],["08:00","11:00",m[0]],["11:00","17:00",m[1]],["17:00","20:00",m[0]],["20:00","22:00",m[1]],["22:00","23:00",m[2]]];
const SUN=m=>[["05:00","12:00",m[1]],["12:00","20:00",m[0]],["20:00","22:00",m[1]],["22:00","23:00",m[2]]];
const YEL=[["07:00","08:00",15],["08:00","11:00",10],["11:00","17:00",15],["17:00","20:00",10],["20:00","21:00",15]];
const SERVICES={
  blue:  {ends:["Wimco Nagar Depot","Airport"],       week:{first:["04:56","04:51"],last:["23:00","23:00"],freq:PEAK([6,7,15])},  sun:{first:["05:03","05:02"],last:["23:00","23:00"],freq:SUN([7,10,15])}},
  green: {ends:["Chennai Central","St. Thomas Mount"],week:{first:["05:02","05:01"],last:["23:00","23:00"],freq:PEAK([12,14,30])},sun:{first:["04:51","04:51"],last:["23:17","23:07"],freq:SUN([14,20,30])}},
  direct:{ends:["Chennai Central","Airport"],         week:{first:["04:55","05:02"],last:["23:17","23:08"],freq:PEAK([12,14,30])},sun:{first:["05:01","04:55"],last:["23:07","23:08"],freq:SUN([14,20,30])}},
  yellow:{ends:["Poonamallee Bypass","Vadapalani"],   week:{first:["07:00","07:00"],last:["21:00","21:00"],freq:YEL},              sun:{first:["07:00","07:00"],last:["21:00","21:00"],freq:[["07:00","21:00",15]]}}
};
/* Green and direct trains share Central to Alandur, so that stretch runs at Blue Line frequency (timetable note 1) */
