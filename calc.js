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
function accBalWithOp(accId, opType, amt, accTo){
  const a = accs.find(x => x.id === accId);
  if(!a) return null;
  const dateEl = document.getElementById('fDate');
  const opDate = (dateEl && dateEl.value) || TODAY();
  const curId = editId !== null ? editId : Infinity;
  let s = a.start;
  ops.forEach(o => {
    if(o.date > opDate) return;
    if(o.date === opDate && o.id > curId) return;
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
function endOfMonth(){
  const t = new Date();
  return ymd(new Date(t.getFullYear(), t.getMonth() + 1, 0));
}
function availableNow(){
  return accs.filter(a => !a.isDebt && !a.isPig).reduce((s, a) => s + accBal(a), 0);
}
function getPaydays(){
  const v = localStorage.getItem('payday');
  if(v){
    const pds = v.split(',').map(x => parseInt(x, 10)).filter(n => n >= 1 && n <= 31);
    return pds.length ? [...new Set(pds)].sort((a, b) => a - b) : null;
  }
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
