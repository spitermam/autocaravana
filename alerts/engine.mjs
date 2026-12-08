// Pure alert engine. Inputs must be normalized by a trusted telemetry adapter.
// Times are milliseconds since epoch; only actual telemetry timestamps count.
export function evaluate(s, previous={}, now=Date.now()) {
 const state={...previous}, events=[];
 const fresh=t=>Number.isFinite(t)&&t<=now&&now-t<120000;
 const valid=(v)=>Number.isFinite(v)&&v>=0&&v<=100;
 function check(key,on,off,known=true){
   if(!known)return;
   if(on&&!state[key]){state[key]=true;events.push({key,active:true,time:now})}
   else if(off&&state[key]){state[key]=false;events.push({key,active:false,time:now})}
 }
 check('batteryLow',s.soc<=20,s.soc>=25,fresh(s.batteryAt)&&valid(s.soc));
 check('batteryFull',s.soc===100,s.soc<=97,fresh(s.batteryAt)&&valid(s.soc));
 const tempKnown=fresh(s.trumaAt)&&Number.isFinite(s.trumaTemp)&&s.trumaTemp>=-40&&s.trumaTemp<=70;
 // The thermal levels are mutually exclusive. Missing or stale data is not a cold alarm.
 const severe=tempKnown&&s.trumaTemp<=5;
 const cold=tempKnown&&s.trumaTemp>5&&s.trumaTemp<=10;
 check('interiorCold',cold,!cold);
 check('interiorSevereCold',severe,!severe);
 check('gasLow',s.gas<=15,s.gas>=20,fresh(s.gasAt)&&valid(s.gas));
 check('offline',now-s.lastTelemetryAt>=600000,now-s.lastTelemetryAt<120000,Number.isFinite(s.lastTelemetryAt)&&s.lastTelemetryAt<=now);
 // Solar requires verified daylight, no shading, and charge acceptance.
 // Compare normalized yields, not raw watts of differently sized panels.
 const p=s.panels;
 const eligible=s.solarTestEligible===true&&Array.isArray(p)&&p.length===3&&p.every(x=>fresh(x.at)&&Number.isFinite(x.w)&&x.w>=0&&Number.isFinite(x.ratedW)&&x.ratedW>0);
 if(eligible){
  const y=p.map(x=>x.w/x.ratedW);
  for(let i=0;i<3;i++){
   const k='solar'+i, others=y.filter((_,j)=>j!==i), suspect=Math.min(...others)>=0.2&&y[i]<Math.min(...others)*0.1;
   if(suspect){state[k+'Since']??=now;check(k,now-state[k+'Since']>=900000,false)}
   else {delete state[k+'Since'];check(k,false,y[i]>=Math.min(...others)*0.3&&Math.min(...others)>=0.2)}
  }
 }else for(let i=0;i<3;i++)delete state['solar'+i+'Since'];
 return {state,events};
}
