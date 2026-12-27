document.addEventListener('touchstart', () => {}, {passive: true});
bindHoldDelete('kpBackBtn', kpBack);
bindHoldDelete('pigBackBtn', pkBack);
(function(){
  const wrap = document.createElement('div');
  wrap.id = 'appWrap';
  document.body.insertBefore(wrap, document.getElementById('scr-ops'));
  const hdr = document.querySelector('header');
  if(hdr) wrap.appendChild(hdr);
  document.querySelectorAll('.screen').forEach(s => wrap.appendChild(s));
})();
ensureCarCat();
document.querySelectorAll('input, select, textarea').forEach(i => {
  i.setAttribute('autocomplete', 'off');
  i.setAttribute('autocorrect', 'off');
  i.setAttribute('autocapitalize', 'off');
});
migrateFuelLinks();
applyTheme();
render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
(function(){
  var tip=document.createElement('div'); tip.id='tip'; document.body.appendChild(tip);
  var hideT=null;
  function show(el){
    clearTimeout(hideT);
    tip.textContent=el.getAttribute('data-tip')||'';
    if(!tip.textContent) return;
    tip.style.display='block';
    var r=el.getBoundingClientRect(),
        tw=tip.offsetWidth, th=tip.offsetHeight,
        x=Math.min(Math.max(r.left+r.width/2-tw/2, 6), window.innerWidth-tw-6),
        below=r.bottom+th+16 < window.innerHeight;
    tip.className=below?'below':'above';
    tip.style.left=x+'px';
    tip.style.top=(below? r.bottom+10 : r.top-th-10)+'px';
    hideT=setTimeout(hide, 2500);
  }
  function hide(){ tip.style.display='none'; }
  document.addEventListener('touchstart', function(e){
    var el=e.target.closest('[data-tip]');
    if(el){ show(el); } else { hide(); }
  }, {passive:true});
  
})();
