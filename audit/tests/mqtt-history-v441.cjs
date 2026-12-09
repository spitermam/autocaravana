/* Production history, fake clock and stores. No credentials or network. */
const assert=require('node:assert/strict');
const fs=require('node:fs');
const source=fs.readFileSync(process.argv[2]||'index.html','utf8');
const start=source.indexOf('const spityConnKey='),end=source.indexOf('const spityDateTime=',start);
assert(start>=0&&end>start,'uses production state machine');
const historyCode=source.slice(start,end);
const build=new Function('Date','window','document','localStorage','sessionStorage',historyCode+
 ";let status='SIN CONEXIÓN',ready=false,ctl=null;function spityPaintOpenConnections(){}"+
 "return {read:v=>status=v?'MQTT CONECTADO':'SIN CONEXIÓN',control:v=>{ready=v;ctl={connected:v}},tick:spityTrackConnection,close:spityHistoryTransportClose};");
let now=Date.parse('2026-12-09T00:00:00Z');
class Clock extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
const storage=(data={})=>({getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v}});
const logKey='spity-mqtt-history-v1',legacy=[{type:'offline',at:now-600000},{type:'online',at:now-500000,duration:100000}];
const disk=storage({[logKey]:JSON.stringify(legacy)}),session=storage();
const newPage=()=>{
 const events={},window={addEventListener:(k,fn)=>events['w:'+k]=fn},document={hidden:false,addEventListener:(k,fn)=>events['d:'+k]=fn};
 return {app:build(Clock,window,document,disk,session),document,events};
};
let {app,document,events}=newPage();
const tick=(ms=0)=>{now+=ms;app.tick()},log=()=>JSON.parse(disk.getItem(logKey)),newRows=()=>log().slice(legacy.length);
app.read(true);app.control(true);tick();
app.close('read',142);app.close('read');app.read(false);tick(3000);app.read(true);tick();
app.close('control',141);app.control(false);tick(3000);app.control(true);tick();
assert.deepEqual(newRows().map(e=>[e.type,e.channel,e.duration,e.reason]),[
 ['offline','read',undefined,142],['online','read',3000,undefined],['offline','control',undefined,141],['online','control',3000,undefined],
]);
assert.deepEqual(log().slice(0,legacy.length),legacy);
for(const minutes of [67,105,228,138]){
 document.hidden=true;events['d:visibilitychange']();app.close('read');app.close('control');app.read(false);app.control(false);
 now+=minutes*60000;document.hidden=false;events['d:visibilitychange']();
 app.read(true);app.control(true);tick();tick(2000);
}
assert.deepEqual(newRows().slice(4).map(e=>[e.type,e.duration/60000]),[67,105,228,138].map(n=>['suspended',n]));
const beforeGap=now;now+=31000;app.close('read');app.read(false);app.tick();
assert.deepEqual(newRows().at(-1),{type:'unobserved',at:beforeGap,duration:31000,observed:true});
app.read(true);tick(2000);app.close('read');app.read(false);tick(1000);
const beforeReload=now;events['w:pagehide']({persisted:false});now+=60000;
({app,document,events}=newPage());app.read(true);tick();
assert.deepEqual(newRows().at(-1),{type:'unobserved',at:beforeReload,duration:60000,observed:true});
tick(2000);
events['d:freeze']();app.tick();tick(300000);events['d:resume']();tick(2000);
assert.deepEqual(newRows().at(-1).type,'suspended','explicit freeze is recorded even if visibility is unchanged');
assert(newRows().every(e=>e.observed===true));
assert.equal(newRows().filter(e=>e.type==='online').length,2,'no invented recovery from old logs, hidden times, freezes, or reload');
console.log('PASS MQTT: separate channels, four suspensions, timer stall, freeze, reload, reason codes and legacy retention');
