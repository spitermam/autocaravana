// Independent calculations; no DOM or network side effects.
export function batteryTime({remainingAh,capacityAh,currentA,at},now=Date.now()){
 if(![remainingAh,capacityAh,currentA,at].every(Number.isFinite)||capacityAh<=0||remainingAh<0||remainingAh>capacityAh||at>now||now-at>120000)return null;
 if(Math.abs(currentA)<0.2)return {mode:'REPOSO',minutes:null};
 const charge=currentA>0;
 return {mode:charge?'CARGA':'DESCARGA',minutes:Math.ceil(60*Math.max(0,charge?capacityAh-remainingAh:remainingAh-capacityAh*.2)/Math.abs(currentA))};
}
export function solarComparison(panels){
 return panels.map(p=>({id:p.id,wh:Number.isFinite(p.wh)&&p.wh>=0?p.wh:null,yield:Number.isFinite(p.wh)&&p.wh>=0&&p.ratedW>0?p.wh/p.ratedW:null}));
}
export function solarRecords(days,today){
 const valid=days.filter(d=>d.complete===true&&/^\d{4}-\d{2}-\d{2}$/.test(d.date)&&d.date<today&&Number.isFinite(d.wh)&&d.wh>=0);
 const best=a=>a.reduce((b,d)=>!b||d.wh>b.wh?d:b,null);
 return {all:best(valid),month:best(valid.filter(d=>d.date.slice(0,7)===today.slice(0,7))),year:best(valid.filter(d=>d.date.slice(0,4)===today.slice(0,4)))};
}
export function connectionHistory(history,event){
 if(!['offline','online'].includes(event.type)||!Number.isFinite(event.at))return history;
 const last=history.at(-1);
 if(last&&(event.at<last.at||last.type===event.type))return history;
 if(!last&&event.type==='online')return history;
 return [...history,{...event,durationMs:event.type==='online'&&last?.type==='offline'?event.at-last.at:null}].slice(-500);
}
