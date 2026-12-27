/* Подсказки по сумме: частые связки «категория + счёт» из истории */
const HINT_WIN = 60, HINT_MIN = 2, HINT_MIN_FUZZ = 3;
let hintShown = null, hintUsed = false, accTouched = false;
function hintData(){
  try{ return JSON.parse(localStorage.getItem('hintMute') || '{}'); }catch(e){ return {}; }
}
function hintMuted(key){
  const m = hintData()[key];
  return !!(m && m.until && m.until > TODAY());
}
function hintMuteNow(key){
  const m = hintData();
  m[key] = {n: 99, until: ymd(new Date(Date.now() + 30 * 86400000))};
  localStorage.setItem('hintMute', JSON.stringify(m));
}
function hintIgnore(key){
  const m = hintData();
  const e = m[key] || {n: 0};
  e.n = (e.n || 0) + 1;
  if(e.n >= 2) e.until = ymd(new Date(Date.now() + 30 * 86400000));
  m[key] = e;
  localStorage.setItem('hintMute', JSON.stringify(m));
}
function renderAmtHints(){
  let box = document.getElementById('hintLayer');
  if(!box){
    box = document.createElement('div');
    box.id = 'hintLayer';
    document.body.appendChild(box);
  }
  box.innerHTML = '';
  hintShown = null;
  if(editId !== null || opType === 'tr' || hintUsed || curCat || accTouched) return;
  if(!/^\d+(,\d*)?$/.test(calcExpr)) return;
  const amt = Number(calcExpr.replace(',', '.'));
  if(!amt) return;
  const from = ymd(new Date(Date.now() - HINT_WIN * 86400000));
  const ids = realAccs().map(a => a.id);
  const exact = {};
  ops.forEach(o => {
    if(o.type !== opType || o.cat === 'Adjustment' || o.date < from || !ids.includes(o.acc)) return;
    if(o.amt !== amt) return;
    const k = o.cat + '|' + o.acc;
    (exact[k] = exact[k] || {cat: o.cat, acc: o.acc, n: 0}).n++;
  });
  const picked = Object.values(exact)
    .filter(x => x.n >= HINT_MIN && !hintMuted(x.cat + '|' + x.acc))
    .sort((a, b) => b.n - a.n).slice(0, 2);
  if(picked.length) hintShown = picked[0].cat + '|' + picked[0].acc;
  picked.forEach(x => {
    const k = x.cat + '|' + x.acc;
    const col = catColor(x.cat);
    const el = document.createElement('div');
    el.className = 'hintchip';
    const dot = document.createElement('span'); dot.className = 'hdot'; dot.style.background = col;
    const nm = document.createElement('span'); nm.className = 'hname';
    nm.textContent = x.cat + ' · ' + accName(x.acc);
    const st = document.createElement('span'); st.className = 'hstat';
    st.textContent = fmt(amt) + ' · ' + x.n + ' ' + plural(x.n, ['раз', 'раза', 'раз']);
    const xx = document.createElement('span'); xx.className = 'hx'; xx.textContent = '✕';
    xx.onclick = ev => { ev.stopPropagation(); hintMuteNow(k); el.remove();
      if(!box.children.length) box.classList.remove('show'); };
    el.onclick = () => {
      hintUsed = true;
      setCat(x.cat);
      const sel = document.getElementById('fAcc');
      if(sel) sel.value = x.acc;
      updatePigChk();
      renderAmtHints();
    };
    el.appendChild(dot); el.appendChild(nm); el.appendChild(st); el.appendChild(xx);
    box.appendChild(el);
  });
  box.classList.toggle('show', picked.length > 0);
}
