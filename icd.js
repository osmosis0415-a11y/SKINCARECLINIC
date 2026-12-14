/* icd.js — ICD-10 (WHO) codes for diagnoses on the Rx pad (Skin Care Clinic).
   As the doctor types the diagnosis, each part (split by + , ;) gets its code, shown under the box:
   "ICD-10: B35.6 Tinea cruris". A part with no code shows a picker; the doctor's pick is remembered
   on this device (localStorage scc_icd_map) and used next time. Codes are saved with the prescription
   (rx.icd = ['B35.6', ...]) when it is saved or printed. Printing the codes on the Rx is optional
   (Admin portal → 🏷 ICD-10 codes; localStorage scc_icd {on, print}). The Admin panel also shows the
   top coded diagnoses of the last 30 days. Offline list of common skin, hair, nail, STI and leprosy codes
   (WHO ICD-10; India uses WHO ICD-10, not the US ICD-10-CM).
*/
(function(){
'use strict';
function up(s){return String(s||'').toUpperCase()}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function P(){try{return JSON.parse(localStorage.getItem('scc_icd')||'{}')}catch(e){return{}}}
function on(){return P().on!==false}
function MAP(){try{return JSON.parse(localStorage.getItem('scc_icd_map')||'{}')}catch(e){return{}}}
function setMap(m){try{localStorage.setItem('scc_icd_map',JSON.stringify(m))}catch(e){}}

/* [code, title, pattern, generic?] — specific entries before generic ones */
var DB=[
 ['B35.0','Tinea capitis / barbae','TINEA CAPITIS|TINEA BARBAE|KERION'],
 ['B35.1','Tinea unguium (onychomycosis)','TINEA UNGUIUM|ONYCHOMYC'],
 ['B35.2','Tinea manuum','TINEA MANU'],
 ['B35.3','Tinea pedis','TINEA PEDIS|ATHLETE'],
 ['B35.4','Tinea corporis','TINEA CORPORIS|TINEA FACIEI|TINEA FACIE'],
 ['B35.5','Tinea imbricata','TINEA IMBRICATA'],
 ['B35.6','Tinea cruris','TINEA CRURIS|CRURIS'],
 ['B35.8','Other dermatophytoses (incognito, extensive)','TINEA INCOGNITO|STEROID MODIFIED TINEA'],
 ['B35.9','Dermatophytosis, unspecified','TINEA|DERMATOPHYT|RINGWORM',1],
 ['B36.0','Pityriasis versicolor','VERSICOLOR|^P\\.?V\\.?$'],
 ['B37.2','Candidiasis of skin and nail','CANDID|INTERTRIGO|PARONYCHIA.*CANDID'],
 ['B86','Scabies','SCABIES'],
 ['B85.0','Pediculosis capitis (head lice)','PEDICULOSIS CAPITIS|HEAD LICE|LICE'],
 ['B85.3','Phthiriasis (pubic lice)','PHTHIRI|PUBIC LICE|PEDICULOSIS PUBIS'],
 ['L70.0','Acne vulgaris','ACNE VULGARIS|^ACNE$|ACNE GRADE|COMEDON'],
 ['L70.5','Acne excoriée','ACNE EXCORI'],
 ['L70.8','Other acne (steroid / cosmetic)','STEROID ACNE|ACNE COSMETICA|ACNE MECHANICA|MALASSEZIA FOLLICUL'],
 ['L70.9','Acne, unspecified','ACNE',1],
 ['L71.0','Perioral dermatitis','PERIORAL'],
 ['L71.9','Rosacea','ROSACEA'],
 ['L81.1','Chloasma (melasma)','MELASMA|CHLOASMA'],
 ['L81.0','Postinflammatory hyperpigmentation','POST.?INFLAMMATORY|\\bPIH\\b'],
 ['L81.2','Ephelides (freckles)','FRECKLE|EPHELI'],
 ['L81.3','Café au lait spots','CAFE AU LAIT|CAFÉ'],
 ['L81.4','Other melanin hyperpigmentation (periorbital, lentigo)','PERIORBITAL|LENTIG|HYPERMELANOSIS|DARK CIRCLE'],
 ['L81.9','Disorder of pigmentation, unspecified','HYPERPIGMENT|PIGMENTATION|TANNING|TAN\\b',1],
 ['L80','Vitiligo','VITILIGO|LEUCODERMA|LEUKODERMA'],
 ['L83','Acanthosis nigricans','ACANTHOSIS'],
 ['L65.0','Telogen effluvium','TELOGEN|\\bTE\\b'],
 ['L63.9','Alopecia areata','ALOPECIA AREATA|\\bAA\\b'],
 ['L64.9','Androgenetic alopecia','ANDROGEN.*ALOPECIA|\\bAGA\\b|FPHL|PATTERN HAIR LOSS|MALE PATTERN|FEMALE PATTERN'],
 ['L65.9','Nonscarring hair loss, unspecified','HAIR ?FALL|HAIR LOSS|ALOPECIA',1],
 ['L68.0','Hirsutism','HIRSUT'],
 ['L21.0','Seborrhoea capitis (dandruff)','DANDRUFF|PITYRIASIS CAPITIS|SEBORRHOEA CAPITIS'],
 ['L21.9','Seborrhoeic dermatitis','SEBORRH(?!.*KERATOSIS)'],
 ['L20.9','Atopic dermatitis','ATOPIC'],
 ['L23.9','Allergic contact dermatitis','ALLERGIC CONTACT|PARTHENIUM|COSMETIC DERMATITIS|HAIR DYE'],
 ['L24.9','Irritant contact dermatitis','IRRITANT'],
 ['L25.9','Contact dermatitis, unspecified','CONTACT DERMATITIS',1],
 ['L22','Diaper dermatitis','DIAPER|NAPKIN'],
 ['L30.1','Dyshidrosis (pompholyx)','POMPHOLYX|DYSHIDRO'],
 ['L30.0','Nummular dermatitis','NUMMULAR|DISCOID ECZEMA'],
 ['L30.3','Infective dermatitis (infected eczema)','INFECTED ECZEMA|INFECTIVE ECZEMA|INFECTIVE DERMATITIS'],
 ['L30.5','Pityriasis alba','PITYRIASIS ALBA'],
 ['L30.9','Dermatitis / eczema, unspecified','ECZEMA|DERMATITIS',1],
 ['L28.0','Lichen simplex chronicus','LICHEN SIMPLEX|\\bLSC\\b|NEURODERMAT'],
 ['L28.1','Prurigo nodularis','PRURIGO NODULAR'],
 ['L28.2','Other prurigo (insect bite, papular urticaria)','PAPULAR URTICARIA|INSECT BITE|PRURIGO(?! NODUL)'],
 ['L29.9','Pruritus, unspecified','PRURITUS|ITCH'],
 ['L85.3','Xerosis cutis','XEROSIS|DRY SKIN|ASTEATOT'],
 ['L40.0','Psoriasis vulgaris','PSORIASIS VULGARIS|PLAQUE PSORIASIS|CHRONIC PLAQUE'],
 ['L40.3','Palmoplantar pustulosis','PALMOPLANTAR PUSTUL|PUSTULOSIS'],
 ['L40.5','Psoriatic arthritis','PSORIATIC ARTHR'],
 ['L40.9','Psoriasis, unspecified','PSORIASIS',1],
 ['L42','Pityriasis rosea','PITYRIASIS ROSEA'],
 ['L43.9','Lichen planus','LICHEN PLANUS|\\bLP\\b|LPP'],
 ['L50.0','Allergic urticaria','ALLERGIC URTICARIA'],
 ['L50.8','Chronic urticaria','CHRONIC URTICARIA|\\bCSU\\b|CHRONIC SPONTANEOUS'],
 ['L50.9','Urticaria, unspecified','URTICARIA|HIVES',1],
 ['T78.3','Angioedema','ANGIO.?OEDEMA|ANGIO.?EDEMA'],
 ['L27.0','Drug eruption (generalised)','DRUG RASH|(?<!FIXED )DRUG ERUPTION|DRUG REACTION'],
 ['L27.1','Fixed drug eruption','FIXED DRUG|\\bFDE\\b'],
 ['L51.9','Erythema multiforme','ERYTHEMA MULTIFORME'],
 ['L01.0','Impetigo','IMPETIG'],
 ['L02.9','Furuncle / abscess','FURUNCLE|CARBUNCLE|ABSCESS|BOIL'],
 ['L03.0','Paronychia','PARONYCHIA'],
 ['L03.9','Cellulitis','CELLULITIS'],
 ['L08.0','Pyoderma','PYODERMA(?! GANGREN)'],
 ['L08.1','Erythrasma','ERYTHRASMA'],
 ['L73.9','Folliculitis','FOLLICULITIS'],
 ['L08.9','Secondary skin infection','SECONDAR.*INFECT|INFECTED|SECONDARILY',1],
 ['L73.2','Hidradenitis suppurativa','HIDRADENITIS'],
 ['L88','Pyoderma gangrenosum','PYODERMA GANGREN'],
 ['B00.1','Herpes labialis','HERPES LABIALIS|COLD SORE'],
 ['A60.0','Genital herpes','GENITAL HERPES|HERPES GENITALIS|HERPES PROGENITALIS'],
 ['B00.9','Herpes simplex','HERPES SIMPLEX|\\bHSV\\b',1],
 ['B02.9','Herpes zoster','ZOSTER|SHINGLES'],
 ['B01.9','Varicella (chickenpox)','VARICELLA|CHICKEN ?POX'],
 ['A63.0','Genital warts','GENITAL WART|CONDYLOMA|ANOGENITAL WART'],
 ['B07','Viral warts','WART|VERRUCA'],
 ['B08.1','Molluscum contagiosum','MOLLUSCUM'],
 ['A53.9','Syphilis','SYPHILIS'],
 ['A30.9','Leprosy (Hansen disease)','LEPROSY|HANSEN'],
 ['A30.1','Tuberculoid leprosy','TUBERCULOID LEPROSY|\\bTT\\b'],
 ['A30.5','Lepromatous leprosy','LEPROMATOUS'],
 ['A30.3','Borderline leprosy','BORDERLINE'],
 ['A18.4','Cutaneous tuberculosis','LUPUS VULGARIS|SCROFULODERMA|TUBERCULOSIS CUTIS|TBVC'],
 ['L72.0','Epidermal cyst','EPIDERMAL CYST|EPIDERMOID|SEBACEOUS CYST'],
 ['L82','Seborrhoeic keratosis','SEBORRH?OEIC KERATOSIS|SEBORRHEIC KERATOSIS|DPN|DERMATOSIS PAPULOSA'],
 ['L57.0','Actinic keratosis','ACTINIC KERATOSIS'],
 ['L91.0','Keloid / hypertrophic scar','KELOID|HYPERTROPHIC SCAR'],
 ['L90.5','Scar (acne scars)','SCAR\\b|SCARS'],
 ['L84','Corns and callosities','CORN|CALLOS|CALLUS'],
 ['L60.0','Ingrowing nail','INGROWING|INGROWN'],
 ['L60.9','Nail disorder, unspecified','NAIL DYSTROPHY|NAIL DISORDER',1],
 ['L74.0','Miliaria rubra (prickly heat)','MILIARIA|PRICKLY HEAT'],
 ['L74.5','Focal hyperhidrosis','HYPERHIDROSIS'],
 ['L56.4','Polymorphous light eruption','POLYMORPH.*LIGHT|\\bPMLE\\b'],
 ['L56.8','Photodermatitis','PHOTODERM|PHOTOSENSIT|SUNBURN|CAPD'],
 ['L93.0','Discoid lupus erythematosus','DISCOID LUPUS|\\bDLE\\b'],
 ['M32.9','Systemic lupus erythematosus','SYSTEMIC LUPUS|\\bSLE\\b'],
 ['L10.9','Pemphigus','PEMPHIGUS'],
 ['L12.0','Bullous pemphigoid','PEMPHIGOID'],
 ['L90.0','Lichen sclerosus','LICHEN SCLEROSUS'],
 ['L94.0','Morphoea','MORPH(O)?EA'],
 ['L98.0','Pyogenic granuloma','PYOGENIC GRANULOMA'],
 ['D18.0','Haemangioma','HAEMANGIOMA|HEMANGIOMA'],
 ['D22.9','Melanocytic naevus (mole)','NAEVUS|NEVUS|MOLE'],
 ['D23.9','Benign skin growth (skin tag etc.)','SKIN TAG|ACROCHORDON|DERMATOFIBROMA|SYRINGOMA'],
 ['Q80.0','Ichthyosis vulgaris','ICHTHYOSIS'],
 ['L66.9','Scarring (cicatricial) alopecia','CICATRICIAL|SCARRING ALOPECIA'],
 ['K13.0','Angular cheilitis / lip disease','CHEILITIS|ANGULAR STOMATITIS'],
 ['K12.0','Recurrent oral aphthae','APHTH|MOUTH ULCER'],
 ['T81.4','Post-procedure infection','POST.?PROCEDURE INFECTION'],
 ['L53.9','Erythematous condition, unspecified','ERYTHEMA',1],
 ['L98.9','Disorder of skin, unspecified','SKIN DISEASE|DERMATOSIS',1]
].map(function(x){return{c:x[0],t:x[1],re:new RegExp(x[2],'i'),gen:!!x[3]}});
var BY={};DB.forEach(function(e){BY[e.c]=e});

function terms(dx){return String(dx||'').split(/\s*[+,;]\s*|\s+WITH\s+|\s+AND\s+|\s*\/\s*/i).map(function(x){return up(x).replace(/\s+/g,' ').replace(/^[?\s]+|[.\s]+$/g,'').trim()}).filter(function(x){return x.length>1})}
/* one term → list of entries (learned pick first, else all specific matches, else first generic) */
function forTerm(t){var m=MAP()[t];if(m&&BY[m])return[BY[m]];if(m==='-')return[];
  var hits=DB.filter(function(e){return e.re.test(t)}),spec=hits.filter(function(e){return !e.gen});return spec.length?spec:hits.slice(0,1)}
function code(dx){var out=[],seen={},miss=[];terms(dx).forEach(function(t){var L=forTerm(t);if(!L.length&&MAP()[t]!=='-')miss.push(t);
  L.forEach(function(e){if(!seen[e.c]){seen[e.c]=1;out.push(e)}})});return{codes:out,miss:miss}}

/* ---------- Rx pad hook ---------- */
function css(){if(document.getElementById('icdCss'))return;var s=document.createElement('style');s.id='icdCss';
  s.textContent='#icdBox{margin:4px 0 8px;font-size:12.5px;color:#334155;display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center}'+
  '#icdBox .ic{background:#ecfdf5;color:#065f46;border:1px solid #a7f3d0;border-radius:6px;padding:2px 7px;font-weight:600}'+
  '#icdBox .ic b{font-family:ui-monospace,Menlo,monospace}#icdBox .im{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:6px;padding:2px 4px 2px 7px}'+
  '#icdBox select{font-size:12px;max-width:210px;padding:2px;margin-left:4px}#icdBox .ix{border:0;background:none;color:#64748b;cursor:pointer;font-size:12px;padding:0 2px}';document.head.appendChild(s)}
function opts(){return'<option value="">Choose code…</option><option value="-">No code (skip)</option>'+DB.slice().sort(function(a,b){return a.t.localeCompare(b.t)}).map(function(e){return'<option value="'+e.c+'">'+esc(e.t)+' · '+e.c+'</option>'}).join('')}
function paint(root){var box=root.querySelector('#icdBox'),dxEl=root.querySelector('#rxDx');if(!box||!dxEl)return;
  var r=code(dxEl.value);if(!r.codes.length&&!r.miss.length){box.innerHTML='';box.style.display='none';return}box.style.display='';
  box.innerHTML='<span>ICD-10:</span>'+r.codes.map(function(e){return'<span class="ic"><b>'+e.c+'</b> '+esc(e.t)+'</span>'}).join('')+
    r.miss.map(function(t){return'<span class="im">❓ '+esc(t)+'<select data-t="'+esc(t)+'" aria-label="ICD-10 code for '+esc(t)+'">'+opts()+'</select></span>'}).join('')+
    (r.codes.length?'<button class="ix" type="button" id="icdFix" title="Change a code">✎ change</button>':'');
  box.querySelectorAll('select[data-t]').forEach(function(s){s.onchange=function(){if(!s.value)return;var m=MAP();m[s.dataset.t]=s.value;setMap(m);paint(root)}});
  var fx=box.querySelector('#icdFix');if(fx)fx.onclick=function(){var ts=terms(dxEl.value);var t=ts.length===1?ts[0]:prompt('Change the code for which part?\n'+ts.join('\n'),ts[0]);if(!t)return;t=up(t).trim();
    var m=MAP();delete m[t];setMap(m);
    box.innerHTML='<span>ICD-10 for '+esc(t)+':</span><select id="icdPick">'+opts()+'</select>';var s=box.querySelector('#icdPick');s.focus();
    s.onchange=function(){var mm=MAP();if(s.value)mm[t]=s.value;setMap(mm);paint(root)}}}
function onDraw(root,rx,api){var old=root.querySelector('#icdBox');if(old)old.remove();if(!on())return;css();
  var dxEl=root.querySelector('#rxDx');if(!dxEl)return;var box=document.createElement('div');box.id='icdBox';dxEl.parentNode.insertBefore(box,dxEl.nextSibling);paint(root);
  if(!dxEl._icd){dxEl._icd=1;dxEl.addEventListener('input',function(){clearTimeout(dxEl._it);dxEl._it=setTimeout(function(){paint(root)},350)})}
  root._icdRx=rx;if(root._icdBound)return;root._icdBound=1;
  root.addEventListener('click',function(ev){var b=ev.target&&ev.target.closest&&ev.target.closest('#rxpPrint,#rxpFin,#rxpSave');if(!b||!on())return;
    var d=root.querySelector('#rxDx'),x=root._icdRx;if(!d||!x)return;x.icd=code(d.value).codes.map(function(e){return e.c})},true)}
function hook(){if(!window.RxPad)return false;var cur=RxPad.onDraw;if(cur&&cur._icd)return true;
  var f=function(root,rx,api){if(cur)try{cur(root,rx,api)}catch(e){console.warn(e)}try{onDraw(root,rx,api)}catch(e){console.warn('icd',e)}};
  ['_lrn','_rxal','_rxs'].forEach(function(k){if(cur&&cur[k])f[k]=1});f._icd=1;RxPad.onDraw=f;return true}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(hook,120)});else setTimeout(hook,120);
setInterval(function(){if(window.RxPad&&(!RxPad.onDraw||!RxPad.onDraw._icd))hook()},3000);

/* ---------- Admin ---------- */
function recs(){try{return RXREC||[]}catch(e){return[]}}
function top(){var since=Date.now()-30*864e5,c={},n=0;recs().forEach(function(r){if(!r||r.del||(r.ts||0)<since||!r.dx)return;n++;
  var L=r.icd&&r.icd.length?r.icd:code(r.dx).codes.map(function(e){return e.c});if(!L.length)L=['?'];L.forEach(function(k){c[k]=(c[k]||0)+1})});
  return{n:n,list:Object.keys(c).sort(function(a,b){return c[b]-c[a]}).map(function(k){return{c:k,t:k==='?'?'Not coded':(BY[k]||{}).t||k,n:c[k]}})}}
async function panel(){var p=P(),s=top(),learned=Object.keys(MAP()).filter(function(k){return MAP()[k]}).length;
  var r=await Swal.fire({title:'🏷 ICD-10 codes',html:'<div style="text-align:left;font-size:.82rem">'+
    '<label style="display:flex;gap:.5rem;margin:.3rem 0"><input type="checkbox" id="ic1"'+(p.on!==false?' checked':'')+'> Show ICD-10 codes under the diagnosis and save them with each prescription</label>'+
    '<label style="display:flex;gap:.5rem;margin:.3rem 0"><input type="checkbox" id="ic2"'+(p.print?' checked':'')+'> Also print the codes on the prescription (after the diagnosis)</label>'+
    '<p style="margin-top:.6rem"><b>Top diagnoses, last 30 days</b> ('+s.n+' prescriptions):</p>'+
    (s.list.length?'<table style="width:100%;border-collapse:collapse">'+s.list.slice(0,15).map(function(x){return'<tr><td style="padding:2px 6px 2px 0;font-family:monospace">'+esc(x.c)+'</td><td>'+esc(x.t)+'</td><td style="text-align:right"><b>'+x.n+'</b></td></tr>'}).join('')+'</table>':'<p class="m">No prescriptions yet.</p>')+
    '<p class="m">'+DB.length+' codes built in · '+learned+' picked by the doctor on this device'+(learned?' <button type="button" id="icR" style="font-size:.75rem">Forget picks</button>':'')+'. WHO ICD-10. Nothing is sent anywhere.</p></div>',
    didOpen:function(){var b=document.getElementById('icR');if(b)b.onclick=function(){if(confirm('Forget the codes picked by the doctor on this device?')){setMap({});b.parentNode.textContent='Picks forgotten.'}}},
    showCancelButton:true,confirmButtonText:'Save',cancelButtonText:'Close',preConfirm:function(){return{on:document.getElementById('ic1').checked,print:document.getElementById('ic2').checked}}});
  if(r.isConfirmed){var o=P();o.on=r.value.on;o.print=r.value.print;try{localStorage.setItem('scc_icd',JSON.stringify(o))}catch(e){}try{L('ICD-10 settings changed')}catch(e){}}}
function addButton(){var g=document.querySelector('#set .grid');if(!g||document.getElementById('icdBtn'))return;
  var b=document.createElement('button');b.id='icdBtn';b.type='button';b.className='g';b.textContent='🏷 ICD-10 codes';b.onclick=panel;g.appendChild(b)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButton);else addButton();

window.ICD={code:code,terms:terms,top:top,panel:panel,db:DB,printOn:function(){return on()&&P().print===true}};
})();
