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
      `<div class="caritem" onclick="openFuel(${f.id})">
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
          `<div class="caritem" onclick="openServ(${s.id})">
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
function migrateFuelLinks(){
  let fixed = 0;
  fuelLog.forEach(f => {
    if(f.opId) return;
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

/* Категории */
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
  ceIcon = catIcons[old] || null;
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
  renderIconPalette();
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
    if(i === data.length - 1) len = C - off;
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
    ? arr.map(d => `<div class="catline"><div>${catIconHtml(d.label)}${esc(d.label)}</div>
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
