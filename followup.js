/* followup.js — Follow-up call list for reception (Stitch follow_up_call_list).
   Built from saved prescriptions: due date = Rx date + "review after N days". Only each patient's latest
   prescription counts (a newer visit means they came back). Tabs: Today, Overdue (up to 60 days), This week.
   Each card: name, mobile with a big Call button (tel: link), diagnosis, last visit, due date;
   buttons Called / Came / No answer / Remind tomorrow. Status is kept on this phone (localStorage scc_fu).
   No SMS, no WhatsApp. Opens from Reception quick actions (📞 Follow-ups) and the menu. */
(function(){
'use strict';
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function dk(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function td(){return dk(new Date())}
function add(d,n){var t=new Date(d+'T00:00:00');t.setDate(t.getDate()+n);return dk(t)}
function diff(a,b){return Math.round((new Date(a+'T00:00:00')-new Date(b+'T00:00:00'))/864e5)}
function nice(d){var t=new Date(d+'T00:00:00');return isNaN(t)?d:t.toLocaleDateString('en-IN',{day:'2-digit',month:'short'})}
function ST(){try{return JSON.parse(localStorage.getItem('scc_fu')||'{}')}catch(e){return{}}}
function setST(o){try{localStorage.setItem('scc_fu',JSON.stringify(o))}catch(e){}}
function recs(){try{return RXREC||[]}catch(e){return[]}}
function key(p){p=p||{};return p.phone?'m'+p.phone:'n'+String(p.name||'').toUpperCase().trim()}
function list(){var last={},R=recs();
  R.forEach(function(r){if(!r||r.del||!r.p||!r.date)return;var k=key(r.p);if(k==='n')return;var o=last[k];if(!o||r.date>o.date||(r.date===o.date&&(r.ts||0)>(o.ts||0)))last[k]=r});
  var t=td(),st=ST(),out=[];
  Object.keys(last).forEach(function(k){var r=last[k],n=parseInt(r.review,10);if(!(n>0))return;var due=add(r.date,n),d=diff(due,t);
    if(d<-60||d>7)return;var s=st[r.id]||{};if(s.s==='came')return;if(s.snooze&&s.snooze>t)return;
    out.push({r:r,due:due,d:d,s:s})});
  // came today in the queue? (same phone or name)
  try{var q=(S&&S.q)||[];out=out.filter(function(x){return !q.some(function(p){return p.scanDate===t&&((x.r.p.phone&&p.phone===x.r.p.phone)||(x.r.p.name&&String(p.name||'').toUpperCase()===String(x.r.p.name).toUpperCase()))})})}catch(e){}
  return out.sort(function(a,b){return a.d-b.d})}
var tab='today';
function css(){if(document.getElementById('fuCss'))return;var s=document.createElement('style');s.id='fuCss';s.textContent=
 '#fuRoot{position:fixed;inset:0;z-index:45;background:#f9f9ff;overflow:auto;font-family:var(--font,Lato,sans-serif);color:#191c21}'+
 '.fuh{position:sticky;top:0;background:#fff;border-bottom:1px solid #c2c6d3;padding:10px 16px;display:flex;align-items:center;gap:10px;z-index:2}'+
 '.fuh h2{margin:0;font-family:var(--head,Archivo,sans-serif);font-size:20px;flex:1}.fuh h2 small{display:block;font-family:var(--font,Lato);font-size:13px;font-weight:600;color:#424751}'+
 '.fux{min-height:44px;border-radius:12px;border:1px solid #c2c6d3!important;background:#fff!important;color:#191c21!important;font-weight:700;padding:0 14px}.fut button,.fub button{color:#191c21}.fub button.on{color:#fff!important}'+
 '.fuw{max-width:640px;margin:0 auto;padding:12px 16px 40px}'+
 '.fuc{display:flex;gap:8px;margin-bottom:12px}.fuc div{flex:1;background:#fff;border:1px solid #c2c6d3;border-radius:12px;padding:10px;text-align:center;font-size:13px;font-weight:700;color:#424751}.fuc b{display:block;font-family:var(--head,Archivo);font-size:26px;color:#004485}.fuc .od b{color:#ba1a1a}'+
 '.fut{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:#e1e2e9;border-radius:12px;padding:4px;margin-bottom:12px}.fut button{min-height:44px;border:0;border-radius:9px;background:transparent;font-weight:700;color:#424751}.fut button.on{background:#fff;color:#004485;box-shadow:0 1px 3px rgba(0,0,0,.1)}'+
 '.fuk{background:#fff;border:1px solid #c2c6d3;border-radius:16px;padding:14px;margin-bottom:10px}.fuk.od{border-left:5px solid #ba1a1a}'+
 '.fur{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.fun{font-weight:700;font-size:17px}.fum{font-size:13px;color:#424751;margin-top:2px}'+
 '.fud{font-size:12px;font-weight:700;padding:4px 10px;border-radius:9999px;background:#dbe7ff;color:#004485;white-space:nowrap}.fud.od{background:#ffdad5;color:#930009}.fud.td{background:#ffdbca;color:#5c2800}'+
 '.fucall{display:flex;align-items:center;justify-content:center;gap:8px;margin:12px 0 10px;min-height:52px;border-radius:12px;background:#006d30;color:#fff!important;font-weight:700;font-size:18px;text-decoration:none;font-family:var(--mono,monospace)}'+
 '.fucall.no{background:#e1e2e9;color:#424751!important;font-family:inherit;font-size:14px}'+
 '.fub{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}.fub button{min-height:44px;border-radius:10px;border:1px solid #c2c6d3;background:#fff;font-weight:700;font-size:13px;color:#191c21}.fub button.on{background:#004485;color:#fff;border-color:#004485}'+
 '.fus{font-size:12px;color:#424751;margin-top:8px}.fue{text-align:center;color:#424751;padding:40px 10px}'+
 '@media (max-width:360px){.fub{grid-template-columns:1fr 1fr}}';document.head.appendChild(s)}
function draw(root){var L=list(),t=td(),st=ST();
  var tday=L.filter(function(x){return x.d===0}),od=L.filter(function(x){return x.d<0}),wk=L.filter(function(x){return x.d>0});
  var cur=tab==='today'?tday:tab==='over'?od:wk;
  root.innerHTML='<div class="fuh"><h2>Follow-ups due<small lang="te">తదుపరి పరీక్షకు రావలసినవారు</small></h2><button class="fux" id="fuX">✕ Close</button></div><div class="fuw">'+
   '<div class="fuc"><div>Due today<b>'+tday.length+'</b></div><div class="od">Overdue<b>'+od.length+'</b></div><div>This week<b>'+wk.length+'</b></div></div>'+
   '<div class="fut"><button data-t="today" class="'+(tab==='today'?'on':'')+'">Today</button><button data-t="over" class="'+(tab==='over'?'on':'')+'">Overdue</button><button data-t="week" class="'+(tab==='week'?'on':'')+'">This week</button></div>'+
   (cur.length?cur.map(function(x){var p=x.r.p,s=x.s||{},lab=x.d===0?'Due today':x.d<0?(-x.d)+' day'+(x.d===-1?'':'s')+' overdue':'Due '+nice(x.due);
     return'<div class="fuk'+(x.d<0?' od':'')+'"><div class="fur"><div><div class="fun">'+esc(p.name||'(no name)')+'</div><div class="fum">'+esc([p.age,p.sex].filter(Boolean).join(' / '))+(p.place?' · '+esc(p.place):'')+'</div><div class="fum">'+esc(x.r.dx||'')+' · last visit '+nice(x.r.date)+'</div></div><span class="fud '+(x.d<0?'od':x.d===0?'td':'')+'">'+lab+'</span></div>'+
      (p.phone?'<a class="fucall" href="tel:'+esc(p.phone)+'">📞 '+esc(p.phone.replace(/(\d{5})(\d{5})/,'$1 $2'))+'</a>':'<div class="fucall no">No mobile number saved</div>')+
      '<div class="fub">'+[['called','Called'],['came','Came'],['noans','No answer'],['snz','Remind tomorrow']].map(function(b){return'<button data-id="'+esc(x.r.id)+'" data-a="'+b[0]+'" class="'+(s.s===b[0]?'on':'')+'">'+b[1]+'</button>'}).join('')+'</div>'+
      (s.s?'<div class="fus">'+({called:'Called',noans:'No answer',came:'Came'}[s.s]||'')+(s.n>1?' ×'+s.n:'')+' · '+new Date(s.at).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'})+'</div>':'')+'</div>'}).join(''):'<div class="fue">No follow-ups here. 👍</div>')+
   '<p class="fue" style="padding:10px 0;font-size:12px">From each patient\'s latest prescription ("review after" days). Call only; no SMS or WhatsApp. Marks are saved on this phone.</p></div>';
  root.querySelector('#fuX').onclick=function(){root.remove()};
  root.querySelectorAll('.fut button').forEach(function(b){b.onclick=function(){tab=b.dataset.t;draw(root)}});
  root.querySelectorAll('.fub button').forEach(function(b){b.onclick=function(){var o=ST(),id=b.dataset.id,a=b.dataset.a,c=o[id]||{};
    if(a==='snz'){c.snooze=add(td(),1);c.s=c.s||'';}else{c.n=(c.s===a?(c.n||1):(c.n||0)+1);c.s=a;c.at=Date.now()}o[id]=c;setST(o);try{L('Follow-up: '+a+' '+id)}catch(e){}draw(root)}})}
function open(){css();var old=document.getElementById('fuRoot');if(old)old.remove();var r=document.createElement('div');r.id='fuRoot';r.setAttribute('role','dialog');r.setAttribute('aria-label','Follow-ups due');document.body.appendChild(r);
  var n=list();tab=n.some(function(x){return x.d===0})?'today':n.some(function(x){return x.d<0})?'over':'week';draw(r)}
function addButtons(){var q=document.getElementById('qac');if(q&&!document.getElementById('fuBtn')){var b=document.createElement('button');b.id='fuBtn';b.className='qa b3';b.type='button';b.onclick=open;
  b.innerHTML='<span class="ic">📞</span><span class="tx"><b>Follow-ups</b><small>Patients due for review</small></span>';var ub=document.getElementById('ub');q.insertBefore(b,ub||null)}
  var dr=document.getElementById('dr');if(dr&&!document.getElementById('fuMi')){var m=document.createElement('button');m.id='fuMi';m.className='mi';m.type='button';m.innerHTML='<span class="ic">📞</span>Follow-ups due';m.onclick=function(){try{A.menu(0)}catch(e){}open()};
   var mi=dr.querySelectorAll('.mi');dr.insertBefore(m,mi[2]||null)}
  var c=list().filter(function(x){return x.d<=0}).length,b2=document.getElementById('fuBtn');if(b2){var sm=b2.querySelector('small');if(sm)sm.textContent=c?c+' due or overdue':'Patients due for review'}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',addButtons);else addButtons();
setInterval(function(){try{addButtons()}catch(e){}},30000);
window.FollowUp={open:open,list:list};
})();
