

const CATS_DEF = {
  out: ['Продукты','Кафе и рестораны','Транспорт','Жильё','Здоровье','Одежда','Развлечения','Связь','Другое'],
  in:  ['Зарплата','Фриланс','Подарки','Проценты','Продажа','Другое']
};
let ops  = JSON.parse(localStorage.getItem('ops')  || '[]');
let accs = JSON.parse(localStorage.getItem('accs') || '[]');
let cats = JSON.parse(localStorage.getItem('cats') || 'null') || JSON.parse(JSON.stringify(CATS_DEF));
let catColors = JSON.parse(localStorage.getItem('catColors') || '{}');
let catIcons = JSON.parse(localStorage.getItem('catIcons') || '{}');
let fuelLog = JSON.parse(localStorage.getItem('fuelLog') || '[]');
let carRem = JSON.parse(localStorage.getItem('carRem') || '[]');
let servLog = JSON.parse(localStorage.getItem('servLog') || '[]');
let meters = JSON.parse(localStorage.getItem('meters') || '[]');
/* Калькулятор суммы */
let calcExpr = '';
const OPS = '+−×÷';
function kpCalc(str){
  const s = str.replace(/,/g,'.').replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-');
  if(!s || !/^[\d.+\-*/ ]+$/.test(s)) return null;
  try{
    const v = Function('"use strict";return(' + s + ')')();
    return (typeof v === 'number' && isFinite(v)) ? Math.round(v * 100) / 100 : null;
  }catch(e){ return null; }
}
function kpKey(k){
  const last = calcExpr.slice(-1);
  if(k === ','){
    if(!calcExpr || OPS.includes(last)) calcExpr += '0';
    if(calcExpr.split(/[+\-−×÷]/).pop().includes(',')) return;
  }
  calcExpr += k;
  kpRender();
}
function kpOp(op){
  if(!calcExpr) return;
  if(OPS.includes(calcExpr.slice(-1))) calcExpr = calcExpr.slice(0,-1) + op;
  else calcExpr += op;
  kpRender();
}
function kpBack(){ calcExpr = calcExpr.slice(0,-1); kpRender(); }
function grp(s){
  if(!s) return s;
  const parts = s.split(',');
  let ip = parts[0];
  if(ip.length > 4) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return ip + (parts.length > 1 ? ',' + parts[1] : '');
}
function kpRender(){
  const disp = document.getElementById('fAmtDisp');
  const exprLine = document.getElementById('fAmtExpr');
  const hasOp = /[+\-−×÷]/.test(calcExpr);
  const r = kpCalc(calcExpr);
  const pretty = t => t.split(/([+\-−×÷])/).map(x => /[+\-−×÷]/.test(x) ? x : grp(x)).join('');
  if(!calcExpr){ exprLine.textContent = ''; animNum('fAmt', disp, 0, fmtPlain, 180); }
  else if(hasOp && r !== null && !/[+\-−×÷]$/.test(calcExpr)){
    exprLine.textContent = pretty(calcExpr);
    animNum('fAmt', disp, r, fmt, 200);
  } else { exprLine.textContent = ''; disp.textContent = pretty(calcExpr); }
  renderAmtHints();
  updateAccHint();
}


function amtValue(){
  const r = kpCalc(calcExpr.replace(/[+\-−×÷]$/,''));
  return r === null ? 0 : r;
}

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
    if(o.amt !== amt) return;                 // только точное совпадение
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
function save(){
  localStorage.setItem('ops', JSON.stringify(ops));
  localStorage.setItem('accs', JSON.stringify(accs));
  localStorage.setItem('cats', JSON.stringify(cats));
  localStorage.setItem('catColors', JSON.stringify(catColors));
  localStorage.setItem('fuelLog', JSON.stringify(fuelLog));
  localStorage.setItem('carRem', JSON.stringify(carRem));
  localStorage.setItem('servLog', JSON.stringify(servLog));
  localStorage.setItem('meters', JSON.stringify(meters));
  localStorage.setItem('catIcons', JSON.stringify(catIcons));
}
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const fmt = n => Math.round(n).toLocaleString('ru-RU') + ' ₽';
/* Прокрутка цифр: элементы с data-anim и data-val анимируются от прошлого значения */
const numPrev = {}, numRaf = {};
const easeOut = p => 1 - Math.pow(1 - p, 3);
const noMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const fmtS = n => (n >= 0 ? '+' : '−') + fmt(Math.abs(n));
const fmtPlain = n => grp(String(n).replace('.', ','));
function animNum(key, el, val, form, dur){
  if(!el) return;
  form = form || fmt;
  if(numRaf[key]){ cancelAnimationFrame(numRaf[key]); numRaf[key] = null; }
  const from = numPrev[key];
  numPrev[key] = val;
  if(from === undefined || from === val || noMotion || !dur){ el.textContent = form(val); return; }
  el.textContent = form(from);
  const t0 = performance.now();
  const step = now => {
    const p = Math.min(1, (now - t0) / dur);
    const v = Math.round((from + (val - from) * easeOut(p)) * 100) / 100;
    el.textContent = form(v);
    if(p < 1) numRaf[key] = requestAnimationFrame(step);
    else { el.textContent = form(val); numRaf[key] = null; }
  };
  numRaf[key] = requestAnimationFrame(step);
}
function runNumAnims(){
  document.querySelectorAll('[data-anim]').forEach(el => {
    const v = parseFloat(el.dataset.val);
    if(!isNaN(v)) animNum(el.dataset.anim, el, v,
      el.dataset.form === 'int' ? n => String(Math.round(n)) : undefined, 450);
  });
}

function ymd(d){ const p = n => String(n).padStart(2,'0'); return d.getFullYear() + '-' + p(d.getMonth()+1) + '-' + p(d.getDate()); }
const TODAY = () => ymd(new Date());
const isPast = d => d <= TODAY();
function dayLabel(ds){
  if(ds === TODAY()) return 'Сегодня';
  const y = new Date(); y.setDate(y.getDate()-1);
  if(ds === ymd(y)) return 'Вчера';
  const tm = new Date(); tm.setDate(tm.getDate()+1);
  if(ds === ymd(tm)) return 'Завтра';
  return new Date(ds+'T12:00:00').toLocaleDateString('ru-RU', {weekday:'short', day:'numeric', month:'short'});
}
function accName(id){ const a = accs.find(x => x.id === id); return a ? a.name : '—'; }
function catColor(name){
  const base = String(name).split(' / ')[0];
  if(catColors[name]) return catColors[name];
  if(catColors[base]) return catColors[base];
  let h = 0;
  for(let i = 0; i < base.length; i++) h = (h * 31 + base.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}
function catIconHtml(cat, size){
  size = size || 16;
  const id = catIcons[cat] || catIcons[(cat || '').split(' / ')[0]];
  const col = catColor(cat);
  if(!id) return `<span class="dot" style="background:${col}"></span>`;
  return `<span class="caticon" style="width:${size}px;height:${size}px;background:${col};-webkit-mask:url(icons/${id}.svg) center/contain no-repeat;mask:url(icons/${id}.svg) center/contain no-repeat"></span>`;
}
let curTab = 'ops';
const TAB_ORDER = ['ops', 'rep', 'an', 'car', 'acc'];
function vt(tab, prevTab, fn){
  if(!document.startViewTransition){ fn(); return; }
  const ord = t => { const i = TAB_ORDER.indexOf(t); return i < 0 ? TAB_ORDER.length : i; };
  const d = ord(tab) - ord(prevTab);
  const root = document.documentElement;
  root.classList.remove('vt-r', 'vt-l');
  if(d > 0) root.classList.add('vt-r');
  else if(d < 0) root.classList.add('vt-l');
  try{
    const tr = document.startViewTransition(fn);
    if(tr && tr.finished) tr.finished.catch(() => {}).finally(() => root.classList.remove('vt-r', 'vt-l'));
  }catch(e){
    root.classList.remove('vt-r', 'vt-l');
    fn();
  }
  setTimeout(() => root.classList.remove('vt-r', 'vt-l'), 500);
}
function show(tab){
  const prevTab = curTab;
  curTab = tab;
  vt(tab, prevTab, () => {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('nav button').forEach(b => b.classList.remove('active'));
  document.getElementById('scr-' + tab).classList.add('active');
  const tb = document.getElementById('tab-' + tab);
  if(tb) tb.classList.add('active');
  document.getElementById('gearBtn').classList.toggle('on', tab === 'set');
  const onOps = tab === 'ops';
  document.getElementById('fab').style.display = onOps ? 'flex' : 'none';
  document.getElementById('fsearch').style.display = onOps ? 'flex' : 'none';
  if(tab === 'rep') renderReports();
  if(tab === 'an') renderAnalytics();
if(tab === 'car'){
  fuelAllOpen = false;
  try{ renderCar(); }
  catch(e){
    document.getElementById('scr-car').innerHTML =
      '<div class="card"><h3>Ошибка страницы</h3><div class="hint">' + esc(e.message) + '</div></div>';
  }
}


  });
}
function closeSheet(id){
  const bd = document.getElementById(id);
  if(!bd.classList.contains('show')) return;
  bd.classList.add('closing');
  setTimeout(() => { bd.classList.remove('show','closing'); }, 300);
}
let plansOpen = false;
function togglePlans(){ plansOpen = !plansOpen; render(); }

function accBal(a){
  let s = a.start;
  ops.forEach(o => {
    if(!isPast(o.date)) return;
    if(o.type === 'in'  && o.acc === a.id) s += o.amt;
    if(o.type === 'out' && o.acc === a.id) s -= o.amt;
    if(o.type === 'tr'){ if(o.acc === a.id) s -= o.amt; if(o.accTo === a.id) s += o.amt; }
  });
  return s;
}
/* Баланс счёта с учётом текущей операции (но без самой операции, если редактируем) */
function accBalWithOp(accId, opType, amt, accTo){
  const a = accs.find(x => x.id === accId);
  if(!a) return null;
  const dateEl = document.getElementById('fDate');
  const opDate = (dateEl && dateEl.value) || TODAY();
  let s = a.start;
  ops.forEach(o => {
    if(o.date > opDate) return;                     // только операции до даты включительно
    if(editId !== null && o.id === editId) return;  // исключаем редактируемую
    if(o.type === 'in'  && o.acc === a.id) s += o.amt;
    if(o.type === 'out' && o.acc === a.id) s -= o.amt;
    if(o.type === 'tr'){ if(o.acc === a.id) s -= o.amt; if(o.accTo === a.id) s += o.amt; }
  });
  if(opType === 'in')  s += amt;
  if(opType === 'out') s -= amt;
  if(opType === 'tr'){
    if(accId === a.id) s -= amt;
    if(accTo === a.id) s += amt;
  }
  return s;
}
function updateAccHint(){
  const el = document.getElementById('fAccHint');
  if(!el) return;
  const accId = document.getElementById('fAcc').value;
  const amt = amtValue();
  const accTo = document.getElementById('fAccTo').value;
  if(!accId){ el.textContent = ''; return; }
  const bal = accBalWithOp(accId, opType, amt || 0, accTo);
  if(bal === null){ el.textContent = ''; return; }
  const col = bal < 0 ? 'var(--red)' : 'var(--text)';
  el.innerHTML = 'На счете останется: <b style="color:' + col + '">' + fmt(bal) + '</b>';
}
/* Прогноз баланса */
function accBalToDate(a, d){
  let s = a.start;
  ops.forEach(o => {
    if(o.date > d) return;
    if(o.type === 'in'  && o.acc === a.id) s += o.amt;
    if(o.type === 'out' && o.acc === a.id) s -= o.amt;
    if(o.type === 'tr'){ if(o.acc === a.id) s -= o.amt; if(o.accTo === a.id) s += o.amt; }
  });
  return s;
}
function endOfMonth(){
  const t = new Date();
  return ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0));
}
function renderForecast(){
  const fc = document.getElementById('fcDate');
  if(fc && fcPick) fc.value = fcPick;
  const d = (fc && fc.value) || endOfMonth();
  const sum = accs.filter(a => !a.isDebt && !a.isPig).reduce((s, a) => s + accBalToDate(a, d), 0);
 animNum('fc', document.getElementById('fcVal'), sum);
  const now = accs.filter(a => !a.isDebt && !a.isPig).reduce((s, a) => s + accBal(a), 0);
  const diff = sum - now;
  const pigSum = accs.filter(a => a.isPig && !a.isDebt).reduce((s, a) => s + accBal(a), 0);
  const sub = document.getElementById('fcSub');
  if(d < TODAY()) sub.textContent = 'Дата в прошлом — исторический баланс';
  else if(diff === 0) sub.textContent = 'Изменений с сегодня нет';
  else sub.textContent = (diff > 0 ? '+' : '−') + fmt(Math.abs(diff)) + ' к текущему балансу';
  if(pigSum > 0) sub.textContent += ' · копилка ' + fmt(pigSum) + ' не входит';
}
/* Страница аналитики */
let fcPick = null;
function setFcDate(v){ fcPick = v; renderForecast(); }

 /* До зарплаты: доступное против плана и темпа трат */
function availableNow(){
  return accs.filter(a => !a.isDebt && !a.isPig).reduce((s, a) => s + accBal(a), 0);
}
function getPaydays(){
  const v = localStorage.getItem('payday');
  if(v){
    const pds = v.split(',').map(x => parseInt(x, 10)).filter(n => n >= 1 && n <= 31);
    return pds.length ? [...new Set(pds)].sort((a, b) => a - b) : null;
  }
  /* автоопределение: у «Зарплаты» ищем до двух самых частых дней месяца */
  const sal = ops.filter(o => o.type === 'in' && isPast(o.date) && (o.cat || '') === 'Зарплата');
  const cnt = {};
  sal.forEach(o => { const d = parseInt(o.date.slice(8, 10), 10); cnt[d] = (cnt[d] || 0) + 1; });
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1]).filter(e => e[1] >= 2).slice(0, 2);
  if(top.length){
    const pds = top.map(e => parseInt(e[0], 10)).sort((a, b) => a - b);
    localStorage.setItem('payday', pds.join(','));
    return pds;
  }
  return null;
}
function setPayday(){
  const v = prompt('Дни зарплаты через запятую — число месяца (1–31).\nНапример: 10, 25', localStorage.getItem('payday') || '');
  if(v === null) return;
  const pds = [...new Set(v.split(/[,\s]+/).map(x => parseInt(x, 10)).filter(n => n >= 1 && n <= 31))].sort((a, b) => a - b);
  if(!pds.length){ alert('Введите хотя бы одно число от 1 до 31'); return; }
  localStorage.setItem('payday', pds.join(','));
  renderPayday();
}
function nextPayday(){
  const pds = getPaydays();
  if(!pds) return null;
  const t = new Date();
  for(let i = 0; i <= 70; i++){
    const d = new Date(t.getFullYear(), t.getMonth(), t.getDate() + i);
    if(!pds.includes(d.getDate())) continue;
    const e = prevWorkday(d);
    if(ymd(e) > TODAY()) return ymd(e);
  }
  return null;
}
function prevWorkday(d){
  const x = new Date(d);
  while(x.getDay() === 0 || x.getDay() === 6) x.setDate(x.getDate() - 1);
  return x;
}
function planEffect(){
  const pd = nextPayday();
  if(!pd) return null;
  const isAvail = a => a && !a.isPig && !a.isDebt;
  const byDay = {};
  ops.forEach(o => {
    if(isPast(o.date) || o.date > pd) return;
    let e = 0;
    if(o.type === 'in'){ if(isAvail(accs.find(x => x.id === o.acc))) e += o.amt; }
    else if(o.type === 'out'){ if(isAvail(accs.find(x => x.id === o.acc))) e -= o.amt; }
    else {
      const f = isAvail(accs.find(x => x.id === o.acc));
      const t = isAvail(accs.find(x => x.id === o.accTo));
      if(f && !t) e -= o.amt;
      if(!f && t) e += o.amt;
    }
    if(e !== 0) byDay[o.date] = (byDay[o.date] || 0) + e;
  });
  return byDay;
}
function spendRate(){
  const from30 = ymd(new Date(Date.now() - 29 * 86400000));
  const ids = accs.filter(a => !a.isDebt && !a.isPig).map(a => a.id);
  const out30 = ops.filter(o => o.type === 'out' && isPast(o.date) && o.date >= from30 && ids.includes(o.acc))
    .reduce((s, o) => s + o.amt, 0);
  return out30 / 30;
}
/* Темп для прогноза: сначала пробуем аналогичный отрезок прошлого цикла
   (те же дни до зарплаты), иначе — среднее за 30 дней */
/* Ежедневный темп: только «мелкие» категории — средний чек <= DAILY_MAX.
   Крупные траты (кредит, ипотека, коммуналка) живут в планах и темпом не считаются. */
const DAILY_MAX = 1500;
function dailyRate(days){
  const ids = accs.filter(a => !a.isDebt && !a.isPig).map(a => a.id);
  const from = ymd(new Date(Date.now() - (days - 1) * 86400000));
  const byCat = {};
  ops.forEach(o => {
    if(o.type !== 'out' || !isPast(o.date) || o.date < from || !ids.includes(o.acc)) return;
    const k = o.cat || 'Прочее';
    if(!byCat[k]) byCat[k] = {s: 0, n: 0};
    byCat[k].s += o.amt; byCat[k].n++;
  });
  const catsOk = [];
  let sum = 0;
  Object.keys(byCat).forEach(k => {
    if(byCat[k].s / byCat[k].n <= DAILY_MAX){ sum += byCat[k].s; catsOk.push(k); }
  });
  return {rate: sum / days, cats: catsOk};
}
function renderPayday(){
  const box = document.getElementById('payBody');
  if(!box) return;
  if(!getPaydays()){
    box.innerHTML = '<button class="btn" style="margin:0" onclick="setPayday()">Указать день зарплаты</button>' +
      '<div class="hint" style="margin-top:6px">Если в «Зарплате» уже есть хотя бы две прошедшие операции — подхвачу дни автоматически</div>';
    return;
  }
  const pd = nextPayday();
  const days = Math.round((new Date(pd + 'T12:00:00') - new Date(TODAY() + 'T12:00:00')) / 86400000);
  const avail = availableNow();
  const byDay = planEffect();
  const pNet = Object.values(byDay).reduce((s, v) => s + v, 0);
  const dr = dailyRate(30);
  const rate = dr.rate;
  let b = avail, minB = avail, firstNeg = null;
  let b2 = avail, minB2 = avail, firstNeg2 = null;
  const bPlan = avail + pNet;
  const bEnd = avail + pNet - rate * days;
  const d0 = new Date(TODAY() + 'T12:00:00');
  for(let i = 1; i <= days; i++){
    const d = new Date(d0); d.setDate(d0.getDate() + i);
    const e = byDay[ymd(d)] || 0;
    b += e; if(b < minB) minB = b; if(b < 0 && firstNeg === null) firstNeg = ymd(d);
    b2 += e - rate; if(b2 < minB2) minB2 = b2; if(b2 < 0 && firstNeg2 === null) firstNeg2 = ymd(d);
  }
  const planOk = bPlan >= 0 && minB >= 0;
  const withOk = bEnd >= 0 && minB2 >= 0;
  const col = planOk ? (withOk ? 'var(--green)' : 'var(--yellow)') : 'var(--red)';
  const planOpAtBreak = !planOk && firstNeg && Object.keys(byDay).some(ds => ds <= firstNeg && byDay[ds] < 0);
  const withTxt = withOk
    ? fmt(bEnd) + ' к зарплате'
    : 'не хватит ~' + fmt(-Math.min(bEnd, minB2)) + (firstNeg2 ? ' · разрыв ' + dayLabel(firstNeg2) : '');
  let num, sub, hint = '';
  if(planOk){
    num = fmt(bPlan);
    sub = 'строго по плану к зарплате останется ~' + fmt(bPlan);
if(!withOk) hint = 'План сходится, но обычный темп трат его ломает: с тратами ' + withTxt +
  (days > 0
    ? '. Либо темп ~' + fmt(Math.max(0, (avail + pNet) / days)) + '/день, либо покупки — на дату после зарплаты'
    : '. Зарплата сегодня — перенесите покупки на завтра');
  } else {
    num = '−' + fmt(-minB);
    sub = 'строго по плану не хватает ~' + fmt(-minB) + ' · разрыв ' + dayLabel(firstNeg);
    hint = planOpAtBreak
      ? 'Сдвиньте операцию за ' + dayLabel(firstNeg) + ' на дату после зарплаты — прогноз пересчитается'
      : 'Разрыв не из-за планов: доступного мало даже без покупок сверх плана';
  }
  const parts =
    '<div class="catline"><div>Доступно сейчас</div><b>' + fmt(avail) + '</b></div>' +
    '<div class="catline"><div>План до зарплаты</div><b>' + (pNet >= 0 ? '+' : '−') + fmt(Math.abs(pNet)) + '</b></div>' +
    '<div class="catline"><div>Строго по плану</div><b>' + (planOk ? fmt(bPlan) : '−' + fmt(-minB)) + '</b></div>' +
    '<div class="catline"><div>Ежедневный темп × ' + days + ' дн.</div><b>−' + fmt(rate * days) + '</b></div>' +
    '<div class="catline"><div>С обычными тратами</div><b>' + (withOk ? fmt(bEnd) : '−' + fmt(-Math.min(bEnd, minB2))) + '</b></div>' +
    '<div class="hint">Темп — среднее за 30 дней по категориям с чеком до ' + fmt(DAILY_MAX) + ' (' + dr.cats.length + ' шт.): ' + esc(dr.cats.slice(0, 6).join(', ')) + (dr.cats.length > 6 ? ' и др.' : '') + '</div>';
  box.innerHTML =
    '<div class="fcnum" style="color:' + col + '">' + num + '</div>' +
    '<div class="fcsub">до зарплаты ' + plural(days, ['день', 'дня', 'дней']) + ' · ' + sub + '</div>' +
    '<div class="catline"><div>С обычными тратами (~' + fmt(rate) + '/день)</div><b>' + (withOk ? fmt(bEnd) : '−' + fmt(-Math.min(bEnd, minB2))) + '</b></div>' +
    (hint ? '<div class="hint" style="margin-top:6px">' + hint + '</div>' : '') +
    '<div class="planhead" style="cursor:pointer" onclick="const el=document.getElementById(\'payCalc\'); el.style.display = el.style.display===\'none\' ? \'block\' : \'none\'"><div>🧮 Как посчитано</div></div>' +
    '<div id="payCalc" style="display:none">' + parts + '</div>' +
    '<div class="hint" style="margin:6px 0 0">Дни зарплаты: ' + getPaydays().join(' и ') + ' · <span style="text-decoration:underline;cursor:pointer" onclick="setPayday()">изменить</span></div>';
}


function renderAnalytics(){
  document.getElementById('scr-an').innerHTML =
    `<div class="card"><h3>До зарплаты</h3>
      <div class="hint" style="margin:0 0 8px">Доступные деньги против плана и обычного темпа трат. Сдвинете запланированную операцию — прогноз пересчитается сразу</div>
      <div id="payBody"></div></div>` +
    `<div class="card"><h3>Ось баланса</h3>
      <div class="hint" style="margin:0 0 8px">Все ваши деньги по дням — от первой операции до сегодня. Пунктирная черта — ноль: ниже неё баланс уходил в минус. Переводы между своими счетами линию не двигают — меняют её только доходы и расходы.</div>
      <div id="anAxisBox"></div></div>` +
    `<div class="card"><h3>Цена привычки</h3>
      <select id="habitCat" onchange="setHabit(this.value)"></select>
      <div id="habitBody" style="margin-top:8px"></div>
    </div>` +
    `<div class="card"><h3>Инфляция вашего месяца</h3>
      <div class="hint" style="margin:0 0 8px">Средний чек категории за последние 30 дней против такой же тридцатидневки полгода назад. Чек растёт — корзина дорожает. Растёт число операций — ходите чаще, а не дороже.</div>
      <div id="inflBody"></div>
    </div>` +
    `<div class="card"><h3>Прогноз баланса</h3>
      <input type="date" id="fcDate" value="${fcPick || ''}" onchange="setFcDate(this.value)">
      <div class="fcnum" id="fcVal">—</div>
      <div class="fcsub" id="fcSub"></div>
    </div>`;
  axisChart();
  renderHabit();
  renderInflation();
  renderForecast();
  renderPayday();
}

let habitCat = localStorage.getItem('habitCat') || '';

function setHabit(v){
  habitCat = v;
  localStorage.setItem('habitCat', v);
  renderHabit();
}

function renderHabit(){
  const box = document.getElementById('habitBody');
  if(!box) return;
  const from30 = ymd(new Date(Date.now() - 29 * 86400000));
  const byCat = {};
  let income30 = 0;
  ops.forEach(o => {
    if(!isPast(o.date) || o.date < from30) return;
    if(o.type === 'out'){
      const k = (o.cat || 'Прочее').split(' / ')[0];
      byCat[k] = (byCat[k] || 0) + o.amt;
    }
    if(o.type === 'in')  income30 += o.amt;
  });
  const list = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]);
  const sel = document.getElementById('habitCat');
  sel.innerHTML = list.map(c =>
    `<option value="${esc(c)}" ${c === habitCat ? 'selected' : ''}>${esc(c)}</option>`).join('');
  if(!list.length){
    box.innerHTML = '<div class="empty">За последние 30 дней расходов нет</div>';
    return;
  }
  if(!list.includes(habitCat)){
    habitCat = list[0];
    sel.value = habitCat;
  }
  const sum = byCat[habitCat];
  const perDay = sum / 30;
  const perYear = sum * 12;
  const share = income30 > 0 ? Math.round(sum / income30 * 100) : 0;
  const half = Math.round(sum / 2);
  box.innerHTML =
    `<div class="catline"><div>В день</div><b>${fmt(perDay)}</b></div>` +
    `<div class="catline"><div>За месяц</div><b>${fmt(sum)}</b></div>` +
    `<div class="catline"><div>За год</div><b>${fmt(perYear)}</b></div>` +
    `<div class="catline"><div>Доля доходов</div><b>${share}%</b></div>` +
    `<div class="hint">Расходы категории «${esc(habitCat)}» за последние 30 дней. Сократите вдвое — освободится ${fmt(half)} в месяц, ${fmt(half * 12)} в год.</div>`;
}

function renderInflation(){
  const box = document.getElementById('inflBody');
  if(!box) return;
  const nowFrom = ymd(new Date(Date.now() - 29 * 86400000));
  const oldTo   = ymd(new Date(Date.now() - 180 * 86400000));
  const oldFrom = ymd(new Date(Date.now() - 209 * 86400000));
  const agg = {};
  ops.forEach(o => {
    if(o.type !== 'out' || !isPast(o.date)) return;
    const k = (o.cat || 'Прочее').split(' / ')[0];
    if(!agg[k]) agg[k] = {nowS:0, nowN:0, oldS:0, oldN:0};
    const a = agg[k];
    if(o.date >= nowFrom){ a.nowS += o.amt; a.nowN++; }
    else if(o.date >= oldFrom && o.date <= oldTo){ a.oldS += o.amt; a.oldN++; }
  });
  const rows = Object.keys(agg).map(k => {
    const a = agg[k];
    return {k, a, avgNow: a.nowN ? a.nowS / a.nowN : 0, avgOld: a.oldN ? a.oldS / a.oldN : 0};
  }).filter(r => r.avgNow > 0 && r.avgOld > 0)
    .map(r => (r.pct = Math.round((r.avgNow / r.avgOld - 1) * 100), r))
    .sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct));
  if(!rows.length){
    box.innerHTML = '<div class="hint" style="margin:0">Для сравнения нужен полгода истории: у категории должны быть расходы и сейчас, и полгода назад</div>';
    return;
  }
  box.innerHTML = rows.map(r => {
    const col = r.pct > 0 ? 'var(--red)' : (r.pct < 0 ? 'var(--green)' : 'var(--muted)');
    const arrow = r.pct > 0 ? '↑' : (r.pct < 0 ? '↓' : '·');
    const freq = r.a.nowN === r.a.oldN ? r.a.oldN + ' покупок' : r.a.oldN + ' → ' + r.a.nowN;
    return `<div class="catline">
      <div>${catIconHtml(o.cat || (o.type === 'in' ? 'Доход' : 'Расход'))}${esc(r.k)}
        <div style="font-size:11px;color:var(--muted);margin-left:18px">${fmt(r.avgOld)} → ${fmt(r.avgNow)} · ${freq}</div>
      </div>
      <b style="color:${col}">${arrow} ${Math.abs(r.pct)}%</b>
    </div>`;
  }).join('');
}


function axisChart(){
  const past = ops.filter(o => isPast(o.date)).map(o => o.date);
  if(!past.length){
    document.getElementById('anAxisBox').innerHTML =
      '<div class="empty">Добавьте первую операцию — линия начнёт расти</div>';
    return;
  }
  const min = past.reduce((a, b) => a < b ? a : b);
  const days = [], deltas = [], idx = {};
  let d = new Date(min + 'T12:00:00'), i = 0;
  while(ymd(d) <= TODAY()){
    const ds = ymd(d);
    idx[ds] = i++; days.push(ds); deltas.push(0);
    d.setDate(d.getDate() + 1);
  }
  ops.forEach(o => {
    if(o.type === 'tr') return; /* переводы не меняют общий баланс */
    const j = idx[o.date];
    if(j === undefined) return;
    deltas[j] += o.type === 'in' ? o.amt : -o.amt;
  });
  let s = accs.filter(a => !a.isDebt).reduce((acc, a) => acc + a.start, 0);
  const pts0 = days.map((ds, k) => { s += deltas[k]; return {d: ds, bal: s}; });
  if(pts0.length < 2){
    document.getElementById('anAxisBox').innerHTML =
      '<div class="empty">Нужна хотя бы пара дней истории</div>';
    return;
  }
  let pts = pts0;
  if(pts.length > 180){ /* прореживание до ~180 точек */
    const step = Math.ceil(pts.length / 180);
    pts = pts0.filter((x, k) => k % step === 0);
    if(pts[pts.length - 1].d !== pts0[pts0.length - 1].d) pts.push(pts0[pts0.length - 1]);
  }
  const W = 340, H = 150, PX = 12, PT = 14, PB = 26;
  const vals = pts.map(x => x.bal);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if(mn === mx){ mn -= 100; mx += 100; }
  const pad = (mx - mn) * .12; mn -= pad; mx += pad;
  const X = k => PX + k * (W - 2 * PX) / (pts.length - 1);
  const Y = v => PT + (mx - v) * (H - PT - PB) / (mx - mn);
  const P = pts.map((x, k) => [X(k), Y(x.bal)]);
  const path = smoothPath(P);
  const area = path + ` L${X(pts.length - 1).toFixed(1)},${H - PB} L${PX},${H - PB} Z`;
  /* подписи месяцев */
  let lastM = -1, monthCount = 0;
  pts.forEach(x => { const m = Number(x.d.slice(5, 7)); if(m !== lastM){ monthCount++; lastM = m; } });
  const every = monthCount > 9 ? 2 : 1;
  let mIdx = 0; lastM = -1;
  const labs = pts.map((x, k) => {
    const m = Number(x.d.slice(5, 7));
    if(m !== lastM){
      lastM = m;
      return (mIdx++ % every === 0)
        ? `<text x="${X(k).toFixed(1)}" y="${H - 8}" font-size="8" text-anchor="start" style="fill:var(--muted)">${new Date(x.d + 'T12:00:00').toLocaleDateString('ru-RU', {month:'short'})}</text>`
        : '';
    }
    return '';
  }).join('');
  const zero = mn < 0 && mx > 0
    ? `<line x1="${PX}" y1="${Y(0).toFixed(1)}" x2="${W - PX}" y2="${Y(0).toFixed(1)}" stroke="var(--muted)" stroke-dasharray="3 4" opacity=".5"/>` : '';
  document.getElementById('anAxisBox').innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" class="bars">
      <defs><linearGradient id="gaxis" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color:var(--accent);stop-opacity:.25"/>
        <stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/>
      </linearGradient></defs>
      ${area ? `<path d="${area}" fill="url(#gaxis)"/>` : ''}
      ${path ? `<path d="${path}" fill="none" stroke-width="2.5" stroke-linecap="round" style="stroke:var(--accent)"/>` : ''}
      ${zero}${labs}
    </svg>`;
}

function render(){
  const m = TODAY().slice(0, 7);
  const mOps = ops.filter(o => isPast(o.date) && o.date.startsWith(m) && (o.type === 'in' || o.type === 'out'));
  const inSum  = mOps.filter(o => o.type === 'in').reduce((s, o) => s + o.amt, 0);
  const outSum = mOps.filter(o => o.type === 'out').reduce((s, o) => s + o.amt, 0);
  const balSum = accs.filter(a => !a.isDebt && !a.isPig).reduce((s, a) => s + accBal(a), 0);

  // Операции по дням: планы сверху, история ниже
  const sorted = [...ops].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const groupOf = items => {
    const gs = [];
    items.forEach(o => {
      const g = gs.find(g => g.date === o.date);
      if(g) g.items.push(o); else gs.push({date: o.date, items: [o]});
    });
    return gs;
  };
  const groupHtml = g => {
    const din  = g.items.filter(o => o.type === 'in').reduce((s, o) => s + o.amt, 0);
    const dout = g.items.filter(o => o.type === 'out').reduce((s, o) => s + o.amt, 0);
    const head = `<div class="dayhead"><div>${dayLabel(g.date)}</div><div class="sums">` +
      (din  ? `<b class="sumIn">+${fmt(din)}</b>`  : '') +
      (dout ? `<b class="sumOut">−${fmt(dout)}</b>` : '') + `</div></div>`;
    const rows = g.items.map(o => {
      let title, sub, amtCls, sign, dot;
      if(o.type === 'tr'){
        title = esc(accName(o.acc)) + ' → ' + esc(accName(o.accTo));
        sub = o.note ? esc(o.note) : 'Перевод';
        amtCls = 'trans'; sign = '⇄ '; dot = 'var(--muted)';
} else {
  const isFuel = o.type === 'out' && o.cat === FUEL_CAT &&
    fuelLog.some(f => f.opId === o.id);
  title = esc(o.cat || (o.type === 'in' ? 'Доход' : 'Расход')) +
    (isFuel ? ' <span style="opacity:.6">⛽</span>' : '');
        sub = esc(o.note ? o.note + ' · ' : '') + esc(accName(o.acc));
        amtCls = o.type === 'in' ? 'plus' : 'minus';
        sign = o.type === 'in' ? '+' : '−';
        dot = catColor(o.cat || (o.type === 'in' ? 'Доход' : 'Расход'));
      }
      return `<div class="row${isPast(o.date) ? '' : ' planrow'}" onclick="openForm(${o.id})">
        <div class="row-main">
          <div class="row-top">${catIconHtml(o.cat || (o.type === 'in' ? 'Доход' : 'Расход'))}<div>${title}${isPast(o.date) ? '' : '<span class="plan">план</span>'}</div></div>
          ${sub ? `<div class="cat">${sub}</div>` : ''}
        </div>
        <div class="amt ${amtCls}">${sign}${fmt(o.amt)}</div>
      </div>`;
    }).join('');
    return head + rows;
  };
  const pastOps = sorted.filter(o => isPast(o.date));
  const planOps = sorted.filter(o => !isPast(o.date));
  const pin  = planOps.filter(o => o.type === 'in').reduce((s, o) => s + o.amt, 0);
  const pout = planOps.filter(o => o.type === 'out').reduce((s, o) => s + o.amt, 0);
  document.getElementById('scr-ops').innerHTML =
    `<div class="totals" style="margin-bottom:12px">
      <div class="in"><span>Доходы, месяц</span><b data-anim="tot-in" data-val="${inSum}">${fmt(inSum)}</b></div>
      <div class="out"><span>Расходы, месяц</span><b data-anim="tot-out" data-val="${outSum}">${fmt(outSum)}</b></div>
      <div><span>Баланс</span><b data-anim="tot-bal" data-val="${balSum}">${fmt(balSum)}</b></div>
    </div>` +
    (planOps.length
      ? `<div class="planhead${plansOpen ? ' open' : ''}" onclick="togglePlans()">
          <div>📅 Планы · ${planOps.length}</div>
          <div class="psum">${[pin ? '+' + fmt(pin) : '', pout ? '−' + fmt(pout) : ''].filter(Boolean).join(' · ')}</div>
        </div>` +
        (plansOpen ? groupOf(planOps).map(groupHtml).join('') : '')
      : '') +
    (pastOps.length
      ? groupOf(pastOps).map(groupHtml).join('')
      : (planOps.length ? '' : '<div class="empty">Пока пусто.<br>Нажмите «+», чтобы добавить операцию</div>'));

  const pigs    = accs.filter(a => a.isPig);
  const normals = accs.filter(a => !a.isPig && !a.isDebt);
  const pigGoals = pigs.reduce((s, a) => s + (a.goal > 0 ? a.goal : 0), 0);
  const pigSaved = pigs.reduce((s, a) => s + accBal(a), 0);
   const debts = accs.filter(a => a.isDebt);
  const activeDebts = debts.filter(a => accBal(a) < 0 || !debtUsed(a.id));
  const closedDebts = debts.filter(a => accBal(a) >= 0 && debtUsed(a.id));
  const debtTotal = activeDebts.reduce((s, a) => s + Math.max(0, -accBal(a)), 0);
  const debtsHtml = debts.length
    ? `<div class="card"><h3>Долги</h3>
        <div class="pigsum"><div><span>Всего должны</span><b data-anim="debt-total" data-val="${debtTotal}">${fmt(debtTotal)}</b></div></div>` +
      activeDebts.map(a => {
        const bal = accBal(a);
        const owe = Math.max(0, -bal);
const taken = ops.filter(o => o.type === 'tr' && o.acc === a.id && isPast(o.date)).reduce((s, o) => s + o.amt, 0);
const ret = ops.filter(o => o.type === 'tr' && o.accTo === a.id && isPast(o.date)).reduce((s, o) => s + o.amt, 0);
const plannedRet = ops.filter(o => o.type === 'tr' && o.accTo === a.id && !isPast(o.date)).reduce((s, o) => s + o.amt, 0);
const plannedDate = plannedRet
  ? ops.filter(o => o.type === 'tr' && o.accTo === a.id && !isPast(o.date)).map(o => o.date).sort()[0]
  : null;
        const prog = taken > 0 ? (ret / taken * 100).toFixed(1) : 0;
        return `<div class="pigrow" onclick="openAcc('${a.id}')">
          <div class="pigtop"><div>${esc(a.name)}</div><div class="amt">${fmt(owe)}</div></div>
          ${taken > 0
            ? `<div class="pbar"><div class="pfill" style="width:${prog}%"></div></div>
               <div class="pigsub">вернули ${fmt(ret)} из ${fmt(taken)}${plannedRet > 0 ? ` · ещё ${fmt(plannedRet)} запланировано на ${dayLabel(plannedDate)}` : ''}</div>`
            : `<div class="pigsub">деньги ещё не получены</div>`}
          <div style="display:flex;gap:8px;margin-top:8px">
            <button class="btn" style="margin:0;flex:1;justify-content:center;padding:10px;font-size:14px" onclick="event.stopPropagation();openDebtTransfer('${a.id}',true)">＋ Взять</button>
            <button class="btn" style="margin:0;flex:1;justify-content:center;padding:10px;font-size:14px" onclick="event.stopPropagation();openDebtTransfer('${a.id}',false)">↩︎ Вернуть</button>
          </div>
        </div>`;
      }).join('') +
      (closedDebts.length
        ? `<div class="planhead${closedDebtsOpen ? ' open' : ''}" onclick="toggleClosedDebts()">
            <div>✓ Закрытые долги · ${closedDebts.length}</div></div>` +
          (closedDebtsOpen ? closedDebts.map(a =>
            `<div class="pigrow" onclick="openAcc('${a.id}')">
              <div class="pigtop"><div>${esc(a.name)}</div><div class="amt" style="color:var(--green)">закрыт</div></div>
            </div>`).join('') : '')
        : '') +
      `<button class="btn" onclick="addDebt()">＋ Взять в долг</button></div>`
    : '';
  document.getElementById('scr-acc').innerHTML =
    `<div class="accgrid">` +
    normals.map(a => `<div class="row" onclick="openAcc('${a.id}')">
        <div class="row-main"><div>${esc(a.name)}</div></div>
        <div class="amt" data-anim="acc-${a.id}" data-val="${accBal(a)}">${fmt(accBal(a))}</div>
        ${reorderMode ? `<div class="reorder" onclick="event.stopPropagation()">
          <button onclick="moveAcc('${a.id}',-1)">▲</button><button onclick="moveAcc('${a.id}',1)">▼</button>
        </div>` : ''}
      </div>`).join('') +
    `</div>` +
    (pigs.length
      ? `<div class="card"><h3>Копилка</h3>` +
        `<div class="pigsum">
          <div><span>Сумма целей</span><b data-anim="pig-goals" data-val="${pigGoals}">${pigGoals ? fmt(pigGoals) : '—'}</b></div>
          <div><span>Накоплено</span><b data-anim="pig-saved" data-val="${pigSaved}">${fmt(pigSaved)}</b></div>
        </div>` +
     pigs.map(a => {
          const bal = accBal(a);
          const p = a.goal > 0 ? Math.min(100, bal / a.goal * 100) : 0;
          let sub = a.goal > 0 ? `накоплено ${fmt(bal)} из ${fmt(a.goal)}` : 'цель не задана';
          if(a.goal > 0 && a.deadline){
            if(bal >= a.goal){
              sub += ' · цель достигнута';
            } else {
              const dd = Math.round((new Date(a.deadline + 'T12:00:00') - new Date()) / 86400000);
              if(dd > 0){
                const perDay = Math.ceil((a.goal - bal) / dd);
                sub += ` · к ${new Date(a.deadline + 'T12:00:00').toLocaleDateString('ru-RU', {day:'numeric', month:'long'})} · нужно ${fmt(perDay)}/день`;
              } else {
                sub += ' · срок истёк';
              }
            }
          }
          return `<div class="pigrow" onclick="openAcc('${a.id}')">
            <div class="pigtop"><div>${esc(a.name)}</div><div class="amt" data-anim="pigrow-${a.id}" data-val="${bal}">${fmt(bal)}</div></div>
            ${a.goal > 0
              ? `<div class="pbar"><div class="pfill" style="width:${p.toFixed(1)}%"></div></div>
                 <div class="pigsub">${sub}</div>`
              : `<div class="pigsub">${sub}</div>`}
          </div>`;
        }).join('') +
        `</div>`
      : `<div class="hint" style="margin-bottom:12px">Чтобы завести копилку, откройте счёт и отметьте «Это счёт копилки»</div>`) +
       debtsHtml +
    `<button class="btn" onclick="addAcc()">＋ Добавить счёт</button>` +
    `<button class="btn" id="btnReorder" onclick="toggleReorder()">⇅ Изменить порядок</button>` +
    (accs.length ? '' : '<div class="empty">Создайте первый счёт: карта, наличные, копилка…</div>');

  const rb = document.getElementById('btnReorder');
  if(rb) rb.textContent = reorderMode ? '✓ Готово' : '⇅ Изменить порядок';

  document.getElementById('scr-set').innerHTML =
    `<button class="btn" onclick="openCats()">☰ Категории</button>` +
    `<button class="btn" onclick="openCsvImport()">📥 Импорт из Qalta (csv)</button>` +
    `<button class="btn" onclick="makeBackup()">💾 Создать резервную копию</button>` +
    `<button class="btn" onclick="document.getElementById('bkFile').click()">📥 Восстановить из копии</button>` +
    `<button class="btn" style="color:#b3261e" onclick="wipeAll()">🗑 Стереть все данные</button>` +
    `<input type="file" id="bkFile" accept=".json,application/json" style="display:none" onchange="restoreBackup(this)">` +
    `<div id="metBox"></div>` +
    `<div id="wxBox"></div>` +
       `<div style="margin-top:14px">
      <div style="font-weight:600;margin-bottom:6px">Автоматическая копия</div>
      <div class="seg">
        <button id="bk-off" onclick="setBkPeriod('off')">Выкл</button>
        <button id="bk-day" onclick="setBkPeriod('day')">День</button>
        <button id="bk-week" onclick="setBkPeriod('week')">Неделя</button>
        <button id="bk-month" onclick="setBkPeriod('month')">Месяц</button>
      </div>
      <div class="hint" style="margin-top:6px">Копия создаётся сама при открытии приложения, если с прошлой прошло больше срока. Хранятся последние 5 — внутри устройства. Кнопка ⤓ скачивает копию файлом — страховка на случай очистки хранилища.</div>
      <div id="bkList" style="margin-top:8px"></div>
      <button class="btn" style="margin-top:8px" onclick="makeSnapshot(); renderSnapList()">Сделать копию сейчас</button>
    </div>` +

    `<div class="empty">Полушка · данные хранятся только на устройстве</div>`;

  renderReports();
  renderMeters();
  renderWx();
  if(typeof renderBkSeg === 'function') renderBkSeg();
  if(typeof renderSnapList === 'function') renderSnapList();
  if(typeof autoBackup === 'function') autoBackup();
  runNumAnims();
}

/* Форма операции */
let editId = null, opType = 'out';
function accBalWithOp(accId, opType, amt, accTo){
  const a = accs.find(x => x.id === accId);
  if(!a) return null;
  let s = a.start;
  ops.forEach(o => {
    if(!isPast(o.date)) return;
    if(editId !== null && o.id === editId) return;
    if(o.type === 'in'  && o.acc === a.id) s += o.amt;
    if(o.type === 'out' && o.acc === a.id) s -= o.amt;
    if(o.type === 'tr'){ if(o.acc === a.id) s -= o.amt; if(o.accTo === a.id) s += o.amt; }
  });
  if(opType === 'in')  s += amt;
  if(opType === 'out') s -= amt;
  if(opType === 'tr'){
    if(accId === a.id) s -= amt;
    if(accTo === a.id) s += amt;
  }
  return s;
}
function updateAccHint(){
  const el = document.getElementById('fAccHint');
  if(!el) return;
  const accId = document.getElementById('fAcc').value;
  const amt = amtValue();
  const accTo = document.getElementById('fAccTo').value;
  if(!accId){ el.textContent = ''; return; }
  const bal = accBalWithOp(accId, opType, amt || 0, accTo);
  if(bal === null){ el.textContent = ''; return; }
  const col = bal < 0 ? 'var(--red)' : 'var(--text)';
  el.innerHTML = 'На счете останется: <b style="color:' + col + '">' + fmt(bal) + '</b>';
}
function updatePigChk(){
  const row = document.getElementById('pigChkRow');
  if(!row) return;
  const show = opType === 'in' && accs.some(a => a.isPig);
  row.style.display = show ? 'block' : 'none';
  if(!show) document.getElementById('fPig').checked = false;
}
function setType(t){
  opType = t;
  ['out','in','tr'].forEach(k =>
    document.getElementById('seg-' + k).classList.toggle('on', t === k));
  document.getElementById('catRow').style.display = t === 'tr' ? 'none' : 'block';
  document.getElementById('toRow').style.display  = t === 'tr' ? 'block' : 'none';
  document.getElementById('fAccLabel').textContent = t === 'tr' ? 'Со счёта' : 'Счёт';
  updatePigChk();
  fillCats();
  updateAccHint();
}
let curCat = '';
function setCat(c){
  curCat = c || '';
  const inp = document.getElementById('fCatSearch');
  if(inp) inp.value = curCat;
  closeCatDrop();
  renderAmtHints();
}
function fillCats(){
  const inp = document.getElementById('fCatSearch');
  if(inp) inp.value = curCat;
  closeCatDrop();
}
function renderCatDrop(q){
  const drop = document.getElementById('catDrop');
  if(!drop) return;
  const key = opType === 'in' ? 'in' : 'out';
  const ql = (q || '').trim().toLowerCase();
  const exact = ql && cats[key].find(c => c.toLowerCase() === ql);
  if(exact) curCat = exact;
  const list = catTreeOrder(cats[key]).filter(c => !ql || c.toLowerCase().includes(ql));
  drop.innerHTML = list.map(c =>
    `<div class="catopt${c.includes(' / ') ? ' sub' : ''}${c === curCat ? ' sel' : ''}" onpointerdown="pickCat('${esc(c)}')">
      <span class="dot" style="background:${catColor(c)}"></span>${esc(c)}
    </div>`).join('') || '<div class="empty" style="padding:12px 0">Ничего не найдено</div>';
  drop.style.display = 'block';
}
function closeCatDrop(){
  const drop = document.getElementById('catDrop');
  if(drop) drop.style.display = 'none';
}
function pickCat(c){ setCat(c); }

function accOptions(selId, list){
  return (list || accs).map(a => `<option value="${a.id}" ${a.id === selId ? 'selected' : ''}>${esc(a.name)}</option>`).join('');
}
function openForm(id){
  if(!accs.length){ alert('Сначала создайте счёт на вкладке «Счета»'); return; }
  ensureFuelCat();
  editId = (id === undefined) ? null : id;
  const o = editId !== null ? ops.find(x => x.id === editId) : null;
  hintShown = null; hintUsed = false; accTouched = false;
  const fAccEl = document.getElementById('fAcc');
  if(fAccEl) fAccEl.onchange = function(){ accTouched = true; updatePigChk(); updateAccHint(); };
  document.getElementById('fTitle').textContent = o ? 'Редактировать' : 'Новая операция';
  document.getElementById('fDel').style.display = o ? 'block' : 'none';
  setType(o ? o.type : 'out');
  calcExpr = o ? String(o.amt).replace('.', ',') : '';
  kpRender();
const pool = opType === 'tr' ? accs : realAccs();
if(opType !== 'tr' && !pool.length){
  alert('Нет обычных счетов — создайте счёт на вкладке «Счета»');
  return;
}
document.getElementById('fAcc').innerHTML = accOptions(o ? o.acc : pool[0].id);
  document.getElementById('fAccTo').innerHTML = accOptions(o && o.accTo ? o.accTo : (accs[1] ? accs[1].id : accs[0].id));
  setCat(o && o.cat ? o.cat : '');
  document.getElementById('fDate').value = o ? o.date : TODAY();
  document.getElementById('fNote').value = o ? (o.note || '') : '';
  const fp = document.getElementById('fPig');
  if(fp) fp.checked = false;
  document.getElementById('bd').classList.add('show');
  updatePigChk();
  updateAccHint();
}
function closeForm(){
  const hl = document.getElementById('hintLayer');
  if(hl) hl.classList.remove('show');
  closeSheet('bd');
}
function saveOp(){
  const amt = amtValue();
  if(!amt || amt <= 0){ alert('Введите сумму'); return; }
  if(opType !== 'tr' && !curCat){ alert('Выберите категорию'); return; }
  const acc  = document.getElementById('fAcc').value;
  const accTo = document.getElementById('fAccTo').value;
  if(opType === 'tr' && acc === accTo){ alert('Счёты списания и зачисления должны различаться'); return; }
  const data = opType === 'tr'
    ? {type: 'tr', amt, acc, accTo, date: document.getElementById('fDate').value || TODAY(), note: document.getElementById('fNote').value.trim()}
    : {type: opType, amt, acc, cat: curCat || (cats[opType === 'in' ? 'in' : 'out'][0] || ''), date: document.getElementById('fDate').value || TODAY(), note: document.getElementById('fNote').value.trim()};
  let fuelLinked = null;
  if(editId !== null){
    const i = ops.findIndex(x => x.id === editId);
    ops[i] = {id: editId, ...data};
   const fl = fuelLog.find(x => x.opId === editId);
if(fl){
  fl.amt = amt; fl.date = data.date;
  /* литры в операции не хранятся — тянем из заметки «Заправка 42,5 л», если она есть */
  const m = /Заправка\s+([\d.,]+)\s*л/.exec(data.note || '');
  if(m){
    const lit = parseFloat(m[1].replace(',', '.'));
    if(!isNaN(lit) && lit > 0) fl.liters = lit;
  }
  if(data.cat !== FUEL_CAT && confirm('Категория больше не топливная. Удалить связанную запись заправки?'))
    fuelLog = fuelLog.filter(x => x.id !== fl.id);
}
  } else {
    fuelLinked = Date.now();
    ops.push({id: fuelLinked, ...data});
  }
  save();
  if(hintShown && !hintUsed) hintIgnore(hintShown);
  hintShown = null; hintUsed = false;
  const wantPig = opType === 'in' &&
    document.getElementById('fPig').checked && eligiblePigs(acc).length > 0;
  const inc = {acc, amt, date: data.date};
  closeForm(); render();
 if(document.getElementById('scr-an').classList.contains('active')) renderAnalytics();
  if(wantPig) openPig(inc);
  else if(opType === 'out' && data.cat === FUEL_CAT && editId === null) openFuel(null, fuelLinked);
}
function delOp(){
const fl = fuelLog.find(x => x.opId === editId);
if(fl){
  if(confirm('Удалить также запись заправки из журнала топлива?')){
    fuelLog = fuelLog.filter(x => x.id !== fl.id);
  } else {
    fl.opId = null;   // запись остаётся, но отвязана от удалённой операции
  }
}
  const sv = servLog.find(x => x.opId === editId);
  if(sv){
    if(confirm('Удалить также запись об обслуживании из истории?\nОК — удалить запись, Отмена — оставить запись с суммами')){
      servLog = servLog.filter(x => x.id !== sv.id);
    } else {
      /* запись остаётся: суммы работ и запчастей хранятся в самой записи,
         отрываем её только от удалённой операции */
      sv.opId = null;
      save();
    }
  }
  ops = ops.filter(x => x.id !== editId);
  save(); closeForm(); render();
 if(document.getElementById('scr-an').classList.contains('active')) renderAnalytics();
  if(fl || sv) renderCar();
}
function quickAddCat(){
  const inp = document.getElementById('fCatSearch');
  const def = inp ? inp.value.trim() : '';
  const name = prompt('Новая категория (можно «Родитель / Подкатегория»):', def);
  if(!name) return;
  const nn = name.trim().replace(/\s*\/\s*/, ' / ');
  const key = opType === 'in' ? 'in' : 'out';
  if(cats[key].includes(nn)){ alert('Такая категория уже есть'); return; }
  if(nn.includes(' / ')){
    const parent = nn.split(' / ')[0];
    if(!cats[key].includes(parent)) cats[key].push(parent);
  }
  cats[key].push(nn);
  save(); fillCats(); setCat(nn);
}
/* Поиск по операциям */
function openSearch(){
  document.getElementById('bdSearch').classList.add('show');
  renderSearch();
  setTimeout(() => document.getElementById('searchInp').focus(), 350);
}
function closeSearch(){ closeSheet('bdSearch'); }
function renderSearch(){
  const q = document.getElementById('searchInp').value.trim().toLowerCase();
  const box = document.getElementById('searchRes');
  if(!q){ box.innerHTML = '<div class="hint">Введите запрос: категория, заметка, счёт или сумма</div>'; return; }
  const list = [...ops].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const hits = list.filter(o => {
    const s = [o.cat || '', o.note || '', accName(o.acc), accName(o.accTo), String(o.amt), o.date].join(' ').toLowerCase();
    return s.includes(q);
  });
  if(!hits.length){ box.innerHTML = '<div class="empty">Ничего не найдено</div>'; return; }
  box.innerHTML = hits.slice(0, 50).map(o => {
    const title = o.type === 'tr'
      ? esc(accName(o.acc)) + ' → ' + esc(accName(o.accTo))
      : esc(o.cat || (o.type === 'in' ? 'Доход' : 'Расход'));
    const sub = (o.note ? esc(o.note) + ' · ' : '') + esc(accName(o.acc));
    const cls = o.type === 'tr' ? 'trans' : (o.type === 'in' ? 'plus' : 'minus');
    const sign = o.type === 'in' ? '+' : (o.type === 'tr' ? '⇄ ' : '−');
    const dot = o.type === 'tr' ? 'var(--muted)' : catColor(o.cat || (o.type === 'in' ? 'Доход' : 'Расход'));
    return `<div class="row" onclick="closeSearch();openForm(${o.id})">
      <div class="row-main">
        <div class="row-top">${catIconHtml(o.cat || (o.type === 'in' ? 'Доход' : 'Расход'))}<div>${title}</div></div>
        <div class="cat">${dayLabel(o.date)}${sub ? ' · ' + sub : ''}</div>
      </div>
      <div class="amt ${cls}">${sign}${fmt(o.amt)}</div>
    </div>`;
  }).join('');
}

/* Счета */
function addAcc(){
  const name = prompt('Название счёта (например, Карта):');
  if(!name) return;
  const start = parseFloat(prompt('Начальный баланс (можно 0):') || '0') || 0;
  accs.push({id: 'a' + Date.now(), name: name.trim(), start});
  save(); render();
}
function accUsed(id){ return ops.some(o => o.acc === id || o.accTo === id); }
function moveAcc(id, dir){
  const i = accs.findIndex(a => a.id === id);
  const j = i + dir;
  if(j < 0 || j >= accs.length) return;
  [accs[i], accs[j]] = [accs[j], accs[i]];
  save(); render();
}
function moveCat(i, dir){
  const j = i + dir;
  if(j < 0 || j >= cats[catType].length) return;
  [cats[catType][i], cats[catType][j]] = [cats[catType][j], cats[catType][i]];
  save(); renderCats();
}
let reorderMode = false;
let closedDebtsOpen = false;
function toggleClosedDebts(){ closedDebtsOpen = !closedDebtsOpen; render(); }

function toggleReorder(){
  reorderMode = !reorderMode;
  render();
  renderCats();
}
let editAccId = null;
function openAcc(id){
  const a = accs.find(x => x.id === id);
  editAccId = id;
  document.getElementById('aTitle').textContent = 'Счёт «' + a.name + '»';
  document.getElementById('aName').value = a.name;
  document.getElementById('aBal').value = String(accBal(a)).replace('.', ',');
  document.getElementById('aPig').checked = !!a.isPig;
  document.getElementById('aDebt').checked = !!a.isDebt;
  document.getElementById('aPigGoalRow').style.display = a.isPig ? 'block' : 'none';
  document.getElementById('aGoal').value = a.goal ? String(a.goal).replace('.', ',') : '';
   document.getElementById('aDeadline').value = a.deadline || '';
  document.getElementById('aHint').textContent = accUsed(id)
    ? 'Изменение остатка создаст операцию «Корректировка баланса»'
    : 'У счёта нет операций — остаток меняется напрямую, без операции';
  document.getElementById('bdAcc').classList.add('show');
}
function closeAccSheet(){ closeSheet('bdAcc'); editAccId = null; }
function saveAccSheet(){
  const a = accs.find(x => x.id === editAccId);
  const nn = document.getElementById('aName').value.trim();
  const bal = parseFloat(document.getElementById('aBal').value.replace(',', '.'));
  if(nn) a.name = nn;
  a.isPig = document.getElementById('aPig').checked;
   a.isDebt = document.getElementById('aDebt').checked;
  if(a.isDebt) a.isPig = false;
  if(a.isPig) a.isDebt = false;
  const g = parseFloat(document.getElementById('aGoal').value.replace(',', '.'));
  a.goal = (!isNaN(g) && g > 0) ? g : 0;
   a.deadline = document.getElementById('aDeadline').value || null;
  if(!isNaN(bal)){
    const diff = Math.round((bal - accBal(a)) * 100) / 100;
    if(Math.abs(diff) >= 0.005){
      if(accUsed(a.id)){
        const key = diff > 0 ? 'in' : 'out';
        if(!cats[key].includes('Корректировка')) cats[key].push('Корректировка');
        ops.push({id: Date.now(), type: key, amt: Math.abs(diff), acc: a.id, cat: 'Корректировка', date: TODAY(), note: 'Корректировка баланса'});
      } else {
        a.start = bal;
      }
    }
  }
  save(); closeAccSheet(); render();
}
function delAcc(){
  const a = accs.find(x => x.id === editAccId);
  if(accs.length <= 1){ alert('Нельзя удалить последний счёт — добавьте другой сначала'); return; }
  const used = accUsed(a.id);
  const msg = used
    ? 'Удалить счёт «' + a.name + '»?\nВместе с ним удалятся все его операции. Отменить нельзя.'
    : 'Удалить счёт «' + a.name + '»?';
  if(!confirm(msg)) return;
  if(used){
    const changed = confirm('Оставшиеся переводы, где счёт был «На счёт», перезаписать на другой счёт?\nОК — перезаписать, Отмена — удалить переводы целиком');
    const other = accs.find(x => x.id !== a.id).id;
    if(changed){
      ops.forEach(o => {
        if(o.type === 'tr' && o.accTo === a.id) o.accTo = other;
        if(o.type === 'tr' && o.acc === a.id && other) o.acc = other;
      });
    }
  }
  accs = accs.filter(x => x.id !== a.id);
  ops = ops.filter(o => o.acc !== a.id && o.accTo !== a.id);
  save(); closeAccSheet(); render();
}
function realAccs(){ return accs.filter(a => !a.isDebt); }
function debtUsed(id){ return ops.some(o => o.type === 'tr' && (o.acc === id || o.accTo === id)); }
function addDebt(){
  const name = prompt('Название долга (например, «Долг Ивану»):');
  if(!name) return;
  const a = {id: 'a' + Date.now(), name: name.trim(), start: 0, isDebt: true};
  accs.push(a);
  save(); render();
  openDebtTransfer(a.id, true);
}
function openDebtTransfer(debtId, take){
  const real = realAccs();
  if(!real.length){ alert('Сначала создайте обычный счёт на вкладке «Счета»'); return; }
  openForm();
  setType('tr');
  document.getElementById('fAcc').innerHTML = accOptions(take ? debtId : real[0].id);
  document.getElementById('fAccTo').innerHTML = accOptions(take ? real[0].id : debtId);
  document.getElementById('fAccLabel').textContent = take ? 'Со счёта долга' : 'Счёт списания';
}

const CAR_CAT = 'Машина';
const FUEL_CAT = 'Машина / Бензин';
const CAR_SUBS = ['Бензин', 'Обслуживание', 'Налоги', 'Страховка', 'Мойка', 'Штраф'];
function ensureCarCat(){
  let ch = false;
  if(!cats.out.includes(CAR_CAT)){ cats.out.push(CAR_CAT); ch = true; }
  CAR_SUBS.forEach(s => {
    const full = CAR_CAT + ' / ' + s;
    if(!cats.out.includes(full)){ cats.out.push(full); ch = true; }
  });

  if(cats.out.includes('Машина / Штрафы')){
    if(!cats.out.includes('Машина / Штраф')) cats.out.push('Машина / Штраф');
    cats.out = cats.out.filter(c => c !== 'Машина / Штрафы');
    ops.forEach(o => { if(o.cat === 'Машина / Штрафы') o.cat = 'Машина / Штраф'; });
    ch = true;
  }
  if(ch) save();
}

function ensureFuelCat(){ ensureCarCat(); }
function carOps(){
  return ops.filter(o => o.type === 'out' && isPast(o.date) &&
    (o.cat === CAR_CAT || (o.cat || '').startsWith(CAR_CAT + ' / ') || o.cat === 'Автокредит'));
}

function openCarForm(){
  if(!accs.length){ alert('Сначала создайте счёт на вкладке «Счета»'); return; }
  ensureCarCat();
  openForm();
  setType('out');
  setCat(CAR_CAT);
}
function setCarServ(v){
  localStorage.setItem('carServMode', v ? '1' : '0');
  renderCar();
}
function renderCar(){
  const all = carOps();
  const m = TODAY().slice(0, 7);
  const useJournal = localStorage.getItem('carServMode') === '1';
  /* записи журнала без связанной операции: суммы хранятся в самой записи,
     в операциях их нет — добавляем отдельно, двойного учёта не будет */
  const svExtra = servLog.filter(s => servTotal(s) > 0 && (!s.opId || !ops.some(o => o.id === s.opId)));
  let monthSum = all.filter(o => o.date.startsWith(m)).reduce((s, o) => s + o.amt, 0);
  if(useJournal) svExtra.forEach(s => { if(s.date.startsWith(m)) monthSum += servTotal(s); });
 const creditAccs = accs.filter(a => a.isDebt && (a.name || '').toLowerCase().includes('кредит'));
let creditMonth = 0, creditAvg = 0;
if(creditAccs.length){
  const ids = creditAccs.map(a => a.id);
  const cOps = ops.filter(o => o.type === 'tr' && ids.includes(o.accTo) && isPast(o.date));
  creditMonth = cOps.filter(o => o.date.startsWith(m)).reduce((s, o) => s + o.amt, 0);
  const byM = {};
  cOps.forEach(o => { const k = o.date.slice(0, 7); byM[k] = (byM[k] || 0) + o.amt; });
  const keys = Object.keys(byM);
  creditAvg = keys.length ? Math.round(keys.reduce((s, k) => s + byM[k], 0) / keys.length) : 0;
}
  const byMonth = {};
  all.forEach(o => { const k = o.date.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + o.amt; });
  if(useJournal) svExtra.forEach(s => { const k = s.date.slice(0, 7); byMonth[k] = (byMonth[k] || 0) + servTotal(s); });
  const mk = Object.keys(byMonth).sort();
  const last6 = mk.slice(-6);
  const avg = mk.length ? Math.round(mk.reduce((s, k) => s + byMonth[k], 0) / mk.length) : 0;
  const byCat = {};
  all.filter(o => o.date.startsWith(m)).forEach(o => {
    const k = o.cat === 'Автокредит' ? 'Автокредит' : ((o.cat || CAR_CAT).split(' / ')[1] || 'Прочее');
    byCat[k] = (byCat[k] || 0) + o.amt;
  });
  if(useJournal) svExtra.forEach(s => { if(s.date.startsWith(m)) byCat['Обслуживание'] = (byCat['Обслуживание'] || 0) + servTotal(s); });
  const rows = Object.entries(byCat)
    .map(([label, val]) => ({label, val, color: catColor(CAR_CAT + ' / ' + label)}))
    .sort((a, b) => b.val - a.val);
  const total = rows.reduce((s, d) => s + d.val, 0);
  const mx = Math.max(...last6.map(k => byMonth[k]), 1);
  const monthRows = last6.slice().reverse().map(k => {
    const label = new Date(k + '-01T12:00:00').toLocaleDateString('ru-RU', {month: 'long', year: '2-digit'});
    return `<div class="catline">
      <div>${label}</div>
      <div style="display:flex;align-items:center;gap:8px;min-width:130px">
        <div class="pbar" style="margin:0;flex:1"><div class="pfill" style="width:${(byMonth[k] / mx * 100).toFixed(0)}%"></div></div>
        <b style="font-size:13px">${fmt(byMonth[k])}</b>
      </div>
    </div>`;
  }).join('');
  const fs = fuelStats();
  const fills = [...fuelLog].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const servs = [...servLog].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  document.getElementById('scr-car').innerHTML =
    `<div class="card">
      <h3>Расходы на машину</h3>
      <div class="fcnum" data-anim="car-month" data-val="${monthSum}">${fmt(monthSum)}</div>
      <div class="fcsub">${mk.length ? 'среднее ' + fmt(avg) + ' в месяц · всего ' + fmt(all.reduce((s, o) => s + o.amt, 0) + (useJournal ? svExtra.reduce((s, x) => s + servTotal(x), 0) : 0)) : 'трат пока не было'}${fs.odo ? ' · пробег ' + Math.round(fs.odo).toLocaleString('ru-RU') + ' км' : ''}</div>
      ${creditAccs.length ? `<div class="fcsub">с учётом кредита: ${fmt(monthSum + creditMonth)} в этом месяце · в среднем ${fmt(avg + creditAvg)} в месяц</div>` : ''}
      ${svExtra.length ? `<div class="seg" style="margin-top:10px"><button class="${useJournal ? '' : 'on'}" onclick="setCarServ(0)">По операциям</button><button class="${useJournal ? 'on' : ''}" onclick="setCarServ(1)">С учётом журнала</button></div>` : ''}
    </div>` +
    `<div style="display:flex;gap:8px;margin-bottom:12px">
      <button class="btn" style="margin:0;flex:1;justify-content:center" onclick="openCarForm()">＋ Трата</button>
      <button class="btn" style="margin:0;flex:1;justify-content:center" onclick="openFuel()">⛽ Заправка</button>
    </div>` +
    `<div class="card"><h3>Топливо</h3>` +
    (fs.cons
      ? `<div class="fcnum">${fs.cons.toFixed(1)}</div>
         <div class="fcsub">л/100 км · цена километра ${fmt(fs.perKm)}</div>`
      : '<div class="hint" style="margin:0">Добавьте две заправки с одометром — посчитаю расход и цену километра. «＋ Трата» записывает деньги, «⛽ Заправка» — литры и пробег</div>') +
fills.slice(0, fuelAllOpen ? fills.length : 3).map(f =>
  `<div class="row" onclick="openFuel(${f.id})">
    <div class="row-main">
      <div class="row-top"><div>${dayLabel(f.date)}${f.odo ? ' · ' + Math.round(f.odo).toLocaleString('ru-RU') + ' км' : ''}</div></div>
      <div class="cat">${String(f.liters).replace('.', ',')} л · ${fmt(f.amt / f.liters)}/л${f.full === false ? ' · долив' : ''}</div>
    </div>
    <div class="amt minus">−${fmt(f.amt)}</div>
  </div>`).join('') +
(fills.length > 3
  ? `<div class="planhead${fuelAllOpen ? ' open' : ''}" onclick="toggleFuelList()">
      <div>${fuelAllOpen ? 'Свернуть заправки' : '▼ Ещё заправки · ' + (fills.length - 3)}</div>
    </div>`
  : '') +
    `</div>` +
    `<div class="card"><h3>Напоминания</h3>` +
    (carRem.length
      ? carRem.map(r => {
          const dd = Math.ceil((new Date(r.date + 'T12:00:00') - new Date()) / 86400000);
          const col = dd < 0 ? 'var(--red)' : (dd <= 14 ? 'var(--yellow)' : 'var(--muted)');
          const when = dd < 0
            ? `просрочено на ${-dd} ${plural(-dd, ['день', 'дня', 'дней'])}`
            : (dd === 0 ? 'сегодня' : `через ${dd} ${plural(dd, ['день', 'дня', 'дней'])}`);
          return `<div class="pigrow" onclick="openRem('${r.id}')">
            <div class="pigtop"><div>${esc(r.name)}</div><div class="amt" style="font-size:13px;color:${col}">${when}</div></div>
            <div class="pigsub">${r.date}${r.every > 0 ? ' · каждые ' + r.every + ' мес.' : ''}</div>
            <div style="display:flex;gap:8px;margin-top:8px">
              <button class="btn" style="margin:0;flex:1;justify-content:center;padding:10px;font-size:14px" onclick="event.stopPropagation();remDone('${r.id}')">✓ Выполнено</button>
            </div>
          </div>`;
        }).join('')
      : '<div class="hint" style="margin:0">ТО, страховка, шины — всё, что важно не проспать</div>') +
    `<button class="btn" style="margin:10px 0 0" onclick="openRem()">＋ Напоминание</button></div>` +
    `<div class="card"><h3>История обслуживания</h3>` +
    (servs.length
      ? servs.slice(0, servAllOpen ? servs.length : 3).map(s =>
          `<div class="row" onclick="openServ(${s.id})">
            <div class="row-main">
              <div class="row-top"><div>${dayLabel(s.date)}${s.odo ? ' · ' + Math.round(s.odo).toLocaleString('ru-RU') + ' км' : ''}</div></div>
              <div class="cat">${[s.works ? esc(s.works) : '', s.parts ? 'запчасти: ' + esc(s.parts) : ''].filter(Boolean).join(' · ') || 'обслуживание'}</div>
            </div>
            <div class="amt minus">${servTotal(s) > 0 ? '−' + fmt(servTotal(s)) : '—'}</div>
          </div>`).join('') +
        (servs.length > 3
          ? `<div class="planhead${servAllOpen ? ' open' : ''}" onclick="toggleServList()">
              <div>${servAllOpen ? 'Свернуть записи' : '▼ Ещё записи · ' + (servs.length - 3)}</div>
            </div>`
          : '')
      : '<div class="hint" style="margin:0">Масло, фильтры, ТО — что сделали, при каком пробеге и за сколько. Галочка «Создать операцию» сразу запишет трату</div>') +
    `<button class="btn" style="margin:10px 0 0" onclick="openServ()">＋ Запись</button></div>` +
    `<div class="card"><h3>По подкатегориям, текущий месяц</h3>` +
    (total
      ? rows.map(d => `<div class="catline"><div><span class="dot" style="background:${d.color}"></span>${esc(d.label)}</div>
          <div><b>${fmt(d.val)}</b><span class="pct">${Math.round(d.val / total * 100)}%</span></div></div>`).join('')
      : '<div class="empty">В этом месяце трат не было</div>') + `</div>` +
    `<div class="card"><h3>По месяцам</h3>` +
    (last6.length ? monthRows : '<div class="empty">Истории пока нет</div>') + `</div>` +
    (all.length
      ? `<div class="card"><h3>Последние траты</h3>` +
        all.slice().sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id).slice(0, 8).map(o =>
          `<div class="row" onclick="openForm(${o.id})">
            <div class="row-main">
              <div class="row-top"><span class="dot" style="background:${catColor(o.cat)}"></span><div>${esc(o.cat)}</div></div>
              <div class="cat">${dayLabel(o.date)}${o.note ? ' · ' + esc(o.note) : ''}</div>
            </div>
            <div class="amt minus">−${fmt(o.amt)}</div>
          </div>`).join('') + `</div>`
      : '');
  runNumAnims();
}

function fuelStats(){
  const fl = fuelLog.filter(f => f.odo).sort((a, b) => a.odo - b.odo);
  let kmSum = 0, lSum = 0, aSum = 0, pendingL = 0, pendingA = 0, lastFullOdo = null;
  for(const f of fl){
    if(f.full !== false){
      if(lastFullOdo !== null){
        const km = f.odo - lastFullOdo;
        if(km > 0){
          kmSum += km;
          lSum += pendingL + f.liters;
          aSum += pendingA + f.amt;
        }
      }
      pendingL = 0; pendingA = 0;
      lastFullOdo = f.odo;
    } else {
      pendingL += f.liters;
      pendingA += f.amt;
    }
  }
  return {
    cons: kmSum > 0 && lSum > 0 ? lSum / kmSum * 100 : null,
    perKm: kmSum > 0 ? aSum / kmSum : null,
    odo: fl.length ? fl[fl.length - 1].odo : null
  };
}
/* Миграция: связать старые записи заправок с операциями по дате и сумме */
function migrateFuelLinks(){
  let fixed = 0;
  fuelLog.forEach(f => {
    if(f.opId) return;                       // уже связана
    const op = ops.find(o =>
      o.type === 'out' && o.cat === FUEL_CAT &&
      Math.abs(o.amt - f.amt) < 0.01 &&
      o.date === f.date
    );
    if(op){ f.opId = op.id; fixed++; }
  });
  if(fixed) save();
}
let editFuId = null;
 let fuelAllOpen = false;
function toggleFuelList(){
  fuelAllOpen = !fuelAllOpen;
  renderCar();
}
let pendingFuelOpId = null;
function openFuel(id, prefillOpId){
  editFuId = (id === undefined) ? null : id;
  pendingFuelOpId = prefillOpId || null;
  const f = editFuId !== null ? fuelLog.find(x => x.id === editFuId) : null;
  const linkedOp = f && f.opId ? ops.find(o => o.id === f.opId) : null;
  const prefOp = !f && pendingFuelOpId ? ops.find(o => o.id === pendingFuelOpId) : null;
  document.getElementById('fuDate').value = f ? f.date : (prefOp ? prefOp.date : TODAY());
  document.getElementById('fuLiters').value = f ? String(f.liters).replace('.', ',') : '';
  document.getElementById('fuAmt').value = f ? String(f.amt).replace('.', ',') : (prefOp ? String(prefOp.amt).replace('.', ',') : '');
  document.getElementById('fuOdo').value = f && f.odo ? String(f.odo) : '';
  document.getElementById('fuFull').checked = f ? f.full !== false : true;
  document.getElementById('fuAcc').innerHTML =
    accOptions(linkedOp ? linkedOp.acc : (prefOp ? prefOp.acc : (realAccs()[0] || {}).id), realAccs());
  document.getElementById('fuDel').style.display = f ? 'block' : 'none';
  document.getElementById('bdFuel').classList.add('show');
}
function closeFuel(){ closeSheet('bdFuel'); editFuId = null; }
function createFuelOp(data, accId){
  const acc = accId || (realAccs()[0] || {}).id;
  if(!acc) return null;
  const op = {id: Date.now(), type: 'out', amt: data.amt, acc,
    cat: FUEL_CAT, date: data.date,
    note: 'Заправка ' + String(data.liters).replace('.', ',') + ' л'};
  ops.push(op);
  return op.id;
}
function saveFuel(){
  const liters = parseFloat(document.getElementById('fuLiters').value.replace(',', '.'));
  const amt = parseFloat(document.getElementById('fuAmt').value.replace(',', '.'));
  const odoV = parseFloat(document.getElementById('fuOdo').value.replace(',', '.'));
  const date = document.getElementById('fuDate').value || TODAY();
  if(isNaN(liters) || liters <= 0){ alert('Введите литры'); return; }
  if(isNaN(amt) || amt <= 0){ alert('Введите сумму'); return; }
  const data = {date, liters, amt, odo: isNaN(odoV) ? null : odoV, full: document.getElementById('fuFull').checked};
  if(editFuId !== null){
  const i = fuelLog.findIndex(x => x.id === editFuId);
  const linked = ops.find(o => o.id === fuelLog[i].opId);
  fuelLog[i] = {id: editFuId, opId: fuelLog[i].opId, ...data};
  if(linked){ linked.amt = amt; linked.date = date; }
  /* операции нет — при редактировании не создаём её; запись остаётся без операции */
} else if(pendingFuelOpId){
    fuelLog.push({id: Date.now(), opId: pendingFuelOpId, ...data});
  } else {
    fuelLog.push({id: Date.now(), opId: createFuelOp(data, document.getElementById('fuAcc').value), ...data});
  }
  pendingFuelOpId = null;
  save(); closeFuel(); render(); renderCar();
}
function delFuel(){
  const f = fuelLog.find(x => x.id === editFuId);
  if(f && f.opId && confirm('Удалить также связанную операцию на ' + fmt(f.amt) + '?'))
    ops = ops.filter(o => o.id !== f.opId);
  fuelLog = fuelLog.filter(x => x.id !== editFuId);
  save(); closeFuel(); render(); renderCar();
}
/* Напоминания по машине */
function shiftMonths(iso, n){
  const d = new Date(iso + 'T12:00:00');
  const day = d.getDate();
  d.setMonth(d.getMonth() + n);
  if(d.getDate() < day) d.setDate(0);
  return ymd(d);
}
let editRemId = null;
function openRem(id){
  editRemId = (id === undefined || id === null) ? null : Number(id);
  const r = editRemId !== null ? carRem.find(x => x.id === editRemId) : null;
  document.getElementById('reName').value = r ? r.name : '';
  document.getElementById('reDate').value = r ? r.date : '';
  document.getElementById('reEvery').value = r && r.every ? String(r.every) : '';
  document.getElementById('reDel').style.display = r ? 'block' : 'none';
  document.getElementById('bdRem').classList.add('show');
}
function closeRem(){ closeSheet('bdRem'); editRemId = null; }
function saveRem(){
  const name = document.getElementById('reName').value.trim();
  const date = document.getElementById('reDate').value;
  const every = parseInt(document.getElementById('reEvery').value, 10) || 0;
  if(!name){ alert('Введите название'); return; }
  if(!date){ alert('Укажите дату'); return; }
  const data = {name, date, every};
  if(editRemId !== null){
    const i = carRem.findIndex(x => x.id === editRemId);
    carRem[i] = {id: editRemId, ...data};
  } else carRem.push({id: Date.now(), ...data});
  save(); closeRem(); renderCar();
}
function delRem(){
  carRem = carRem.filter(x => x.id !== editRemId);
  save(); closeRem(); renderCar();
}
function remDone(id){
  const r = carRem.find(x => x.id === Number(id));
  if(!r) return;
  if(r.every > 0){
    r.date = shiftMonths(r.date, r.every);
    save(); renderCar();
  } else if(confirm('Напоминание одноразовое. Удалить его?')){
    carRem = carRem.filter(x => x.id !== Number(id));
    save(); renderCar();
  }
}

/* История обслуживания */
let editSvId = null;
let servAllOpen = false;
function toggleServList(){
  servAllOpen = !servAllOpen;
  renderCar();
}
function servTotal(s){ return (s.wCost || 0) + (s.pCost || 0); }
function servNote(s){
  let n = 'Обслуживание';
  if(s.works) n += ': ' + s.works;
  if(s.parts) n += (s.works ? ' · ' : '') + 'запчасти: ' + s.parts;
  return n;
}
function openServ(id){
  editSvId = (id === undefined) ? null : id;
  const s = editSvId !== null ? servLog.find(x => x.id === editSvId) : null;
  document.getElementById('svDate').value = s ? s.date : TODAY();
  const lastOdo = fuelStats().odo;
  document.getElementById('svOdo').value = s && s.odo ? String(s.odo) : (!s && lastOdo ? String(Math.round(lastOdo)) : '');
  document.getElementById('svWorks').value = s ? (s.works || '') : '';
  document.getElementById('svWCost').value = s && s.wCost ? String(s.wCost).replace('.', ',') : '';
  document.getElementById('svParts').value = s ? (s.parts || '') : '';
  document.getElementById('svPCost').value = s && s.pCost ? String(s.pCost).replace('.', ',') : '';
  const makeOp = s ? !!s.opId : false;
  document.getElementById('svMakeOp').checked = makeOp;
  document.getElementById('svAccRow').style.display = makeOp ? 'block' : 'none';
  const linkedAcc = s && s.opId ? (ops.find(o => o.id === s.opId) || {}).acc : null;
  document.getElementById('svAcc').innerHTML = accOptions(linkedAcc || (realAccs()[0] || {}).id, realAccs());
  document.getElementById('svDel').style.display = s ? 'block' : 'none';
  document.getElementById('bdServ').classList.add('show');
}
function closeServ(){ closeSheet('bdServ'); editSvId = null; }
function createServOp(data, accId){
  const acc = accId || (realAccs()[0] || {}).id;
  if(!acc) return null;
  const op = {id: Date.now(), type: 'out', amt: servTotal(data), acc,
    cat: CAR_CAT + ' / Обслуживание', date: data.date, note: servNote(data)};
  ops.push(op);
  return op.id;
}
function saveServ(){
  const date = document.getElementById('svDate').value || TODAY();
  const odoV = parseFloat(document.getElementById('svOdo').value.replace(/\s/g, '').replace(',', '.'));
  const works = document.getElementById('svWorks').value.trim();
  const parts = document.getElementById('svParts').value.trim();
  const wV = parseFloat(document.getElementById('svWCost').value.replace(/\s/g, '').replace(',', '.'));
  const pV = parseFloat(document.getElementById('svPCost').value.replace(/\s/g, '').replace(',', '.'));
  const wCost = isNaN(wV) ? 0 : wV;
  const pCost = isNaN(pV) ? 0 : pV;
  if(!works && !parts && wCost <= 0 && pCost <= 0){ alert('Заполните хотя бы одно поле — работы, запчасти или суммы'); return; }
  const wantOp = document.getElementById('svMakeOp').checked;
  if(wantOp && (wCost + pCost) <= 0){ alert('Для создания операции укажите стоимость работ или запчастей'); return; }
  const data = {date, odo: isNaN(odoV) ? null : odoV, works, parts, wCost, pCost};
  if(editSvId !== null){
    const i = servLog.findIndex(x => x.id === editSvId);
    let opId = servLog[i].opId || null;
    if(opId && !ops.find(o => o.id === opId)) opId = null;
    if(wantOp){
      const acc = document.getElementById('svAcc').value;
      if(opId){
        const linked = ops.find(o => o.id === opId);
        if(linked){ linked.amt = servTotal(data); linked.date = date; linked.acc = acc; linked.note = servNote(data); }
        else opId = createServOp(data, acc);
      } else opId = createServOp(data, acc);
    } else if(opId && confirm('У записи есть связанная операция на ' + fmt(servTotal(data)) + '. Удалить её?'))
      ops = ops.filter(o => o.id !== opId);
    servLog[i] = {id: editSvId, opId, ...data};
  } else {
    let opId = null;
    if(wantOp) opId = createServOp(data, document.getElementById('svAcc').value);
    servLog.push({id: opId ? opId + 1 : Date.now(), opId, ...data});
  }
  save(); closeServ(); render(); renderCar();
}
function delServ(){
  const s = servLog.find(x => x.id === editSvId);
  if(s && s.opId && confirm('Удалить также связанную операцию на ' + fmt(servTotal(s)) + '?'))
    ops = ops.filter(o => o.id !== s.opId);
  servLog = servLog.filter(x => x.id !== editSvId);
  save(); closeServ(); render(); renderCar();
}

const plural = (n, forms) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? forms[2] : (b === 1 ? forms[0] : (b >= 2 && b <= 4 ? forms[1] : forms[2]));
};


let catType = 'out';
function catTab(t){
  catType = t;
  document.getElementById('ct-out').classList.toggle('on', t === 'out');
  document.getElementById('ct-in').classList.toggle('on', t === 'in');
  renderCats();
}
function openCats(){
  catTab('out');
  const inp = document.getElementById('catSearch');
  if(inp) inp.value = '';
  document.getElementById('bdCats').classList.add('show');
}

function closeCats(){ closeSheet('bdCats'); render(); }

function catTreeOrder(arr){
  const res = [];
  arr.forEach(p => {
    if(!p.includes(' / ')){
      res.push(p);
      arr.filter(s => s.startsWith(p + ' / ')).forEach(s => res.push(s));
    }
  });
  arr.forEach(c => { if(!res.includes(c)) res.push(c); });
  return res;
}

function renderCats(){
  const inp = document.getElementById('catSearch');
  const q = inp && inp.value ? inp.value.trim().toLowerCase() : '';
  const list = q
    ? cats[catType].filter(c => c.toLowerCase().includes(q))
    : (reorderMode ? cats[catType] : catTreeOrder(cats[catType]));
  document.getElementById('catListMng').innerHTML = list.length
    ? list.map(name => {
        const i = cats[catType].indexOf(name);
        const isSub = !q && name.includes(' / ');
        return `<div class="catrow"${isSub ? ' style="margin-left:18px"' : ''}>
          <div style="display:flex;align-items:center">
            ${catIconHtml(name, 16)}${esc(name)}
          </div><div>
          ${reorderMode
            ? `<button onclick="moveCat(${i},-1)">▲</button><button onclick="moveCat(${i},1)">▼</button>`
            : `<button onclick="editCat(${i})">✎</button><button class="x" onclick="delCat(${i})">✕</button>`}
        </div></div>`;
      }).join('')
    : '<div class="empty" style="padding:16px 0">Ничего не найдено</div>';
  const rc = document.getElementById('btnReorderCats');
  if(rc) rc.textContent = reorderMode ? '✓ Готово' : '⇅ Изменить порядок';
}

let ceIdx = null, ceColor = null;
function editCat(i){
  ceIdx = i;
  const old = cats[catType][ceIdx];
  ceColor = catColors[old] || catColor(old);
  document.getElementById('ceName').value = old;
  const sel = document.getElementById('ceParent');
  const curParent = old.includes(' / ') ? old.split(' / ')[0] : '';
  const hasKids = cats[catType].some(c => c.startsWith(old + ' / '));
  sel.innerHTML = '<option value="">— без родителя —</option>' +
    cats[catType]
      .filter(c => !c.includes(' / ') && c !== old)
      .map(c => `<option value="${esc(c)}" ${c === curParent ? 'selected' : ''}>${esc(c)}</option>`).join('');
  sel.disabled = hasKids;
  document.getElementById('ceParentHint').textContent = hasKids
    ? 'У этой категории есть подкатегории — сначала перенесите или удалите их'
    : (old.includes(' / ')
      ? 'Смените родителя или выберите «без родителя», чтобы вынести категорию наверх'
      : 'Выберите родителя, чтобы сделать эту категорию подкатегорией');
  renderPalette();
  document.getElementById('bdCatEdit').classList.add('show');
}
function closeCatEdit(){ closeSheet('bdCatEdit'); }
function renderPalette(){
  document.getElementById('cePalette').innerHTML = COLORS.map(c =>
    `<span style="background:${c};${c === ceColor ? 'box-shadow:0 0 0 3px var(--bg),0 0 0 5px var(--accent);' : ''}" onclick="pickColor('${c}')"></span>`).join('');
}
let ceIcon = null;
const ICON_LIST = ['beer','bottle-wine','car','coffee','droplet','flame-kindling','flame','gift','house','percent','popcorn','shopping-basket','shower-head','trash','wine','zap'];
function renderIconPalette(){
  const box = document.getElementById('ceIcons');
  if(!box) return;
  box.innerHTML = ICON_LIST.map(id =>
    `<span class="icopt${id === ceIcon ? ' sel' : ''}" onclick="pickIcon('${id}')">
      <span class="caticon" style="width:22px;height:22px;background:${ceColor || '#888'};-webkit-mask:url(icons/${id}.svg) center/contain no-repeat;mask:url(icons/${id}.svg) center/contain no-repeat"></span>
    </span>`).join('');
}
function pickIcon(id){ ceIcon = id; renderIconPalette(); }
function pickColor(c){ ceColor = c; renderPalette(); renderIconPalette(); }

function addSubToCat(){
  const old = cats[catType][ceIdx];
  if(old.includes(' / ')){ alert('Подкатегории добавляются к категориям верхнего уровня'); return; }
  const name = prompt('Название подкатегории для «' + old + '»:');
  if(!name) return;
  const nn = old + ' / ' + name.trim().replace(/\s*\/\s*/, ' / ');
  if(cats[catType].includes(nn)){ alert('Такая категория уже есть'); return; }
  cats[catType].push(nn);
  save(); closeCatEdit(); renderCats();
}

function saveCatEdit(){
  const old = cats[catType][ceIdx];
  let leaf = document.getElementById('ceName').value.trim();
  if(!leaf){ alert('Введите название'); return; }
  leaf = leaf.replace(/\s*\/\s*/g, ' / ');
  if(leaf.includes(' / ')) leaf = leaf.split(' / ').pop();
  const newParent = document.getElementById('ceParent').value || null;
  const hasKids = cats[catType].some(c => c.startsWith(old + ' / '));
  if(newParent && hasKids){ alert('Категория с подкатегориями не может стать чужой подкатегорией'); return; }
  const nn = newParent ? newParent + ' / ' + leaf : leaf;
  if(cats[catType].some((c, j) => c === nn && j !== ceIdx)){ alert('Такая категория уже есть'); return; }
  cats[catType][ceIdx] = nn;
  ops.forEach(o => { if(o.type === catType && o.cat === old) o.cat = nn; });
  if(!old.includes(' / ') && nn !== old){
    const prefix = old + ' / ', newPrefix = nn + ' / ';
    cats[catType] = cats[catType].map(c => c.startsWith(prefix) ? newPrefix + c.slice(prefix.length) : c);
    ops.forEach(o => {
      if(o.type === catType && o.cat && o.cat.startsWith(prefix))
        o.cat = newPrefix + o.cat.slice(prefix.length);
    });
  }
  catColors[nn] = ceColor;
  if(ceIcon) catIcons[nn] = ceIcon;
  if(old !== nn) delete catIcons[old];
  if(old !== nn) delete catColors[old];

  save(); closeCatEdit(); renderCats(); render();
}

function delCat(i){
  if(cats[catType].length <= 1){ alert('Нельзя удалить последнюю категорию'); return; }
  const name = cats[catType][i];
  const kids = name.includes(' / ') ? [] : cats[catType].filter(c => c.startsWith(name + ' / '));
  const all = [name, ...kids];
  const used = ops.filter(o => o.type === catType && all.includes(o.cat)).length;
  if(used > 0 && !confirm(`В категории «${name}» ${used} операций (с подкатегориями). Удалить их и перенести операции в «Другое»?`)) return;
  cats[catType] = cats[catType].filter(c => !all.includes(c));
  all.forEach(n => delete catColors[n]);
  let fb;
  if(cats[catType].includes('Другое')) fb = 'Другое';
  else if(cats[catType].length) fb = cats[catType][0];
  else { fb = 'Другое'; cats[catType].push(fb); }
  ops.forEach(o => { if(o.type === catType && all.includes(o.cat)) o.cat = fb; });
  save(); renderCats();
}

function addCatMng(){
  const inp = document.getElementById('newCat');
  const nn = inp.value.trim().replace(/\s*\/\s*/, ' / ');
  if(!nn) return;
  if(cats[catType].includes(nn)){ alert('Такая категория уже есть'); return; }
  if(nn.includes(' / ')){
    const parent = nn.split(' / ')[0];
    if(!cats[catType].includes(parent)) cats[catType].push(parent);
  }
  cats[catType].push(nn);
  inp.value = '';
  save(); renderCats();
}

/* Отчёты */
const COLORS = [
  '#4c8bf5', '#34c759', '#ff9f0a', '#ff453a', '#bf5af2', '#64d2ff',
  '#ffd60a', '#30d158', '#ac8e68', '#ff6482', '#5e5ce6', '#66d4cf',
  '#e0597a', '#f2a2c0', '#a2845e', '#8e8ea3', '#6b4fb5', '#0a84c1',
  '#b0e34a', '#26a69a', '#ff7043', '#ec407a', '#7e57c2', '#78909c'
];

let repType = 'out', period = 'month';
function setRepType(t){
  repType = t;
  document.getElementById('rt-out').classList.toggle('on', t === 'out');
  document.getElementById('rt-in').classList.toggle('on', t === 'in');
  document.getElementById('donutTitle').textContent = 'Структура ' + (t === 'out' ? 'расходов' : 'доходов');
  renderReports();
}
function setPeriod(p){
  period = p;
  document.querySelectorAll('#pseg button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
  document.getElementById('customBox').classList.toggle('show', p === 'custom');
  renderReports();
}
function setCustom(){
  period = 'custom';
  document.querySelectorAll('#pseg button').forEach(b => b.classList.toggle('on', b.dataset.p === 'custom'));
  renderReports();
}
function periodRange(){
  const t = new Date(), p = n => String(n).padStart(2,'0');
  if(period === 'week'){ const f = new Date(); f.setDate(f.getDate()-6); return [ymd(f), TODAY()]; }
  if(period === 'month') return [t.getFullYear() + '-' + p(t.getMonth()+1) + '-01', TODAY()];
  if(period === 'year')  return [t.getFullYear() + '-01-01', TODAY()];
  if(period === 'all'){
    let min = TODAY();
    ops.forEach(o => { if(isPast(o.date) && o.date < min) min = o.date; });
    return [min, TODAY()];
  }
  const f = document.getElementById('cFrom').value || TODAY();
  const to = document.getElementById('cTo').value || TODAY();
  return [f <= to ? f : to, f <= to ? to : f];
}
function donutSVG(data, total){
  if(!total) return '<div class="empty">Нет данных за период</div>';
  const R = 70, C = 2 * Math.PI * R;
  let off = 0;
  let svg = `<svg viewBox="0 0 200 200" class="donut">`;
  data.forEach((d, i) => {
    let len = d.val / total * C;
    if(i === data.length - 1) len = C - off;        // последний сегмент закрывает окружность
    if(len <= 0) return;
    svg += `<circle cx="100" cy="100" r="${R}" fill="none" style="stroke:${d.color}" stroke-width="26" stroke-dasharray="${len} ${C - len}" stroke-dashoffset="${off}" transform="rotate(-90 100 100)"/>`;
    off += len;
  });
  svg += `<text x="100" y="93" text-anchor="middle" style="fill:var(--muted)" font-size="11">${repType === 'out' ? 'Расходы' : 'Доходы'}</text>` +
         `<text x="100" y="115" text-anchor="middle" style="fill:var(--text)" font-size="15" font-weight="600">${fmt(total)}</text></svg>`;
  return svg;
}
function smoothPath(pts){
  if(pts.length < 2) return '';
  if(pts.length === 2) return `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} L${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)}`;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for(let i = 0; i < pts.length - 1; i++){
    const p0 = pts[Math.max(0, i-1)], p1 = pts[i], p2 = pts[i+1], p3 = pts[Math.min(pts.length-1, i+2)];
    const c1 = [p1[0] + (p2[0]-p0[0])/6, p1[1] + (p2[1]-p0[1])/6];
    const c2 = [p2[0] - (p3[0]-p1[0])/6, p2[1] - (p3[1]-p1[1])/6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}
function balChartMonth(){
  const t = new Date();
  const last = new Date(t.getFullYear(), t.getMonth() + 1, 0);
  const days = [];
  for(let d = new Date(t.getFullYear(), t.getMonth(), 1); d <= last; d.setDate(d.getDate() + 1))
    days.push(ymd(d));
  return days.map(ds => ({d: ds, bal: accs.filter(a => !a.isDebt).reduce((s, a) => s + accBalToDate(a, ds), 0)}));
}
function balChart(days){
  if(!days.length) return;
  const W = 340, H = 130, PX = 12, PT = 14, PB = 22;
  const vals = days.map(x => x.bal);
  let mn = Math.min(...vals), mx = Math.max(...vals);
  if(mn === mx){ mn -= 100; mx += 100; }
  const pad = (mx - mn) * .12; mn -= pad; mx += pad;
  const X = i => PX + i * (W - 2*PX) / (days.length - 1);
  const Y = v => PT + (mx - v) * (H - PT - PB) / (mx - mn);
  const pts = days.map((x, i) => [X(i), Y(x.bal)]);
  const tI = days.findIndex(x => x.d === TODAY());
  const cut = tI >= 0 ? tI : 0;
  const pastPath = smoothPath(pts.slice(0, cut + 1));
  const futPath = (tI >= 0 && tI < pts.length - 1) ? smoothPath(pts.slice(cut)) : '';
  const area = pastPath ? pastPath + ` L${X(cut).toFixed(1)},${H-PB} L${PX},${H-PB} Z` : '';
  const labs = days.map((x, i) =>
    `<text x="${X(i).toFixed(1)}" y="${H-6}" font-size="8" text-anchor="middle" style="fill:var(--muted)">${i % 2 ? '' : Number(x.d.slice(8))}</text>`).join('');
  const marker = tI >= 0 ? `<line x1="${X(tI).toFixed(1)}" y1="${PT}" x2="${X(tI).toFixed(1)}" y2="${H-PB}" stroke="var(--muted)" stroke-dasharray="3 4" opacity=".6"/>` : '';
  document.getElementById('barsBox').innerHTML =
    `<svg viewBox="0 0 ${W} ${H}" class="bars">
      <defs><linearGradient id="gfill" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" style="stop-color:var(--accent);stop-opacity:.25"/>
        <stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/>
      </linearGradient></defs>
      ${area ? `<path d="${area}" fill="url(#gfill)"/>` : ''}
      ${pastPath ? `<path d="${pastPath}" fill="none" stroke-width="2.5" stroke-linecap="round" style="stroke:var(--accent)"/>` : ''}
      ${futPath ? `<path d="${futPath}" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="5 6" style="stroke:var(--accent)" opacity=".55"/>` : ''}
      ${marker}${labs}
    </svg>`;
}
function renderReports(){
  const [from, to] = periodRange();
  const inP = ops.filter(o => isPast(o.date) && o.date >= from && o.date <= to && (o.type === 'in' || o.type === 'out'));
  const tIn = inP.filter(o => o.type === 'in').reduce((s, o) => s + o.amt, 0);
  const tOut = inP.filter(o => o.type === 'out').reduce((s, o) => s + o.amt, 0);
  animNum('rIn', document.getElementById('rIn'), tIn);
  animNum('rOut', document.getElementById('rOut'), tOut);
  const diff = tIn - tOut;
  const rd = document.getElementById('rDiff');
  animNum('rDiff', rd, diff, fmtS);
  rd.style.color = diff >= 0 ? '#34c759' : '#ff453a';

  const data = inP.filter(o => o.type === repType);
  const byCat = {};
  data.forEach(o => {
    const k = (o.cat || 'Прочее').split(' / ')[0];
    byCat[k] = (byCat[k] || 0) + o.amt;
  });
  const arr = Object.entries(byCat)
    .map(([label, val]) => ({label, val, color: catColor(label)}))
    .sort((a, b) => b.val - a.val);
  const total = arr.reduce((s, d) => s + d.val, 0);
  document.getElementById('donutBox').innerHTML = donutSVG(arr, total);
  document.getElementById('catList').innerHTML = total
    ? arr.map(d => `<div class="catline"><div>${catIconHtml(o.cat || (o.type === 'in' ? 'Доход' : 'Расход'))}${esc(d.label)}</div>
        <div><b>${fmt(d.val)}</b><span class="pct">${Math.round(d.val / total * 100)}%</span></div></div>`).join('')
    : '';
  balChart(balChartMonth());
}


/* Копилка */
function eligiblePigs(incomeAcc){
  return accs.filter(a => a.isPig && !a.isDebt && a.id !== incomeAcc);
}
let pendingIn = null, pigPctExpr = '', pigSel = null;
function openPig(inc){
  pendingIn = inc;
  pigPctExpr = localStorage.getItem('pigPct') || '';
  pigSel = new Set(eligiblePigs(inc.acc).map(a => a.id));
  pigRender();
  document.getElementById('bdPig').classList.add('show');
}
function closePig(){ closeSheet('bdPig'); pendingIn = null; }
function pkKey(k){
  if(k === ','){
    if(pigPctExpr.includes(',') || !pigPctExpr) return;
  }
  const v = parseFloat((pigPctExpr + k).replace(',', '.'));
  if(isNaN(v) || v > 100) return;
  pigPctExpr += k;
  pigRender();
}
function pkBack(){ pigPctExpr = pigPctExpr.slice(0, -1); pigRender(); }
function distShares(total, pigs){
  const goals = pigs.map(a => (a.goal > 0 ? a.goal : 0));
  let sum = goals.reduce((s, g) => s + g, 0);
  if(sum <= 0){ for(let i = 0; i < goals.length; i++) goals[i] = 1; sum = goals.length; }
  const raw = goals.map(g => total * g / sum);
  const shares = raw.map(v => Math.floor(v * 100) / 100);
  let rest = Math.round((total - shares.reduce((s, v) => s + v, 0)) * 100) / 100;
  const order = raw.map((v, i) => [v - shares[i], i]).sort((a, b) => b[0] - a[0]);
  for(const [, i] of order){
    if(rest <= 0) break;
    shares[i] = Math.round((shares[i] + 0.01) * 100) / 100;
    rest = Math.round((rest - 0.01) * 100) / 100;
  }
  return shares;
}
function pigShares(){
  const pct = parseFloat(pigPctExpr.replace(',', '.')) || 0;
  const amt = pendingIn ? Math.round(pendingIn.amt * pct) / 100 : 0;
  const pigs = pendingIn ? eligiblePigs(pendingIn.acc) : [];
  const base = distShares(amt, pigs);
  const kept = pigs.filter(a => pigSel && pigSel.has(a.id));
  const removed = base.reduce((s, v, i) => s + (pigSel && pigSel.has(pigs[i].id) ? 0 : v), 0);
  const extra = kept.length ? removed / kept.length : 0;
  const shares = pigs.map((a, i) =>
    pigSel && pigSel.has(a.id) ? Math.round((base[i] + extra) * 100) / 100 : 0);
  if(kept.length){
    const diff = Math.round((amt - shares.reduce((s, v) => s + v, 0)) * 100) / 100;
    const j = shares.reduce((bi, v, i) => v > shares[bi] ? i : bi, 0);
    shares[j] = Math.round((shares[j] + diff) * 100) / 100;
  }
  return {pigs, shares, amt};
}
function pigRender(){
  const pct = parseFloat(pigPctExpr.replace(',', '.')) || 0;
  const amt = pendingIn ? Math.round(pendingIn.amt * pct) / 100 : 0;
  document.getElementById('pigPctDisp').textContent = pigPctExpr ? pigPctExpr + '%' : '0%';
  animNum('pigAmt', document.getElementById('pigAmtDisp'), amt, fmt, 200);
  const {pigs, shares} = pigShares();
  const box = document.getElementById('pigBreak');
  if(!pigs.length){ box.innerHTML = '<div class="empty">Счетов копилки нет</div>'; return; }
  const nSel = pigs.filter(a => pigSel && pigSel.has(a.id)).length;
  const hint = nSel === 0 ? '<div class="hint">Отметьте хотя бы один счёт</div>'
    : nSel < pigs.length ? '<div class="hint">Доля снятых счётов распределяется между отмеченными</div>' : '';
  box.innerHTML = hint + pigs.map((a, i) => {
    const on = pigSel && pigSel.has(a.id);
    const v = shares[i];
    return `<div class="catline" style="cursor:pointer;${on ? '' : 'opacity:.45'}" onclick="pigTgl('${a.id}')">
      <div style="display:flex;align-items:center;gap:7px">
        <span style="width:20px;height:20px;border-radius:6px;border:1.5px solid ${on ? 'var(--green)' : 'var(--muted)'};background:${on ? 'rgba(52,199,89,.18)' : 'transparent'};display:inline-flex;align-items:center;justify-content:center;font-size:13px;color:var(--green);flex-shrink:0">${on ? '✓' : ''}</span>
        <span class="dot" style="background:${catColor(a.name)}"></span>${esc(a.name)}
      </div>
      <b data-anim="pigrow-${a.id}" data-val="${v}">${fmt(v)}</b>
    </div>`;
  }).join('');
  runNumAnims();
}
function pigTgl(id){
  if(!pigSel) return;
  if(pigSel.has(id)) pigSel.delete(id); else pigSel.add(id);
  pigRender();
}
function savePig(){
  if(!pendingIn) return;
  const {pigs, shares, amt} = pigShares();
  const nSel = pigs.filter(a => pigSel && pigSel.has(a.id)).length;
  if(amt > 0 && pigs.length && !nSel){
    alert('Отметьте хотя бы один счёт копилки');
    return;
  }
  if(amt > 0 && nSel){
    pigs.forEach((a, i) => {
      if(shares[i] > 0) ops.push({id: Date.now() + i, type: 'tr', amt: shares[i], acc: pendingIn.acc, accTo: a.id, date: pendingIn.date, note: 'В копилку'});
    });
    localStorage.setItem('pigPct', pigPctExpr);
    save();
  }
  closePig();
  render();
}
/* Долгое зажатие ⌫ */
function bindHoldDelete(id, fn){
  const btn = document.getElementById(id);
  if(!btn) return;
  let holdTimer = null, repTimer = null;
  const stop = () => { clearTimeout(holdTimer); clearInterval(repTimer); holdTimer = repTimer = null; };
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    fn();
    holdTimer = setTimeout(() => { repTimer = setInterval(fn, 60); }, 450);
  });
  ['pointerup','pointerleave','pointercancel'].forEach(ev => btn.addEventListener(ev, stop));
}
/* Импорт CSV из Qalta */
const QMAP = {};          // пусто: категории идут 1:1, как в Калте
const CSV_UTC_DATES = false; // false — пересчитывать даты в местное время устройства
const csvNorm = x => Math.round(x * 100) / 100;
let csvRows = null, csvSkip = [], csvPlans = [], csvNewCats = [], opIdSeq = Date.now();

/* Учитываемая операция: не черновик, не ждёт подтверждения, дата наступила.
   В текущей версии (без полей draft/todo) это просто «дата уже прошла». */
const cntOk = o => o.draft !== true && o.todo !== true && isPast(o.date);

function parseCsvAll(text){
  const rows = []; let row = [], cur = '', inQ = false;
  for(let i = 0; i < text.length; i++){
    const ch = text[i];
    if(inQ){
      if(ch === '"'){ if(text[i+1] === '"'){ cur += '"'; i++; } else inQ = false; }
      else cur += ch;
    } else if(ch === '"') inQ = true;
    else if(ch === ','){ row.push(cur); cur = ''; }
    else if(ch === '\n' || ch === '\r'){
      if(ch === '\r' && text[i+1] === '\n') i++;
      row.push(cur); cur = '';
      if(row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cur += ch;
  }
  if(cur !== '' || row.length){ row.push(cur); rows.push(row); }
  return rows;
}
function csvFinalCat(cat, sub){
  if(!cat) return '';
  let base = QMAP[cat] !== undefined ? QMAP[cat] : cat;
  if(sub) base = (base.includes(' / ') ? base.split(' / ')[0] : base) + ' / ' + sub;
  return base;
}
function ensureCat(key, name){
  if(!name || cats[key].includes(name)) return;
  if(name.includes(' / ')){
    const p = name.split(' / ')[0];
    if(!cats[key].includes(p)) cats[key].push(p);
  }
  cats[key].push(name);
}
function openCsvImport(){
  csvRows = null;
  document.getElementById('bdCsv').classList.add('show');
  document.getElementById('csvGo').style.display = 'none';
  document.getElementById('csvPreview').innerHTML = '<div class="hint">Выберите файл .csv — предпросмотр появится здесь</div>';
}
function closeCsvImport(){ closeSheet('bdCsv'); }
function csvFilePicked(input){
  const file = input.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{ prepareCsvImport(reader.result); }
    catch(e){ alert('Не удалось разобрать файл: ' + e.message); }
    input.value = '';
  };
  reader.readAsText(file);
}
function prepareCsvImport(text){
  const rows = parseCsvAll(text);
  if(rows.length < 2) throw new Error('файл пуст или без данных');
  const H = rows[0].map(h => h.trim());
  const col = n => H.indexOf(n);
  const iId = col('id'), iAcc = col('account name'), iAmt = col('amount'),
        iNote = col('note'), iDate = col('date'), iCat = col('category name'),
        iSub = col('subcategory name'), iTr = col('transfer account');
  if(iAcc < 0 || iAmt < 0 || iDate < 0) throw new Error('в файле нет ожидаемых колонок Qalta');
  const nameOf = id => { const a = accs.find(x => x.id === id); return a ? a.name.trim().toLowerCase() : ''; };
  const have = new Set(ops.map(o => o.qid).filter(Boolean));
  /* уже учтённые ручные операции — пропускаем совпадения, чтобы не задвоить.
     Суммы сравниваем с допуском 1 ₽: копейки переводов в копилку в выгрузке
     округлены до рублей, точное сравнение создавало бы дубли.
     Каждая операция «поглощает» только одну строку файла. */
  const counted = ops.filter(o => !o.qid && cntOk(o)).map(o => {
    const n = nameOf(o.acc);
    return {date: o.date, n, t: o.type,
            nTo: o.type === 'tr' ? nameOf(o.accTo) : '',
            amt: csvNorm(o.amt), used: false};
  });
  /* запланированные (будущая дата, позже — и черновики) — кандидат на проведение данными файла */
  const pend = ops.filter(o => !o.qid && !cntOk(o));
  csvRows = []; csvSkip = []; csvPlans = []; csvNewCats = [];
  for(let i = 1; i < rows.length; i++){
    const r = rows[i];
    const acc = (r[iAcc] || '').trim();
    const iso = (r[iDate] || '').trim();
    if(!acc || !iso) continue;
    const amt = parseFloat(r[iAmt]);
    if(isNaN(amt) || amt === 0) continue;
    const d = new Date(iso);
    if(isNaN(d)) continue;
    const qid = iId >= 0 ? (r[iId] || '').trim() : acc + '|' + iso + '|' + amt;
    if(have.has(qid)) continue;
    const ds = CSV_UTC_DATES ? iso.slice(0, 10) : ymd(d);
    const trAcc = iTr >= 0 ? (r[iTr] || '').trim() : '';
    const type = trAcc ? 'tr' : (amt < 0 ? 'out' : 'in');
    const hit = counted.find(c => !c.used && c.date === ds && c.t === type &&
      Math.abs(Math.abs(amt) - c.amt) <= 1.0001 &&
      (type === 'tr'
        ? (c.n === acc.toLowerCase() && c.nTo === trAcc.toLowerCase()) ||
          (c.n === trAcc.toLowerCase() && c.nTo === acc.toLowerCase())
        : c.n === acc.toLowerCase()));
    if(hit){
      hit.used = true;
      csvSkip.push(((iNote >= 0 && r[iNote]) || acc) + ' ' + fmt(Math.abs(amt)));
      continue;
    }
    const row = {
      qid, acc, amt, type,
      note: iNote >= 0 ? (r[iNote] || '').trim() : '',
      date: ds,
      cat: iCat >= 0 ? (r[iCat] || '').trim() : '',
      sub: iSub >= 0 ? (r[iSub] || '').trim() : '',
      trAcc, cat2: null
    };
    /* совпадение с планом: счёт, тип, сумма, дата ±2 дня */
    const nAcc = acc.toLowerCase(), nTr = trAcc.toLowerCase();
    let best = null, bestDiff = 99;
    for(const p of pend){
      if(p.type !== type) continue;
      if(Math.abs(Math.abs(amt) - p.amt) > 1.0001) continue;
      const pnA = nameOf(p.acc);
      let ok;
      if(type === 'tr'){
        const pnT = nameOf(p.accTo);
        ok = amt < 0 ? (pnA === nAcc && pnT === nTr) : (pnA === nTr && pnT === nAcc);
      } else ok = pnA === nAcc;
      if(!ok) continue;
      const diff = Math.abs((new Date(ds) - new Date(p.date)) / 86400000);
      if(diff <= 2 && diff < bestDiff){ best = p; bestDiff = diff; }
    }
    if(best){
      pend.splice(pend.indexOf(best), 1);
      csvPlans.push({draftId: best.id, qid, note: row.note, date: ds, acc: best.acc, amt: Math.abs(amt)});
      continue;
    }
    csvRows.push(row);
  }
  /* категории, которых нет в Полушке */
  const seen = new Set();
  for(const r of csvRows){
    if(r.type === 'tr') continue;
    const fin = csvFinalCat(r.cat, r.sub);
    if(!fin || seen.has(fin)) continue;
    seen.add(fin);
    if(!cats[r.amt < 0 ? 'out' : 'in'].includes(fin)) csvNewCats.push(fin);
  }
  if(!csvRows.length && !csvPlans.length){ csvRows = null; throw new Error('все строки уже импортированы — дублей нет'); }
  renderCsvPreview();
}
function renderCsvPreview(){
  const box = document.getElementById('csvPreview');
  if(!box || !csvRows) return;
  const n = csvRows.length;
  const trs = csvRows.filter(r => r.type === 'tr').length;
  const noCat = csvRows.filter(r => r.type !== 'tr' && !r.cat && !r.cat2).length;
  const accNames = [...new Set(csvRows.map(r => r.acc).concat(csvRows.filter(r => r.trAcc).map(r => r.trAcc)))];
  const newAccs = accNames.filter(x => !accs.some(a => a.name.trim().toLowerCase() === x.toLowerCase()));
  const dates = csvRows.map(r => r.date).sort();
  const go = document.getElementById('csvGo');
  go.style.display = 'block';
  go.textContent = 'Импортировать ' + n + ' операций' +
    (csvPlans.length ? ' · провести планов: ' + csvPlans.length : '') +
    (noCat ? ' · без категории: ' + noCat : '');
  let html = `<div class="hint" style="margin:4px 0 8px">
    ${n} новых операций, из них ${trs} переводов · период ${dates[0]} — ${dates[dates.length-1]}<br>
    Счета в файле: ${esc(accNames.join(', '))}
    ${newAccs.length ? '<br>Будут созданы новые счёта: <b>' + esc(newAccs.join(', ')) + '</b> (остаток 0)' : ''}
    ${csvNewCats.length ? '<br>Будут созданы категории: <b>' + esc(csvNewCats.join(', ')) + '</b>' : ''}
    ${csvPlans.length ? '<br>✓ Совпало с запланированными: ' + csvPlans.length + ' — планы будут проведены данными из файла, ничего не удаляется' : ''}
    ${csvSkip.length ? '<br>Пропущены как совпавшие с проведёнными вручную: ' + esc(csvSkip.slice(0, 3).join(', ')) + (csvSkip.length > 3 ? ' и ещё ' + (csvSkip.length - 3) : '') : ''}
    ${noCat ? '<br>⚠ Строк без категории: ' + noCat + ' — жёлтые, клик по строке задаёт категорию (по умолчанию «Другое»)' : ''}
  </div>`;
  html += csvRows.slice(0, 80).map((r, i) => {
    const unc = r.type !== 'tr' && !r.cat && !r.cat2;
    const catDisp = r.type === 'tr' ? '↔ ' + r.trAcc : (r.cat2 || csvFinalCat(r.cat, r.sub) || '—');
    const mapped = r.cat && QMAP[r.cat] !== undefined ? ' · ' + esc(r.cat) + ' →' : '';
    return `<div class="catrow"${unc ? ' style="background:var(--plan-bg);cursor:pointer" onclick="setCsvCat(' + i + ')"' : ''}>
      <div style="min-width:0">
        <div style="font-size:13px">${esc(r.acc)}${r.type === 'tr' ? ' → ' + esc(r.trAcc) : ''}</div>
        <div style="font-size:11px;color:var(--muted)">${r.date}${r.note ? ' · ' + esc(r.note) : ''}${mapped}</div>
      </div>
      <div style="text-align:right">
        <b style="font-size:13px">${r.amt > 0 ? '+' : '−'}${fmt(Math.abs(r.amt))}</b>
        <div style="font-size:11px;color:var(--muted)">${esc(catDisp)}</div>
      </div>
    </div>`;
  }).join('');
  if(n > 80) html += '<div class="hint">…показаны первые 80 строк, импортируются все ' + n + '</div>';
  box.innerHTML = html;
}
function setCsvCat(i){
  const r = csvRows[i];
  if(!r) return;
  const v = prompt('Категория для «' + (r.note || 'без названия') + '»\nПодкатегория — через « / », например: Здоровье / Гигиена', r.cat2 || 'Другое');
  if(v === null) return;
  r.cat2 = v.trim() || 'Другое';
  renderCsvPreview();
}
function doCsvImport(){
  if(!csvRows) return;
  const byName = {};
  accs.forEach(a => byName[a.name.trim().toLowerCase()] = a.id);
  let created = 0;
  const ensureAcc = name => {
    const k = name.trim().toLowerCase();
    if(!byName[k]){
      const a = {id: 'a' + (Date.now() + created++), name: name.trim(), start: 0};
      accs.push(a);
      byName[k] = a.id;
    }
    return byName[k];
  };
  let added = 0;
  csvRows.forEach(r => {
    const acc = ensureAcc(r.acc);
    if(r.type === 'tr'){
      const to = ensureAcc(r.trAcc);
      ops.push(r.amt < 0
        ? {id: opIdSeq++, qid: r.qid, type: 'tr', amt: Math.abs(r.amt), acc, accTo: to, date: r.date, note: r.note || ''}
        : {id: opIdSeq++, qid: r.qid, type: 'tr', amt: r.amt, acc: to, accTo: acc, date: r.date, note: r.note || ''});
    } else {
      const key = r.amt < 0 ? 'out' : 'in';
      const cat = r.cat2 || csvFinalCat(r.cat, r.sub) || 'Другое';
      ensureCat(key, cat);
      ops.push({id: opIdSeq++, qid: r.qid, type: key, amt: Math.abs(r.amt), acc, cat, date: r.date, note: r.note || ''});
    }
    added++;
  });
  /* проведение запланированных данными из файла */
  let posted = 0;
  csvPlans.forEach(m => {
    const p = ops.find(o => o.id === m.draftId);
    if(!p) return;
    p.draft = false; p.todo = false;
    p.date = m.date;
    if(m.note) p.note = m.note;
    p.qid = m.qid;
    posted++;
  });
  const skipped = csvSkip.length;
  save();
  closeCsvImport();
  csvRows = null; csvPlans = []; csvSkip = []; csvNewCats = [];
  render();
  alert('Импортировано: ' + added + ' операций' +
    (posted ? ', запланированных проведено: ' + posted : '') +
    (skipped ? ', пропущено дублей: ' + skipped : ''));
}
/* ================= Счётчики ================= */
let editMetId = null, editMetRId = null;
function metFmt(x){
  return Math.abs(x) >= 1000 ? x.toLocaleString('ru-RU') : String(Math.round(x * 100) / 100).replace('.', ',');
}
function metStats(m){
  const log = (m.log || []).slice().sort((a, b) => a.d.localeCompare(b.d));
  const last = log.length ? log[log.length - 1] : null;
  const prev = log.length > 1 ? log[log.length - 2] : null;
  let cons = null, cost = 0;
  if(last && prev && last.v >= prev.v){
    cons = last.v - prev.v;
    const tar = (last.tr != null && last.tr !== '') ? last.tr : (parseFloat(m.tariff) || 0);
    cost = cons * tar;
  }
  return {last: last ? last.v : null, lastD: last ? last.d : null, cons, cost};
}
function metLogHtml(m){
  const log = (m.log || []).slice().sort((a, b) => b.d.localeCompare(a.d));
  if(!log.length) return '<div class="hint">Показаний пока нет</div>';
  const curTar = parseFloat(m.tariff) || 0;
  return log.map((r, i) => {
    const prev = i < log.length - 1 ? log[i + 1] : null;
    let sub = '';
    if(prev && r.v >= prev.v){
      const c = r.v - prev.v;
      const tar = (r.tr != null && r.tr !== '') ? r.tr : curTar;
      sub = ' + ' + metFmt(c) + ' ' + m.unit + (tar ? ' ≈ ' + fmt(c * tar) : '');
      if(tar && tar !== curTar) sub += ' · по ' + String(tar).replace('.', ',') + ' ₽';
    }
    return `<div class="catrow" onclick="openMetR(${r.id})">
      <div>${dayLabel(r.d)}${r.t != null && r.t !== '' ? ' · ' + String(r.t).replace('.', ',') + '°' : ''}${r.p != null && r.p !== '' ? ' · ' + String(r.p).replace('.', ',') + ' мм' : ''}</div>
      <div style="text-align:right"><b>${metFmt(r.v)}</b>${sub ? '<div class="cat" style="margin:0">' + esc(sub) + '</div>' : ''}</div>
    </div>`;
  }).join('');
}
function renderMeters(){
  const box = document.getElementById('metBox');
  if(!box) return;
  if(!meters.length){
    box.innerHTML = `<div class="card"><h3>Счётчики</h3>
      <div class="hint" style="margin:0">Газ, вода, электричество — снимайте показания, Полушка считает расход и деньги за период</div>
      <button class="btn" style="margin:10px 0 0" onclick="openMet()">＋ Счётчик</button></div>`;
    return;
  }
  box.innerHTML = `<div class="card"><h3>Счётчики</h3>` +
    meters.map(m => {
      const st = metStats(m);
      return `<div class="row" onclick="openMet('${m.id}')">
        <div class="row-main">
          <div class="row-top"><div>${esc(m.name)}</div></div>
          <div class="cat">${st.last !== null ? metFmt(st.last) + ' ' + esc(m.unit) + ' на ' + dayLabel(st.lastD) : 'показаний нет'}</div>
        </div>
        <div class="amt">${st.cost > 0 ? '~' + fmt(st.cost) : '—'}</div>
      </div>`;
    }).join('') +
    `<button class="btn" style="margin:10px 0 0" onclick="openMet()">＋ Счётчик</button></div>`;
}
function openMet(id){
  editMetId = (id === undefined) ? null : id;
  const m = editMetId !== null ? meters.find(x => x.id === editMetId) : null;
  document.getElementById('mTitle').textContent = m ? 'Счётчик: ' + m.name : 'Новый счётчик';
  document.getElementById('mName').value = m ? m.name : '';
  if(m) document.getElementById('mUnit').value = m.unit;
  document.getElementById('mTariff').value = m && m.tariff ? String(m.tariff).replace('.', ',') : '';
  document.getElementById('mDel').style.display = m ? 'block' : 'none';
  document.getElementById('mLogBox').innerHTML = m ? metLogHtml(m) : '';
  renderMetWx();
  document.getElementById('bdMet').classList.add('show');
}
function closeMet(){ closeSheet('bdMet'); editMetId = null; }
function saveMet(){
  const name = document.getElementById('mName').value.trim();
  if(!name){ alert('Введите название'); return; }
  const unit = document.getElementById('mUnit').value;
  const tariff = parseFloat(document.getElementById('mTariff').value.replace(',', '.')) || 0;
  if(editMetId !== null){
    const m = meters.find(x => x.id === editMetId);
    m.name = name; m.unit = unit; m.tariff = tariff;
  } else {
    meters.push({id: 'm' + Date.now(), name, unit, tariff, log: []});
  }
  save(); closeMet(); render();
}
function delMet(){
  const m = meters.find(x => x.id === editMetId);
  if(!m) return;
  if(!confirm('Удалить счётчик «' + m.name + '» и все его показания?')) return;
  meters = meters.filter(x => x.id !== editMetId);
  save(); closeMet(); render();
}
function openMetR(id){
  editMetRId = (id === undefined) ? null : id;
  /* новый счётчик ещё не сохранён — сохраняем его до показания */
  if(editMetId === null){
    const name = document.getElementById('mName').value.trim();
    if(!name){ alert('Сначала введите название счётчика'); return; }
    const unit = document.getElementById('mUnit').value;
    const tariff = parseFloat(document.getElementById('mTariff').value.replace(',', '.')) || 0;
    const nm = {id: 'm' + Date.now(), name, unit, tariff, log: []};
    meters.push(nm);
    editMetId = nm.id;
    save();
  }
  const m = meters.find(x => x.id === editMetId);
  if(!m) return;
  const r = editMetRId !== null ? (m.log || []).find(x => x.id === editMetRId) : null;
  document.getElementById('mTitle').textContent = 'Счётчик: ' + m.name;
  document.getElementById('mrTitle').textContent = 'Показание: ' + m.name;
  document.getElementById('mrValLabel').textContent = 'Показание, ' + m.unit;
  document.getElementById('mrDate').value = r ? r.d : TODAY();
  document.getElementById('mrVal').value = r ? String(r.v).replace('.', ',') : '';
  document.getElementById('mrTemp').value = r && r.t != null ? String(r.t).replace('.', ',') : '';
  document.getElementById('mrPress').value = r && r.p != null ? String(r.p).replace('.', ',') : '';
  document.getElementById('mrTariff').value = r
    ? (r.tr != null && r.tr !== '' ? String(r.tr).replace('.', ',') : (m.tariff ? String(m.tariff).replace('.', ',') : ''))
    : (m.tariff ? String(m.tariff).replace('.', ',') : '');
  const last = metStats(m).last;
  document.getElementById('mrHint').textContent = (!r && last !== null) ? 'Предыдущее: ' + metFmt(last) + ' ' + m.unit : '';
  document.getElementById('mrDel').style.display = r ? 'block' : 'none';
  document.getElementById('bdMetR').classList.add('show');
  if(!r){
    const fill = w => {
      if(!w || editMetRId !== null) return;
      const tI = document.getElementById('mrTemp'), pI = document.getElementById('mrPress');
      if(tI && tI.value === '') tI.value = String(w.t).replace('.', ',');
      if(pI && pI.value === '') pI.value = String(w.p).replace('.', ',');
      const h = document.getElementById('mrHint');
      if(h && !h.textContent) h.textContent = 'Погода подтянута из Open-Meteo';
    };
    if(wxCoords()) fetchWeather(fill);
    else wxEnsureCoords(() => { if(wxCoords()) fetchWeather(fill); });
  }
}
function closeMetR(){ closeSheet('bdMetR'); editMetRId = null; }
function saveMetR(){
  const m = meters.find(x => x.id === editMetId);
  if(!m) return;
  const val = parseFloat(document.getElementById('mrVal').value.replace(',', '.'));
  if(isNaN(val)){ alert('Введите показание'); return; }
  const date = document.getElementById('mrDate').value || TODAY();
  const tV = document.getElementById('mrTemp').value.replace(',', '.');
  const pV = document.getElementById('mrPress').value.replace(',', '.');
  const t = tV === '' ? null : parseFloat(tV);
  const p = pV === '' ? null : parseFloat(pV);
  const trV = document.getElementById('mrTariff').value.replace(',', '.');
  const tr = trV === '' ? (parseFloat(m.tariff) || 0) : parseFloat(trV);
  if(editMetRId !== null){
    const r = (m.log || []).find(x => x.id === editMetRId);
    r.d = date; r.v = val; r.t = t; r.p = p; r.tr = tr;
  } else {
    if(!m.log) m.log = [];
    const asc = m.log.slice().sort((a, b) => a.d.localeCompare(b.d));
    const lastR = asc.length ? asc[asc.length - 1] : null;
    if(m.log.some(x => x.d === date) && !confirm('На эту дату уже есть показание. Добавить второе?')) return;
    if(lastR && date >= lastR.d && val < lastR.v &&
       !confirm('Показание меньше предыдущего (' + metFmt(lastR.v) + '). Точно так?')) return;
    m.log.push({id: Date.now(), d: date, v: val, t, p, tr});
  }
  save(); closeMetR(); render(); openMet(editMetId);
}
function delMetR(){
  const m = meters.find(x => x.id === editMetId);
  if(!m) return;
  if(!confirm('Удалить это показание?')) return;
  m.log = (m.log || []).filter(x => x.id !== editMetRId);
  save(); closeMetR(); render(); openMet(editMetId);
}
/* ===== Расход и погода (архив Open-Meteo) ===== */
function wxAddDays(iso, n){
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function wxShort(d){ return d.slice(8, 10) + '.' + d.slice(5, 7); }
function wxArchGet(lat, lon, start, end){
  try{
    const a = JSON.parse(localStorage.getItem('wxArch') || 'null');
    if(a && a.lat === lat && a.lon === lon && a.start === start && a.end === end &&
       Date.now() - a.ts < 86400000) return a.data;
  }catch(e){}
  return null;
}
function wxArchPut(lat, lon, start, end, data){
  localStorage.setItem('wxArch', JSON.stringify({lat, lon, start, end, data, ts: Date.now()}));
}
function wxFetchArchive(start, end, cb){
  const c = wxCoords();
  if(!c){ cb(null); return; }
  const cached = wxArchGet(c.lat.toFixed(4), c.lon.toFixed(4), start, end);
  if(cached){ cb(cached); return; }
  fetch('https://archive-api.open-meteo.com/v1/archive?latitude=' + c.lat + '&longitude=' + c.lon +
        '&start_date=' + start + '&end_date=' + end + '&daily=temperature_2m_mean&timezone=auto')
    .then(r => r.json())
    .then(j => {
      if(!j || !j.daily || !j.daily.time){ cb(null); return; }
      const map = {};
      j.daily.time.forEach((d, i) => {
        const v = j.daily.temperature_2m_mean[i];
        if(v != null) map[d] = v;
      });
      wxArchPut(c.lat.toFixed(4), c.lon.toFixed(4), start, end, map);
      cb(map);
    })
    .catch(() => cb(null));
}
function wxAnalyze(m, map){
  const log = (m.log || []).slice().sort((a, b) => a.d.localeCompare(b.d));
  const rows = [];
  for(let i = 1; i < log.length; i++){
    if(log[i].v < log[i - 1].v) continue;
    const d0 = log[i - 1].d, d1 = log[i].d;
    const days = Math.round((new Date(d1 + 'T12:00:00') - new Date(d0 + 'T12:00:00')) / 86400000);
    if(days < 1) continue;
    let ts = 0, tn = 0;
    for(let dd = wxAddDays(d0, 1); ; dd = wxAddDays(dd, 1)){
      if(map[dd] != null){ ts += map[dd]; tn++; }
      if(dd >= d1) break;
    }
    if(tn < days / 2) continue;
    rows.push({d0, d1, days, t: ts / tn, perDay: (log[i].v - log[i - 1].v) / days});
  }
  return rows;
}
function wxRegress(rows){
  if(rows.length < 2) return null;
  const n = rows.length;
  const mx = rows.reduce((s, r) => s + r.t, 0) / n;
  const my = rows.reduce((s, r) => s + r.perDay, 0) / n;
  let sxy = 0, sxx = 0;
  rows.forEach(r => { sxy += (r.t - mx) * (r.perDay - my); sxx += (r.t - mx) * (r.t - mx); });
  if(sxx < 0.0001) return null;
  return {a: my - (sxy / sxx) * mx, b: sxy / sxx};
}
/* Секция «Расход и погода» — спрятана под кнопку */
let wxOpen = false;
function wxHead(){
  return '<div class="planhead' + (wxOpen ? ' open' : '') + '" onclick="toggleWx()">' +
    '<div>📊 Расход и погода</div><div class="psum">' + (wxOpen ? '▲' : '▼') + '</div></div>';
}
function renderMetWx(){
  const box = document.getElementById('mWxBox');
  if(!box) return;
  const m = meters.find(x => x.id === editMetId);
  if(!m) return;
  const log = (m.log || []).slice().sort((a, b) => a.d.localeCompare(b.d));
  if(log.length < 2){ box.innerHTML = ''; return; }
  box.innerHTML = wxHead() + '<div id="wxBody"' + (wxOpen ? '' : ' style="display:none"') + '></div>';
  if(wxOpen) wxRenderBody();
}
function toggleWx(){
  wxOpen = !wxOpen;
  const box = document.getElementById('mWxBox');
  const b = document.getElementById('wxBody');
  if(b) b.style.display = wxOpen ? '' : 'none';
  if(box){
    const h = box.querySelector('.planhead');
    if(h) h.classList.toggle('open', wxOpen);
  }
  if(wxOpen) wxRenderBody();
}
function wxRenderBody(){
  const b = document.getElementById('wxBody');
  if(!b) return;
  const m = meters.find(x => x.id === editMetId);
  if(!m) return;
  const log = (m.log || []).slice().sort((a, b) => a.d.localeCompare(b.d));
  if(log.length < 2) return;
  const start = wxAddDays(log[0].d, 1);
  let end = log[log.length - 1].d;
  const lim = wxAddDays(TODAY(), -6);
  if(end > lim) end = lim;
  if(end < start){ b.innerHTML = ''; return; }
  b.innerHTML = '<div class="hint">Считаю расход по погоде…</div>';
  wxFetchArchive(start, end, map => {
    if(!map || !Object.keys(map).length){
      b.innerHTML = '<div class="hint">Архив погоды недоступен — проверьте интернет</div>';
      return;
    }
    const rows = wxAnalyze(m, map);
    if(!rows.length){
      b.innerHTML = '<div class="hint">По погоде пока нечего показать</div>';
      return;
    }
    let html = '';
    rows.forEach(r => {
      html += `<div class="catline"><span>${wxShort(r.d0)}–${wxShort(r.d1)}</span><b>${metFmt(r.perDay)} ${esc(m.unit)}/сут · ${String(Math.round(r.t * 10) / 10).replace('.', ',')}°</b></div>`;
    });
    const rg = wxRegress(rows);
    if(rg){
      const per0 = String(Math.round(rg.a * 10) / 10).replace('.', ',');
      const perDeg = String(Math.round(Math.abs(rg.b) * 100) / 100).replace('.', ',');
      const dir = rg.b < 0
        ? 'каждый градус холода добавляет ~' + perDeg
        : 'каждый градус тепла экономит ~' + perDeg;
      html += `<div class="hint" style="margin-top:6px">При 0°C — около ${per0} ${esc(m.unit)} в сутки; ${dir} ${esc(m.unit)} в сутки</div>`;
    }
    b.innerHTML = html;
  });
}

/* ===== Свайп-удаление операций ===== */
const swState = {el:null, x0:0, y0:0, dx:0, locked:false, done:false, until:0};
document.addEventListener('touchstart', e => {
  const t = e.target.closest('[onclick^="openForm("]');
  swState.el = t; swState.locked = false; swState.done = false;
  if(t){ swState.x0 = e.touches[0].clientX; swState.y0 = e.touches[0].clientY; swState.dx = 0; }
}, {passive:true});
document.addEventListener('touchmove', e => {
  if(!swState.el) return;
  const dx = e.touches[0].clientX - swState.x0;
  const dy = e.touches[0].clientY - swState.y0;
  if(!swState.locked){
    if(Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.5) swState.locked = true;
    else if(Math.abs(dy) > 10){ swState.el = null; return; }
    else return;
  }
  if(e.cancelable) e.preventDefault();
  swState.dx = Math.max(-150, Math.min(0, dx));
  const el = swState.el;
  el.style.transition = 'none';
  el.style.transform = 'translateX(' + swState.dx + 'px)';
  const k = Math.min(1, -swState.dx / 90);
  el.style.background = 'rgba(235,64,52,' + (k * 0.15).toFixed(3) + ')';
}, {passive:false});
document.addEventListener('touchend', () => {
  const el = swState.el;
  swState.el = null;
  if(!el || !swState.locked) return;
  swState.done = true;
  swState.until = Date.now() + 400;
  const id = (el.getAttribute('onclick').match(/openForm\((\d+)\)/) || [])[1];
  if(swState.dx < -90 && id){
    el.style.transition = 'transform .18s ease, opacity .18s ease';
    el.style.transform = 'translateX(-110%)';
    el.style.opacity = '0';
    setTimeout(() => {
      editId = +id;
      delOp();
      editId = null;
    }, 160);
  } else {
    el.style.transition = 'transform .2s ease, background .2s ease';
    el.style.transform = '';
    el.style.background = '';
  }
});
document.addEventListener('click', e => {
  if(swState.done && Date.now() < swState.until){ e.stopPropagation(); e.preventDefault(); }
}, true);

/* ================= Барометр (Open-Meteo) ================= */
const HPA2MM = 0.750062;
function wxCoords(){
  const lat = parseFloat(localStorage.getItem('wxLat'));
  const lon = parseFloat(localStorage.getItem('wxLon'));
  return (isNaN(lat) || isNaN(lon)) ? null : {lat, lon};
}
function hpaToMm(h){ return Math.round(h * HPA2MM * 10) / 10; }
function wxLast(){
  try{ return JSON.parse(localStorage.getItem('wxLast') || 'null'); }catch(e){ return null; }
}
function fetchWeather(cb){
  const c = wxCoords();
  if(!c){ cb(null); return; }
  fetch('https://api.open-meteo.com/v1/forecast?latitude=' + c.lat + '&longitude=' + c.lon +
        '&current=temperature_2m,pressure_msl&timezone=auto')
    .then(r => r.json())
    .then(j => {
      if(!j || !j.current){ cb(null); return; }
      const w = {t: Math.round(j.current.temperature_2m * 10) / 10,
                 p: hpaToMm(j.current.pressure_msl), ts: Date.now()};
      localStorage.setItem('wxLast', JSON.stringify(w));
      cb(w);
    })
    .catch(() => cb(null));
}
function wxEnsureCoords(cb){
  if(wxCoords()){ cb(); return; }
  if(!navigator.geolocation){ askWxCoords(cb); return; }
  navigator.geolocation.getCurrentPosition(
    pos => {
      localStorage.setItem('wxLat', pos.coords.latitude.toFixed(4));
      localStorage.setItem('wxLon', pos.coords.longitude.toFixed(4));
      cb();
    },
    () => askWxCoords(cb),
    {timeout: 8000}
  );
}
function askWxCoords(cb){
  const c = wxCoords();
  const v = prompt('Не удалось определить координаты.\nВведите вручную: широта, долгота (через запятую, с точками).\nНапример: 53.35, 83.70', c ? c.lat + ', ' + c.lon : '');
  if(v === null){ if(cb) cb(); return; }
  const parts = v.split(',');
  const lat = parseFloat(parts[0]), lon = parseFloat(parts[1]);
  if(isNaN(lat) || isNaN(lon)){ alert('Не понял координаты — проверьте формат'); if(cb) cb(); return; }
  localStorage.setItem('wxLat', String(lat));
  localStorage.setItem('wxLon', String(lon));
  if(cb) cb();
}
function renderWx(){
  const box = document.getElementById('wxBox');
  if(!box) return;
  const w = wxLast();
  let inner;
  if(w){
    const mins = Math.round((Date.now() - w.ts) / 60000);
    const age = mins < 60 ? mins + ' мин назад' : Math.round(mins / 60) + ' ч назад';
    inner = `<div class="catline"><span>Температура</span><b>${String(w.t).replace('.', ',')}°C</b></div>
      <div class="catline"><span>Давление</span><b>${String(w.p).replace('.', ',')} мм рт. ст.</b></div>
      <div class="hint">Open-Meteo · ${age}</div>`;
  } else {
    inner = `<div class="hint" style="margin:0">Погода ещё не запрашивалась</div>`;
  }
  box.innerHTML = `<div class="card"><h3>Барометр</h3>${inner}
    <button class="btn" style="margin:10px 0 0" onclick="wxRefresh()">↻ Обновить</button></div>`;
}
function wxRefresh(){
  wxEnsureCoords(() => fetchWeather(w => {
    if(!w) alert('Не удалось получить погоду — проверьте интернет');
    renderWx();
  }));
}
/* Резервная копия */
function makeBackup() {
  const data = {
    app: 'budget', ver: 2, date: ymd(new Date()),
    ops, accs,
    cats: JSON.parse(localStorage.getItem('cats') || 'null') || CATS_DEF,
    catColors,
    fuelLog, carRem, servLog, meters
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'budget-backup-' + ymd(new Date()) + '.json';
  a.click();
}
 /* Полное стирание данных Полушки */
function wipeAll(){
  if(!confirm('Стереть ВСЕ данные?\nСчета, операции, категории, копилки и планы будут удалены безвозвратно.')) return;
  if(!confirm('Резервная копия скачана?\nЕсли нет — нажмите «Отмена», скачайте и возвращайтесь.')) return;
  localStorage.clear();            // чистим хранилище подчистую
  accs = []; ops = [];
  cats = {in: [], out: []};
  save();                             // сохраняем пустое состояние, чтобы при загрузке не поднялись демо-данные
  location.reload();
}
function restoreBackup(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
const isFull = data.app === 'budget' && Array.isArray(data.ops) && Array.isArray(data.accs);
/* снимок — это объект, где значениями лежат строки (содержимое localStorage),
   и среди ключей есть хотя бы один из наших: ops, accs, cats, meters и т.п. */
const KNOWN_KEYS = ['ops','accs','cats','catColors','fuelLog','carRem','servLog','meters','wxLast','bkCfg'];
const isSnap = !isFull && data && typeof data === 'object' && !Array.isArray(data) &&
  KNOWN_KEYS.some(k => k in data) &&
  Object.values(data).every(v => typeof v === 'string');
      if (!isFull && !isSnap) throw new Error('bad');
      if (!confirm('Заменить все текущие данные ' + (isFull ? 'копией от ' + data.date : 'автоматической копией') + '?\nТекущие записи будут удалены.')) return;
      if (isFull) {
        ops = data.ops;
        accs = data.accs;
        if (data.cats) cats = data.cats;
        if (data.catColors && typeof data.catColors === 'object') catColors = data.catColors;
        if (data.fuelLog) fuelLog = data.fuelLog;
        if (data.carRem) carRem = data.carRem;
        if (data.meters) meters = data.meters;
        save();
        render();
        alert('Готово: данные восстановлены из копии.');
      } else {
        const toRemove = [];
        for (let j = 0; j < localStorage.length; j++) {
          const k = localStorage.key(j);
          if (!BK_SKIP.includes(k)) toRemove.push(k);
        }
        toRemove.forEach(k => localStorage.removeItem(k));
        Object.keys(data).forEach(k => localStorage.setItem(k, data[k]));
        location.reload();
      }
    } catch (e) {
      alert('Не удалось прочитать файл — это не копия этого приложения.');
    }
    input.value = '';
  };
  reader.readAsText(file);
}

 /* Автоматическая резервная копия: снимок всего хранилища */
const BK_SKIP = ['bkLog', 'bkCfg', 'bkLast'];
const BK_DAYS = {off:0, day:1, week:7, month:30};
let bkCfg = {period:'off'};
try{ bkCfg = Object.assign({period:'off'}, JSON.parse(localStorage.getItem('bkCfg') || '{}')); }catch(e){}

function setBkPeriod(p){
  bkCfg.period = p;
  localStorage.setItem('bkCfg', JSON.stringify(bkCfg));
  renderBkSeg();
}
function renderBkSeg(){
  ['off','day','week','month'].forEach(p => {
    const b = document.getElementById('bk-' + p);
    if(b) b.classList.toggle('on', bkCfg.period === p);
  });
}
function renderSnapList(){
  const box = document.getElementById('bkList');
  if(!box) return;
  let log = [];
  try{ log = JSON.parse(localStorage.getItem('bkLog') || '[]'); }catch(e){}
  box.innerHTML = log.length ? log.map((b, i) => {
    const d = new Date(b.ts);
    return `<div class="catrow">
      <div>${d.toLocaleDateString('ru-RU', {day:'numeric', month:'short', year:'2-digit'})}, ${d.toLocaleTimeString('ru-RU', {hour:'2-digit', minute:'2-digit'})}</div>
      <div style="white-space:nowrap">
        <button style="font-size:15px;padding:3px 8px" onclick="restoreSnapshot(${i})">↩︎</button>
        <button style="font-size:15px;padding:3px 8px" onclick="downloadSnapshot(${i})">⤓</button>
        <button class="x" style="font-size:15px;padding:3px 8px" onclick="delSnapshot(${i})">✕</button>
      </div>
    </div>`;
  }).join('') : '<div class="hint">Копий пока нет — сделайте вручную или включите автокопию</div>';
}
function snapshotStore(){
  const o = {};
  for(let i = 0; i < localStorage.length; i++){
    const k = localStorage.key(i);
    if(BK_SKIP.includes(k)) continue;
    o[k] = localStorage.getItem(k);
  }
  return o;
}
function makeSnapshot(){
  let log = [];
  try{ log = JSON.parse(localStorage.getItem('bkLog') || '[]'); }catch(e){}
  log.unshift({ts: Date.now(), data: snapshotStore()});
  log = log.slice(0, 5);
  try{
    localStorage.setItem('bkLog', JSON.stringify(log));
    localStorage.setItem('bkLast', String(Date.now()));
    return true;
  }catch(e){
    alert('Не хватило места в хранилище, копия не сохранилась. Скачайте последние копии файлом (⤓) и удалите старые.');
    return false;
  }
}
function autoBackup(){
  const days = BK_DAYS[bkCfg.period] || 0;
  if(!days) return;
  const last = Number(localStorage.getItem('bkLast') || 0);
  if(last && Date.now() - last < days * 86400000) return;
  makeSnapshot();
}
function restoreSnapshot(i){
  let log = [];
  try{ log = JSON.parse(localStorage.getItem('bkLog') || '[]'); }catch(e){}
  const b = log[i];
  if(!b) return;
  if(!confirm('Восстановить данные на момент копии? Всё, что случилось после неё, будет заменено.')) return;
  const toRemove = [];
  for(let j = 0; j < localStorage.length; j++){
    const k = localStorage.key(j);
    if(!BK_SKIP.includes(k)) toRemove.push(k);
  }
  toRemove.forEach(k => localStorage.removeItem(k));
  Object.keys(b.data).forEach(k => localStorage.setItem(k, b.data[k]));
  location.reload();
}
function delSnapshot(i){
  if(!confirm('Удалить эту копию?')) return;
  let log = [];
  try{ log = JSON.parse(localStorage.getItem('bkLog') || '[]'); }catch(e){}
  log.splice(i, 1);
  localStorage.setItem('bkLog', JSON.stringify(log));
  renderSnapList();
}
function downloadSnapshot(i){
  let log = [];
  try{ log = JSON.parse(localStorage.getItem('bkLog') || '[]'); }catch(e){}
  const b = log[i];
  if(!b) return;
  const d = new Date(b.ts);
  const pad = n => String(n).padStart(2, '0');
  const name = `polushka-auto-${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify(b.data)], {type:'application/json'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

document.addEventListener('touchstart', () => {}, {passive: true});
bindHoldDelete('kpBackBtn', kpBack);
bindHoldDelete('pigBackBtn', pkBack);
/* Контейнер прокрутки: шапка и страницы внутрь, навигация остаётся внизу */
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
render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
// Плавающая подсказка: элемент должен иметь атрибут data-tip="текст"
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
