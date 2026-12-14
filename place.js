/* place.js — clean "Place / village" for the patient, by mandal (Nizamabad district).
   1. The Place box (walk-in / scan form #spl and Rx pad #rxPl) suggests names as you type:
      villages already seen at this clinic (with their mandal), the 35 mandals of Nizamabad district,
      and nearby districts / states patients come from.
   2. A spelling close to a known name shows "Did you mean …?" (one tap fixes it).
   3. A new village shows "Which mandal?" once; the answer is remembered on this device
      (localStorage scc_places {VILLAGE: MANDAL}) so the area report can count it.
   4. Admin portal → 📍 Patients by area: last 30 days of prescriptions by mandal, with steroid and
      oral-antibiotic share when Rx safety checks are loaded; unmapped places can be mapped there.
   Only totals by mandal are shown. Nothing leaves the device.
   Mandal list: Nizamabad district after the 2016 reorganisation (Armoor, Bodhan, Nizamabad divisions). */
(function(){
'use strict';
var MANDALS={
 'Armoor':['ARMOOR','BALKONDA','MUPKAL','MENDORA','KAMMARPALLE','VELPUR','MORTHAD','BHEEMGAL','JAKRANPALLY','NANDIPET','YERGATLA','ALOOR','DONKESHWAR'],
 'Bodhan':['BODHAN','YEDAPALLY','RENJAL','KOTAGIRI','VARNI','RUDRUR','CHANDUR','MOSRA','SALOORA','POTHANGAL'],
 'Nizamabad':['NIZAMABAD CITY','NIZAMABAD SOUTH','NIZAMABAD NORTH','NIZAMABAD RURAL','MUGPAL','DICHPALLY','DHARPALLY','INDALWAI','MAKLOOR','SIRIKONDA','NAVIPET','RAMADUGU']};
var OUTSIDE=['KAMAREDDY DIST','NIRMAL DIST','JAGTIAL DIST','ADILABAD DIST','RAJANNA SIRCILLA DIST','HYDERABAD','OTHER TELANGANA','NANDED (MAHARASHTRA)','OTHER MAHARASHTRA','OTHER STATE'];
var ALIAS={'ARMUR':'ARMOOR','KAMMAR PALLE':'KAMMARPALLE','KAMMARPALLY':'KAMMARPALLE','RANJAL':'RENJAL','DICHPALLI':'DICHPALLY','NIZAMABAD':'NIZAMABAD CITY','NZB':'NIZAMABAD CITY','BHIMGAL':'BHEEMGAL','ALUR':'ALOOR','NANDIPETA':'NANDIPET','MAKLUR':'MAKLOOR','NAVIPETA':'NAVIPET','INDALVAI':'INDALWAI','BALKONDA':'BALKONDA'};
var ALLM=[];Object.keys(MANDALS).forEach(function(d){ALLM=ALLM.concat(MANDALS[d])});
function up(s){return String(s||'').toUpperCase().replace(/\s+/g,' ').trim()}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function MAP(){try{return JSON.parse(localStorage.getItem('scc_places')||'{}')}catch(e){return{}}}
function setMap(m){try{localStorage.setItem('scc_places',JSON.stringify(m))}catch(e){}}
function recs(){try{return RXREC||[]}catch(e){return[]}}
function base(v){v=up(v).replace(/\s*\(.*\)\s*$/,'').replace(/[.,]+$/,'');return ALIAS[v]||v}
/* place → mandal (or outside area), '' if unknown */
function mandalOf(place){var v=base(place);if(!v)return'';if(ALLM.indexOf(v)>=0||OUTSIDE.indexOf(v)>=0)return v;var m=MAP()[v];return m||''}
function known(){var k={},M=MAP();ALLM.concat(OUTSIDE).forEach(function(x){k[x]=1});Object.keys(M).forEach(function(x){k[x]=1});
  recs().forEach(function(r){var p=base(r&&r.p&&r.p.place);if(p&&p.length>2)k[p]=(k[p]||0)+1});return k}
function lev(a,b){if(Math.abs(a.length-b.length)>2)return 9;var d=[],i,j;for(i=0;i<=a.length;i++){d[i]=[i]}for(j=1;j<=b.length;j++)d[0][j]=j;
  for(i=1;i<=a.length;i++)for(j=1;j<=b.length;j++)d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));return d[a.length][b.length]}
function near(v){if(v.length<4)return'';var k=known(),best='',bd=9;Object.keys(k).forEach(function(x){if(x===v)return;var dd=lev(v,x);if(dd<bd||(dd===bd&&(k[x]||0)>(k[best]||0))){bd=dd;best=x}});
  return bd<=(v.length>7?2:1)?best:''}

/* ---------- datalist + helper under the place box ---------- */
function datalist(){var dl=document.getElementById('plcDL');if(!dl){dl=document.createElement('datalist');dl.id='plcDL';document.body.appendChild(dl)}
  var M=MAP(),k=known(),seen={},o=[];
  Object.keys(k).filter(function(x){return ALLM.indexOf(x)<0&&OUTSIDE.indexOf(x)<0}).sort(function(a,b){return(k[b]||0)-(k[a]||0)}).slice(0,400).forEach(function(x){seen[x]=1;o.push('<option value="'+esc(x)+'">'+(M[x]?esc(M[x])+' mandal':'')+'</option>')});
  ALLM.forEach(function(x){if(!seen[x])o.push('<option value="'+esc(x)+'">Mandal</option>')});OUTSIDE.forEach(function(x){o.push('<option value="'+esc(x)+'">Outside district</option>')});
  dl.innerHTML=o.join('')}
function css(){if(document.getElementById('plcCss'))return;var s=document.createElement('style');s.id='plcCss';
  s.textContent='.plcH{font-size:12.5px;margin:4px 0 6px;text-align:left;color:#2e3036}.plcH button{font:inherit;font-size:12.5px;font-weight:700;border:1px solid #c0d6ff;background:#eef3ff;color:#004485;border-radius:8px;padding:4px 8px;margin:2px 4px 2px 0;min-height:32px;cursor:pointer}.plcH select{font-size:13px;padding:4px;margin-left:4px;max-width:200px;width:auto;display:inline-block}';document.head.appendChild(s)}
function opts(){return'<option value="">Choose…</option>'+Object.keys(MANDALS).map(function(d){return'<optgroup label="'+d+' division">'+MANDALS[d].map(function(x){return'<option>'+x+'</option>'}).join('')+'</optgroup>'}).join('')+
  '<optgroup label="Outside the district">'+OUTSIDE.map(function(x){return'<option>'+x+'</option>'}).join('')+'</optgroup>'}
function help(inp){var h=inp._plcH;if(!h){h=document.createElement('div');h.className='plcH';inp.parentNode.insertBefore(h,inp.nextSibling);inp._plcH=h}
  var v=base(inp.value);if(!v||v.length<3){h.innerHTML='';return}
  if(mandalOf(v)){var m=mandalOf(v);h.innerHTML='📍 '+esc(m)+(OUTSIDE.indexOf(m)<0?' mandal':'')+(up(inp.value)!==v?' <button type="button" data-fix="'+esc(v)+'">Use '+esc(v)+'</button>':'');
    var f=h.querySelector('[data-fix]');if(f)f.onclick=function(){inp.value=f.dataset.fix;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));help(inp)};return}
  var n=near(v);
  h.innerHTML=(n?'Did you mean <button type="button" data-fix="'+esc(n)+'">'+esc(n)+'</button>':'')+
    '<span>'+(n?' or new place, ':'New place, ')+'which mandal?</span><select aria-label="Mandal for '+esc(v)+'">'+opts()+'</select>';
  var b=h.querySelector('[data-fix]');if(b)b.onclick=function(){inp.value=b.dataset.fix;inp.dispatchEvent(new Event('input',{bubbles:true}));inp.dispatchEvent(new Event('change',{bubbles:true}));help(inp)};
  var s=h.querySelector('select');s.onchange=function(){if(!s.value)return;var M=MAP();M[v]=s.value;setMap(M);try{L('Place mapped: '+v+' → '+s.value)}catch(e){}datalist();help(inp)}}
function attach(inp){if(!inp||inp._plc)return;inp._plc=1;css();datalist();inp.setAttribute('list','plcDL');inp.setAttribute('autocomplete','off');
  inp.style.textTransform='uppercase';var t;inp.addEventListener('input',function(){clearTimeout(t);t=setTimeout(function(){help(inp)},400)});inp.addEventListener('change',function(){help(inp)});if(inp.value)help(inp)}
document.addEventListener('focusin',function(e){var t=e.target;if(t&&(t.id==='spl'||t.id==='rxPl'))attach(t)});

/* ---------- Admin: patients by area ---------- */
function report(){var since=Date.now()-30*864e5,by={},un={},n=0;
  recs().forEach(function(r){if(!r||r.del||(r.ts||0)<since)return;n++;var pl=base(r.p&&r.p.place),m=mandalOf(pl)||(pl?'':'(no place)');
    if(!m){un[pl]=(un[pl]||0)+1;m='(not mapped)'}var e=by[m]=by[m]||{n:0,st:0,ab:0};e.n++;
    if(window.RxSafety){try{var s=RxSafety.summary(r,RxSafety.check(r));if(s.st.length)e.st++;if(s.ab.indexOf('oral')>=0)e.ab++}catch(x){}}});
  return{n:n,by:by,un:un}}
async function panel(){var R=report(),rows=Object.keys(R.by).sort(function(a,b){return R.by[b].n-R.by[a].n}),pc=function(a,b){return b?Math.round(a/b*100)+'%':'—'};
  var uns=Object.keys(R.un).sort(function(a,b){return R.un[b]-R.un[a]}).slice(0,25);
  await Swal.fire({title:'📍 Patients by area',width:'40rem',html:'<div style="text-align:left;font-size:.82rem"><p>Last 30 days · '+R.n+' prescriptions on this device</p>'+
    (rows.length?'<table style="width:100%;border-collapse:collapse"><tr style="text-align:left;color:#4f5461"><th>Mandal / area</th><th style="text-align:right">Patients</th>'+(window.RxSafety?'<th style="text-align:right">Steroid</th><th style="text-align:right">Oral antibiotic</th>':'')+'</tr>'+
      rows.map(function(k){var e=R.by[k];return'<tr style="border-top:1px solid #e1e2e9"><td style="padding:3px 0">'+esc(k)+'</td><td style="text-align:right"><b>'+e.n+'</b></td>'+(window.RxSafety?'<td style="text-align:right">'+pc(e.st,e.n)+'</td><td style="text-align:right">'+pc(e.ab,e.n)+'</td>':'')+'</tr>'}).join('')+'</table>':'<p class="m">No prescriptions yet.</p>')+
    (uns.length?'<p style="margin-top:.7rem"><b>Places not mapped to a mandal</b> (choose once, it is remembered):</p>'+uns.map(function(u){return'<div style="display:flex;align-items:center;gap:.4rem;margin:.2rem 0"><span style="flex:1">'+esc(u)+' <small>('+R.un[u]+')</small></span><select data-u="'+esc(u)+'" style="width:auto">'+opts()+'</select></div>'}).join(''):'')+
    '<p class="m">Counted from saved prescriptions on this device. Only totals are shown. Nothing is sent anywhere.</p></div>',
    didOpen:function(){document.querySelectorAll('select[data-u]').forEach(function(s){s.onchange=function(){if(!s.value)return;var M=MAP();M[s.dataset.u]=s.value;setMap(M);s.parentNode.style.opacity=.45}})},
    confirmButtonText:'Close'})}
function addButton(){var g=document.querySelector('#set .grid');if(!g||document.getElementById('plcBtn'))return;
  var b=document.createElement('button');b.id='plcBtn';b.type='button';b.className='g';b.textContent='📍 Patients by area';b.onclick=panel;g.appendChild(b)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButton);else addButton();

window.Place={mandalOf:mandalOf,near:near,report:report,panel:panel,mandals:MANDALS,outside:OUTSIDE};
})();
