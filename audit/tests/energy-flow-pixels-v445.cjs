const {chromium,webkit}=require('playwright'),fs=require('node:fs/promises'),assert=require('node:assert/strict');
(async()=>{
 const wk=process.env.BROWSER_ENGINE==='webkit',engine=wk?webkit:chromium;
 const b=await engine.launch(wk?{}:{executablePath:process.env.CHROME_PATH||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const c=await b.newContext({viewport:{width:1080,height:270}});
  const p=await c.newPage();
  const app=await fs.readFile((process.argv[2]||'.')+'/index.html','utf8');
  const js=app.slice(app.indexOf('const energyPulseCadence'),app.indexOf('function flow56()'));
  const style=app.slice(app.indexOf('<style id="energy-flow-v445">'),app.indexOf('</body></html>'));
  await p.setContent('<style>body{background:#000;margin:0}svg{display:block}</style>'+style+
     '<div id="view"><div class="g57"></div></div><script>const energyMotion={matches:false};'+js+'</script>');
  await p.evaluate(()=>{
   document.querySelector('.g57').innerHTML=['green','blue','orange'].map((tone,i)=>
    '<svg width="1040" height="80" viewBox="0 0 400 80" preserveAspectRatio="none">'+
    energyPulse('M8 40 H392',i===2?-150:150,'live',tone,{slot:tone})+'</svg>').join('');
  });
  const read=async t=>{
   await p.evaluate(t=>{for(const e of document.querySelectorAll('svg')){e.pauseAnimations(); e.setCurrentTime(t)}},t);
   const img=await p.screenshot();
   return p.evaluate(async bytes=>{
    const i=new Image();i.src='data:image/png;base64,'+bytes;await i.decode();
    const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
    const g=c.getContext('2d');g.drawImage(i,0,0);
    return [40,120,200].map(y=>Array.from({length:101},(_,v)=>{
     const d=g.getImageData(Math.round(20.8+9.984*v),y,1,1).data;
     return Array.from(d).slice(0,3);
    }));
   },img.toString('base64'));
  };
  const max=v=>Math.max(...v);
  const at60=await read(60/88*3);
  assert(max(at60[0][57])>max(at60[0][47])&&max(at60[0][47])>max(at60[0][37])&&max(at60[0][37])>max(at60[0][25]),'actual pixels increase in luminosity toward head');
  assert(max(at60[0][16])<5&&max(at60[0][63])<5&&max(at60[0][22])>4&&max(at60[0][58])>155,'pulse confined to ~40% of stretched path');
  assert(max(at60[2][42])>max(at60[2][52])&&max(at60[2][52])>max(at60[2][65]),'reverse path puts bright tip first');
  const [rg,gg,bg]=at60[0][57], [rb,gb,bb]=at60[1][57], [ro,go,bo]=at60[2][42];
  assert(gg-rg>=100&&gg-bg>=65,'green center stays saturated');
  assert(bb-rb>=115&&bb-gb>=40,'blue center stays saturated');
  assert(ro-go>=55&&ro-bo>=100,'orange center stays saturated');
  const overlap=await read(3.21);
  assert(max(overlap[0][3])>90&&max(overlap[0][91])>90,'next pulse starts while previous head still on wire');
  const repeat=await read(.21);
  assert.deepEqual(repeat,overlap,'full native cycle exactly 3 seconds');
  await p.evaluate(()=>{
   document.querySelector('.g57').innerHTML=['short','medium','long'].map(cadence=>
    '<svg width="1040" height="80" viewBox="0 0 400 80" preserveAspectRatio="none">'+
    energyPulse('M8 40 H392',150,'live','green',{slot:cadence,cadence})+'</svg>').join('');
  });
  const comparable=await read(1.40);
  assert.deepEqual(comparable[1].slice(0,49),comparable[0].slice(0,49),'medium preserves the leading highlight and speed');
  assert.deepEqual(comparable[2].slice(0,49),comparable[0].slice(0,49),'long preserves the leading highlight and speed');
  assert(max(comparable[2][38])>145&&max(comparable[2][97])>145&&max(comparable[2][50])<3,'long cable retains a dark gap between two visible highlights');
  assert(max(comparable[1][86])>12&&max(comparable[0][86])<3,'medium cable advances next highlight versus short');
  const start=await read(.21);
  for(const [i,seconds] of [3,2.5,2].entries()){
   const end=await read(seconds+.21);
   assert.deepEqual(end[i],start[i],'full native cycle exactly '+seconds+' seconds');
  }
  console.log(engine.name()+': painted 40% pulse, gradient and reverse tip; 3/2.5/2 s cycles, unchanged speed, dark gaps');
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exit(1)});
