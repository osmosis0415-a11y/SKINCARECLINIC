/* procedures.js — Procedures & packages (Stitch procedures_packages_tablet).
   Record skin procedures (chemical peel, cautery, laser, …) per patient: package of N sessions, sessions done,
   fee per session or package fee, payments (cash / UPI), consent printed, next session date, notes.
   "Session done" adds one to the counter and can record a payment. Payments feed the Daily money report
   (Procedures.payments(date)). Consent form prints with the procedure, the patient's name and signature
   lines; the wording is a generic template for the doctor to check and edit (Admin → procedure list).
   Kept on this phone (localStorage scc_proc), i.e. on the doctor's / procedure-room device. */
(function(){
'use strict';
var DEF_LIST=['CHEMICAL PEEL (GLYCOLIC)','CHEMICAL PEEL (SALICYLIC)','RADIOFREQUENCY CAUTERY','CRYOTHERAPY','LASER HAIR REDUCTION','Q-SWITCHED LASER','MICRONEEDLING','PRP (SCALP)','INTRALESIONAL STEROID','ACNE EXTRACTION','EXCISION / BIOPSY'];
var CONSENT='I have been told about this procedure, its expected benefit, the number of sessions, the cost, and possible side effects such as redness, burning, darkening or lightening of skin, infection, scarring, or the condition coming back. I may stop the treatment at any time. I give my consent for the procedure.';
var CONSENT_TE='ఈ చికిత్స, దాని ప్రయోజనం, సెషన్ల సంఖ్య, ఖర్చు మరియు వచ్చే దుష్ప్రభావాల గురించి నాకు వివరించారు. ఈ చికిత్సకు నేను అంగీకరిస్తున్నాను.';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function td(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function add(d,n){var t=new Date(d+'T00:00:00');t.setDate(t.getDate()+n);return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0')}
function nice(d){var t=new Date(d+'T00:00:00');return isNaN(t)?'—':t.toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})}
function rs(n){return'₹'+Math.round(+n||0).toLocaleString('en-IN')}
function DB(){try{return JSON.parse(localStorage.getItem('scc_proc')||'{"list":null,"c":[]}')}catch(e){return{list:null,c:[]}}}
function setDB(o){try{localStorage.setItem('scc_proc',JSON.stringify(o))}catch(e){alert('Could not save on this phone (storage full?)')}}
function procList(){var d=DB();return d.list&&d.list.length?d.list:DEF_LIST}
function payments(date){var out=[];DB().c.forEach(function(c){(c.pay||[]).forEach(function(p){if(p.d===date)out.push({what:c.proc+' · '+c.name+' (session '+(p.s||'')+')',amt:p.amt,mode:p.mode})})});return out}
function css(){if(document.getElementById('prCss'))return;var s=document.createElement('style');s.id='prCss';s.textContent=
 '#prRoot{position:fixed;inset:0;z-index:45;background:#f9f9ff;overflow:auto;color:#191c21}'+
 '.prh{position:sticky;top:0;background:#fff;border-bottom:1px solid #c2c6d3;padding:10px 16px;display:flex;align-items:center;gap:10px;z-index:2}.prh h2{margin:0;flex:1;font-family:var(--head,Archivo);font-size:20px}.prh h2 small{display:block;font-family:var(--font,Lato);font-size:13px;color:#424751;font-weight:600}'+
 '.prb{min-height:44px;border-radius:12px;border:1px solid #c2c6d3!important;background:#fff!important;color:#191c21!important;font-weight:700;padding:0 14px}.prb.p{background:#004485!important;color:#fff!important;border-color:#004485!important}'+
 '.prw{max-width:900px;margin:0 auto;padding:12px 16px 40px}.prk{background:#fff;border:1px solid #c2c6d3;border-radius:16px;padding:14px;margin-bottom:10px}'+
 '.prr{display:flex;justify-content:space-between;gap:10px;align-items:flex-start;flex-wrap:wrap}.prn{font-weight:700;font-size:17px}.prm{font-size:13px;color:#424751;margin-top:2px}'+
 '.prs{font-family:var(--head,Archivo);font-size:22px;color:#004485}.prs small{font-family:var(--font,Lato);font-size:13px;color:#424751}'+
 '.prbar{height:10px;background:#e1e2e9;border-radius:9999px;overflow:hidden;margin:10px 0}.prbar i{display:block;height:100%;background:#006d30}'+
 '.prc{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.prc button{min-height:44px;border-radius:10px;border:1px solid #c2c6d3;background:#fff;color:#191c21;font-weight:700;padding:0 12px}.prc .go{background:#006d30;color:#fff;border-color:#006d30}'+
 '.prpill{font-size:12px;font-weight:700;padding:4px 10px;border-radius:9999px;background:#ffdbca;color:#5c2800}.prpill.ok{background:#d3f8dc;color:#00531f}'+
 '.prf label{display:block;font-size:14px;font-weight:700;margin:10px 0 4px}.prf input,.prf select,.prf textarea{width:100%;min-height:48px}.prf .g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}'+
 '.prtabs{display:flex;gap:6px;margin-bottom:12px}.prtabs button{min-height:44px;border-radius:9999px;border:1px solid #c2c6d3;background:#fff;color:#191c21;font-weight:700;padding:0 14px}.prtabs button.on{background:#004485;color:#fff;border-color:#004485}';document.head.appendChild(s)}
var view='active';
function draw(r){var d=DB(),t=td(),L=d.c.filter(function(c){return view==='active'?c.done<c.total&&!c.closed:view==='today'?c.next===t:true}).sort(function(a,b){return String(a.next||'9').localeCompare(String(b.next||'9'))});
 r.innerHTML='<div class="prh"><h2>Procedures &amp; packages<small lang="te">చికిత్సలు · ప్యాకేజీలు</small></h2><button class="prb p" id="prNew">＋ New</button><button class="prb" id="prX">✕</button></div><div class="prw">'+
  '<div class="prtabs"><button data-v="active" class="'+(view==='active'?'on':'')+'">Active</button><button data-v="today" class="'+(view==='today'?'on':'')+'">Due today</button><button data-v="all" class="'+(view==='all'?'on':'')+'">All</button></div>'+
  (L.length?L.map(function(c){var paid=(c.pay||[]).reduce(function(s,p){return s+(+p.amt||0)},0),pct=Math.round(c.done/c.total*100);
   return'<div class="prk"><div class="prr"><div><div class="prn">'+esc(c.name)+' <span class="prm">'+esc([c.age,c.sex].filter(Boolean).join('/'))+(c.phone?' · '+esc(c.phone):'')+'</span></div><div class="prm">'+esc(c.proc)+(c.area?' · '+esc(c.area):'')+'</div></div><div class="prs">Session '+c.done+' <small>of '+c.total+'</small></div></div>'+
    '<div class="prbar"><i style="width:'+pct+'%"></i></div>'+
    '<div class="prr"><div class="prm">Next session: <b>'+nice(c.next)+'</b> · Fee '+(c.pkg?rs(c.pkg)+' package':rs(c.fee)+'/session')+' · Paid '+rs(paid)+'</div><span class="prpill '+(c.consent?'ok':'')+'">'+(c.consent?'Consent printed':'Consent pending')+'</span></div>'+
    (c.notes?'<div class="prm" style="margin-top:6px">📝 '+esc(c.notes)+'</div>':'')+
    '<div class="prc">'+(c.done<c.total?'<button class="go" data-a="done" data-id="'+c.id+'">✓ Session '+(c.done+1)+' done</button>':'<span class="prpill ok">Package complete</span>')+'<button data-a="consent" data-id="'+c.id+'">🖨 Print consent</button><button data-a="edit" data-id="'+c.id+'">Edit</button></div></div>'}).join(''):'<p class="m" style="text-align:center;padding:30px">No procedures here yet. Tap ＋ New.</p>')+
  '<p class="m">Kept on this device. Payments recorded here appear in Finance → Daily money report.</p></div>';
 r.querySelector('#prX').onclick=function(){r.remove()};r.querySelector('#prNew').onclick=function(){form(r)};
 r.querySelectorAll('.prtabs button').forEach(function(b){b.onclick=function(){view=b.dataset.v;draw(r)}});
 r.querySelectorAll('.prc button[data-a]').forEach(function(b){b.onclick=function(){var d=DB(),c=d.c.find(function(x){return x.id===b.dataset.id});if(!c)return;
  if(b.dataset.a==='edit')return form(r,c);
  if(b.dataset.a==='consent'){consent(c);c.consent=Date.now();setDB(d);return draw(r)}
  if(b.dataset.a==='done'){var amt=prompt('Session '+(c.done+1)+' of '+c.total+' done.\nAmount paid now (₹), 0 if none:',c.pkg?(c.done===0?c.pkg:0):c.fee||0);if(amt===null)return;
   var mode=+amt>0&&confirm('Paid by UPI? (OK = UPI, Cancel = cash)')?'upi':'cash';c.done++;(c.pay=c.pay||[]).push({d:td(),amt:+amt||0,mode:mode,s:c.done});
   if(c.done<c.total&&c.gap)c.next=add(td(),+c.gap);else if(c.done>=c.total)c.next='';setDB(d);try{L('Procedure session '+c.done+'/'+c.total+': '+c.proc)}catch(e){}draw(r)}}})}
function form(r,c){var isNew=!c;c=c||{id:'P'+Date.now().toString(36),name:'',age:'',sex:'',phone:'',proc:procList()[0],area:'',total:6,done:0,gap:14,fee:'',pkg:'',next:td(),notes:'',pay:[]};
 var o=document.createElement('div');o.className='prw';r.querySelector('.prw').replaceWith(o);
 o.innerHTML='<div class="prk prf"><h3 style="margin:0;font-family:var(--head,Archivo)">'+(isNew?'New procedure':'Edit procedure')+'</h3>'+
  '<label>Patient name</label><input id="pfN" value="'+esc(c.name)+'" style="text-transform:uppercase">'+
  '<div class="g2"><div><label>Age / Sex</label><input id="pfA" value="'+esc([c.age,c.sex].filter(Boolean).join(' / '))+'" placeholder="34 / F"></div><div><label>Mobile</label><input id="pfP" inputmode="tel" value="'+esc(c.phone)+'"></div></div>'+
  '<label>Procedure</label><select id="pfR">'+procList().map(function(x){return'<option'+(x===c.proc?' selected':'')+'>'+esc(x)+'</option>'}).join('')+(procList().indexOf(c.proc)<0?'<option selected>'+esc(c.proc)+'</option>':'')+'<option value="__new">＋ Other…</option></select>'+
  '<label>Area treated</label><input id="pfAr" value="'+esc(c.area)+'" placeholder="Face / scalp / axilla">'+
  '<div class="g2"><div><label>Sessions in package</label><input id="pfT" type="number" min="1" value="'+esc(c.total)+'"></div><div><label>Days between sessions</label><input id="pfG" type="number" min="0" value="'+esc(c.gap)+'"></div></div>'+
  '<div class="g2"><div><label>Fee per session (₹)</label><input id="pfF" type="number" min="0" value="'+esc(c.fee)+'"></div><div><label>or package fee (₹)</label><input id="pfK" type="number" min="0" value="'+esc(c.pkg)+'"></div></div>'+
  '<label>Next session date</label><input id="pfD" type="date" value="'+esc(c.next)+'">'+
  '<label>Notes</label><textarea id="pfO" rows="2">'+esc(c.notes)+'</textarea>'+
  '<div class="prc"><button class="go" id="pfS">Save</button><button id="pfC">Cancel</button>'+(isNew?'':'<button id="pfDel" style="color:#ba1a1a">Delete</button>')+'</div></div>';
 o.querySelector('#pfR').onchange=function(e){if(e.target.value!=='__new')return;var n=prompt('Procedure name:');if(!n){e.target.selectedIndex=0;return}n=n.toUpperCase().trim();var d=DB();d.list=procList().concat([n]);setDB(d);var op=document.createElement('option');op.textContent=n;op.selected=true;e.target.insertBefore(op,e.target.lastElementChild)};
 o.querySelector('#pfC').onclick=function(){draw(r)};
 var del=o.querySelector('#pfDel');if(del)del.onclick=function(){if(!confirm('Delete this procedure record?'))return;var d=DB();d.c=d.c.filter(function(x){return x.id!==c.id});setDB(d);draw(r)};
 o.querySelector('#pfS').onclick=function(){var g=function(id){return o.querySelector('#'+id).value.trim()},as=g('pfA').split('/');
  c.name=g('pfN').toUpperCase();if(!c.name){alert('Enter the patient name');return}c.age=(as[0]||'').trim();c.sex=(as[1]||'').trim().toUpperCase();c.phone=g('pfP').replace(/\D/g,'').slice(-10);
  c.proc=g('pfR');c.area=g('pfAr');c.total=Math.max(1,+g('pfT')||1);c.gap=+g('pfG')||0;c.fee=+g('pfF')||0;c.pkg=+g('pfK')||0;c.next=g('pfD');c.notes=g('pfO');
  var d=DB(),i=d.c.findIndex(function(x){return x.id===c.id});if(i<0)d.c.push(c);else d.c[i]=c;setDB(d);try{L((isNew?'Procedure added: ':'Procedure edited: ')+c.proc)}catch(e){}draw(r)}}
function consent(c){var cl=(window.S&&S.cfg)||{},doc=(window.RxPad&&RxPad.cfg&&RxPad.cfg())||{};
 var h='<!doctype html><html><head><meta charset="utf-8"><title>Consent '+esc(c.name)+'</title><style>body{font:14px Arial,sans-serif;margin:14mm;line-height:1.5}h1{font-size:18px;text-align:center;margin:0}h2{font-size:15px;text-align:center;margin:4px 0 14px}.r{display:flex;justify-content:space-between;margin:6px 0}.s{margin-top:22mm;display:flex;justify-content:space-between}.s div{width:45%;border-top:1px solid #000;padding-top:4px;text-align:center}</style></head><body>'+
  '<h1>'+esc(doc.clinicEn||cl.name||'Clinic')+'</h1><h2>CONSENT FOR PROCEDURE · చికిత్సకు అంగీకారం</h2>'+
  '<div class="r"><span>Patient: <b>'+esc(c.name)+'</b> '+esc([c.age,c.sex].filter(Boolean).join(' / '))+'</span><span>Date: <b>'+nice(td())+'</b></span></div>'+
  '<div class="r"><span>Procedure: <b>'+esc(c.proc)+'</b>'+(c.area?' · Area: <b>'+esc(c.area)+'</b>':'')+'</span><span>Sessions: <b>'+c.total+'</b></span></div>'+
  '<p>'+CONSENT+'</p><p>'+CONSENT_TE+'</p>'+
  '<div class="s"><div>Patient / guardian signature<br>రోగి సంతకం</div><div>Doctor: '+esc(doc.docEn?'Dr. '+doc.docEn:'')+(doc.regNo?'<br>Reg. No. '+esc(doc.regNo):'')+'</div></div><div class="s" style="margin-top:14mm"><div>Witness</div><div>Mobile: '+esc(c.phone||'')+'</div></div></body></html>';
 if(window.PrintView)return PrintView.open(h,{title:'Consent'});var w=window.open('','_blank');if(w){w.document.write(h);w.document.close();w.print()}}
function open(){css();var o=document.getElementById('prRoot');if(o)o.remove();var r=document.createElement('div');r.id='prRoot';r.setAttribute('role','dialog');r.setAttribute('aria-label','Procedures and packages');document.body.appendChild(r);draw(r)}
function addButtons(){var dr=document.getElementById('dr');if(dr&&!document.getElementById('prMi')){var m=document.createElement('button');m.id='prMi';m.className='mi norec';m.type='button';m.innerHTML='<span class="ic">💉</span>Procedures &amp; packages';m.onclick=function(){try{A.menu(0)}catch(e){}open()};var fu=document.getElementById('fuMi');dr.insertBefore(m,fu?fu.nextSibling:dr.querySelectorAll('.mi')[2]||null)}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){setTimeout(addButtons,200)});else setTimeout(addButtons,200);
window.Procedures={open:open,payments:payments,list:procList};
})();
