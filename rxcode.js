/* rxcode.js — patient copy of the prescription carried inside the printed QR (no upload).
   RxCode.link(rx, k, cfg) → Promise<url>: https://<site>/rx.html#1.<data>
     data = base64url( deflate-raw( JSON payload ) ). The part after # is never sent to any server:
     the patient's phone reads the prescription from the QR itself. Nothing is stored online.
     k = the clinic's own encrypted Rx code (SCC1.…) so the clinic scanner can still open the record.
     If the link would be too long for a QR that phones read well, notes and then advice are dropped;
     if still too long (or the browser can't compress), k alone is returned (the old staff-only QR).
   RxCode.read(url) → Promise<object|null>. Used by rx.html and by the clinic scanner.
   Payload v1 (array): [clinic, doctor, qual, regNo, council, date, name, age, sex, dx, icd[], meds[[f,g,s,d,t,u,n]], adv, reviewDays, opinion, k]
*/
(function(){
'use strict';
var MAX=900;
function b64u(u8){var s='';for(var i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
function ub64u(t){t=t.replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';var s=atob(t),u=new Uint8Array(s.length);for(var i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u}
function pipe(u8,Stream,mode){return new Response(new Blob([u8]).stream().pipeThrough(new Stream(mode))).arrayBuffer().then(function(b){return new Uint8Array(b)})}
function ok(){return typeof CompressionStream==='function'&&typeof DecompressionStream==='function'}
function trim(a){a=a.map(function(x){return x==null?'':String(x).trim()}).map(function(x){return x==='—'?'':x});while(a.length&&a[a.length-1]==='')a.pop();return a}
function base(){var l=location;return l.origin+l.pathname.replace(/[^/]*$/,'')+'rx.html#1.'}
function payload(rx,k,c,lvl){var p=rx.p||{};
  var meds=(rx.m||[]).filter(function(m){return m&&String(m.g||'').trim()}).map(function(m){return trim([m.f,m.g,m.s,m.d,m.t,m.u,lvl>0?'':m.n])});
  return[c.clinicEn||'',c.docEn||'',c.qual||'',c.regNo||'',c.council||'',rx.date||'',p.name||'',String(p.age||''),p.sex||'',rx.dx||'',rx.icd||[],meds,lvl>1?'':String(rx.adv||'').trim(),String(rx.review||''),rx.op||'',k||'']}
function link(rx,k,c){if(!ok())return Promise.resolve(k);c=c||{};var lvl=0;
  function go(){return pipe(new TextEncoder().encode(JSON.stringify(payload(rx,k,c,lvl))),CompressionStream,'deflate-raw').then(function(z){var u=base()+b64u(z);
    if(u.length<=MAX)return u;if(lvl<2){lvl++;return go()}return k})}
  return go().catch(function(){return k})}
function read(url){try{var m=String(url||'').match(/#1\.([A-Za-z0-9_-]+)/);if(!m||!ok())return Promise.resolve(null);
  return pipe(ub64u(m[1]),DecompressionStream,'deflate-raw').then(function(u){var a=JSON.parse(new TextDecoder().decode(u));if(!Array.isArray(a))return null;
    return{clinic:a[0],doctor:a[1],qual:a[2],regNo:a[3],council:a[4],date:a[5],name:a[6],age:a[7],sex:a[8],dx:a[9],icd:a[10]||[],
      meds:(a[11]||[]).map(function(x){return{f:x[0]||'',g:x[1]||'',s:x[2]||'',d:x[3]||'',t:x[4]||'',u:x[5]||'',n:x[6]||''}}),adv:a[12]||'',review:a[13]||'',op:a[14]||'',k:a[15]||''}}).catch(function(){return null})}
  catch(e){return Promise.resolve(null)}}
function isLink(s){return /rx\.html#1\./.test(String(s||''))}
window.RxCode={link:link,read:read,isLink:isLink,supported:ok};
})();
