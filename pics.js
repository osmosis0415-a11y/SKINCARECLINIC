/* pics.js — dose pictures for patients who cannot read (printed Rx and rx.html patient copy).
   DosePics.html(m) → a small black-and-white strip of boxes: ☀ morning, ◐ afternoon, ☾ night
   (and evening for 4-times dosing), each with the number of tablets (1, ½, 2) or a tick for creams,
   and an empty box when not taken. Plus a plate icon for before/after food.
   DosePics.ftu() → a one-line fingertip-unit picture for creams/ointments.
   Only plain inline SVG (prints on any laser/thermal printer, no fonts or images needed).
   Used by rxpad.js when Rx settings → "Print dose pictures" is on (CFG.pics, default on). */
(function(){
'use strict';
var K='stroke="#000" stroke-width="1.6" fill="none" stroke-linecap="round"';
var ICON={
  m:'<circle cx="12" cy="12" r="4.2" '+K+'/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" '+K+'/>',
  a:'<path d="M3 17h18" '+K+'/><path d="M6.5 17a5.5 5.5 0 0 1 11 0" '+K+'/><path d="M12 6.5v2.5M5 10l1.8 1.5M19 10l-1.8 1.5" '+K+'/>',
  e:'<path d="M3 18h18M7 18a5 5 0 0 1 10 0" '+K+'/><path d="M12 9v3" '+K+'/><path d="M9.5 10.5L12 13l2.5-2.5" '+K+'/>',
  n:'<path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.6A7 7 0 0 1 15.5 3.5z" '+K+'/><path d="M17.5 6.5l.5 1 1 .5-1 .5-.5 1-.5-1-1-.5 1-.5z" fill="#000"/>',
  pill:'<rect x="3" y="8" width="18" height="8" rx="4" '+K+'/><path d="M12 8v8" '+K+'/>',
  food:'<circle cx="12" cy="12" r="7" '+K+'/><circle cx="12" cy="12" r="3.5" '+K+'/><path d="M2.5 4v6M2.5 10v10M21.5 4c-1.5 1.5-1.5 5 0 6v10" '+K+'/>'
};
var LBL={m:'Morning',a:'Noon',e:'Evening',n:'Night'};
function svg(k,sz){return'<svg viewBox="0 0 24 24" width="'+sz+'" height="'+sz+'" aria-hidden="true">'+ICON[k]+'</svg>'}
function box(k,v){var on=v&&v!=='0';return'<span style="display:inline-flex;flex-direction:column;align-items:center;border:1.2px solid #000;border-radius:4px;padding:1px 3px 0;margin-right:3px;min-width:30px;'+(on?'':'opacity:.35')+'">'+
  svg(k,16)+'<b style="font-size:11px;line-height:13px">'+(on?(v==='✓'?'✓':v):'–')+'</b></span>'}
/* which slots, for tablets ("1-0-1") and creams ("Apply twice daily") */
function slots(d){d=String(d||'').trim();var p=d.split('-');
  if(p.length>=3&&p.length<=4&&p.every(function(x){return /^(\d+|½|1½|0)$/.test(x.trim())})){
    p=p.map(function(x){return x.trim()});return p.length===4?[['m',p[0]],['a',p[1]],['e',p[2]],['n',p[3]]]:[['m',p[0]],['a',p[1]],['n',p[2]]]}
  var s=d.toUpperCase();
  if(/AT NIGHT|BEDTIME|NIGHT/.test(s))return[['m',''],['a',''],['n','✓']];
  if(/THRICE|3 TIMES|THREE TIMES/.test(s))return[['m','✓'],['a','✓'],['n','✓']];
  if(/TWICE DAILY|2 TIMES DAILY|TWO TIMES/.test(s))return[['m','✓'],['a',''],['n','✓']];
  if(/ONCE DAILY|IN THE MORNING|MORNING/.test(s))return[['m','✓'],['a',''],['n','']];
  return null}
function html(m){var S=slots(m&&m.d);if(!S)return'';var t=String(m.t||'');
  var food=/before food|empty stomach/i.test(t)?'before':/after food|with food/i.test(t)?'after':'';
  return'<div class="pics" style="display:flex;align-items:center;flex-wrap:wrap;margin:2px 0 1px;line-height:1">'+S.map(function(x){return box(x[0],x[1])}).join('')+
    (food?'<span style="display:inline-flex;align-items:center;gap:1px;margin-left:6px;font-size:12px;font-weight:700">'+(food==='before'?svg('pill',15)+'→'+svg('food',17):svg('food',17)+'→'+svg('pill',15))+'</span>':'')+'</div>'}
function ftu(){return'<div class="ftu" style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:.9em">'+
  '<svg viewBox="0 0 64 24" width="64" height="24" aria-hidden="true"><path d="M4 20c0-6 3-10 8-12l30-2c4 0 6 2 6 5s-2 5-6 5H22" '+K+'/><path d="M30 6.5h12c3 0 4 2 4 3.5" stroke="#000" stroke-width="5" stroke-linecap="round" fill="none"/></svg>'+
  '<span><b>1 fingertip of cream</b> covers 2 palm-sized areas. ఒక వేలి కొన క్రీమ్ = 2 అరచేతుల మేర.</span></div>'}
window.DosePics={html:html,ftu:ftu,slots:slots};
})();
