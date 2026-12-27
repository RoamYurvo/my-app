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
function wipeAll(){
  if(!confirm('Стереть ВСЕ данные?\nСчета, операции, категории, копилки и планы будут удалены безвозвратно.')) return;
  if(!confirm('Резервная копия скачана?\nЕсли нет — нажмите «Отмена», скачайте и возвращайтесь.')) return;
  localStorage.clear();
  accs = []; ops = [];
  cats = {in: [], out: []};
  save();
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
