/* rxsafety.js — prescription safety checks on the Rx pad (Skin Care Clinic).
   Off until Admin turns it on: Admin portal → 🛡 Rx safety checks (localStorage scc_rxsafe).

   While the doctor writes, a card above the medicines lists:
   ⛔ stop-and-check  ⚠ check  ℹ note
   1. Drug allergy: the "Known drug allergies" box is matched against every medicine, including the
      drug group (sulfa, penicillin, NSAID, macrolide, tetracycline, quinolone, azole, cephalosporin).
   2. Same drug twice: the same ingredient in two lines, or two oral drugs of the same group.
   3. Steroids: each steroid line is tagged with its strength (super-potent / potent / mild / oral-injection).
      Flags: steroid cream or tablet with a fungal infection, scabies or acne; steroid + antifungal/antibiotic
      combination creams; strong steroid on the face; super-potent steroid longer than 2 weeks;
      oral steroid longer than 2 weeks without a taper note.
   4. Antibiotics: each antibiotic line is tagged (oral / on the skin). Flags: oral antibiotic when the
      diagnosis names no bacterial infection, acne, or rosacea; topical antibiotic for acne without benzoyl peroxide.
   5. Known serious pairs (isotretinoin + tetracyclines, azole + statin, methotrexate + cotrimoxazole, ...),
      age (tetracyclines under 8, quinolones under 18) and women 15-49 on drugs to avoid in pregnancy.
   On 🖨 Print, if any ⛔ item is open, the doctor is asked once to confirm. Nothing is ever blocked or changed.
   The steroid/antibiotic tags are saved with the prescription (rx.sf) so the clinic can count them later;
   Admin panel shows the last 30 days. Everything stays on this device with the prescription itself.
   These are reminders built from standard references, not a substitute for the doctor's judgement.
*/
(function(){
'use strict';
function up(s){return String(s||'').toUpperCase()}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function P(){try{return JSON.parse(localStorage.getItem('scc_rxsafe')||'{}')}catch(e){return{}}}
function setP(o){try{localStorage.setItem('scc_rxsafe',JSON.stringify(o))}catch(e){}}
function on(){return P().on===true}
function R(s){return new RegExp('\\b(?:'+s+')','i')}

var SYS={TAB:1,CAP:1,SYP:1,SUSP:1,DROPS:1,INJ:1};
var SKIN={CREAM:1,OINT:1,GEL:1,LOTION:1,SOLN:1,SOAP:1,SHAMPOO:1,POWDER:1,SERUM:1};

/* ---------- drug groups ---------- */
var G={
  stSuper:R('CLOBETASOL|HALOBETASOL|ULOBETASOL|TENOVATE|LOBATE|PANDERM|QUADRIDERM|FOURDERM'),
  stPotent:R('BETAMETHASONE|MOMETASONE|FLUTICASONE|DESOXIMETASONE|FLUOCINONIDE|BECLOMETHASONE|TRIAMCINOLONE|HALOMETASONE|BETNOVATE|CANDID-? ?B|SKINLITE|MOMATE|ELOCON'),
  stMild:R('HYDROCORTISONE|DESONIDE|CLOBETASONE|PREDNICARBATE|FLUOCINOLONE|ALCLOMETASONE'),
  stSys:R('PREDNISOLONE|PREDNISONE|METHYLPREDNISOLONE|DEXAMETHASONE|BETAMETHASONE|DEFLAZACORT|TRIAMCINOLONE|HYDROCORTISONE'),
  abSys:R('AMOXICILLIN|AMPICILLIN|CLOXACILLIN|FLUCLOXACILLIN|PENICILLIN|CEFALEXIN|CEPHALEXIN|CEFADROXIL|CEFUROXIME|CEFIXIME|CEFPODOXIME|CEFDINIR|AZITHROMYCIN|ERYTHROMYCIN|CLARITHROMYCIN|ROXITHROMYCIN|DOXYCYCLINE|MINOCYCLINE|TETRACYCLINE|OFLOXACIN|CIPROFLOXACIN|LEVOFLOXACIN|NORFLOXACIN|MOXIFLOXACIN|COTRIMOXAZOLE|SULFAMETHOXAZOLE|TRIMETHOPRIM|LINEZOLID|CLINDAMYCIN|METRONIDAZOLE|ORNIDAZOLE|TINIDAZOLE|RIFAMPICIN|NITROFURANTOIN|AMOXYCILLIN|CLAVULAN'),
  abSkin:R('MUPIROCIN|FUSIDIC|NADIFLOXACIN|CLINDAMYCIN|ERYTHROMYCIN|GENTAMICIN|NEOMYCIN|FRAMYCETIN|OFLOXACIN|ORNIDAZOLE|POLYMYXIN|SILVER SULFADIAZINE|RETAPAMULIN|MINOCYCLINE|AZITHROMYCIN|QUADRIDERM|PANDERM|FOURDERM|BETNOVATE-?\\s?(?:N|C|GM)'),
  afSkin:R('TERBINAFINE|LULICONAZOLE|MICONAZOLE|CLOTRIMAZOLE|KETOCONAZOLE|SERTACONAZOLE|EBERCONAZOLE|ECONAZOLE|OXICONAZOLE|AMOROLFINE|CICLOPIROX|BUTENAFINE|ITRACONAZOLE|QUADRIDERM|PANDERM|FOURDERM|CANDID-? ?B|BETNOVATE-?\\s?C'),
  bpo:R('BENZOYL'),
  azoleSys:R('ITRACONAZOLE|KETOCONAZOLE|FLUCONAZOLE|VORICONAZOLE|POSACONAZOLE'),
  afSys:R('ITRACONAZOLE|KETOCONAZOLE|FLUCONAZOLE|VORICONAZOLE|TERBINAFINE|GRISEOFULVIN'),
  tetra:R('DOXYCYCLINE|MINOCYCLINE|TETRACYCLINE'),
  quin:R('OFLOXACIN|CIPROFLOXACIN|LEVOFLOXACIN|NORFLOXACIN|MOXIFLOXACIN'),
  nsaid:R('IBUPROFEN|DICLOFENAC|ACECLOFENAC|NAPROXEN|ASPIRIN|MEFENAMIC|PIROXICAM|KETOROLAC|NIMESULIDE|ETORICOXIB|INDOMETHACIN')
};
/* oral groups checked for "two of the same group" */
var DUPG=[['oral steroids','stSys'],['oral antifungals','afSys'],['tetracyclines','tetra'],['quinolones','quin'],['NSAIDs','nsaid'],
  ['macrolides',R('AZITHROMYCIN|ERYTHROMYCIN|CLARITHROMYCIN|ROXITHROMYCIN')],['penicillins/cephalosporins',R('AMOXICILLIN|AMOXYCILLIN|AMPICILLIN|CLOXACILLIN|FLUCLOXACILLIN|PENICILLIN|CEF|CEPH')]];
/* allergy words → drugs they cover */
var ALG=[
  [/SULF|SULPH|SULPHA|COTRIM|SEPTRAN|BACTRIM/,R('SULFAMETHOXAZOLE|COTRIMOXAZOLE|SULFASALAZINE|SULFADIAZINE|SULFACETAMIDE'),'Allergy to sulfa drugs',3],
  [/SULF|SULPH|SULPHA/,R('DAPSONE'),'Sulfa allergy, possible cross-reaction',2],
  [/PENICIL|AMOX|AMPICIL|CLOXA|AUGMENTIN|BETA.?LACTAM/,R('AMOXICILLIN|AMOXYCILLIN|AMPICILLIN|CLOXACILLIN|FLUCLOXACILLIN|PENICILLIN|PIPERACILLIN'),'Allergy to penicillins',3],
  [/PENICIL|AMOX|AMPICIL|BETA.?LACTAM/,R('CEFALEXIN|CEPHALEXIN|CEFADROXIL|CEFUROXIME|CEFIXIME|CEFPODOXIME|CEFDINIR|CEFTRIAXONE'),'Penicillin allergy, small cross-reaction with cephalosporins',2],
  [/CEPH|CEF/,R('CEFALEXIN|CEPHALEXIN|CEFADROXIL|CEFUROXIME|CEFIXIME|CEFPODOXIME|CEFDINIR|CEFTRIAXONE'),'Allergy to cephalosporins',3],
  [/NSAID|ASPIRIN|IBUPROF|DICLOF|PAINKILL|ANALGES|ACECLOF/,G.nsaid,'Allergy to NSAIDs / painkillers',3],
  [/MACROLID|AZITHRO|ERYTHRO|CLARITHRO/,R('AZITHROMYCIN|ERYTHROMYCIN|CLARITHROMYCIN|ROXITHROMYCIN'),'Allergy to macrolides',3],
  [/TETRACYC|DOXY|MINOCYC/,G.tetra,'Allergy to tetracyclines',3],
  [/QUINOLON|FLOXACIN/,G.quin,'Allergy to quinolones',3],
  [/AZOLE|FLUCONAZ|ITRACONAZ|KETOCONAZ/,G.azoleSys,'Allergy to azole antifungals',3],
  [/TERBINAF/,R('TERBINAFINE'),'Allergy to terbinafine',3]
];
/* serious pairs (oral/injected lines only) */
var PAIRS=[
  [R('ISOTRETINOIN|ACITRETIN'),G.tetra,3,'Retinoid + tetracycline: risk of raised intracranial pressure (pseudotumor cerebri). Avoid together.'],
  [R('ISOTRETINOIN|ACITRETIN'),R('VITAMIN A|RETINOL|RETINYL'),2,'Retinoid + vitamin A supplement: vitamin A toxicity.'],
  [R('ACITRETIN'),R('METHOTREXATE'),3,'Acitretin + methotrexate: liver toxicity. Avoid together.'],
  [R('ITRACONAZOLE|KETOCONAZOLE|VORICONAZOLE|POSACONAZOLE'),R('SIMVASTATIN|LOVASTATIN|ATORVASTATIN'),3,'Azole + statin: risk of muscle breakdown (rhabdomyolysis). Hold the statin or choose another antifungal.'],
  [G.azoleSys,R('DOMPERIDONE|CISAPRIDE|PIMOZIDE|QUINIDINE'),3,'Azole + QT-prolonging drug: risk of dangerous heart rhythm.'],
  [R('METHOTREXATE'),R('COTRIMOXAZOLE|SULFAMETHOXAZOLE|TRIMETHOPRIM'),3,'Methotrexate + cotrimoxazole: bone-marrow suppression. Avoid together.'],
  [R('METHOTREXATE'),G.nsaid,2,'Methotrexate + NSAID: higher methotrexate levels. Check dose and kidney function.'],
  [R('ITRACONAZOLE'),R('PANTOPRAZOLE|OMEPRAZOLE|RABEPRAZOLE|ESOMEPRAZOLE|LANSOPRAZOLE|RANITIDINE|FAMOTIDINE|ANTACID'),1,'Itraconazole + acid reducer: less absorption (less so with SUBA itraconazole).'],
  [G.stSys,G.nsaid,2,'Oral steroid + NSAID: stomach bleeding risk. Consider a stomach protector.']
];
var PREG=R('ACITRETIN|METHOTREXATE|FINASTERIDE|DUTASTERIDE|DOXYCYCLINE|MINOCYCLINE|TETRACYCLINE|ITRACONAZOLE|FLUCONAZOLE|KETOCONAZOLE|VORICONAZOLE|GRISEOFULVIN|SPIRONOLACTONE|THALIDOMIDE|MYCOPHENOLATE|LEFLUNOMIDE|WARFARIN');

var DX={fungal:/TINEA|DERMATOPHYT|RINGWORM|VERSICOLOR|\bP\.?V\b|CANDID|INTERTRIGO|ONYCHOMYC|FUNGAL/,
  scab:/SCABIES|PEDICUL/,acne:/ACNE|ROSACEA/,
  face:/FACE|FACIAL|MELASMA|PERIORBITAL|ROSACEA|PERIORAL|PIH|POST.?INFLAMMATORY|FRECKLE|LENTIG|ACNE|EYELID/,
  bact:/INFECT|IMPETIG|PYOD|FOLLICUL|CELLULIT|FURUNC|CARBUNC|ABSCESS|BOIL|ACNE|ROSACEA|ULCER|WOUND|PARONYCH|ERYTHRASMA|ERYSIPEL|SECONDAR|LEPROSY|HANSEN|SYPHIL|\bSTI\b|URETHR|CHANCRO|DONOVAN|LYMPHOGRAN|HIDRADEN|PITTED KERATOLYSIS|BACTER|SEPSIS|FEVER|\bPUS\b|INFECTED/};

/* ---------- analysis ---------- */
function days(u){var s=up(u),n=parseFloat(s);if(!(n>0))return 0;if(/WEEK|WK/.test(s))return n*7;if(/MONTH|MTH/.test(s))return n*30;return /DAY|D\b/.test(s)||/^\d+$/.test(s.trim())?n:0}
function parts(g){return up(g).replace(/\([^)]*\)/g,' ').split(/\s*\+\s*|\s*\/\s*|\s+AND\s+/).map(function(x){return x.replace(/\s+/g,' ').trim()}).filter(function(x){return x.length>2})}
function route(m){var f=up(m.f);if(SYS[f])return'sys';if(SKIN[f])return'skin';return/INJ|TAB|CAP|SYRUP/.test(up(m.g))?'sys':'skin'}
function stLevel(m){var g=up(m.g),r=route(m);if(r==='sys')return G.stSys.test(g)?'oral/inj':'';
  if(G.stSuper.test(g))return'super-potent';if(G.stPotent.test(g))return'potent';if(G.stMild.test(g))return'mild';return''}
function abKind(m){var g=up(m.g),r=route(m);if(r==='sys')return G.abSys.test(g)?'oral':'';return G.abSkin.test(g)?'skin':''}

function check(rx){
  var W=[],add=function(lv,t){if(!W.some(function(w){return w.t===t}))W.push({lv:lv,t:t})};
  var M=(rx.m||[]).filter(function(m){return m&&String(m.g||'').trim()}),dx=up(rx.dx),age=parseFloat((rx.p||{}).age),sex=up((rx.p||{}).sex).charAt(0);
  var name=function(m){return up(m.g).replace(/\s+/g,' ').trim()};
  var tags=M.map(function(m){return{st:stLevel(m),ab:abKind(m)}});
  // 1. allergy
  var al=up(rx.allergy).trim();
  if(al&&!/^(NIL|NONE|NO|NKDA|NAD|-|—|NOT KNOWN|NO KNOWN.*)$/.test(al)){
    var words=al.split(/[^A-Z]+/).filter(function(w){return w.length>=4&&!/^(DRUG|DRUGS|ALLERGY|ALLERGIC|KNOWN|TABLET|CREAM|RASH)$/.test(w)});
    M.forEach(function(m){var g=name(m);
      var hit=words.some(function(w){return g.indexOf(w)>=0});if(hit){add(3,'Allergy: '+g+' matches the allergy "'+al+'".');return}
      for(var k=0;k<ALG.length;k++){var a=ALG[k];if(a[0].test(al)&&a[1].test(g)){add(a[3],a[2]+': '+g+'.');return}}})}
  // 2. same drug twice
  var seen={};M.forEach(function(m,i){parts(m.g).forEach(function(p){(seen[p]=seen[p]||[]).push({i:i,r:route(m)})})});
  Object.keys(seen).forEach(function(p){var L=seen[p];if(L.length<2)return;var same=L.filter(function(x){return x.r===L[0].r}).length>1;
    add(same?2:1,(same?'Same drug twice: ':'Same drug by mouth and on the skin: ')+p+' (lines '+L.map(function(x){return x.i+1}).join(', ')+').')});
  DUPG.forEach(function(d){var re=typeof d[1]==='string'?G[d[1]]:d[1],L=[];M.forEach(function(m,i){if(route(m)==='sys'&&re.test(up(m.g)))L.push(i+1)});
    if(L.length>1)add(2,'Two '+d[0]+' by mouth (lines '+L.join(', ')+'). Intended?')});
  // 3. steroids
  M.forEach(function(m,i){var t=tags[i],g=name(m),n=i+1;if(!t.st)return;
    if(t.st==='oral/inj'){
      if(DX.fungal.test(dx))add(3,'Line '+n+': oral/injected steroid ('+g+') with a fungal infection. Steroids worsen and spread tinea.');
      if(DX.scab.test(dx))add(3,'Line '+n+': oral/injected steroid with scabies. Can lead to crusted scabies.');
      if(days(m.u)>14&&!/TAPER|REDUC|STOP|SOS/i.test((m.n||'')+' '+(m.u||'')+' '+(rx.adv||'')))add(2,'Line '+n+': oral steroid for '+days(m.u)+' days with no taper written.');
      return}
    var combo=(G.afSkin.test(g)||G.abSkin.test(g));
    if(combo)add(DX.fungal.test(dx)?3:2,'Line '+n+': steroid combination cream ('+g+'). Not advised for tinea or as a general itch cream.');
    else if(DX.fungal.test(dx)&&t.st!=='mild')add(3,'Line '+n+': '+t.st+' steroid ('+g+') with a fungal infection. Steroids worsen and spread tinea.');
    else if(DX.fungal.test(dx))add(2,'Line '+n+': steroid ('+g+') with a fungal infection. Keep it short if needed.');
    if(DX.scab.test(dx)&&t.st!=='mild')add(2,'Line '+n+': '+t.st+' steroid with scabies. Treat the mite first.');
    if(DX.acne.test(dx))add(3,'Line '+n+': steroid ('+g+') with acne/rosacea. Steroids cause and worsen acne.');
    else if(DX.face.test(dx)&&t.st!=='mild'&&!/SKINLITE|HYDROQUINONE/.test(g))add(2,'Line '+n+': '+t.st+' steroid for a face problem. Risk of steroid-damaged face (thinning, redness).');
    else if(DX.face.test(dx)&&/SKINLITE|HYDROQUINONE/.test(g)&&!(days(m.u)>0&&days(m.u)<=60))add(2,'Line '+n+': triple-combination (steroid) cream. Write a limited duration (up to 8 weeks).');
    if(t.st==='super-potent'&&days(m.u)>14)add(2,'Line '+n+': super-potent steroid for '+days(m.u)+' days. Usually limited to 2 weeks.')});
  // 4. antibiotics
  var abN=tags.filter(function(t){return t.ab==='oral'}).length,anyAbSys=abN>0;if(abN>1)add(1,abN+' oral antibiotics on one prescription. Intended?');
  if(anyAbSys&&dx&&!DX.bact.test(dx))add(2,'Oral antibiotic, but the diagnosis ('+dx+') names no bacterial infection. Check the indication.');
  if(DX.acne.test(dx)){var abS=M.filter(function(m,i){return tags[i].ab==='skin'}),hasB=M.some(function(m){return G.bpo.test(up(m.g))})||G.bpo.test(up(rx.adv));
    if(abS.length&&!hasB)add(1,'Acne: topical antibiotic without benzoyl peroxide. Pairing with benzoyl peroxide reduces resistance.')}
  // 5. pairs, age, pregnancy
  var sys=M.filter(function(m){return route(m)==='sys'}).map(name);
  PAIRS.forEach(function(p){var a=sys.filter(function(g){return p[0].test(g)}),b=sys.filter(function(g){return p[1].test(g)&&a.indexOf(g)<0});if(a.length&&b.length)add(p[2],p[3]+' ('+a[0]+' + '+b[0]+')')});
  if(age<8)sys.forEach(function(g){if(G.tetra.test(g))add(3,g+' under 8 years: tooth staining. Avoid.')});
  if(age<18)sys.forEach(function(g){if(G.quin.test(g))add(2,g+' under 18: quinolones are usually avoided in children.')});
  if(sex==='F'&&age>=15&&age<=49)sys.forEach(function(g){if(PREG.test(g))add(/ACITRETIN|METHOTREXATE|THALIDOMIDE|MYCOPHENOLATE|LEFLUNOMIDE|FINASTERIDE|DUTASTERIDE/.test(g)?3:1,g+' in a woman 15–49: ask about pregnancy'+(/ACITRETIN/.test(g)?' (avoid pregnancy for 3 years after stopping)':'')+'.')});
  if(sex==='F')sys.forEach(function(g){if(/FINASTERIDE|DUTASTERIDE/.test(g)&&!(age>=50))add(3,g+' in a woman: avoid in women who may become pregnant.')});
  W.sort(function(a,b){return b.lv-a.lv});
  return{w:W,tags:tags}}

function summary(rx,res){var st=[],ab=[];(rx.m||[]).forEach(function(m,i){var t=res.tags[i];if(!t)return;if(t.st)st.push(t.st);if(t.ab)ab.push(t.ab)});
  return{st:st,ab:ab,hi:res.w.filter(function(w){return w.lv===3}).length,n:res.w.length}}

/* ---------- Rx pad hook ---------- */
function css(){if(document.getElementById('rxsCss'))return;var s=document.createElement('style');s.id='rxsCss';
  s.textContent='.rxs{border:1.5px solid #f59e0b!important;background:#fffbeb!important}.rxs.hi{border-color:#dc2626!important;background:#fef2f2!important}'+
  '.rxs h3{margin:0 0 6px;font-size:14.5px}.rxs ul{margin:0;padding-left:0;list-style:none}.rxs li{margin:4px 0;font-size:13.5px;line-height:1.35}'+
  '.rxs small{color:#475569}.rxsT{display:inline-block;font-size:11px;font-weight:800;border-radius:6px;padding:2px 7px;margin:4px 6px 0 0;letter-spacing:.02em}'+
  '.rxsT.st{background:#fee2e2;color:#991b1b}.rxsT.stm{background:#fef3c7;color:#92400e}.rxsT.ab{background:#dbeafe;color:#1e40af}';document.head.appendChild(s)}
var ICON={3:'⛔',2:'⚠️',1:'ℹ️'};
function paint(root,rx){
  var res=check(rx),card=root.querySelector('#rxsCard');
  root.querySelectorAll('#rxM .m').forEach(function(row){var t=res.tags[+row.dataset.i],old=row.querySelector('.rxsTags');if(old)old.remove();if(!t||(!t.st&&!t.ab))return;
    var d=document.createElement('div');d.className='rxsTags full';
    d.innerHTML=(t.st?'<span class="rxsT '+(t.st==='mild'?'stm':'st')+'">STEROID · '+esc(up(t.st))+'</span>':'')+(t.ab?'<span class="rxsT ab">ANTIBIOTIC · '+(t.ab==='oral'?'ORAL':'ON SKIN')+'</span>':'');
    var mg=row.querySelector('.mg');if(mg&&mg.nextSibling)row.insertBefore(d,mg.nextSibling);else row.appendChild(d)});
  if(!card)return res;
  if(!res.w.length){card.style.display='none';return res}
  var hi=res.w.some(function(w){return w.lv===3});card.style.display='';card.className='cd rxs'+(hi?' hi':'');
  card.innerHTML='<h3>🛡 Safety check <small>('+res.w.length+')</small></h3><ul>'+res.w.map(function(w){return'<li>'+ICON[w.lv]+' '+esc(w.t)+'</li>'}).join('')+
    '</ul><small>Reminders only. The doctor decides; nothing is changed or blocked.</small>';
  return res}
function onDraw(root,rx,api){
  root._rxsApi=api;root._rxsRx=rx;var old=root.querySelector('#rxsCard');if(old)old.remove();if(!on())return;css();
  var M_=root.querySelector('#rxM'),cd=M_&&M_.closest('.cd');if(!cd)return;
  var card=document.createElement('div');card.id='rxsCard';card.className='cd rxs';card.style.display='none';cd.parentNode.insertBefore(card,cd);
  paint(root,rx);
  if(root._rxsBound)return;root._rxsBound=1;
  var later=function(){clearTimeout(root._rxsT);root._rxsT=setTimeout(function(){if(!on()||!root.isConnected)return;try{root._rxsApi.read()}catch(e){}paint(root,root._rxsRx)},450)};
  root.addEventListener('input',later);root.addEventListener('change',later);
  // before Save / Print: store the tags with the prescription; on Print, ask once if a ⛔ item is open
  root.addEventListener('click',function(ev){var b=ev.target&&ev.target.closest&&ev.target.closest('#rxpPrint,#rxpFin,#rxpSave');if(!b||!on())return;
    var rx_=root._rxsRx;try{root._rxsApi.read()}catch(e){}var res=check(rx_),s=summary(rx_,res);rx_.sf=s;
    if(b.id==='rxpSave')return;var hi=res.w.filter(function(w){return w.lv===3});if(!hi.length||P().ask===false)return;
    var sig=hi.map(function(w){return w.t}).join('|');if(rx_._rxsOk===sig)return;
    if(confirm('🛡 Please check before printing:\n\n• '+hi.map(function(w){return w.t}).join('\n• ')+'\n\nPrint anyway?')){rx_._rxsOk=sig;try{L('Rx safety: printed after warning: '+hi.length+' item(s)')}catch(e){}}
    else{ev.stopImmediatePropagation();ev.preventDefault();paint(root,rx_);var c=root.querySelector('#rxsCard');if(c)c.scrollIntoView({block:'center'})}},true)}
function hook(){if(!window.RxPad)return false;var cur=RxPad.onDraw;if(cur&&cur._rxs)return true;
  var f=function(root,rx,api){if(cur)try{cur(root,rx,api)}catch(e){console.warn(e)}try{onDraw(root,rx,api)}catch(e){console.warn('rxsafety',e)}};
  f._rxs=1;if(cur&&cur._lrn)f._lrn=1;if(cur&&cur._rxal)f._rxal=1;RxPad.onDraw=f;return true}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(hook,80)});else setTimeout(hook,80);
setInterval(function(){if(window.RxPad&&(!RxPad.onDraw||!RxPad.onDraw._rxs))hook()},3000);

/* ---------- Admin: switch + last 30 days ---------- */
function recs(){try{return RXREC||[]}catch(e){return[]}}
function stats(){var since=Date.now()-30*864e5,n=0,st=0,stHi=0,stSys=0,ab=0,abSys=0,hi=0,stFungal=0;
  recs().forEach(function(r){if(!r||!r.m||!r.m.length||r.del||(r.ts||0)<since)return;n++;var res=check(r),s=summary(r,res);
    if(s.st.length)st++;if(s.st.some(function(x){return x==='super-potent'||x==='potent'}))stHi++;if(s.st.indexOf('oral/inj')>=0)stSys++;
    if(s.ab.length)ab++;if(s.ab.indexOf('oral')>=0)abSys++;if(s.hi)hi++;if(s.st.length&&DX.fungal.test(up(r.dx)))stFungal++});
  return{n:n,st:st,stHi:stHi,stSys:stSys,ab:ab,abSys:abSys,hi:hi,stFungal:stFungal}}
async function panel(){var p=P(),s=stats(),pc=function(x){return s.n?' ('+Math.round(x/s.n*100)+'%)':''};
  var r=await Swal.fire({title:'🛡 Rx safety checks',html:'<div style="text-align:left;font-size:.82rem">'+
    '<label style="display:flex;gap:.5rem;margin:.3rem 0"><input type="checkbox" id="rs1"'+(p.on===true?' checked':'')+'> Show safety checks on the Rx pad (allergy, same drug twice, steroids, antibiotics, serious pairs)</label>'+
    '<label style="display:flex;gap:.5rem;margin:.3rem 0"><input type="checkbox" id="rs2"'+(p.ask!==false?' checked':'')+'> Ask once before printing when there is a ⛔ item</label>'+
    '<p style="margin-top:.6rem"><b>Last 30 days</b> ('+s.n+' prescriptions on this device):</p>'+
    '<ul style="margin:.2rem 0 0 1rem;padding:0">'+
    '<li>Any steroid: <b>'+s.st+'</b>'+pc(s.st)+' · potent/super-potent cream: <b>'+s.stHi+'</b>'+pc(s.stHi)+' · oral/injected: <b>'+s.stSys+'</b>'+pc(s.stSys)+'</li>'+
    '<li>Steroid with a fungal diagnosis: <b>'+s.stFungal+'</b>'+pc(s.stFungal)+'</li>'+
    '<li>Any antibiotic: <b>'+s.ab+'</b>'+pc(s.ab)+' · oral: <b>'+s.abSys+'</b>'+pc(s.abSys)+'</li>'+
    '<li>With a ⛔ item: <b>'+s.hi+'</b>'+pc(s.hi)+'</li></ul>'+
    '<p class="m">Counted on this device from the saved prescriptions. Nothing is sent anywhere. Reminders only; the doctor decides.</p></div>',
    showCancelButton:true,confirmButtonText:'Save',cancelButtonText:'Close',preConfirm:function(){return{on:document.getElementById('rs1').checked,ask:document.getElementById('rs2').checked}}});
  if(r.isConfirmed){setP(r.value);try{L('Rx safety checks '+(r.value.on?'on':'off'))}catch(e){}}}
function addButton(){var g=document.querySelector('#set .grid');if(!g||document.getElementById('rxsBtn'))return;
  var b=document.createElement('button');b.id='rxsBtn';b.type='button';b.className='g';b.textContent='🛡 Rx safety checks';b.onclick=panel;g.appendChild(b)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButton);else addButton();

window.RxSafety={check:check,summary:summary,stats:stats,panel:panel};
})();
