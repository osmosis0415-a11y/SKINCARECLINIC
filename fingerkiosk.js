/* Token kiosk (face, DigiYatra-style, or fingerprint): the patient is recognised and gets ONE token per day.
   Face mode (default): reception phone/tablet/laptop camera, blink check, no scanner needed.
   - Same finger again on the same day → shows the token already given (no second token).
   - Same finger on a later day → recognised as a returning patient (name, 1st/2nd visit fee kept).
   - New finger → optional name + mobile, then a token.
   Start: Reception / Doctor / Admin → "🖐 Fingerprint kiosk" button. Set up: Admin portal → 🖐 Fingerprint kiosk setup.
   Exit the kiosk screen: tap the top-left corner 5 times quickly → Admin PIN.
   Scanners (must be a NON-Aadhaar SDK scanner on a Windows PC; Aadhaar L1 "RD service" scanners cannot be used):
     mantra  – Mantra MFS100 + "MFS100 Client Service"  (https://localhost:8003/mfs100/)
     secugen – SecuGen Hamster + "SecuGen WebAPI"        (https://localhost:8443/)
     demo    – no scanner; type a test name to act as a finger (for trying the screens)
   Anti-resale: repeat scan shows the thumb's own token (door check); one token per mobile per day;
   'Fingerprint tokens only' makes hand-made tokens need the Admin PIN (logged).
   Fingerprints are stored only on this device (IndexedDB 'FPK', encrypted with the clinic data lock when it is on).
   They are never sent to the cloud or put into backups/emails.
   API: FPK.start(), FPK.setup(), FPK.count() */
(function(){
'use strict';
var CK='scc_fpk';
var DEF={on:false,scanner:'face',url:'',thr:0,print:true,style:'',ask:true,live:true};
var URLS={mantra:'https://localhost:8003/mfs100/',secugen:'https://localhost:8443/'};
var THR={mantra:0,secugen:100}; // SecuGen: score 0–199, 100+ = same finger. Mantra 'verify' answers yes/no.
function cfg(){var c={};try{c=JSON.parse(localStorage.getItem(CK)||'{}')}catch(e){}return Object.assign({},DEF,c)}
function setCfg(c){try{localStorage.setItem(CK,JSON.stringify(c))}catch(e){}}
function base(c){return (c.url||URLS[c.scanner]||'').replace(/\/?$/,'/')}
function td(){try{return today()}catch(e){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}}
function E(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function log(m){try{if(typeof L==='function')L(m)}catch(e){}}
function tst(m,i){try{toast(m,i||'info')}catch(e){}}
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}

/* ---------- fingerprint store (this device only) ---------- */
var DB=null; // [{id,t:templateBase64,name,phone,at,ld:lastDate,lt:lastTokenNo,lq:lastQueueId}]
async function load(){
  if(DB)return DB;
  try{var raw=await IDB.get('FPK');
    if(!raw){DB=[];return DB}
    var o=JSON.parse(raw);
    if(o&&o.c&&o.i){if(!CR.key)throw new Error('locked');o=JSON.parse(await CR.dec(o))}
    DB=Array.isArray(o)?o:[];
  }catch(e){if(String(e&&e.message)==='locked')throw e;console.warn('fpk load',e);DB=[]}
  return DB;
}
async function store(){
  var t=JSON.stringify(DB||[]);
  var v=(S.vault&&CR.key)?JSON.stringify(await CR.enc(t)):t;
  await IDB.put(v,'FPK');
}

/* ---------- scanner drivers ---------- */
async function post(url,body,form){
  var ctl=new AbortController(),tm=setTimeout(function(){ctl.abort()},25000);
  try{
    var r=await fetch(url,form?{method:'POST',body:new URLSearchParams(body),signal:ctl.signal}
      :{method:'POST',headers:{'Content-Type':'application/json; charset=utf-8'},body:JSON.stringify(body),signal:ctl.signal});
    if(!r.ok)throw new Error('Scanner service answered '+r.status);
    return await r.json();
  }catch(e){
    if(e.name==='AbortError')throw new Error('Scanner did not answer');
    if(/Failed to fetch|NetworkError|Load failed/i.test(e.message))throw new Error('Scanner service not running on this computer');
    throw e;
  }finally{clearTimeout(tm)}
}
var DRV={
  mantra:{
    capture:async function(c){
      var d=await post(base(c)+'capture',{Quality:60,TimeOut:15});
      if(String(d.ErrorCode)!=='0'){throw new Error(d.ErrorDescription||('Scanner error '+d.ErrorCode))}
      if(!d.IsoTemplate)throw new Error('No fingerprint read. Press the finger flat and try again.');
      return d.IsoTemplate;
    },
    same:async function(c,a,b){
      var d=await post(base(c)+'verify',{ProbTemplate:a,GalleryTemplate:b,BioType:'FMR'});
      return d&&(d.Status===true||d.Status==='true');
    },
    info:async function(c){var d=await post(base(c)+'info',{});if(String(d.ErrorCode)!=='0')throw new Error(d.ErrorDescription||'Scanner not connected');return 'Mantra '+((d.DeviceInfo&&d.DeviceInfo.Model)||'MFS100')+' ready'}
  },
  secugen:{
    capture:async function(c){
      var d=await post(base(c)+'SGIFPCapture',{Timeout:15000,Quality:50,licstr:'',templateFormat:'ISO',imageWSQRate:'0.75'},true);
      if(+d.ErrorCode!==0)throw new Error(sgErr(+d.ErrorCode));
      if(!d.TemplateBase64)throw new Error('No fingerprint read. Press the finger flat and try again.');
      return d.TemplateBase64;
    },
    same:async function(c,a,b){
      var d=await post(base(c)+'SGIMatchScore',{template1:a,template2:b,licstr:'',templateFormat:'ISO'},true);
      if(+d.ErrorCode!==0)return false;
      return +d.MatchingScore>=(+c.thr||THR.secugen);
    },
    info:async function(c){var d=await post(base(c)+'SGIFPGetDeviceInfo',{},true);if(+d.ErrorCode!==0)throw new Error(sgErr(+d.ErrorCode));return 'SecuGen scanner ready'}
  },
  demo:{
    capture:async function(){
      var r=await Swal.fire({title:'Test finger',input:'text',inputPlaceholder:'Type any word, e.g. ravi-thumb',text:'Test mode: the same word = the same finger.',showCancelButton:true,confirmButtonText:'Scan'});
      if(!r.isConfirmed||!String(r.value||'').trim())throw new Error('cancel');
      return 'demo:'+String(r.value).trim().toLowerCase();
    },
    same:async function(c,a,b){return a===b},
    info:async function(){return 'Test mode (no scanner)'}
  }
};
/* ---------- face (DigiYatra-style): camera at reception, no scanner ----------
   Level 1 — Human (MIT, vendor/human): face embedding (1024 numbers, no photo kept), plus its
     anti-spoof model (real face vs photo/screen) and liveness model, checked over many frames.
   Random challenge: two actions in random order (blink / turn head / nod / open mouth), so a
     recorded video cannot pass; the face must stay the same person from start to end.
   Quality gate: one face, close enough, facing the camera, enough light, steady.
   Level 2 (optional) — infrared camera (Windows Hello webcam): its IR picture must show a face at
     the same time. Phone/monitor screens give no picture in infrared, so screen replays fail. */
// per-frame work: LIGHT while the patient settles; FULL (face pattern + anti-spoof) only on the frames that count
var LIGHT={face:{enabled:true,mesh:{enabled:true},iris:{enabled:true},description:{enabled:false},antispoof:{enabled:false},liveness:{enabled:false},emotion:{enabled:false}}};
var FULL={face:{enabled:true,mesh:{enabled:true},iris:{enabled:true},description:{enabled:true},antispoof:{enabled:true},liveness:{enabled:true},emotion:{enabled:false}}};
var camT=null;
var HU=null,cam=null,camV=null,ir=null,irV=null,cv=null;
var CH=[
  {k:'blink',t:'Blink your eyes 👁 · కళ్ళు ఆర్పండి'},
  {k:'turn',t:'Turn your head to one side ↔ · తల పక్కకు తిప్పండి'},
  {k:'nod',t:'Nod your head up and down ↕ · తల పైకి కిందకి ఆడించండి'},
  {k:'mouth',t:'Open your mouth wide 😮 · నోరు తెరవండి'}
];
function huLoad(){
  if(HU)return HU;
  HU=(async function(){
    if(!window.Human)await new Promise(function(ok,no){var x=document.createElement('script');x.src='vendor/human/human.js';x.onload=ok;x.onerror=function(){no(new Error('Face module did not load. Open the app once with internet.'))};document.head.appendChild(x)});
    var h=new Human.Human({modelBasePath:'vendor/human/',backend:'webgl',debug:false,cacheSensitivity:0,warmup:'none',
      filter:{enabled:true,equalization:true},gesture:{enabled:true},body:{enabled:false},hand:{enabled:false},object:{enabled:false},segmentation:{enabled:false},
      face:{enabled:true,detector:{rotation:true,maxDetected:3,minConfidence:0.5,return:false},mesh:{enabled:true},iris:{enabled:true},
        description:{enabled:true},emotion:{enabled:false},antispoof:{enabled:true},liveness:{enabled:true},attention:{enabled:false}}});
    await h.load();
    try{var cw=document.createElement('canvas');cw.width=cw.height=256;var cx=cw.getContext('2d');cx.fillStyle='#888';cx.fillRect(0,0,256,256);await h.detect(cw,FULL);await h.detect(cw,LIGHT)}catch(e){} // pre-warm: compile the graphics shaders now, not on the first patient
    return h;
  })();
  HU.catch(function(){HU=null});return HU;
}
async function openCam(id,facing){
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)throw new Error('This browser cannot use the camera');
  var v={width:{ideal:640},height:{ideal:480}};if(id)v.deviceId={exact:id};else v.facingMode=facing||'user';
  var st;try{st=await navigator.mediaDevices.getUserMedia({audio:false,video:v})}
  catch(e){throw new Error(e&&e.name==='NotAllowedError'?'Camera permission is blocked. Allow the camera for this site.':e&&e.name==='NotReadableError'?'The camera is busy in another app':'Camera not found')}
  var el2=document.createElement('video');el2.muted=true;el2.playsInline=true;el2.setAttribute('playsinline','');el2.srcObject=st;
  await el2.play().catch(function(){});
  await new Promise(function(ok){if(el2.readyState>=2)return ok();el2.onloadeddata=function(){ok()};setTimeout(ok,3000)});
  return{st:st,v:el2};
}
async function camOn(){
  clearTimeout(camT);
  var c=cfg();
  if(!(cam&&cam.active&&camV)){var o=await openCam(c.cam||'');cam=o.st;camV=o.v}
  if(c.ir&&!(ir&&ir.active&&irV)){try{var q=await openCam(c.ir);ir=q.st;irV=q.v}catch(e){ir=null;irV=null;if(c.irNeed!==false)throw new Error('Infrared camera: '+e.message)}}
  return camV;
}
function camOff(){[cam,ir].forEach(function(s){try{s&&s.getTracks().forEach(function(t){t.stop()})}catch(e){}});cam=ir=null;camV=irV=null}
function light(v){ // average brightness 0–255 of the centre of the picture
  try{cv=cv||document.createElement('canvas');cv.width=32;cv.height=24;var x=cv.getContext('2d',{willReadFrequently:true});
    x.drawImage(v,v.videoWidth*0.25,v.videoHeight*0.2,v.videoWidth*0.5,v.videoHeight*0.6,0,0,32,24);
    var d=x.getImageData(0,0,32,24).data,s=0;for(var i=0;i<d.length;i+=4)s+=(d[i]+d[i+1]+d[i+2])/3;return s/(d.length/4)}catch(e){return 128}
}
function mean(l){var o=new Array(l[0].length).fill(0);l.forEach(function(v){for(var i=0;i<v.length;i++)o[i]+=v[i]/l.length});return o.map(function(x){return Math.round(x*1e3)/1e3})}
function sim(a,b){if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length||!HU)return 0;try{return window._fpkH.match.similarity(a,b)}catch(e){return 0}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var r=crypto.getRandomValues(new Uint32Array(1))[0]%(i+1),t=a[i];a[i]=a[r];a[r]=t}return a}
var capGen=0;
async function faceCapture(){
  var c=cfg(),live=c.live!==false,strict=c.strict===true,ent=mode==='entry',sawBlink=false,my=++capGen,h=await huLoad();window._fpkH=h;
  var v=await camOn();
  if(pad&&!pad.contains(v)){pad.innerHTML='';pad.appendChild(v)}
  var last='',say=function(m){if(m!==last){last=m;setMsg(m)}};
  var stop=function(){if(my!==capGen||!el||!el.classList.contains('on'))throw new Error('cancel')};
  var steady=0,embs=[],real=[],liv=[],irHits=0,irTries=0,b0=null,chal=null,ci=0,cs=null,t0=0,phase='look';
  function reset(){steady=0;embs=[];real=[];liv=[];irHits=0;irTries=0;b0=null;chal=null;ci=0;cs=null;phase='look';pad.className='pad'}
  while(true){
    stop();await sleep(10);
    var r=await h.detect(v,(phase==='look'&&(steady>=1||ent))?FULL:LIGHT);stop();
    var faces=(r.face||[]).filter(function(f){return (f.score||0)>0.5});
    if(!faces.length){if(phase!=='look'&&Date.now()-t0>3000)reset();if(phase==='look')say('Look at the camera · కెమెరా వైపు చూడండి');continue}
    if(faces.length>1){reset();say('Only one person in front of the camera, please');continue}
    var f=faces[0],bw=f.box[2]/(v.videoWidth||640),ang=(f.rotation&&f.rotation.angle)||{yaw:0,pitch:0,roll:0};
    var g=(r.gesture||[]).map(function(x){return x.gesture||''}).join('|');
    if(phase==='look'){
      if(bw<0.22){steady=0;say('Come a little closer · దగ్గరగా రండి');continue}
      if(bw>0.75){steady=0;say('Move back a little · కొంచెం వెనక్కి');continue}
      var L=light(v);if(L<55){steady=0;say('More light on your face, please · ముఖంపై వెలుతురు కావాలి');continue}if(L>235){steady=0;say('Too bright behind or on you');continue}
      if(Math.abs(ang.yaw)>0.3||Math.abs(ang.pitch)>0.3){steady=0;say('Look straight at the camera');continue}
      if((f.faceScore||f.score||0)<0.7){steady=0;say('Hold still…');continue}
      if(irV&&irTries<40){irTries++;try{var r0=await h.detect(irV);if((r0.face||[]).filter(function(x){return (x.score||0)>0.5}).length===1)irHits++}catch(e){}}
      if(embs.length&&/blink/.test(g))sawBlink=true; // natural blink while standing still
      if(++steady<(ent?1:2)){say('Hold still…');continue}
      if(f.embedding&&f.embedding.length){embs.push(Array.from(f.embedding));if(typeof f.real==='number')real.push(f.real);if(typeof f.live==='number')liv.push(f.live)}
      say('Hold still…');
      if(embs.length>=(ent?1:2)){
        b0={yaw:ang.yaw,pitch:ang.pitch};
        if(!live)return mean(embs);
        if(ent&&!strict){verdict();return mean(embs)} // entry check: no instructions, passive anti-spoof only
        if(strict)chal=shuffle(CH).slice(0,2);
        else{chal=[{k:'blink',t:'Blink once 👁 · ఒకసారి కళ్ళు ఆర్పండి',quiet:1500}];if(sawBlink){verdict();return mean(embs)}} // a natural blink already seen = done
        ci=0;cs=null;t0=Date.now();phase='chal';pad.className='pad busy';
      }
      continue;
    }
    // challenge phase: keep collecting anti-spoof / liveness scores and the IR check
    if(typeof f.real==='number')real.push(f.real);if(typeof f.live==='number')liv.push(f.live);
    if(irV&&irTries<40&&irTries%2===0){irTries++;try{var ri=await h.detect(irV);var fi=(ri.face||[]).filter(function(x){return (x.score||0)>0.5});if(fi.length===1)irHits++}catch(e){}}else if(irV)irTries++;
    var ch=chal[ci];say(ch.quiet&&Date.now()-t0<ch.quiet?'Hold still…':(chal.length>1?(ci+1)+'/'+chal.length+' · ':'')+ch.t);
    if(Date.now()-t0>9000){reset();say('Let\'s try again · మళ్ళీ ప్రయత్నిద్దాం');await sleep(900);continue}
    var done=false;
    if(ch.k==='blink'){if(/blink/.test(g))done=true}
    else if(ch.k==='turn'){if(Math.abs(ang.yaw-b0.yaw)>0.35)cs=1;if(cs&&Math.abs(ang.yaw-b0.yaw)<0.15)done=true}
    else if(ch.k==='nod'){if(Math.abs(ang.pitch-b0.pitch)>0.22)cs=1;if(cs&&Math.abs(ang.pitch-b0.pitch)<0.1)done=true}
    else if(ch.k==='mouth'){var m=g.match(/mouth (\d+)% open/);if(m&&+m[1]>=35)done=true}
    if(!done)continue;
    // same person after the action?
    var rf=await h.detect(v,FULL),ff=(rf.face||[])[0];if(ff&&typeof ff.real==='number')real.push(ff.real);if(ff&&typeof ff.live==='number')liv.push(ff.live);
    if(!ff||!ff.embedding||sim(Array.from(ff.embedding),mean(embs))<0.55){reset();say('Face changed. Let\'s start again');await sleep(900);continue}
    ci++;cs=null;t0=Date.now();
    if(ci<chal.length){await sleep(250);continue}
    verdict();
    return mean(embs);
  }
  function verdict(){
    var avgR=real.length?real.reduce(function(a,b){return a+b},0)/real.length:1,avgL=liv.length?liv.reduce(function(a,b){return a+b},0)/liv.length:1;
    if(avgR<(+c.realMin||0.5)||avgL<(+c.liveMin||0.5)){log('⚠️ Face kiosk: possible photo/screen refused (real '+avgR.toFixed(2)+', live '+avgL.toFixed(2)+')');throw new Error('Could not confirm a live face. Please ask at reception.')}
    if(irV&&irTries>=4&&irHits<2){log('⚠️ Face kiosk: no face in infrared (screen or photo?) refused');throw new Error('Could not confirm a live face (infrared). Please ask at reception.')}
  }
}
DRV.face={
  capture:function(){return faceCapture()},
  same:async function(c,a,b){return sim(a,b)>=(+c.thr||0.6)},
  score:function(a,b){return sim(a,b)},
  info:async function(){await huLoad();window._fpkH=await HU;await camOn();return 'Camera ready'+(irV?' · infrared ON':'')}
};
function kind(c){return c.scanner==='face'?'face2':'fp'}
function isFace(){return cfg().scanner==='face'}
function sgErr(n){return({54:'Timed out: no finger placed',55:'Scanner not found. Plug it in.',3:'Scanner not found. Plug it in.',10004:'SecuGen WebAPI licence/service problem',51:'Scanner not found. Plug it in.'})[n]||('Scanner error '+n)}
async function identify(c,tpl){ // 1:N — newest patients first, they are the likeliest to come back
  var d=DRV[c.scanner],k=kind(c),list=DB.filter(function(r){return (r.k||'fp')===k}).sort(function(a,b){return (b.at||0)-(a.at||0)});
  if(d.score){var best=null,bs=0;list.forEach(function(r){var x=d.score(tpl,r.t);if(x>bs){bs=x;best=r}});return bs>=(+c.thr||0.6)?best:null}
  for(var i=0;i<list.length;i++){
    if(await d.same(c,tpl,list[i].t))return list[i];
    if(i%20===19)setMsg('Checking… '+(i+1)+' / '+list.length);
  }
  return null;
}

/* ---------- screen ---------- */
var css=document.createElement('style');
css.textContent=
'#fpk{position:fixed;inset:0;z-index:2147482000;background:linear-gradient(160deg,#0c4a6e,#0f172a);color:#fff;display:none;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:1.2rem;font-family:inherit;-webkit-user-select:none;user-select:none}'+
'#fpk.on{display:flex}#fpk h1{margin:0 0 .2rem;font-size:clamp(1.3rem,4vw,2.2rem)}#fpk .sub{opacity:.8;margin:0 0 1.4rem;font-size:clamp(.85rem,2.4vw,1.1rem)}'+
'#fpk .pad{width:min(62vw,15rem);aspect-ratio:1;border-radius:50%;border:4px solid #38bdf8;display:flex;align-items:center;justify-content:center;font-size:clamp(4rem,16vw,7rem);cursor:pointer;background:#0ea5e91f;transition:.2s}'+
'#fpk .pad{overflow:hidden}#fpk .pad video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}'+
'#fpk .pad.busy{animation:fpkp 1.1s infinite;cursor:wait}#fpk .pad.ok{border-color:#22c55e;background:#22c55e26}#fpk .pad.bad{border-color:#f87171;background:#f8717126}'+
'@keyframes fpkp{50%{transform:scale(1.06);box-shadow:0 0 0 1.2rem #38bdf822}}'+
'#fpk .msg{min-height:3.2em;margin:1.2rem 0 .4rem;font-size:clamp(1rem,3vw,1.35rem);font-weight:700}'+
'#fpk .tok{font-size:clamp(3rem,14vw,6.5rem);font-weight:800;letter-spacing:.02em;line-height:1;margin:.3rem 0}'+
'#fpk .note{position:absolute;bottom:calc(.8rem + env(safe-area-inset-bottom));left:0;right:0;font-size:.72rem;opacity:.6;padding:0 1rem}'+
'#fpk .cnr{position:absolute;top:0;left:0;width:4.5rem;height:4.5rem}'+
'#fpk.win{inset:auto;top:50%;left:50%;transform:translate(-50%,-50%);width:min(94vw,26rem);max-height:94vh;border-radius:1.2rem;padding:1rem 1rem 3.6rem;box-shadow:0 0 0 100vmax #0009}#fpk.win .cnr,#fpk.win .tm{display:none}#fpk.win .pad{width:min(70vw,13rem)}#fpk.win h1{font-size:1.15rem}#fpk .x{display:none;position:absolute;top:.5rem;right:.6rem;background:#fff2;color:#fff;border:0;border-radius:50%;width:2.2rem;height:2.2rem;font-size:1.1rem;min-height:0;padding:0}#fpk.win .x{display:block}#fpk .hand{display:none;margin-top:.4rem;background:transparent;color:#bae6fd;border:1px solid #bae6fd66;font-size:.8rem;min-height:2rem;padding:.25rem .7rem}#fpk.win .hand{display:inline-block}#fpk.win .note{position:static;margin:.6rem 0 0;padding:0}#fpk.win{padding-bottom:1rem;overflow:auto}#fpk.win .sub{margin-bottom:.8rem}'+
'body.fpk-on .sw-ov{z-index:2147482500!important}body.fpk-on .sw-tst{z-index:2147482600!important}'+
'#fpk .tm{position:absolute;top:.7rem;right:1rem;font-size:.85rem;opacity:.7}';
document.head.appendChild(css);
var el,pad,msg,busy=false,taps=[],resetT=null;
function mount(){
  if(el)return;
  el=document.createElement('div');el.id='fpk';
  el.innerHTML='<div class="cnr" aria-hidden="true"></div><div class="tm" id="fpkTm"></div><button type="button" class="x" id="fpkX" aria-label="Close">✕</button>'+
    '<h1 id="fpkH"></h1><p class="sub" id="fpkSub">Put your <b>right thumb</b> on the scanner, then tap the circle · కుడి బొటనవేలు స్కానర్ మీద ఉంచి, వృత్తాన్ని నొక్కండి</p>'+
    '<div class="pad" id="fpkPad" role="button" tabindex="0">👆</div><div class="msg" id="fpkMsg"></div><button type="button" class="hand" id="fpkHand">No camera? Register by hand</button>'+
    '<p class="note" id="fpkNote">One token per person per day. Your fingerprint is kept only on this clinic computer to recognise you on your next visit. It is not shared or used for anything else. Prefer not to? Please ask at reception.</p>';
  document.body.appendChild(el);
  pad=el.querySelector('#fpkPad');msg=el.querySelector('#fpkMsg');
  el.querySelector('#fpkX').onclick=function(){closeWin()};el.querySelector('#fpkHand').onclick=function(){closeWin();byHand()};
  pad.onclick=scan;pad.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();scan()}};
  el.querySelector('.cnr').onclick=function(){var n=Date.now();taps=taps.filter(function(x){return n-x<3000});taps.push(n);if(taps.length>=5){taps=[];leave()}};
  setInterval(function(){var t=document.getElementById('fpkTm');if(t&&el.classList.contains('on'))t.textContent=new Date().toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})},10000);
}
function setMsg(h){msg.innerHTML=h}
function icon(x){if(isFace()&&camV){if(!pad.contains(camV)){pad.innerHTML='';pad.appendChild(camV)}return}pad.textContent=x}
function idle(){clearTimeout(resetT);busy=false;pad.className='pad';icon('👆');setMsg('Ready');if(isFace()&&el&&el.classList.contains('on'))setTimeout(function(){if(!busy)scan()},300)}
function later(ms,done){clearTimeout(resetT);resetT=setTimeout(win&&done?closeWin:idle,win&&done?Math.min(ms||9000,4000):(ms||9000))}

var win=false,winOrig=null,mode='reg',qrWas=false;
async function start(opt){
  opt=opt||{};mode=opt.entry?'entry':'reg';
  if(mode==='entry'){qrWas=!!(document.getElementById('scan')&&document.getElementById('scan').classList.contains('on'));try{await A.stop()}catch(e){}} // the QR scanner holds the same webcam
  win=true; // full-screen kiosk removed: always the small window inside Register
  if(!window.SCC_READY||(S.vault&&!CR.key))return tst('Log in first, then start the kiosk','warning');
  if(typeof ROLE==='undefined'||!ROLE)return tst('Log in first, then start the kiosk','warning');
  var c=cfg();
  try{await load()}catch(e){return tst('Log in first, then start the kiosk','warning')}
  mount();el.querySelector('#fpkH').textContent=(S.cfg&&S.cfg.name)||'Clinic';
  var fm=c.scanner==='face';
  el.querySelector('#fpkSub').innerHTML=fm?'Look at the camera and follow the instructions · కెమెరా వైపు చూసి సూచనలు పాటించండి':'Put your <b>right thumb</b> on the scanner, then tap the circle · కుడి బొటనవేలు స్కానర్ మీద ఉంచి, వృత్తాన్ని నొక్కండి';
  el.querySelector('#fpkNote').textContent='One token per person per day. '+(fm?'Your face is turned into a number pattern (no photo is kept)':'Your fingerprint is kept')+' only on this clinic device, to recognise you on your next visit. It is not shared or used for anything else. Prefer not to? Please ask at reception.';
  el.querySelector('#fpkHand').style.display=mode==='entry'?'none':'';
  el.classList.toggle('win',win);el.querySelector('#fpkH').textContent=mode==='entry'?'🙂 Scan Face · entry check':win?'🙂 Face registration · ముఖ నమోదు':((S.cfg&&S.cfg.name)||'Clinic');
  el.classList.add('on');document.body.classList.add('fpk-on');pad.className='pad';pad.textContent=fm?'🙂':'👆';
  setMsg(fm?'Starting camera…':'Connecting to scanner…');
  try{setMsg(E(await DRV[c.scanner].info(c)));idle()}catch(e){setMsg('⚠️ '+E(e.message)+'<br><small style="font-weight:400;opacity:.8">Admin: check the kiosk setup</small>')}
  if(win)return;
  log('Fingerprint kiosk started ('+c.scanner+')');
  try{var d=document.documentElement;(d.requestFullscreen||d.webkitRequestFullscreen).call(d)}catch(e){}
  if(window.Kiosk&&Kiosk.on&&Kiosk.on())try{Kiosk.full()}catch(e){}
}
function closeWin(){if(!win||!el)return;capGen++;clearTimeout(camT);camT=setTimeout(camOff,45000);clearTimeout(resetT);busy=false;el.classList.remove('on','win');document.body.classList.remove('fpk-on');win=false;if(mode==='entry'&&qrWas&&document.getElementById('scan').classList.contains('on'))setTimeout(function(){try{A.start()}catch(e){}},300);mode='reg'}
async function byHand(){ // emergency: no face (camera broken)
  if(!winOrig)return;
  if(only()&&ROLE!=='adm'){if(!(await adminOk('Tokens are given only after face registration. Emergency only (camera not working): to make a token by hand,')))return;}
  allow=true;try{return await winOrig.apply(A,[])}finally{allow=false}
}
async function leave(){
  if(win)return closeWin();
  if(ROLE!=='adm'){
    var r=await Swal.fire({title:'Close the token kiosk?',html:'<input id="fpkPin" type="password" inputmode="numeric" maxlength="6" autocomplete="off" class="swal2-input" placeholder="Admin PIN">',showCancelButton:true,confirmButtonText:'Close',
      preConfirm:function(){return (document.getElementById('fpkPin')||{}).value||''}});
    if(!r.isConfirmed)return;
    var ok=false;try{ok=await chk('pin',String(r.value))}catch(e){}
    if(!ok){try{G.fail('PIN')}catch(e){}tst('Wrong Admin PIN','error');log('Fingerprint kiosk: wrong Admin PIN at exit');return}
    try{G.good()}catch(e){}
  }
  capGen++;camOff();el.classList.remove('on');document.body.classList.remove('fpk-on');clearTimeout(resetT);log('Fingerprint kiosk closed');
  try{if(!(window.Kiosk&&Kiosk.on&&Kiosk.on())&&document.fullscreenElement)document.exitFullscreen()}catch(e){}
}

function todaysToken(rec){ // the token this finger already got today, if it is still in today's list
  var d=td();if(rec.ld!==d)return null;
  return (S.q||[]).find(function(p){return p.id===rec.lq&&p.scanDate===d})||(S.arch||[]).find(function(p){return p.id===rec.lq&&p.scanDate===d})||{tokenNo:rec.lt,status:'?'};
}
async function scan(){
  if(busy)return;busy=true;clearTimeout(resetT);
  var c=cfg(),drv=DRV[c.scanner];
  if(isFace()){pad.className='pad';setMsg('Look at the camera · కెమెరా వైపు చూడండి')}else{pad.className='pad busy';icon('🖐');setMsg('Keep your thumb on the scanner…')}
  var tpl;
  try{tpl=await drv.capture(c)}catch(e){
    if(e.message==='cancel')return idle();
    pad.className='pad bad';icon('✋');setMsg('⚠️ '+E(e.message));later(5000);return}
  setMsg('Checking…');
  if(mode==='entry')return entry(c,tpl);
  var rec=null;
  try{rec=await identify(c,tpl)}catch(e){pad.className='pad bad';icon('✋');setMsg('⚠️ '+E(e.message));later(5000);return}
  // already has a token today? check this laptop's list AND today's tokens from every device
  var have=rec?todaysToken(rec):null,tm=null;
  if(!have&&kind(c)==='face2'){tm=await todayMatch(c,tpl);if(tm&&tm.hit)have=tm.p}
  if(have)return repeatVisit(c,rec,tpl,have);
  if(rec)return issue(c,rec,null,{dupOf:tm&&tm.near?tm.p:null});
  var who={name:'',phone:''};
  if(c.ask){
    busy=true;
    var r=await Swal.fire({title:'New patient · కొత్త పేషెంట్',
      html:'<input id="fpkN" class="swal2-input" placeholder="Name (optional) · పేరు" autocomplete="off"><input id="fpkP" class="swal2-input" inputmode="tel" maxlength="10" placeholder="Mobile (optional)">',
      confirmButtonText:'Get token',showDenyButton:true,denyButtonText:'Skip',showCancelButton:true,cancelButtonText:'Cancel',allowOutsideClick:false,timer:60000,timerProgressBar:true,
      preConfirm:function(){return{name:(document.getElementById('fpkN').value||'').trim().slice(0,60),phone:(document.getElementById('fpkP').value||'').replace(/\D/g,'').slice(-10)}}});
    if(r.isDismissed&&r.dismiss==='cancel')return idle();
    if(r.isConfirmed)who=r.value;
  }
  if(who.phone){var dup=(S.q||[]).find(function(p){return p.phone===who.phone&&p.scanDate===td()&&p.status!=='No-Show'});
    if(dup){pad.className='pad bad';icon('✋');setMsg('This mobile number already has token<div class="tok">'+E(dup.tokenNo)+'</div><small>One token per person per day. Please ask at reception.</small>');
      log('Fingerprint kiosk: refused 2nd token for same mobile ('+dup.tokenNo+')');later(8000,1);return}}
  rec={id:(crypto.randomUUID?crypto.randomUUID():Date.now()+''+Math.random()).replace(/[^A-Za-z0-9_.-]/g,''),k:kind(c),t:tpl,name:who.name,phone:who.phone,at:Date.now()};
  DB.push(rec);
  issue(c,rec,true,{dupOf:tm&&tm.near?tm.p:null});
}
async function issue(c,rec,isNew,x){
  x=x||{};
  try{
    // 2nd-visit fee if the last visit was within the clinic's window
    var vt='1st';
    if(rec.ld){var days=Math.round((new Date(td()+'T00:00:00')-new Date(rec.ld+'T00:00:00'))/864e5);if(days<=((S.cfg&&S.cfg.win)||10))vt='2nd'}
    var n=S.ctr;while(S.q.some(function(p){return p.tokenNo===pad3(n)&&p.scanDate===td()}))n++;
    n=await A.wkNo(n);
    var ft=null;try{if(kind(c)==='face2'&&CR.key)ft=await CR.enc(q8(rec.t))}catch(e){}
    var nm=(rec.name||'')+(x.rep?' (2nd time today)':'');
    var t=A.add({ft:ft||undefined,rep:x.rep?x.rep.tokenNo:undefined,repBy:x.rep?ROLE:undefined,dupOf:x.dupOf?x.dupOf.tokenNo:undefined,tokenNo:pad3(n),name:nm,visitType:vt,fee:S.fees[vt==='1st'?0:1],cardDate:td(),source:'finger',phone:rec.phone||undefined,fp:rec.id});
    rec.ld=td();rec.lt=t.tokenNo;rec.lq=t.id;
    await store();
    log((x.rep?'⚠️ 2nd visit SAME DAY (Admin PIN) → '+t.tokenNo+', first token '+x.rep.tokenNo:'Face registration: '+(isNew?'new':'returning')+' patient → '+t.tokenNo)+(x.dupOf?' · ⚠️ looks like '+x.dupOf.tokenNo:''));
    pad.className='pad ok';icon('✅');
    setMsg((x.rep?'2nd visit today'+(rec.name?' · '+E(rec.name):'')+'. Your token':(isNew?'Welcome':'Welcome back')+(rec.name?', '+E(rec.name):'')+'! Your token')+'<div class="tok">'+E(t.tokenNo)+'</div><small>'+(x.rep?'Marked: 2nd time today':vt==='2nd'?'Review visit':'')+'</small>');
    if(c.print){try{A.card(t,c.style||S.cfg.cardStyle)}catch(e){console.warn(e)}}
    later(9000,1);
  }catch(e){
    console.warn('fpk issue',e);
    if(isNew)DB=DB.filter(function(x){return x!==rec});
    pad.className='pad bad';icon('✋');setMsg('⚠️ Could not make a token. Please ask at reception.');later(6000);
  }
}
async function todayMatch(c,tpl){ // best match among today's tokens on all devices
  var d=td(),list=(S.q||[]).concat(S.arch||[]).filter(function(p){return p.scanDate===d}),best=null,bs=0,thr=+c.thr||0.6;
  for(var i=0;i<list.length;i++){var f=await faceOf(list[i]);if(!f)continue;var v=sim(tpl,f);if(v>bs){bs=v;best=list[i]}}
  if(!best)return null;
  return{p:best,s:bs,hit:bs>=thr,near:bs<thr&&bs>=thr-0.1};
}
function repeatVisit(c,rec,tpl,have){
  var now=have.id&&S.act===have.id;
  pad.className='pad ok';icon(now?'🟢':'✅');
  if(have.id){have.fpAt=Date.now();have.fpN=(have.fpN||0)+1}
  var done=have.status==='Completed'||have.status==='No-Show'||have.status==='Cancelled';
  setMsg('Already registered today'+(rec&&rec.name?' · '+E(rec.name):have.name?' · '+E(have.name):'')+'<div class="tok">'+E(have.tokenNo)+'</div>'+
    (done?'<small>Status: '+E(have.status)+'. One token per person per day.</small>':now?'<b style="color:#4ade80">Your turn now: please go in · లోపలికి వెళ్ళండి</b>':'<small>Only this token is yours. One token per person per day.</small>')+
    '<br><button type="button" id="fpkAgain" style="margin-top:.5rem;background:#fff2;color:#fff;border:1px solid #fff6;min-height:2rem;font-size:.8rem;padding:.25rem .7rem">Another visit today (Admin PIN)</button>');
  log('Face registration: same person again, no new token ('+have.tokenNo+', '+(have.status||'?')+')');
  try{save()}catch(e){}
  var b=document.getElementById('fpkAgain');
  if(b)b.onclick=async function(){
    clearTimeout(resetT);
    if(!(await adminOk('This patient already has '+have.tokenNo+' today. A second token will be marked "2nd time today".'))){later(4000,1);return}
    if(!rec){ // face known only from another device's token: keep it here too
      rec={id:(crypto.randomUUID?crypto.randomUUID():Date.now()+''+Math.random()).replace(/[^A-Za-z0-9_.-]/g,''),k:kind(c),t:tpl,name:(have.name||'').replace(/ \(2nd time today\)$/,''),phone:have.phone||'',at:Date.now()};
      DB.push(rec);
    }
    issue(c,rec,false,{rep:have});
  };
  clearTimeout(resetT);resetT=setTimeout(closeWin,12000);
}
function pad3(n){return 'OPD-'+String(n).padStart(3,'0')}
function tnum(p){return +String(p.tokenNo||'').replace(/\D/g,'')||0}
function tses(p){return (String(p.tokenNo||'').match(/^([A-Z])-\d/)||[])[1]||''}

/* ---------- setup (Admin) ---------- */
async function setup(){
  if(typeof ROLE==='undefined'||ROLE!=='adm')return tst('Admin only','warning');
  var c=cfg(),n=0;try{n=(await load()).length}catch(e){}
  var opt=function(v,t){return '<option value="'+v+'"'+(c.scanner===v?' selected':'')+'>'+t+'</option>'};
  var r=await Swal.fire({title:'🙂 Face recognition',width:560,showCancelButton:true,showDenyButton:n>0,denyButtonText:'Delete all '+n+' saved faces',confirmButtonText:'Save',
    html:'<div style="text-align:left;font-size:.85rem;line-height:1.45">'+
      '<p class="m">Register Walk-in scans the patient\'s face; each face gets <b>one token per day</b>. Face data stays only on this device ('+n+' saved).</p>'+
      '<label style="display:block;background:#ecfeff;border-radius:.6rem;padding:.5rem;margin-bottom:.5rem"><input type="checkbox" id="fkOn" style="width:auto"'+(c.on?' checked':'')+'> <b>Use face recognition on THIS device</b> (the reception laptop). Register Walk-in will then scan the patient\'s face before giving a token.</label>'+
      '<select id="fkS" style="display:none"><option value="face" selected>face</option></select>'+
      '<div style="display:none"><label>Scanner service address</label><input id="fkU" class="swal2-input" style="margin:.3rem 0;width:100%;box-sizing:border-box" placeholder="'+E(URLS[c.scanner]||'')+'" value="'+E(c.url)+'"></div>'+
      '<label><input type="checkbox" id="fkL" style="width:auto"'+(c.live!==false?' checked':'')+'> Face: liveness checks (random actions + anti-photo/screen). Keep ON.</label><br>'+
      '<div id="fkCamBox"><label>Camera</label><select id="fkC" class="swal2-select" style="width:100%;margin:.3rem 0"><option value="">Default (front camera)</option></select>'+
      '<label>Infrared camera (Level 2, optional)</label><select id="fkI" class="swal2-select" style="width:100%;margin:.3rem 0"><option value="">None</option></select>'+
      '<div id="fkPrev" style="display:flex;gap:.4rem;margin:.3rem 0"></div>'+
      '<button type="button" id="fkIT" class="swal2-confirm swal2-styled" style="background:#475569;margin:.2rem 0">Test infrared camera</button><p id="fkIR" class="m" style="font-size:.8rem"></p></div>'+
      '<label><input type="checkbox" id="fkSt" style="width:auto"'+(c.strict?' checked':'')+'> Strict mode: 2 random actions (slower; use only if you suspect cheating)</label><br>'+
      '<label><input type="checkbox" id="fkA" style="width:auto"'+(c.ask?' checked':'')+'> Ask new patients for name and mobile (optional for them)</label><br>'+
      '<label><input type="checkbox" id="fkP" style="width:auto"'+(c.print?' checked':'')+'> Print the token card</label><br>'+
      '<label><input type="checkbox" id="fkO" style="width:auto"'+(only()?' checked':'')+'> <b>Tokens ONLY by face registration</b> (optional; whole clinic, all devices; batch cards still work): any token made by hand, by card scan or typed number needs the Admin PIN</label>'+
      '<p class="m" style="margin:.5rem 0 0"><b>Stopping resold tokens:</b> turn on Kiosk tokens only, keep the Admin PIN with the doctor, and check <b>🛡 Today\'s token audit</b> daily.</p>'+
      '<details style="margin-top:.6rem"><summary><b>How it works</b></summary><p>Works with the laptop webcam. The patient looks at the camera and does two random actions it asks for (blink, turn head, nod, open mouth). A photo or a recorded video cannot follow random instructions, and an anti-spoof check rejects photos and phone screens.</p><p><b>Mounting (matters as much as the software):</b> fix the tablet/phone on a stand at face height (about 1.5 m), in front of a plain wall, with light falling on the face from the front. Not facing a window. Do not let staff hold the device.</p><p>The first start downloads the face module (about 15 MB) once.</p></details>'+
      '<details><summary><b>Level 2: infrared camera</b></summary><p>A Windows Hello webcam has a second, infrared camera. Phone and monitor screens show nothing in infrared, so screen replays are refused. Plug it into the reception Windows PC, then pick its "IR" camera above and tap <b>Test infrared camera</b>. If the IR picture is missing or black, this browser cannot use it: try Firefox, or return the camera.</p></details>'+
      
      '<button type="button" id="fkT" class="swal2-confirm swal2-styled" style="background:#0f766e;margin:.6rem 0 0">Test scanner</button><p id="fkR" class="m"></p></div>',
    didOpen:function(){
      var s=document.getElementById('fkS'),u=document.getElementById('fkU');
      s.onchange=function(){u.placeholder=URLS[s.value]||''};
      var fc=document.getElementById('fkC'),fi=document.getElementById('fkI');
      var fill=async function(){try{var t=await navigator.mediaDevices.getUserMedia({video:true});t.getTracks().forEach(function(x){x.stop()})}catch(e){}
        try{var ds=(await navigator.mediaDevices.enumerateDevices()).filter(function(d){return d.kind==='videoinput'});
          ds.forEach(function(d,i){var n=d.label||('Camera '+(i+1));[fc,fi].forEach(function(sel){var op=document.createElement('option');op.value=d.deviceId;op.textContent=n+(/ir|infra/i.test(n)?'  ← infrared?':'');sel.appendChild(op)})});
          fc.value=c.cam||'';fi.value=c.ir||'';
          document.getElementById('fkIR').textContent=ds.length+' camera(s) visible to this browser'+(ds.some(function(d){return /ir|infra/i.test(d.label)})?'':' · no infrared camera listed');
        }catch(e){}};
      fill();
      document.getElementById('fkIT').onclick=async function(){var o=document.getElementById('fkIR'),pv=document.getElementById('fkPrev');pv.innerHTML='';
        if(!fi.value){o.textContent='Pick the infrared camera first';return}
        o.textContent='Opening…';var a=null,b=null;
        try{a=await openCam(fc.value||'');b=await openCam(fi.value);
          [a.v,b.v].forEach(function(x){x.style.cssText='width:48%;border-radius:.5rem;background:#000';pv.appendChild(x)});
          await sleep(1500);var Lb=light(b.v),h=null;try{h=await huLoad()}catch(e){}
          var fn=0;if(h){for(var k=0;k<4;k++){var rr=await h.detect(b.v);if((rr.face||[]).some(function(f){return f.score>0.5}))fn++;await sleep(200)}}
          o.innerHTML=(Lb<12?'❌ Infrared picture is black (the IR light is not switching on for the browser).':fn>=2?'✅ Infrared works: a face is visible in infrared. Level 2 is ON when you save.':'⚠️ Infrared picture opens but no face found. Sit in front of it and test again.')+'<br><small>Left: normal camera · Right: infrared</small>';
        }catch(e){o.textContent='❌ '+e.message}
        setTimeout(function(){[a,b].forEach(function(x){try{x&&x.st.getTracks().forEach(function(t){t.stop()})}catch(e){}})},8000)};
      document.getElementById('fkT').onclick=async function(){var o=document.getElementById('fkR');o.textContent='Testing…';
        var cc=Object.assign({},c,{scanner:s.value,url:u.value.trim()});
        try{o.textContent='✅ '+(await DRV[cc.scanner].info(cc))}catch(e){o.textContent='❌ '+e.message}};
    },
    preConfirm:function(){return{on:document.getElementById('fkOn').checked,scanner:document.getElementById('fkS').value,url:document.getElementById('fkU').value.trim(),ask:document.getElementById('fkA').checked,live:document.getElementById('fkL').checked,strict:document.getElementById('fkSt').checked,cam:document.getElementById('fkC').value,ir:document.getElementById('fkI').value,print:document.getElementById('fkP').checked,only:document.getElementById('fkO').checked}}});
  if(r.isDenied){
    var y=await Swal.fire({title:'Delete all saved faces?',text:'Patients will be treated as new next time. Tokens and records are not touched.',icon:'warning',showCancelButton:true,confirmButtonText:'Delete',confirmButtonColor:'#dc2626'});
    if(y.isConfirmed){DB=[];await store();log('Fingerprint kiosk: all fingerprints deleted');tst('Fingerprints deleted','success')}
    return;
  }
  if(!r.isConfirmed)return;
  var wasOnly=only();S.fpOnly=!!r.value.only;delete r.value.only;if(wasOnly!==S.fpOnly){S.rxMetaAt=Date.now();log('Face-registration-only tokens turned '+(S.fpOnly?'ON':'OFF')+' (Admin)');try{commit()}catch(e){}try{CloudSync.metaPut&&CloudSync.metaPut()}catch(e){}}
  if((c.live!==false)!==r.value.live)log('⚠️ Face liveness checks turned '+(r.value.live?'ON':'OFF')+' (Admin)');
  camOff();if((c.ir||'')!==(r.value.ir||''))log('Face kiosk infrared camera '+(r.value.ir?'set':'removed')+' (Admin)');
  if(!!c.on!==!!r.value.on)log('Face recognition '+(r.value.on?'switched ON':'switched OFF')+' on this device (Admin)');
  setCfg(Object.assign(c,r.value));addButtons();log('Face recognition settings saved');tst('Saved','success');
}
async function forget(qid){ // remove one patient's fingerprint (by queue entry)
  await load();var b=DB.length;DB=DB.filter(function(x){return x.lq!==qid});if(DB.length!==b){await store();log('Fingerprint deleted for one patient');return true}return false}

/* ---------- anti-resale (staff) ----------
   S.fpOnly (clinic-wide, synced to every device): tokens may only come from the fingerprint kiosk.
   Every other way of making a token (Register patient, scanning a pre-printed card, typing a number)
   needs the Admin PIN, and is stamped with who made it.
   Hand-made tokens, out-of-turn calls and bursts of kiosk tokens go to the clinic log and to
   "Today's token audit" (Doctor/Admin). */
var allow=false,wrapped=false;
function only(){return !!(typeof S!=='undefined'&&S.fpOnly)}
async function adminOk(why,title){
  var r=await Swal.fire({title:title||'🔒 Admin PIN needed',html:'<p class="m" style="font-size:.85rem">'+E(why)+' Enter the <b>Admin PIN</b>.</p><input id="fpkAp" type="password" inputmode="numeric" maxlength="6" autocomplete="off" class="swal2-input" placeholder="Admin PIN">',
    showCancelButton:true,confirmButtonText:'OK',preConfirm:function(){return (document.getElementById('fpkAp')||{}).value||''}});
  if(!r.isConfirmed)return false;
  var ok=false;try{ok=await chk('pin',String(r.value))}catch(e){}
  if(!ok){try{G.fail('PIN')}catch(e){}log('⚠️ Hand-made token BLOCKED: wrong Admin PIN ('+ROLE+' login)');try{save()}catch(e){}tst('Wrong Admin PIN','error');return false}
  try{G.good()}catch(e){}return true;
}
function wrap(){
  if(wrapped||typeof A==='undefined'||!A.add)return;wrapped=true;
  var add=A.add,walkin=A.walkin,scanF=A.scan;
  A.add=function(o){
    o=Object.assign({},o);
    o.by=(typeof ROLE!=='undefined'&&ROLE)||'?';
    if(o.source!=='finger'&&only()&&ROLE!=='adm'&&!allow){
      log('⚠️ BLOCKED hand-made token '+(o.tokenNo||'')+' ('+o.by+' login, source '+(o.source||'?')+')');try{save()}catch(e){}
      tst('Tokens are given only after face registration on the reception laptop','error');
      throw new Error('Fingerprint tokens only');
    }
    if(allow==='card'){o.card=1;if(curCard){o.cardKey=curCard;var ck=String(curCard).match(/:([A-Z])(\d+)$/);if(ck&&/^OPD-/.test(String(o.tokenNo||'')))o.tokenNo=ck[1]+'-'+String(+ck[2]).padStart(3,'0')}} // session card keeps its letter even on a half-updated appelse if(o.source!=='finger')o.hm=allow?'pin':'1';
    if(o.source!=='finger'&&o.phone){ // hand-made token for a mobile that already has one today = 2nd time today
      var d0=(S.q||[]).concat(S.arch||[]).find(function(p){return p.phone===o.phone&&p.scanDate===td()&&p.status!=='Cancelled'});
      if(d0&&!o.rep){o.rep=d0.tokenNo;o.repBy=o.by;o.name=(o.name||'')+' (2nd time today)';log('⚠️ 2nd visit SAME DAY (hand-made, same mobile as '+d0.tokenNo+')')}
    }
    var t=add.call(A,o);
    if(o.card&&o.cardKey){(S.usedCards=S.usedCards||{})[o.cardKey]={t:t.tokenNo,d:td(),at:Date.now()};for(var uk in S.usedCards)if(Date.now()-(S.usedCards[uk].at||0)>60*864e5)delete S.usedCards[uk];S.rxMetaAt=Date.now();try{window.CloudSync&&CloudSync.metaPut&&setTimeout(function(){CloudSync.metaPut()},400)}catch(e){}}
    if(o.card)log('Batch card registered '+t.tokenNo+' ('+o.by+')');
    if(o.card&&entryOn()&&entryRole())setTimeout(function(){enterNow(t)},50);else if(o.source!=='finger')log('Hand-made token '+t.tokenNo+' by '+o.by+(allow?' (Admin PIN)':''));
    return t;
  };
  winOrig=walkin;
  A.walkin=async function(){
    var c=cfg();
    if(c.on&&c.scanner==='face'){ // this device registers faces: ➕ Register opens the face window
      if(el&&el.classList.contains('on'))return;
      return start({win:true});
    }
    if(!only()||ROLE==='adm')return walkin.apply(A,arguments);
    if(!(await adminOk('Tokens are given only after the patient\'s face is registered on the reception laptop. Emergency only (camera not working): to make a token by hand,')))return;
    allow=true;try{return await walkin.apply(A,arguments)}finally{allow=false}
  };
  A.scan=async function(raw,src){
    // pre-printed batch cards (QR scan or typed card number) register as before: no face, no PIN.
    // They are counted against the printed batches in Today's token audit.
    if(raw&&!/^SCC[01]\./.test(String(raw).trim())){
      // the camera reads the same card many times a second: handle it once
      var key=String(raw).trim();if(cardBusy||(key===lastCard&&Date.now()-lastCardAt<6000))return;
      lastCard=key;lastCardAt=Date.now();cardBusy=true;
      try{
      var pt=String(qrRead(raw)).trim().split('|'),dg=(pt[0]||'').replace(/\D/g,''),sl=(String(pt[0]||'').trim().toUpperCase().match(/^([A-Z])-\d+$/)||[])[1]||'',tk=dg?(sl?sl+'-'+String(+dg).padStart(3,'0'):pad3(+dg)):'',cd=pt[1]||'',bid=String(pt[2]||'').toUpperCase();
      var ex=tk&&(S.q||[]).find(function(p){return p.tokenNo===tk&&p.scanDate===td()});
      if(ex&&entryOn()&&entryRole()){
        if(ex.status==='Waiting'){enterNow(ex);return}
        Swal.fire({icon:'info',title:ex.tokenNo+' already entered',html:(ex.name?E(ex.name)+'<br>':'')+'<span class="m">'+E(ex.status)+(ex.entered||ex.calledAtTimestamp?' · entered at '+E(ft(ex.entered||ex.calledAtTimestamp)):'')+'</span>',timer:2600,showConfirmButton:false});
        log('Card scanned again: '+ex.tokenNo+' already '+ex.status+' (no double entry)');return;
      }
      if(tk&&!ex){ // a new card, not a token already in today's list
        curCard=(bid||('D'+(cd||td())))+':'+sl+(+dg);
        var used=(S.usedCards||{})[curCard];
        var why=used?'this card was already used for '+used.t+' on '+used.d+' (no double entry)':cardProblem(+dg,cd,bid,src,sl);
        if(why){
          log('🚫 Card refused '+tk+': '+why);try{save()}catch(e){}
          if(!(await adminOk('Card '+tk+' cannot be used: '+why+'.','🚫 Card not valid')))return;
          log('⚠️ Card '+tk+' accepted with Admin PIN despite: '+why);
        }
      }
      allow='card';try{return await scanF.apply(A,arguments)}finally{allow=false}
      }finally{cardBusy=false;lastCardAt=Date.now();curCard=''}
    }
    return scanF.apply(A,arguments);
  };
}

/* ---------- today's token audit ---------- */
async function audit(){
  if(ROLE!=='doc'&&ROLE!=='adm')return tst('Doctor or Admin only','warning');
  var d=td(),q=(S.q||[]).concat(S.arch||[]).filter(function(p){return p.scanDate===d}).sort(function(a,b){return tses(a)<tses(b)?-1:tses(a)>tses(b)?1:tnum(a)-tnum(b)});
  var n=function(p){return tnum(p)};
  var bt=(S.batches||[]).filter(function(b){return b.date===d||dk(new Date(b.at))===d});
  var used=q.filter(function(p){return p.card}),inB=function(p){var k=n(p),z=tses(p);return bt.some(function(b){return (b.ses||'')===z&&k>=b.from&&k<=b.to})};
  var printed=bt.reduce(function(a,b){return a+(+b.n||0)},0),usedIn=used.filter(inB).length,outB=used.filter(function(p){return !inB(p)});
  var hand=q.filter(function(p){return p.source!=='finger'&&!p.card}),rep=q.filter(function(p){return p.rep}),dup=q.filter(function(p){return p.dupOf});
  var seen=q.filter(function(p){return p.calledAtTimestamp});
  // out of turn: called while a lower-numbered token was still waiting (not marked late/no-show before)
  var jump=seen.filter(function(p){return q.some(function(o){return n(o)<n(p)&&o.scannedAt<p.calledAtTimestamp&&(!o.calledAtTimestamp||o.calledAtTimestamp>p.calledAtTimestamp)&&o.status!=='No-Show'&&!o.lateShift})});
  // bursts: 4+ fingerprint tokens within 3 minutes (one person using several fingers / friends)
  var fq=q.filter(function(p){return p.source==='finger'}).sort(function(a,b){return a.scannedAt-b.scannedAt}),burst=[];
  for(var i=0;i+3<fq.length;i++)if(fq[i+3].scannedAt-fq[i].scannedAt<180e3)burst.push(fq[i].tokenNo+'–'+fq[i+3].tokenNo+' at '+ft(fq[i].scannedAt));
  var li=function(a,f){return a.length?'<ul style="margin:.2rem 0 .6rem;padding-left:1.1rem">'+a.map(function(p){return '<li>'+f(p)+'</li>'}).join('')+'</ul>':'<p class="m" style="margin:.2rem 0 .6rem">None ✅</p>'};
  Swal.fire({title:'🛡 Today\'s token audit',width:600,html:'<div style="text-align:left;font-size:.85rem">'+
    '<p><b>'+q.length+'</b> tokens · <b>'+(q.length-hand.length)+'</b> by fingerprint · <b>'+hand.length+'</b> hand-made · kiosk-only rule: <b>'+(only()?'ON':'OFF')+'</b></p>'+
    '<b>A4 batch cards</b><p class="m" style="margin:.2rem 0 .3rem">Printed for today: <b>'+printed+'</b>'+(bt.length?' ('+bt.map(function(b){var c=function(k){return b.ses?b.ses+'-'+String(k).padStart(3,'0'):pad3(k)};return (b.sesName?E(b.sesName)+' ':'')+c(b.from)+'–'+c(b.to)+' by '+E(b.by||'?')+' at '+ft(b.at)}).join('; ')+')':'')+' · registered: <b>'+usedIn+'</b> · not used: <b>'+Math.max(0,printed-usedIn)+'</b></p>'+
    (outB.length?'<p class="m" style="margin:0 0 .6rem;color:#991b1b">⚠️ Card tokens not from any batch printed today: '+outB.map(function(p){return E(p.tokenNo)}).join(', ')+'</p>':'')+
    '<b style="color:#991b1b">2nd visit the same day</b>'+li(rep,function(p){return E(p.tokenNo)+' '+E(p.name||'')+' · first token '+E(p.rep)+(p.source==='finger'?' · Admin PIN used on '+E(p.repBy||'?')+' login':' · hand-made by '+E(p.repBy||'?'))})+
    '<b style="color:#991b1b">Possible same person (face looks like another token today)</b>'+li(dup,function(p){return E(p.tokenNo)+' '+E(p.name||'')+' ≈ '+E(p.dupOf)})+
    '<b>Hand-made tokens</b>'+li(hand,function(p){return E(p.tokenNo)+' '+E(p.name||'')+' · by '+E(p.by||'?')+(p.hm==='pin'?' (Admin PIN)':'')+' · '+ft(p.scannedAt)})+
    '<b>Called out of turn</b>'+li(jump,function(p){return E(p.tokenNo)+' called at '+ft(p.calledAtTimestamp)+' while a lower number was waiting'})+
    '<b>Many kiosk tokens in a few minutes</b>'+(burst.length?'<ul style="margin:.2rem 0;padding-left:1.1rem">'+burst.map(function(x){return '<li>'+E(x)+'</li>'}).join('')+'</ul>':'<p class="m" style="margin:.2rem 0">None ✅</p>')+
    '<p class="m" style="margin-top:.6rem">Full details are in the clinic log.</p></div>'});
}

// printed A4 cards work only if their batch (ID inside the QR) was printed today, after the last reset/delete
var cardBusy=false,lastCard='',lastCardAt=0,curCard='';
function cardProblem(num,cd,bid,src,sl){
  sl=sl||'';var d=td(),vb=(S.batches||[]).filter(function(b){return (b.at||0)>(S.wipeAt||0)&&b.date===d&&(b.ses||'')===sl});
  if(cd&&cd!==d)return 'it is dated '+cd+', not today (old card)';
  if(bid){
    var b=vb.find(function(x){return String(x.id).toUpperCase()===bid});
    if(!b){
      if((S.deadBatches||[]).some(function(x){return String(x).toUpperCase()===bid}))return 'its batch '+bid+' was cancelled by a reset/delete';
      var known=(S.batches||[]).some(function(x){return String(x.id).toUpperCase()===bid}),sod0=new Date(d+'T00:00:00').getTime();
      // printed on another device (no cloud sync): accept a card dated today if nothing was reset/deleted today
      if(!known&&cd===d&&(S.wipeAt||0)<sod0){log('Card from a batch printed on another device accepted (dated today, no reset today): '+bid);return ''}
      return 'its batch '+bid+' is not valid any more (cancelled by a reset/delete, not printed for today, or wrong session)';
    }
    if(num<b.from||num>b.to)return 'this number is not part of its batch';
    return '';
  }
  if(src==='manual')return vb.some(function(b){return num>=b.from&&num<=b.to})?'':'no batch printed today has this number';
  // cards printed before batch IDs existed: still accepted if dated today and nothing was reset/deleted today
  var sod=new Date(d+'T00:00:00').getTime();
  if(cd===d&&(S.wipeAt||0)<sod){log('Old-style card (no batch ID) accepted: dated today, no reset today');return ''}
  return 'it was printed before batch IDs were added and the data was reset/deleted since (please reprint cards)';
}

/* ---------- reception: cards given vs entered today ---------- */
function cardCount(){
  var box=document.getElementById('fpkCards'),g=document.querySelector('#rec .qa.b2');
  if(!g)return;
  if(!box){box=document.createElement('div');box.id='fpkCards';box.style.cssText='margin:.4rem 0;padding:.45rem .7rem;border-radius:.7rem;background:#ecfeff;color:#155e75;font-size:.85rem;font-weight:700;text-align:center';g.parentNode.parentNode.insertBefore(box,g.parentNode.nextSibling)}
  if(!window.SCC_READY){box.style.display='none';return}
  var d=td(),bt=(S.batches||[]).filter(function(b){return (b.at||0)>(S.wipeAt||0)&&b.date===d});
  if(!bt.length){box.style.display='none';return}
  var all=(S.q||[]).concat(S.arch||[]).filter(function(p){return p.scanDate===d&&p.card}),grp={};
  bt.forEach(function(b){var k=b.ses||'';(grp[k]=grp[k]||{n:b.sesName||'General',g:0,e:0}).g+=(+b.n||0)});
  var uc=S.usedCards||{};bt.forEach(function(b){var z=b.ses||'';for(var key in uc){if(key.indexOf(b.id+':')===0)grp[z].e++}});
  var h='🧾 Cards today: '+Object.keys(grp).map(function(k){var x=grp[k];return '<span style="white-space:nowrap">'+E(x.n)+' <b>'+x.e+'</b>/'+x.g+'</span>'}).join(' · ')+'<br><small style="font-weight:600">entered / given</small>';
  if(box.innerHTML!==h)box.innerHTML=h;box.style.display='';
}
setInterval(cardCount,2000);

/* ---------- 🚪 Entry mode: a Reception scan = the patient goes in ----------
   New card: short form -> token -> patient is inside now. Registered token (Waiting): scan -> inside now.
   The patient who was inside before is marked Completed automatically. A second scan = 'already entered'. */
function entryOn(){return !(S.cfg&&S.cfg.entryMode===false)}
function entryRole(){return ROLE==='rec'||(ROLE==='adm'&&!(A.dev&&A.dev()==='doc'))}
function enterNow(p){
  var prev=(S.q||[]).find(function(x){return x.id===S.act&&x.id!==p.id});
  if(prev&&prev.status==='Serving'){prev.status='Completed';prev.completedAtTimestamp=Date.now();try{L('Completed (next patient entered)',prev)}catch(e){}}
  p.status='Serving';p.calledAtTimestamp=Date.now();p.entered=Date.now();S.act=p.id;
  try{L('Entered (scan)',p)}catch(e){}
  try{commit()}catch(e){try{save()}catch(e2){}}
  try{A.chime&&A.chime()}catch(e){}
  Swal.fire({icon:'success',title:'✅ '+p.tokenNo+' entered',html:(p.name?'<b style="font-size:1.1rem">'+E(p.name)+'</b><br>':'')+'<span class="m">Patient can go in now</span>',timer:2200,showConfirmButton:false});
}

/* ---------- 📋 Token status: every printed batch, today and later ---------- */
function tokStatus(){
  var so=function(z){try{var i=sessions().findIndex(function(x){return x.k===z});return i<0?(z?99:-1):i}catch(e){return 0}};
  var d=td(),bt=(S.batches||[]).filter(function(b){return (b.at||0)>(S.wipeAt||0)&&b.date>=d}).sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:so(a.ses||'')-so(b.ses||'')||a.from-b.from});
  if(!bt.length)return Swal.fire({icon:'info',title:'📋 Token status',text:'No batches printed for today or later (after the last reset).'});
  var all=(S.q||[]).concat(S.arch||[]),uc=S.usedCards||{};
  var fdt=function(x){try{return new Date(x+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short'})}catch(e){return x}};
  var col={w:'#e2e8f0;color:#475569',e:'#bfdbfe;color:#1e3a8a',c:'#bbf7d0;color:#14532d',x:'#fecaca;color:#7f1d1d'};
  var h='<div style="text-align:left;font-size:.8rem">',lastD='';
  bt.forEach(function(b){
    var z=b.ses||'',cells='',cnt={w:0,e:0,c:0,x:0};
    for(var k=b.from;k<=b.to;k++){
      var code=z?z+'-'+String(k).padStart(3,'0'):pad3(k);
      var p=all.find(function(q){return q.scanDate===b.date&&q.tokenNo===code});
      var used=uc[b.id+':'+z+k]||(z?null:uc[b.id+':'+k]);
      var st=p?(p.status==='Completed'?'c':p.status==='No-Show'||p.status==='Cancelled'?'x':'e'):(used?'e':'w');cnt[st]++;
      cells+='<span title="'+E(code+(p&&p.name?' · '+p.name:'')+(p?' · '+p.status:''))+'" style="display:inline-block;min-width:1.9rem;margin:1px;padding:2px 0;border-radius:4px;text-align:center;font-weight:700;font-size:.72rem;background:'+col[st]+'">'+k+'</span>';
    }
    if(b.date!==lastD){h+='<h4 style="margin:.7rem 0 .2rem;font-size:.95rem">'+(b.date===d?'Today':'')+' '+E(fdt(b.date))+'</h4>';lastD=b.date}
    h+='<div style="border:1px solid #e2e8f0;border-radius:.6rem;padding:.45rem;margin:.3rem 0"><b>'+E(b.sesName||'General')+'</b> · '+E(z?z+'-'+b.from+' to '+z+'-'+b.to:pad3(b.from)+' to '+pad3(b.to))+
      ' <small class="m">(printed '+E(ft(b.at))+' by '+E(b.by||'?')+')</small><br>'+
      '<small><b>'+(cnt.e+cnt.c+cnt.x)+'</b>/'+(b.to-b.from+1)+' entered · '+cnt.c+' seen · '+cnt.x+' no-show · '+cnt.w+' not yet</small><div style="margin-top:.3rem">'+cells+'</div></div>';
  });
  h+='<p class="m" style="margin-top:.5rem"><span style="background:'+col.w+';padding:0 .3rem;border-radius:3px">grey</span> not yet · <span style="background:'+col.e+';padding:0 .3rem;border-radius:3px">blue</span> entered · <span style="background:'+col.c+';padding:0 .3rem;border-radius:3px">green</span> seen · <span style="background:'+col.x+';padding:0 .3rem;border-radius:3px">red</span> no-show</p></div>';
  Swal.fire({title:'📋 Token status',width:680,html:h});
}

/* ---------- buttons ---------- */
function addButtons(){
  // face recognition lives inside Register Walk-in only (no full-screen kiosk button)
  var b=document.getElementById('fpkGo');if(b){var rw=b.parentNode;rw.parentNode.removeChild(rw)}
  var on=!!cfg().on&&cfg().scanner==='face',sg=document.querySelector('#scan .grid'),f1=document.getElementById('fpkSF');
  if(on&&sg&&!f1){f1=document.createElement('button');f1.id='fpkSF';f1.type='button';f1.textContent='🙂 Scan Face';f1.onclick=scanFace;sg.appendChild(f1)}
  if(!on&&f1)f1.remove();
  var qb=document.querySelector('#rec .qa.b2'),f2=document.getElementById('fpkSF2');
  if(on&&qb&&!f2){f2=document.createElement('button');f2.id='fpkSF2';f2.type='button';f2.className='qa b2';f2.innerHTML='<span class="ic">🙂</span><span class="tx"><b>Scan Face</b><small>Find the token by face, like the QR</small></span>';f2.onclick=scanFace;qb.parentNode.insertBefore(f2,qb.nextSibling)}
  if(!on&&f2)f2.remove();
  if(qb&&!document.getElementById('fpkTS')){var f3=document.createElement('button');f3.id='fpkTS';f3.type='button';f3.className='qa b2';f3.innerHTML='<span class="ic">📋</span><span class="tx"><b>Token status</b><small>Printed batches: entered / not yet</small></span>';f3.onclick=tokStatus;qb.parentNode.insertBefore(f3,(document.getElementById('fpkSF2')||qb).nextSibling)}
  var s=document.querySelector('#set .grid');
  if(s&&!document.getElementById('fpkSet')){var a=document.createElement('button');a.id='fpkSet';a.type='button';a.className='g';a.textContent='🙂 Face recognition setup';a.onclick=setup;s.appendChild(a)}
  if(s&&!document.getElementById('fpkEM')){var em=document.createElement('button');em.id='fpkEM';em.type='button';em.className='g';em.onclick=function(){S.cfg.entryMode=!entryOn();log('Entry mode turned '+(entryOn()?'ON':'OFF')+' (Admin)');try{commit()}catch(e){}tst('Entry mode '+(entryOn()?'ON':'OFF'),'success');addButtons()};s.appendChild(em)}
  var emb=document.getElementById('fpkEM');if(emb)emb.textContent='🚪 Entry mode: '+(entryOn()?'ON (Reception scan = patient goes in)':'OFF (normal queue)');
  document.documentElement.classList.toggle('entry',entryOn());
  if(s&&!document.getElementById('fpkAud')){var u=document.createElement('button');u.id='fpkAud';u.type='button';u.className='g';u.textContent='🛡 Today\'s token audit';u.onclick=audit;s.appendChild(u)}
}
function staleCheck(){ // main page older than this module (half-updated phone): ask to reload
  if(typeof sessions!=='function'&&!staleCheck.done){staleCheck.done=1;try{Swal.fire({icon:'warning',title:'Please reload the app',html:'This phone has an old copy of the app. Close and open it again (or pull down to refresh) before scanning.',confirmButtonText:'Reload now'}).then(function(r){if(r.isConfirmed)location.reload()})}catch(e){}}
}
function repairCodes(){
  if(!window.SCC_READY)return;var ch=0;
  [S.q||[],S.arch||[]].forEach(function(l){l.forEach(function(p){var m=String(p.cardKey||'').match(/:([A-Z])(\d+)$/);
    if(m&&/^OPD-/.test(String(p.tokenNo||''))){var nt=m[1]+'-'+String(+m[2]).padStart(3,'0');if(!(S.q||[]).some(function(x){return x!==p&&x.tokenNo===nt&&x.scanDate===p.scanDate})){try{log('Token code repaired '+p.tokenNo+' → '+nt)}catch(e){}p.tokenNo=nt;ch++}}})});
  if(ch)try{commit()}catch(e){try{save()}catch(e2){}}
}
setInterval(repairCodes,30000);
function boot(){addButtons();wrap();setTimeout(repairCodes,2000);setTimeout(staleCheck,1500);try{if(window.SCC_READY&&S.fpOnly&&!S.fpOpt){S.fpOpt=1;S.fpOnly=false;S.rxMetaAt=Date.now();log('Face-only token rule set to optional (off); Admin can turn it on in Face recognition setup');save();window.CloudSync&&CloudSync.metaPut&&CloudSync.metaPut()}else if(window.SCC_READY&&!S.fpOpt){S.fpOpt=1}}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
addEventListener('scc-unlocked',function(){DB=null;boot()});

/* ---------- Scan Face = entry check, like scanning the QR ticket ----------
   Each face token carries its face pattern (8-bit, encrypted with the clinic key) for that day only,
   so any clinic device with face recognition on can find the token. tidy() removes it after the day. */
function q8(v){var m=0;v.forEach(function(x){m=Math.max(m,Math.abs(x))});m=m||1;var b=new Int8Array(v.length);for(var i=0;i<v.length;i++)b[i]=Math.round(v[i]/m*127);
  var s2='';for(var j=0;j<b.length;j++)s2+=String.fromCharCode(b[j]&255);return JSON.stringify({m:m,b:btoa(s2)})}
function dq8(t){var o=JSON.parse(t),r=atob(o.b),v=new Array(r.length);for(var i=0;i<r.length;i++){var x=r.charCodeAt(i);if(x>127)x-=256;v[i]=x/127*o.m}return v}
async function faceOf(p){
  if(p.ft&&CR.key){try{return dq8(await CR.dec(p.ft))}catch(e){}}
  try{await load();var r=(DB||[]).find(function(x){return x.lq===p.id&&(x.k||'fp')==='face2'});if(r)return r.t}catch(e){}
  return null;
}
async function entry(c,tpl){
  var d=td(),list=(S.q||[]).filter(function(p){return p.scanDate===d&&p.status!=='Cancelled'}),best=null,bs=0;
  for(var i=0;i<list.length;i++){var f=await faceOf(list[i]);if(!f)continue;var x=sim(tpl,f);if(x>bs){bs=x;best=list[i]}}
  if(!best||bs<(+c.thr||0.6)){
    var rec=null;try{await load();rec=await identify(c,tpl)}catch(e){}
    pad.className='pad bad';icon('✋');
    setMsg(rec?'⛔ '+E(rec.name||'This patient')+' has <b>no token today</b>.<br><small>Please register first.</small>':'⛔ <b>No token today for this face.</b><br><small>Please register at reception.</small>');
    log('🚫 Face entry check: no token today'+(rec&&rec.name?' ('+rec.name+')':''));later(6000,1);return;
  }
  best.fpAt=Date.now();best.fpBy=ROLE;
  log('✅ Face entry check: '+best.tokenNo+' ('+best.status+')');try{commit()}catch(e){try{save()}catch(e2){}}
  var docSide=ROLE==='doc'||(ROLE==='adm'&&A.dev&&A.dev()==='doc');
  if(docSide&&best.status!=='Completed'){pad.className='pad ok';icon('✅');setMsg('✅ '+E(best.tokenNo)+(best.name?' · '+E(best.name):''));setTimeout(function(){closeWin();A.docScan(best)},900);return}
  pad.className='pad ok';icon('✅');
  setMsg('✅ Entry OK'+'<div class="tok">'+E(best.tokenNo)+'</div>'+(best.name?E(best.name)+' · ':'')+'<small>'+E(best.status||'')+'</small>');
  later(7000,1);
}
function tidy(){if(!window.SCC_READY)return;var d=td(),ch=false;[S.q||[],S.arch||[]].forEach(function(l){l.forEach(function(p){if(p&&p.ft&&p.scanDate!==d){delete p.ft;ch=true}})});if(ch)try{save()}catch(e){}}
setInterval(tidy,60000);addEventListener('scc-unlocked',function(){setTimeout(tidy,3000)});
addEventListener('scc-unlocked',function(){var c=cfg();if(c.on&&c.scanner==='face')setTimeout(function(){huLoad().then(function(h){window._fpkH=h}).catch(function(){})},2500)});
function scanFace(){var c=cfg();if(!c.on||c.scanner!=='face')return tst('Face recognition is off on this device (Admin → 🙂 Face recognition setup)','warning');if(el&&el.classList.contains('on'))return;return start({entry:true})}

window.FPK={tokStatus:tokStatus,start:start,scanFace:scanFace,setup:setup,forget:forget,audit:audit,count:async function(){return (await load()).length}};
})();
