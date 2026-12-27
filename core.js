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
const plural = (n, forms) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return a > 10 && a < 20 ? forms[2] : (b === 1 ? forms[0] : (b >= 2 && b <= 4 ? forms[1] : forms[2]));
};
let theme = localStorage.getItem('theme') || 'modern';
function applyTheme(){
  document.body.classList.toggle('theme-ios6', theme === 'ios6');
  const m = document.getElementById('theme-modern');
  const i = document.getElementById('theme-ios6');
  if(m) m.classList.toggle('on', theme === 'modern');
  if(i) i.classList.toggle('on', theme === 'ios6');
}
function setTheme(t){
  theme = t;
  localStorage.setItem('theme', t);
  applyTheme();
}
