/* money.js — Daily money report (Stitch daily_money_report). Opens from Finance (behind the finance password).
   Today's income: OPD fees of completed visits (S.q) + procedure payments (Procedures module, if used).
   Expenses: added here (what, amount, paid in cash or not), kept on this phone (localStorage scc_exp).
   Cash match: expected cash = cash income − cash expenses; staff type the cash counted in the drawer and see
   the difference in green (matches) or red. Print gives a one-page A4/A5 summary. Nothing leaves the device. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function td(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function rs(n){return'₹'+Math.round(+n||0).toLocaleString('en-IN')}
function EX(){try{return JSON.parse(localStorage.getItem('scc_exp')||'{}')}catch(e){return{}}}
function setEX(o){try{localStorage.setItem('scc_exp',JSON.stringify(o))}catch(e){}}
function data(){var t=td(),q=[];try{q=(S.q||[]).filter(function(p){return p.status==='Completed'&&(p.scanDate===t||!p.scanDate)})}catch(e){}
  var opd=q.reduce(function(s,p){return s+(+p.fee||0)},0),pr=[];try{pr=window.Procedures?Procedures.payments(t):[]}catch(e){}
  var proc=pr.reduce(function(s,x){return s+(+x.amt||0)},0),procCash=pr.filter(function(x){return x.mode!=='upi'}).reduce(function(s,x){return s+(+x.amt||0)},0);
  var ex=(EX()[t]||[]),exp=ex.reduce(function(s,x){return s+(+x.amt||0)},0),expCash=ex.filter(function(x){return x.cash!==false}).reduce(function(s,x){return s+(+x.amt||0)},0);
  return{t:t,q:q,opd:opd,pr:pr,proc:proc,procCash:procCash,ex:ex,exp:exp,expCash:expCash,net:opd+proc-exp,expected:opd+procCash-expCash}}
function css(){if(document.getElementById('moCss'))return;var s=document.createElement('style');s.id='moCss';s.textContent=
 '#moRoot{position:fixed;inset:0;z-index:45;background:#f9f9ff;overflow:auto;color:#191c21}'+
 '.moh{position:sticky;top:0;background:#fff;border-bottom:1px solid #c2c6d3;padding:10px 16px;display:flex;align-items:center;gap:10px;z-index:2}.moh h2{margin:0;flex:1;font-family:var(--head,Archivo);font-size:20px}.moh h2 small{display:block;font-family:var(--font,Lato);font-size:13px;color:#424751;font-weight:600}'+
 '.mob{min-height:44px;border-radius:12px;border:1px solid #c2c6d3!important;background:#fff!important;color:#191c21!important;font-weight:700;padding:0 14px}'+
 '.mow{max-width:640px;margin:0 auto;padding:12px 16px 40px}.moc{background:#fff;border:1px solid #c2c6d3;border-radius:16px;padding:14px;margin-bottom:12px}'+
 '.mog{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}.mog div{background:#fff;border:1px solid #c2c6d3;border-radius:12px;padding:12px;font-size:13px;font-weight:700;color:#424751}.mog b{display:block;font-family:var(--head,Archivo);font-size:24px;color:#004485;margin-top:4px}.mog .net{grid-column:span 2}.mog .net b{color:#006d30;font-size:30px}.mog .ex b{color:#ba1a1a}'+
 '.mot{font-family:var(--head,Archivo);font-size:17px;margin:0 0 8px}.mor{display:flex;justify-content:space-between;gap:8px;padding:8px 0;border-top:1px solid #e1e2e9;font-size:15px}.mor:first-of-type{border-top:0}.mor span:last-child{font-family:var(--mono,monospace);font-weight:600}'+
 '.mof{display:grid;grid-template-columns:2fr 1fr;gap:8px}.mof input{min-height:48px}.mof label{grid-column:span 2;display:flex;align-items:center;gap:8px;font-size:14px}.mof label input{width:auto;min-height:0}'+
 '.moadd{width:100%;min-height:48px;margin-top:8px;border-radius:12px;background:#004485!important;color:#fff!important;border:0;font-weight:700}'+
 '.mocash input{font-family:var(--mono,monospace);font-size:24px;text-align:center;min-height:56px}.modiff{margin-top:10px;border-radius:12px;padding:12px;font-weight:700;text-align:center;font-size:17px}.modiff.ok{background:#d3f8dc;color:#00531f}.modiff.bad{background:#ffdad5;color:#930009}'+
 '.mox{border:0;background:none!important;color:#ba1a1a!important;font-weight:700;min-height:36px}';document.head.appendChild(s)}
function draw(r){var D=data(),cashIn=r._cash==null?'':r._cash;
  r.innerHTML='<div class="moh"><h2>Daily money report<small>'+new Date().toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'})+' · రోజువారీ లెక్కలు</small></h2><button class="mob" id="moP">🖨 Print</button><button class="mob" id="moX">✕</button></div><div class="mow">'+
  '<div class="mog"><div>OPD fees<b>'+rs(D.opd)+'</b></div><div>Procedures<b>'+rs(D.proc)+'</b></div><div class="ex">Expenses<b>'+rs(D.exp)+'</b></div><div>Patients seen<b>'+D.q.length+'</b></div><div class="net">Net for the day<b>'+rs(D.net)+'</b></div></div>'+
  '<div class="moc mocash"><h3 class="mot">Cash match · నగదు సరిపోలిక</h3><div class="mor"><span>Expected cash in drawer</span><span>'+rs(D.expected)+'</span></div><label class="m" style="display:block;margin-top:8px">Cash counted in drawer (₹)</label><input id="moC" type="number" inputmode="numeric" min="0" value="'+esc(cashIn)+'" placeholder="Count and type">'+
   '<div id="moD"></div></div>'+
  '<div class="moc"><h3 class="mot">Expenses today</h3>'+(D.ex.length?D.ex.map(function(x,i){return'<div class="mor"><span>'+esc(x.what)+(x.cash===false?' <small class="m">(not cash)</small>':'')+' <button class="mox" data-i="'+i+'" aria-label="Remove">✕</button></span><span>'+rs(x.amt)+'</span></div>'}).join(''):'<p class="m">No expenses added.</p>')+
   '<div class="mof" style="margin-top:10px"><input id="moW" placeholder="What (e.g. tea, courier)"><input id="moA" type="number" inputmode="numeric" min="0" placeholder="₹"><label><input type="checkbox" id="moK" checked> Paid in cash</label></div><button class="moadd" id="moAdd">＋ Add expense</button></div>'+
  '<div class="moc"><h3 class="mot">Payments today</h3>'+(D.q.length||D.pr.length?D.q.map(function(p){return'<div class="mor"><span>'+esc(p.tokenNo)+' · '+esc(p.name||'')+' · '+esc(p.visitType||'')+'</span><span>'+rs(p.fee)+'</span></div>'}).join('')+D.pr.map(function(x){return'<div class="mor"><span>'+esc(x.what)+(x.mode==='upi'?' (UPI)':'')+'</span><span>'+rs(x.amt)+'</span></div>'}).join(''):'<p class="m">No payments yet.</p>')+'</div>'+
  '<p class="m">OPD fees come from completed visits. Expenses and the cash count are kept on this phone. For the official end of day use Finance → Close day.</p></div>';
  r.querySelector('#moX').onclick=function(){r.remove()};
  var upd=function(){var el=r.querySelector('#moD'),v=r._cash;if(v==null||v===''){el.innerHTML='';return}var d=(+v)-D.expected;el.innerHTML='<div class="modiff '+(d===0?'ok':'bad')+'">'+(d===0?'✓ Matches':d>0?'Extra '+rs(d)+' in drawer':'Short by '+rs(-d))+'</div>'};
  r.querySelector('#moC').oninput=function(e){r._cash=e.target.value;upd()};upd();
  r.querySelector('#moAdd').onclick=function(){var w=r.querySelector('#moW').value.trim(),a=+r.querySelector('#moA').value;if(!w||!(a>0)){alert('Type what it was for and the amount.');return}
    var o=EX();(o[D.t]=o[D.t]||[]).push({what:w,amt:a,cash:r.querySelector('#moK').checked,at:Date.now()});setEX(o);try{L('Expense added: '+w+' ₹'+a)}catch(e){}draw(r)};
  r.querySelectorAll('.mox').forEach(function(b){b.onclick=function(){if(!confirm('Remove this expense?'))return;var o=EX();(o[D.t]||[]).splice(+b.dataset.i,1);setEX(o);draw(r)}});
  r.querySelector('#moP').onclick=function(){printIt(D,r._cash)}}
function printIt(D,cash){var row=function(a,b){return'<tr><td>'+esc(a)+'</td><td style="text-align:right">'+esc(b)+'</td></tr>'};
  var h='<!doctype html><html><head><meta charset="utf-8"><title>Daily money report '+D.t+'</title><style>body{font:13px Arial,sans-serif;margin:12mm}h1{font-size:18px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:8px 0}td,th{border-bottom:1px solid #999;padding:4px}th{text-align:left}</style></head><body>'+
   '<h1>'+esc((window.S&&S.cfg&&S.cfg.name)||'Clinic')+' · Daily money report</h1><div>'+esc(D.t)+'</div><table>'+row('Patients seen',D.q.length)+row('OPD fees',rs(D.opd))+row('Procedures',rs(D.proc))+row('Expenses',rs(D.exp))+row('Net',rs(D.net))+row('Expected cash',rs(D.expected))+(cash!=null&&cash!==''?row('Cash counted',rs(cash))+row('Difference',rs(+cash-D.expected)):'')+'</table>'+
   '<b>Expenses</b><table>'+(D.ex.map(function(x){return row(x.what+(x.cash===false?' (not cash)':''),rs(x.amt))}).join('')||row('None',''))+'</table><p style="margin-top:20mm">Checked by: ____________________ &nbsp; Signature: ____________________</p></body></html>';
  if(window.PrintView)return PrintView.open(h,{title:'Daily money report'});var w=window.open('','_blank');if(w){w.document.write(h);w.document.close();w.print()}}
function open(){css();var o=document.getElementById('moRoot');if(o)o.remove();var r=document.createElement('div');r.id='moRoot';r.setAttribute('role','dialog');r.setAttribute('aria-label','Daily money report');document.body.appendChild(r);draw(r)}
function addButton(){var f=document.querySelector('#fin .fincl');if(!f||document.getElementById('moBtn'))return;var b=document.createElement('button');b.id='moBtn';b.type='button';b.className='g';b.style.cssText='width:100%;min-height:52px;margin-top:8px;border-radius:12px;font-weight:700';b.textContent='💰 Daily money report (expenses & cash match)';b.onclick=open;f.appendChild(b)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButton);else addButton();
window.Money={open:open,data:data};
})();
