(()=>{'use strict';
let airRunning=false,airApplied='';let mode='COOL',temp=24,speed='AUTO',waiting=null,info='Sin orden enviada',sub=false,session=null,checked=false;
const modes=[['COOL','❄','Frío'],['HEAT','☀','Calor'],['FAN','✿','Ventilación'],['DRY','💧','Deshumid.'],['RECIRC','⟳','Recirc.']];
const speeds=[['AUTO','Auto'],['LOW','Baja'],['MED','Media'],['HIGH','Alta']];
const css=document.createElement('style');css.textContent=`
#nav .air-nav svg{width:24px;height:24px}body[data-tab="7"] #nav{display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr))!important}
#nav{grid-template-columns:repeat(7,minmax(0,1fr))!important}
#view .air-gold{box-sizing:border-box;width:100%;padding:clamp(8px,1.3vw,20px);border:2px solid #d5a74d;border-radius:22px;background:radial-gradient(ellipse at 30% 0,#123b60,#030c17 60%);box-shadow:inset 0 0 0 3px #72501c,inset 0 0 18px #b58b3b66,0 0 10px #d5a74d44;color:#ffe0a0;display:grid;gap:10px;font-size:clamp(11px,1.2vw,18px)}
.air-gold h2,.air-gold h3{margin:0;text-align:center;color:#ffe0a0}.air-gold .air-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}.air-gold .air-main{display:grid;grid-template-columns:1fr 1.6fr 1fr;gap:10px;align-items:stretch}.air-gold .air-box{border:1px solid #e8bc65;border-radius:16px;padding:8px;display:grid;gap:6px;align-content:center;text-align:center;background:linear-gradient(150deg,#112a40,#030a13);box-shadow:inset 0 0 8px #d6a64a44}.air-gold .air-art{width:100%;max-height:150px}.air-gold .air-number{font-size:clamp(34px,6vw,82px);font-weight:900;color:#b9eeff;text-shadow:0 0 12px #008dff;white-space:nowrap}.air-gold .air-temp{display:flex;align-items:center;justify-content:space-around;gap:4px}.air-gold .air-modes,.air-gold .air-speeds,.air-gold .air-power{display:grid;gap:7px;grid-template-columns:repeat(5,minmax(0,1fr))}.air-gold .air-speeds{grid-template-columns:repeat(4,minmax(0,1fr))}.air-gold .air-power{grid-template-columns:repeat(2,minmax(0,1fr))}.air-gold button{min-width:0!important;padding:7px 3px!important;border:1px solid #edc36a!important;border-radius:12px!important;background:linear-gradient(145deg,#70501c,#15100a 35%,#040c16 75%,#634317)!important;color:#ffe6ae!important;box-shadow:inset 0 0 6px #f7c45b88!important;font-weight:700;white-space:normal!important;overflow-wrap:anywhere}.air-gold button.chosen{background:linear-gradient(145deg,#1568a5,#05172a)!important;box-shadow:inset 0 0 10px #16aaff!important;color:#e5faff!important}.air-gold button:disabled{opacity:.45}.air-gold .air-symbol{display:block;font-size:clamp(20px,3vw,42px);line-height:1.1}.air-gold .air-result{padding:8px;border:1px solid #bd984f;border-radius:12px;text-align:center;color:#ffe5a8}.air-gold .air-ok{color:#8cf6a5}.air-gold input[type=range]{width:100%;accent-color:#e4b85e}.air-gold .air-actions{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}.air-gold small{display:block;color:#b7c8d6;text-align:center}
@media(orientation:portrait){#view .air-gold{gap:7px}.air-gold .air-main{grid-template-columns:1fr 1fr}.air-gold .air-device{grid-column:1/-1}.air-gold .air-art{max-height:100px}.air-gold .air-main .air-box:nth-child(2){grid-column:1/-1}.air-gold .air-main .air-box:nth-child(3){grid-column:1/-1}.air-gold .air-number{font-size:clamp(32px,9vw,70px)}.air-gold .air-modes{grid-template-columns:repeat(5,minmax(0,1fr))}.air-gold .air-symbol{font-size:clamp(18px,5vw,36px)}}

#view .air-gold{border:3px solid #e8ba58;background:radial-gradient(ellipse at 30% 0,#12436a,#030b15 62%);box-shadow:inset 0 0 0 2px #684211,inset 0 0 0 4px #f4d28a,inset 0 0 25px #ae792c44,0 0 12px #c38b3b66}
.air-gold .air-box,.air-gold .air-result{border:2px solid #e7b653;box-shadow:inset 0 0 0 1px #fff0ae88,inset 0 0 12px #bb813d44,0 3px 6px #0009}
.air-gold button{background:linear-gradient(155deg,#fff1ad 0%,#b98125 3%,#4c2b08 10%,#121823 25%,#030b16 68%,#422808 94%,#f8cf70 100%)!important;box-shadow:inset 0 0 0 1px #ffe2a1,inset 0 0 9px #edb04a66,0 3px 5px #000a!important}
.air-gold .air-power button:first-child:not(:disabled){color:#9affad!important;text-shadow:0 0 10px #24ff66}.air-gold .air-power button:last-child{color:#c4d2df!important}.air-gold .air-symbol{filter:drop-shadow(0 2px 2px #000) drop-shadow(0 0 4px #e6ad48)}
.air-gold .chosen .air-symbol{filter:drop-shadow(0 0 5px #27bfff)}.air-gold .air-number{text-shadow:0 0 2px white,0 0 12px #008dff,0 3px 0 #12518b}
@media(max-width:600px){#nav{gap:2px!important}#nav button{min-width:0!important;padding:3px 1px!important;font-size:clamp(7px,2vw,11px)!important}#nav button svg{max-width:22px!important}.air-gold .air-modes button{font-size:clamp(8px,2.4vw,13px)!important}.air-gold .air-actions button{font-size:11px}}

html body[data-tab="7"] #view{width:100%!important;max-width:none!important;margin:0 auto!important;box-sizing:border-box!important}
html body #nav{grid-template-columns:repeat(7,minmax(0,1fr))!important}
html body[data-tab="7"] #view .air-gold button:not(:disabled){background:linear-gradient(145deg,#ffe6a1 0%,#a77526 4%,#392407 12%,#08121e 35%,#050b13 75%,#9c6721 96%,#ffe4a0 100%)!important;box-shadow:inset 0 0 0 1px #ffda80,inset 0 0 9px #bd812a88,0 2px 5px #000!important}
html body[data-tab="7"] #view .air-gold button.chosen{background:linear-gradient(145deg,#247fb8,#06192b)!important;box-shadow:inset 0 0 0 1px #fff0ae,inset 0 0 14px #00aaff!important}
html body[data-tab="7"] #view .air-temp button{width:clamp(40px,6vw,76px)!important;height:clamp(36px,5vw,62px)!important;font-size:clamp(24px,4vw,48px)!important}
html body[data-tab="7"] #view .air-power .air-symbol{font-size:clamp(30px,5vw,64px);border:2px solid #b6c6d9;border-radius:50%;width:1.45em;height:1.45em;display:grid;place-items:center;margin:auto auto 4px;box-shadow:inset 0 0 10px #688aa6,0 0 6px #688aa6}
html body[data-tab="7"] #view .air-power button:first-child:not(:disabled) .air-symbol{border-color:#65ff80;color:#8cff9c;box-shadow:inset 0 0 12px #00b840,0 0 10px #00e34d}
html body[data-tab="7"] #view .air-gold .air-modes button{min-height:58px!important}
@media(orientation:portrait){html body[data-tab="7"] #view .air-gold{gap:5px;padding:7px}html body[data-tab="7"] #view .air-box{padding:5px;gap:3px}html body[data-tab="7"] #view .air-art{max-height:82px}html body[data-tab="7"] #view .air-gold h3{font-size:13px}html body[data-tab="7"] #view .air-gold .air-number{font-size:42px}html body[data-tab="7"] #view .air-gold .air-modes button{min-height:46px!important;font-size:10px!important}html body[data-tab="7"] #view .air-gold small{font-size:9px}html body[data-tab="7"] #view .air-result{padding:5px}}

html body #nav#nav#nav{display:grid!important;grid-template-columns:repeat(7,minmax(0,1fr))!important;gap:4px!important;width:100%!important;box-sizing:border-box!important}
html body #nav#nav#nav>button{width:100%!important;min-width:0!important;max-width:none!important;margin:0!important}
html body #nav#nav#nav>button:nth-child(-n+4){order:0!important}html body #nav#nav#nav>button.air-nav{order:4!important}html body #nav#nav#nav>button:nth-child(5){order:5!important}html body #nav#nav#nav>button:nth-child(6){order:6!important}
html body[data-tab="7"] #view#view#view{width:100%!important;max-width:100%!important;min-width:0!important;overflow-y:auto!important;box-sizing:border-box!important}
html body[data-tab="7"] #view .air-gold{gap:clamp(3px,.7dvh,8px);padding:clamp(5px,1dvh,12px)}
html body[data-tab="7"] #view .air-art{max-height:clamp(48px,12dvh,115px)}
html body[data-tab="7"] #view .air-gold .air-box{padding:5px;gap:3px}
html body[data-tab="7"] #view .air-gold .air-modes button{min-height:0!important;padding:4px 2px!important}
html body[data-tab="7"] #view .air-gold .air-power .air-symbol{font-size:clamp(23px,5dvh,50px)}
html body[data-tab="7"] #view .air-gold .air-number{font-size:clamp(30px,7dvh,65px)}
html body[data-tab="7"] #view .air-gold h3{font-size:clamp(11px,2.4dvh,17px)}
html body[data-tab="7"] #view .air-gold small{font-size:10px;line-height:1.15}
@media(orientation:landscape) and (max-height:650px){html body[data-tab="7"] #view .air-gold .air-main{grid-template-columns:1fr 1.5fr 1fr}html body[data-tab="7"] #view .air-gold .air-symbol{font-size:22px}html body[data-tab="7"] #view .air-gold button{padding:3px!important}html body[data-tab="7"] #view .air-result{padding:3px}}

html body[data-tab="7"] #view .air-gold{border:3px solid #ffce63!important;box-shadow:inset 0 0 0 2px #825018,inset 0 0 0 4px #ffe4a0,0 0 9px #f4a52c!important}
html body[data-tab="7"] #view .air-gold .air-box{border:2px solid #ffcc65!important;background:radial-gradient(ellipse at 30% 0,#123b59,#020a13 75%)!important;box-shadow:inset 0 0 0 1px #fff0ab,inset 0 0 10px #c28b3944!important}
html body[data-tab="7"] #view .air-gold button:not(:disabled){background:linear-gradient(155deg,#1d5680,#071525 48%,#030b13 75%,#5b3910)!important;border:2px solid #ffcf69!important;box-shadow:inset 0 0 0 1px #fff0b0,inset 0 0 9px #3c9ce066,0 2px 4px #000!important}
html body[data-tab="7"] #view .air-gold button.chosen{background:linear-gradient(145deg,#1685c6,#04162b)!important;box-shadow:inset 0 0 12px #00aaff,0 0 5px #00aaff!important}
html body[data-tab="7"] #view .air-gold .air-symbol{color:#ffd47a;text-shadow:0 1px 0 #fff0b0,0 3px 2px #603900,0 0 7px #dca642}
html body[data-tab="7"] #view .air-gold .chosen .air-symbol{color:#b9f1ff;text-shadow:0 0 8px #00bfff}
html body[data-tab="7"] #view .air-gold .air-temp button{background:linear-gradient(145deg,#d9a13a,#65400e 45%,#110b05 75%,#d6a64a)!important}
html body[data-tab="7"] #view .air-gold .air-power button{border:0!important;background:transparent!important;box-shadow:none!important}
html body[data-tab="7"] #view .air-gold .air-power button:first-child:not(:disabled) .air-symbol{background:radial-gradient(circle,#0a4822,#03170b 65%,#6bff83);color:#b5ffc3;text-shadow:0 0 8px #00ff55}
html body[data-tab="7"] #view .air-gold .air-power button:last-child .air-symbol{background:radial-gradient(circle,#475461,#101820 65%,#9ca8b6);color:#e1e8ef;text-shadow:none}
html body[data-tab="7"] #view .air-gold input[type=range]{appearance:none;height:7px;border-radius:10px;background:linear-gradient(90deg,#00aaff,#c7e9ff);box-shadow:0 0 5px #00aaff}
html body[data-tab="7"] #view .air-gold input[type=range]::-webkit-slider-thumb{appearance:none;width:22px;height:22px;border-radius:50%;border:2px solid #fff0b0;background:radial-gradient(circle at 30% 25%,#fff5b9,#dba43c 45%,#83500c);box-shadow:0 2px 4px #000}

/* V2.20: stable menu order; responsive Air panel */
html body #nav#nav#nav#nav>button:nth-child(1){order:0!important}
html body #nav#nav#nav#nav>button:nth-child(2){order:1!important}
html body #nav#nav#nav#nav>button:nth-child(3){order:2!important}
html body #nav#nav#nav#nav>button:nth-child(6){order:3!important}
html body #nav#nav#nav#nav>button.air-nav{order:4!important}
html body #nav#nav#nav#nav>button:nth-child(4){order:5!important}
html body #nav#nav#nav#nav>button:nth-child(7){order:6!important}
html body #nav#nav#nav#nav>button:nth-child(5){display:none!important}
html body[data-tab="7"] #view .air-gold{min-width:0;max-width:100%;border-radius:16px;background:radial-gradient(ellipse at 50% 0,#17416a,#030b15 70%);box-shadow:inset 0 0 0 1px #fff0ae,inset 0 0 14px #b7843544!important}
html body[data-tab="7"] #view .air-gold .air-main{grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1fr)}
html body[data-tab="7"] #view .air-gold .air-box{min-width:0;border-radius:12px}
html body[data-tab="7"] #view .air-gold .air-head{justify-content:space-between}
html body[data-tab="7"] #view .air-gold .air-number{font-variant-numeric:tabular-nums}
@media(orientation:portrait){html body[data-tab="7"] #view .air-gold .air-main{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}html body[data-tab="7"] #view .air-gold .air-main .air-device{grid-column:1/-1}html body[data-tab="7"] #view .air-gold .air-main .air-box:nth-child(2){grid-column:1/-1}html body[data-tab="7"] #view .air-gold .air-main .air-box:nth-child(3){grid-column:1/-1}html body[data-tab="7"] #view .air-gold .air-power{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-height:500px) and (orientation:landscape){html body[data-tab="7"] #view .air-gold{gap:3px;padding:5px}html body[data-tab="7"] #view .air-gold .air-art{max-height:52px}html body[data-tab="7"] #view .air-gold .air-number{font-size:30px}html body[data-tab="7"] #view .air-gold .air-symbol{font-size:19px}}

/* V2.21: align horizontal panel to header and keep all seven menu buttons visible */
@media(orientation:landscape){
html body #nav#nav#nav#nav#nav#nav{box-sizing:border-box!important;left:var(--airMenuL,5.4vw)!important;right:var(--airMenuR,5.4vw)!important;width:auto!important;max-width:none!important;min-width:0!important;transform:none!important;grid-template-columns:repeat(7,minmax(0,1fr))!important}
html body #nav#nav#nav#nav#nav#nav>button{width:100%!important;min-width:0!important;max-width:100%!important;box-sizing:border-box!important}
html body[data-tab="7"] main #view#view#view#view#view#view#view#view{left:var(--airMenuL,5.4vw)!important;right:var(--airMenuR,5.4vw)!important;width:auto!important;max-width:none!important;min-width:0!important}
html body[data-tab="7"] main #view .air-gold{width:100%!important;max-width:100%!important;box-sizing:border-box!important;zoom:1!important;transform:none!important;margin:0!important}
}

/* V2.22 reference-inspired metallic finish */
html body[data-tab="7"] main #view .air-gold{background:radial-gradient(ellipse at 35% 15%,#103650,#020910 65%)!important;border:4px solid #e8ad35!important;box-shadow:inset 0 0 0 2px #fff3ad,inset 0 0 12px #bd7928,0 0 8px #f6bd46!important}
html body[data-tab="7"] main #view .air-gold .air-box{background:linear-gradient(145deg,#102839,#020910 70%)!important;border-color:#e9bb59!important}
html body[data-tab="7"] main #view .air-gold button:not(:disabled):not(.chosen){background:linear-gradient(145deg,#49300d,#0c1015 25%,#02070c 70%,#63400e)!important;box-shadow:inset 0 0 0 1px #fff1ae,inset 0 0 7px #c28a30!important}
html body[data-tab="7"] main #view .air-gold button.chosen{background:radial-gradient(ellipse,#125d99,#03182d)!important;border-color:#9cecff!important;box-shadow:inset 0 0 9px #00bfff,0 0 6px #00aaff!important}
html body[data-tab="7"] main #view .air-gold .air-device{border:0!important;background:transparent!important;box-shadow:none!important}
html body[data-tab="7"] main #view .air-gold .air-power button{border:1px solid #dcb35b!important;border-radius:14px!important}
html body[data-tab="7"] main #view .air-gold .air-result{background:linear-gradient(120deg,#071d19,#020c0c)!important}
html body[data-tab="7"] #view .air-gold .air-device{border:2px solid #ffc64b!important;background:radial-gradient(ellipse at 30% 0,#123b59,#020a13 75%)!important;box-shadow:inset 0 0 0 1px #fff0ab,0 0 5px #ffae32!important}html body[data-tab="7"] #view .air-gold button:not(:disabled):not(.chosen){background:linear-gradient(180deg,#19618c,#071c30 35%,#020910 85%,#163951)!important;color:#fff!important}html body[data-tab="7"] #view .air-gold .air-modes button,html body[data-tab="7"] #view .air-gold .air-speeds button{box-shadow:inset 0 0 0 1px #fff0ae,inset 0 0 9px #009dff99,0 2px 4px #000!important}html body[data-tab="7"] #view .air-gold .air-modes .air-symbol{color:#b4edff;text-shadow:0 0 7px #00aaff}html body[data-tab="7"] #view .air-gold .air-modes button:nth-child(2) .air-symbol{color:#ffd05a;text-shadow:0 0 7px #ffad00}@media(orientation:landscape){html body[data-tab="7"] #view .air-gold .air-modes button{display:flex;align-items:center;justify-content:center;gap:8px}html body[data-tab="7"] #view .air-gold .air-main{grid-template-columns:1.2fr 1.3fr 1fr}}
/* V2.24: fit within actual header/menu bounds */
html body[data-tab="7"] main #view#view#view#view#view#view#view#view#view#view{position:fixed!important;top:var(--airTop,15vh)!important;bottom:var(--airBottom,15vh)!important;left:var(--airMenuL,8px)!important;right:var(--airMenuR,8px)!important;width:auto!important;height:auto!important;max-height:none!important;min-height:0!important;overflow:auto!important;padding:3px!important;box-sizing:border-box!important;transform:none!important;zoom:1!important}
html body[data-tab="7"] main #view#view#view#view#view#view#view#view#view#view>.air-gold{zoom:var(--airFit,1)!important;width:100%!important;max-width:100%!important;margin:0!important;box-sizing:border-box!important}
@media(orientation:landscape){html body[data-tab="7"] #view .air-gold{gap:4px!important;padding:8px!important}html body[data-tab="7"] #view .air-gold .air-modes button{min-height:42px!important;padding:5px!important}html body[data-tab="7"] #view .air-gold .air-art{max-height:105px!important}html body[data-tab="7"] #view .air-gold h3{margin:2px 0!important}}

.air-gold .air-art.air-stopped{filter:none;clip-path:inset(0)}
@media(orientation:landscape){html body[data-tab="7"] #view#view#view#view#view#view#view#view#view#view .air-gold{gap:3px!important;padding:7px!important;align-content:start!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-modes button{height:clamp(28px,7dvh,48px)!important;min-height:0!important;max-height:48px!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-box{padding:4px!important;gap:3px!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-art{height:clamp(45px,15dvh,100px)!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-power button{height:clamp(44px,13dvh,85px)!important;min-height:0!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-actions button,html body[data-tab="7"] #view#view#view#view .air-gold .air-speeds button{min-height:0!important;height:auto!important;padding:3px!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-result{padding:3px!important}}

/* V2.26 balanced controls */
html body[data-tab="7"] #view#view#view#view .air-gold .air-modes button{font-size:clamp(10px,2.1dvh,16px)!important}
html body[data-tab="7"] #view#view#view#view .air-gold .air-modes .air-symbol{font-size:clamp(22px,4.5dvh,36px)!important}
html body[data-tab="7"] #view#view#view#view .air-gold .air-speeds button,html body[data-tab="7"] #view#view#view#view .air-gold .air-actions button{font-size:clamp(11px,2.3dvh,17px)!important;min-height:clamp(25px,5dvh,38px)!important}
html body[data-tab="7"] #view#view#view#view .air-gold .air-power .air-symbol{font-size:clamp(22px,4.5dvh,38px)!important}
@media(orientation:portrait){html body[data-tab="7"] #view#view#view#view .air-gold .air-number{font-size:clamp(34px,10vw,58px)!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-power button{height:clamp(58px,11dvh,100px)!important;min-height:0!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-modes button{min-height:58px!important}}
@media(orientation:landscape){html body[data-tab="7"] #view#view#view#view .air-gold .air-number{font-size:clamp(25px,7dvh,48px)!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-modes button{height:clamp(34px,9dvh,58px)!important;max-height:58px!important}html body[data-tab="7"] #view#view#view#view .air-gold .air-power button{height:clamp(38px,12dvh,72px)!important}}
html body[data-tab="7"] #view .air-mode-art{width:clamp(24px,5dvh,45px);height:clamp(24px,5dvh,45px);object-fit:contain}html body[data-tab="7"] #view .air-power-art{display:block;height:clamp(30px,8dvh,65px);width:auto;max-width:100%;margin:auto;object-fit:contain}html body[data-tab="7"] #view#view#view#view#view .air-modes button{font-size:clamp(8px,1.9vw,15px)!important;overflow-wrap:normal!important;white-space:nowrap!important}html body[data-tab="7"] #view#view#view#view#view .air-gold button:not(.chosen){background:linear-gradient(155deg,#a16a18,#151008 12%,#02080e 75%,#86530a)!important;border-color:#ffd36a!important}html body[data-tab="7"] #view .air-gold .air-device{background:transparent!important}
 
html body[data-tab="7"] #view#view#view#view#view#view .air-gold .air-mode-art{mix-blend-mode:screen;object-fit:contain;max-width:100%}
html body[data-tab="7"] #view#view#view#view#view#view .air-gold .air-stopped{filter:saturate(.15)!important}
@media(orientation:landscape){
html body[data-tab="7"] #view#view#view#view#view#view .air-gold{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,1.5fr) minmax(0,1.2fr)!important;grid-template-rows:auto auto auto auto auto auto auto auto!important;align-content:space-between!important;gap:4px!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-main{display:contents!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-head{grid-column:1/-1}
html body[data-tab="7"] #view#view#view#view#view#view .air-device{grid-column:1;grid-row:2/8;display:flex!important;flex-direction:column;justify-content:center}
html body[data-tab="7"] #view#view#view#view#view#view .air-device .air-art{width:100%!important;height:auto!important;max-height:42dvh!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-modes,html body[data-tab="7"] #view#view#view#view#view#view .air-speeds,html body[data-tab="7"] #view#view#view#view#view#view .air-actions,html body[data-tab="7"] #view#view#view#view#view#view .air-result,html body[data-tab="7"] #view#view#view#view#view#view .air-gold>h3{grid-column:2/-1}
html body[data-tab="7"] #view#view#view#view#view#view .air-gold>small{grid-column:1/-1}
}

html body[data-tab="7"] main #view#view#view#view#view#view#view#view#view#view>.air-gold{zoom:1!important;height:100%!important;min-height:0!important;overflow:hidden!important;display:grid!important;box-sizing:border-box!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-gold .air-mode-art{flex-shrink:0;width:clamp(20px,4dvh,38px)!important;height:clamp(20px,4dvh,38px)!important}
@media(orientation:landscape){
html body[data-tab="7"] #view#view#view#view#view#view .air-gold{grid-template-rows:auto minmax(0,1fr) auto auto auto auto auto auto!important;gap:3px!important;padding:5px!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-box{min-height:0!important;padding:3px!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-temp button{height:clamp(24px,7dvh,50px)!important;min-height:0!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-modes button{height:clamp(25px,8dvh,50px)!important;min-height:0!important;flex-direction:column!important;gap:0!important;padding:1px!important;font-size:clamp(8px,2.4dvh,15px)!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-power button{height:clamp(30px,10dvh,65px)!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-gold>small{font-size:clamp(7px,1.8dvh,12px)!important;line-height:1.05!important}
}
@media(orientation:portrait){html body[data-tab="7"] #view#view#view#view#view#view .air-gold{align-content:space-between!important;gap:5px!important}html body[data-tab="7"] #view#view#view#view#view#view .air-main{display:grid!important;grid-template-columns:1fr 1fr!important}html body[data-tab="7"] #view#view#view#view#view#view .air-main .air-box:nth-child(2),html body[data-tab="7"] #view#view#view#view#view#view .air-main .air-box:nth-child(3){grid-column:1/-1!important}}

html body[data-tab="7"] #view#view#view#view#view#view .air-temp button{display:grid!important;place-items:center!important;padding:0!important;line-height:1!important;font-size:clamp(22px,6dvh,42px)!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-actions{display:grid!important;grid-template-columns:1fr 1fr!important;gap:4px!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-actions button{width:100%!important;min-width:0!important;font-size:clamp(10px,2.7vw,15px)!important;white-space:normal!important;padding:4px!important}
@media(orientation:portrait){
html body[data-tab="7"] main #view#view#view#view#view#view#view#view#view#view>.air-gold{height:auto!important;min-height:100%!important;overflow:visible!important;zoom:var(--airFit,1)!important;align-content:start!important;gap:4px!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-art{max-height:17dvh!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-power button{height:8dvh!important;min-height:0!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-modes button{min-height:0!important;height:7dvh!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-head{flex-wrap:nowrap!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-head h2{font-size:clamp(12px,3.5vw,19px)!important}
}

html body[data-tab="7"] #view#view#view#view#view#view .air-power button{display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;gap:2px!important;padding:3px!important;line-height:1!important;overflow:hidden!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-power-art{height:65%!important;max-height:65%!important;min-height:0!important;margin:0!important;object-fit:contain!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-modes button{display:flex!important;flex-direction:column!important;justify-content:center!important;align-items:center!important;gap:2px!important;line-height:1!important;overflow:hidden!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-modes .air-symbol{display:flex!important;align-items:center!important;justify-content:center!important;height:55%!important;min-height:0!important;margin:0!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-mode-art{height:100%!important;width:auto!important;max-width:100%!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-gold{background:radial-gradient(ellipse at 30% 0,#124e78 0,transparent 38%),linear-gradient(145deg,#020910,#031625 45%,#010408)!important;border-color:#ffc34a!important;box-shadow:inset 0 0 0 2px #fff3b1,inset 0 0 12px #e6a123,0 0 9px #ffb52e!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-gold button.chosen{border-color:#b9f4ff!important;box-shadow:inset 0 0 10px #00aaff,0 0 5px #00bfff!important;background:radial-gradient(ellipse,#0869b5,#020b1a)!important}
html body[data-tab="7"] #view#view#view#view#view#view .air-temp button{color:#ffe27a!important;background:linear-gradient(180deg,#f9c45d,#553000 32%,#120900 65%,#f1ae29)!important;text-shadow:0 0 5px #ffbb32}

/* V2.31: independent airflow and accessible security controls */
.air-device .air-visual{position:relative;width:100%;isolation:isolate}
.air-device .air-flow{position:absolute;left:15%;right:15%;top:43%;height:34%;pointer-events:none;overflow:hidden;opacity:0}
.air-device .air-flow i{position:absolute;top:0;width:12%;height:85%;border-radius:50%;background:linear-gradient(180deg,#e1faff,#28baff88,transparent);filter:blur(2px);animation:airStream 1.5s linear infinite}
.air-device .air-flow i:nth-child(1){left:12%}.air-device .air-flow i:nth-child(2){left:34%;animation-delay:-.4s}.air-device .air-flow i:nth-child(3){left:56%;animation-delay:-.8s}.air-device .air-flow i:nth-child(4){left:78%;animation-delay:-1.2s}
.air-device .air-visual.running .air-flow{opacity:1}
@keyframes airStream{0%{transform:translateY(-30%) scaleX(.6);opacity:0}25%{opacity:.9}100%{transform:translateY(45%) scaleX(1.5);opacity:0}}
@media(prefers-reduced-motion:reduce){.air-device .air-flow i{animation:none}}
html body[data-tab="7"] #view .air-gold .air-head{border-bottom:1px solid #d5a74d;padding:3px 4px 6px}
html body[data-tab="7"] #view .air-gold .air-head h2{color:#ffe7a4;text-shadow:0 2px 3px #000,0 0 6px #b98228}
html body[data-tab="7"] #view .air-gold .air-actions button:last-child{border-color:#ffcf70!important}

/* Reference layout refinement */
.air-device .air-visual{aspect-ratio:1.55;overflow:visible}
html body[data-tab="7"] #view#view#view#view#view#view .air-device .air-art{width:100%!important;height:100%!important;max-height:none!important;object-fit:cover!important;object-position:top left;clip-path:polygon(0 0,100% 0,100% 64%,0 64%);mask-image:radial-gradient(ellipse at 50% 35%,black 55%,transparent 78%)}
.air-device .air-flow{top:48%;height:50%;left:18%;right:18%;overflow:visible}
.air-device .air-flow i{background:linear-gradient(180deg,#d8faff,#00aaff 35%,transparent);filter:drop-shadow(0 0 5px #00aaff) blur(1px);width:13%;transform-origin:top}
.air-broad{display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1;color:#fff;text-align:center}
.air-broad svg{width:clamp(70px,12vw,145px);max-height:17dvh;filter:drop-shadow(0 0 5px #008dff66)}
.air-fan{width:1.6em;height:1.6em;object-fit:contain;vertical-align:middle;mix-blend-mode:screen}
.air-speeds .chosen .air-fan{filter:hue-rotate(155deg)}
html body[data-tab="7"] #view#view#view#view#view#view .air-device{gap:2px!important}
@media(orientation:portrait){html body[data-tab="7"] #view#view#view#view#view#view .air-device{display:grid!important;grid-template-columns:1.6fr 1fr;align-items:center}.air-device .air-visual{max-height:20dvh}.air-broad svg{width:90%;max-height:13dvh}}
@media(orientation:landscape){html body[data-tab="7"] #view#view#view#view#view#view .air-device .air-visual{max-height:30dvh}.air-broad svg{max-height:15dvh}}

/* Larger touch target for safety unlock */
html body[data-tab="7"] #view#view#view#view#view#view#view .air-actions{grid-template-columns:minmax(0,1fr) minmax(0,1.35fr)!important;gap:6px!important}
html body[data-tab="7"] #view#view#view#view#view#view#view .air-actions button:last-child{min-height:48px!important;height:auto!important;padding:8px 6px!important;font-size:clamp(13px,2.8vw,20px)!important;line-height:1.15!important;touch-action:manipulation;border:2px solid #ffd36a!important}
@media(orientation:portrait){html body[data-tab="7"] #view#view#view#view#view#view#view .air-actions button:last-child{min-height:56px!important}}

/* Improved control spacing and unclipped device */
html body[data-tab="7"] #view#view#view#view#view#view#view .air-device .air-art{object-fit:contain!important;object-position:center top!important;clip-path:none!important;mask-image:linear-gradient(black 0 62%,transparent 79%);max-height:100%!important}
html body[data-tab="7"] #view#view#view#view#view#view#view .air-temp{min-height:0;gap:6px}
html body[data-tab="7"] #view#view#view#view#view#view#view .air-main .air-box:nth-child(2){align-content:center!important;overflow:hidden;padding:5px!important}
html body[data-tab="7"] #view#view#view#view#view#view#view .air-gold input[type=range]{margin:4px 0!important;min-height:6px}
@media(orientation:landscape){html body[data-tab="7"] #view#view#view#view#view#view#view .air-gold{grid-template-rows:auto minmax(66px,1fr) auto auto auto auto auto auto!important;gap:4px!important}html body[data-tab="7"] #view#view#view#view#view#view#view .air-modes button{height:clamp(34px,9dvh,64px)!important;max-height:none!important}html body[data-tab="7"] #view#view#view#view#view#view#view .air-temp button{height:clamp(26px,7dvh,52px)!important}html body[data-tab="7"] #view#view#view#view#view#view#view .air-number{font-size:clamp(24px,6dvh,48px)!important}}
@media(orientation:portrait){html body[data-tab="7"] #view#view#view#view#view#view#view .air-modes button{height:8dvh!important}html body[data-tab="7"] #view#view#view#view#view#view#view .air-speeds button{min-height:44px!important}html body[data-tab="7"] #view#view#view#view#view#view#view .air-power button{height:9dvh!important}}

/* V2.39: separate airflow and fit entire panel */
html body[data-tab="7"] #view#view#view#view#view#view#view#view .air-device .air-art{clip-path:polygon(0 0,100% 0,100% 46%,75% 64%,28% 64%,0 60%)!important;mask-image:none!important;object-fit:contain!important}
.air-device .air-flow{display:none;top:56%;height:35%;left:22%;right:18%}
.air-device .air-visual.running .air-flow{display:block;opacity:1}
.air-device .air-flow i{background:linear-gradient(180deg,#efffff,#00c8ff 20%,#006aff 60%,transparent);filter:drop-shadow(0 0 7px #00aaff);border-radius:0 0 90% 90%}
@media(orientation:landscape){html body[data-tab="7"] #view#view#view#view#view#view#view#view .air-gold{gap:3px!important;grid-template-rows:auto minmax(0,1fr) auto auto auto auto auto auto!important}html body[data-tab="7"] #view#view#view#view#view#view#view#view .air-modes button{height:7dvh!important}html body[data-tab="7"] #view#view#view#view#view#view#view#view .air-actions button{min-height:44px!important;padding:4px!important}html body[data-tab="7"] #view#view#view#view#view#view#view#view .air-broad svg{max-height:12dvh}}

html body[data-tab="7"] #view#view#view#view#view#view#view#view#view#view .air-device .air-art{clip-path:none!important;mask-image:none!important;object-fit:contain!important;filter:none!important;opacity:1!important}.air-device .air-flow{top:86%;left:35%;right:35%;height:24%}.air-device .air-visual:not(.running) .air-flow{display:none!important}.air-device .air-visual.running .air-flow{display:block!important;opacity:1!important}

.air-device .air-visual .air-flow.air-flow-upper{top:0%;left:35%;right:35%;height:24%;transform:rotate(180deg);transform-origin:50% 25%;pointer-events:none}.air-device .air-visual .air-flow i{width:18%;filter:drop-shadow(0 0 5px #00bfff) blur(.6px)}
.air-device .air-visual .air-display{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;color:#0079d5;text-shadow:0 0 3px #a5eaff,0 0 7px #00aaff;font-size:clamp(10px,2.7vmin,22px);font-weight:800;line-height:1;z-index:5;pointer-events:none;white-space:nowrap}.air-display b{font-size:1.05em;color:inherit}
`;document.head.append(css);
const art='<img class="air-art" style="object-fit:contain" src="belaire-2000.svg" alt="Belaire 2000">';
function online(){return sub&&session===ctl&&ctl?.connected&&ready&&actual('conexion')==='ONLINE'&&actual('m5stack')==='ON'}
function draw(){if(active!==7)return;const root=document.getElementById('view');const ok=online(),locked=actual('seguridad')!=='ON',disabled=(!ok||waiting)?'disabled':'';const markup='<section class="air-gold"><div class="air-head"><h2>❄ Aire Acondicionado (BroadLink)</h2><b class="'+(ok?'air-ok':'')+'">'+(ok?'Control conectado':'Control no disponible')+'</b></div><div class="air-main"><div class="air-box air-device">'+('<div class="air-visual '+(airRunning?'running':'')+'">'+(airRunning?art:art.replace('class="air-art"','class="air-art air-stopped"'))+(airRunning&&/^(COOL|HEAT) \d+ /.test(airApplied)?'<span class="air-display"><span>'+(airApplied.startsWith('COOL')?'❄︎':'☀︎')+'</span><b>'+Number(airApplied.split(' ')[1])+'°C</b></span>':'')+'<span class="air-flow" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="air-flow air-flow-upper" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>')+'<div class="air-broad"><svg viewBox="0 0 160 100" aria-label="BroadLink RM4C Mini"><defs><linearGradient id="bltop" x2="0" y2="1"><stop stop-color="#637b9b"/><stop offset=".35" stop-color="#111c30"/><stop offset="1" stop-color="#010307"/></linearGradient><linearGradient id="blside"><stop stop-color="#06080e"/><stop offset=".18" stop-color="#a4b9d4"/><stop offset=".3" stop-color="#111827"/><stop offset=".85" stop-color="#05070c"/><stop offset="1" stop-color="#9ab4cb"/></linearGradient></defs><g fill="none" stroke="#00baff" stroke-width="4" stroke-linecap="round"><path d="M53 22Q80 0 107 22M62 31Q80 16 98 31M72 40Q80 33 88 40"/></g><ellipse cx="80" cy="88" rx="60" ry="8" fill="#000"/><path d="M20 70Q20 51 80 51Q140 51 140 70V82Q80 105 20 82Z" fill="url(#blside)" stroke="#8195b0"/><ellipse cx="80" cy="68" rx="60" ry="21" fill="url(#bltop)" stroke="#a9c5e0"/><circle cx="80" cy="60" r="2" fill="#00d9ff"/></svg><b>BroadLink<br>RM4C Mini</b></div></div><div class="air-box"><h3>Temperatura seleccionada</h3><div class="air-temp"><button onclick="airAdjust(-1)">−</button><span class="air-number">'+temp+' °C</span><button onclick="airAdjust(1)">+</button></div><input aria-label="Temperatura" type="range" min="18" max="30" value="'+temp+'" onchange="airSetTemp(this.value)"></div><div class="air-box"><div class="air-power"><button '+disabled+' '+(locked?'disabled':'')+' onclick="airSend()"><img class="air-power-art" src="power-on.webp" alt="">ON / Aplicar</button><button '+disabled+' onclick="airSend(\'OFF\')"><img class="air-power-art" src="power-off.webp" alt="">OFF</button></div></div></div><div class="air-modes">'+modes.map(([k,i,l])=>'<button class="'+(mode===k?'chosen':'')+'" onclick="airMode(\''+k+'\')"><span class="air-symbol"><img class="air-mode-art" src="'+({COOL:'modo-frio.webp',HEAT:'modo-calor.webp',FAN:'modo-ventilacion.webp',DRY:'modo-dry.webp',RECIRC:'modo-recirc.webp'}[k])+'" alt=""></span>'+l+'</button>').join('')+'</div><h3>Velocidad del ventilador</h3><div class="air-speeds">'+speeds.map(([k,l])=>'<button '+(!['COOL','HEAT'].includes(mode)?'disabled':'')+' class="'+(speed===k?'chosen':'')+'" onclick="airSpeed(\''+k+'\')"><img class="air-fan" src="modo-ventilacion.webp" alt=""> '+l+'</button>').join('')+'</div><div class="air-actions"><button '+disabled+' onclick="airSend(\'AUTH\')">Comprobar conexión</button><button '+disabled+' onclick="sendTrumaCommand(\'seguridad\',\''+(locked?'ON':'OFF')+'\')">'+(locked?'🔒 Desbloquear 10 s':'🔓 Bloquear')+'</button></div><div class="air-result">'+info+'</div><small>Selección local · ON/Aplicar envía la orden. El infrarrojo no confirma el estado físico. Ventilación, recirculación y DRY usan sus perfiles capturados.</small></section>';if(root.dataset.airMarkup!==markup||!root.querySelector('.air-gold')){root.innerHTML=markup;root.dataset.airMarkup=markup}}
window.airAdjust=n=>{temp=Math.max(18,Math.min(30,temp+n));draw()};window.airSetTemp=n=>{temp=Math.max(18,Math.min(30,Number(n)));draw()};window.airMode=m=>{if(modes.some(x=>x[0]===m))mode=m;draw()};window.airSpeed=s=>{if(speeds.some(x=>x[0]===s))speed=s;draw()};
window.airSend=(cmd)=>{if(!online()||waiting)return;cmd=cmd||(['COOL','HEAT'].includes(mode)?mode+' '+temp+' '+speed:mode);if(!['OFF','AUTH'].includes(cmd)&&actual('seguridad')!=='ON')return;let order={cmd,until:Date.now()+10000};waiting=order;info='Esperando respuesta de BroadLink…';draw();try{ctl.publish('truma/control/aire',cmd,{qos:1,retain:false},(e,a)=>{if(waiting===order&&(e||(a?.reasonCode??0)>=128)){waiting=null;info='Error MQTT; comprueba antes de repetir';draw()}})}catch(e){waiting=null;info='Error de envío';draw()}};
function attach(){if(session===ctl)return;session=ctl;airRunning=false;sub=false;waiting=null;checked=false;if(!session)return;const x=session;const subscribe=()=>{sub=false;x.subscribe('truma/aire/resultado',{qos:1},(e,g)=>{if(session!==x)return;sub=!e&&!!g?.length&&g[0].qos<128;if(sub&&!waiting)info='Control disponible · comprueba BroadLink';draw()})};x.on('connect',subscribe);x.on('close',()=>{if(session===x){sub=false;waiting=null;info='Conexión perdida; estado no confirmado';draw()}});x.on('message',(k,v,p)=>{if(session!==x||k!=='truma/aire/resultado'||p.retain||!waiting)return;const value=v.toString(),prefix=waiting.cmd+':';if(!value.startsWith(prefix))return;const result=value.slice(prefix.length);if(!['ACEPTADO','ERROR','BLOQUEADO','INVALIDO','OCUPADO'].includes(result))return;const cmd=waiting.cmd;waiting=null;if(result==='ACEPTADO'&&cmd!=='AUTH'){airRunning=cmd!=='OFF';airApplied=airRunning?cmd:'';}info=result==='ACEPTADO'?(cmd==='AUTH'?'BroadLink autenticado':'Orden aceptada: '+cmd+' · estado físico no confirmado'):'Orden '+result.toLowerCase();draw()});if(x.connected)subscribe()}
const oldRender=render;render=function(i,scroll=true){if(i!==7){oldRender(i,scroll);return}active=7;document.body.dataset.tab='7';document.body.classList.remove('home');document.querySelectorAll('#nav button').forEach((b,j)=>{b.classList.toggle('active',b.classList.contains('air-nav'));b.setAttribute('aria-current',b.classList.contains('air-nav')?'page':'false')});draw();if(scroll)window.scrollTo(0,0)};
const oldRefresh=refresh;refresh=function(){if(active===7){draw();return}oldRefresh()};
const b=document.createElement('button');b.className='air-nav';b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3"/></svg>Aire';b.onclick=()=>render(7);document.getElementById('nav').append(b);b.setAttribute('aria-label','Aire acondicionado');
function alignAirMenu(){const h=document.querySelector('main header');if(!h)return;const r=h.getBoundingClientRect();const l=Math.max(8,Math.round(r.left)),rr=Math.max(8,Math.round(innerWidth-r.right));document.body.style.setProperty('--airMenuL',l+'px');document.body.style.setProperty('--airMenuR',rr+'px')}
addEventListener('resize',alignAirMenu);alignAirMenu();
let airFrame=0;
function fitAir(){airFrame=0;if(active!==7)return;const h=document.querySelector('main header'),n=document.getElementById('nav'),v=document.getElementById('view'),p=v.querySelector('.air-gold');if(!h||!n||!p)return;alignAirMenu();document.body.style.setProperty('--airTop',Math.ceil(h.getBoundingClientRect().bottom+5)+'px');document.body.style.setProperty('--airBottom',Math.ceil(innerHeight-n.getBoundingClientRect().top+6)+'px');v.style.setProperty('--airFit','1');let z=1;for(let i=0;i<5;i++){const have=v.clientHeight-6,need=p.getBoundingClientRect().height;if(have<=0||need<=have+1)break;z=Math.max(.35,z*have/need*.98);v.style.setProperty('--airFit',String(z))}}
function scheduleAirFit(){if(!airFrame)airFrame=requestAnimationFrame(fitAir)}
addEventListener('resize',scheduleAirFit);new MutationObserver(scheduleAirFit).observe(document.getElementById('view'),{childList:true});new ResizeObserver(scheduleAirFit).observe(document.getElementById('nav'));document.addEventListener('load',e=>{if(e.target?.classList?.contains('air-art'))scheduleAirFit()},true);
setInterval(()=>{attach();if(waiting&&Date.now()>waiting.until){waiting=null;info='Sin respuesta; comprueba antes de repetir';draw()}},500);attach();
})();