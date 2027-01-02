let curTab = 'ops';
let accFilter = localStorage.getItem('accFilter') || '';
function setAccFilter(id){
  accFilter = id;
  localStorage.setItem('accFilter', id);
  render();
}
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
let fcPick = null;
function setFcDate(v){ fcPick = v; renderForecast(); }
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
      <div>${catIconHtml(r.k)}${esc(r.k)}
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
    if(o.type === 'tr') return;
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
  if(pts.length > 180){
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
  const filtered = accFilter
    ? ops.filter(o => o.acc === accFilter || o.accTo === accFilter)
    : ops;
  const mOps = filtered.filter(o => isPast(o.date) && o.date.startsWith(m) && (o.type === 'in' || o.type === 'out'));
  const inSum  = mOps.filter(o => o.type === 'in').reduce((s, o) => s + o.amt, 0);
  const outSum = mOps.filter(o => o.type === 'out').reduce((s, o) => s + o.amt, 0);
  const balSum = accs.filter(a => !a.isDebt && !a.isPig).reduce((s, a) => s + accBal(a), 0);
  const sorted = [...filtered].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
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
      let title, sub, amtCls, sign;
      if(o.type === 'tr'){
        title = esc(accName(o.acc)) + ' → ' + esc(accName(o.accTo));
        sub = o.note ? esc(o.note) : 'Перевод';
        amtCls = 'trans'; sign = '⇄ ';
      } else {
        const isFuel = o.type === 'out' && o.cat === FUEL_CAT &&
          fuelLog.some(f => f.opId === o.id);
        title = esc(o.cat || (o.type === 'in' ? 'Доход' : 'Расход')) +
          (isFuel ? ' <span style="opacity:.6">⛽</span>' : '');
        sub = esc(o.note ? o.note + ' · ' : '') + esc(accName(o.acc));
        amtCls = o.type === 'in' ? 'plus' : 'minus';
        sign = o.type === 'in' ? '+' : '−';
      }
      return `<div class="oprow${isPast(o.date) ? '' : ' planrow'}" onclick="openForm(${o.id})">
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
  const accChips = `<div class="accchips">
    <button class="${!accFilter ? 'on' : ''}" onclick="setAccFilter('')">Все</button>` +
    accs.filter(a => !a.isDebt).map(a =>
      `<button class="${accFilter === a.id ? 'on' : ''}" onclick="setAccFilter('${a.id}')">${esc(a.name)}</button>`
    ).join('') +
  `</div>`;
  document.getElementById('scr-ops').innerHTML =
    accChips +
    `<div class="totals" style="margin-bottom:12px">
      <div class="in"><span>Доходы, месяц</span><b data-anim="tot-in" data-val="${inSum}">${fmt(inSum)}</b></div>
      <div class="out"><span>Расходы, месяц</span><b data-anim="tot-out" data-val="${outSum}">${fmt(outSum)}</b></div>
      <div class="bal ${balSum >= 0 ? 'pos' : 'neg'}"><span>Баланс</span><b data-anim="tot-bal" data-val="${balSum}">${fmt(balSum)}</b></div>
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
        const plannedRet = ops.filter(o => o.type === 'tr' && o.accTo === a.id && !isPast(o.date)).reduce((s, o) => s + o.amt, 0);
        const plannedDate = plannedRet
          ? ops.filter(o => o.type === 'tr' && o.accTo === a.id && !isPast(o.date)).map(o => o.date).sort()[0]
          : null;
        return `<div class="pigrow" onclick="openAcc('${a.id}')">
          <div class="pigtop"><div>${esc(a.name)}</div><div class="amt">${fmt(owe)}</div></div>
          ${plannedRet > 0 ? `<div class="pigsub">ещё ${fmt(plannedRet)} запланировано на ${dayLabel(plannedDate)}</div>` : ''}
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
    `<div class="seg" style="margin-bottom:10px">
  <button id="theme-modern" onclick="setTheme('modern')">Современная</button>
  <button id="theme-ios6" onclick="setTheme('ios6')">iOS 6</button>
</div>` +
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
let editId = null, opType = 'out';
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
      fl.opId = null;
    }
  }
  const sv = servLog.find(x => x.opId === editId);
  if(sv){
    if(confirm('Удалить также запись об обслуживании из истории?\nОК — удалить запись, Отмена — оставить запись с суммами')){
      servLog = servLog.filter(x => x.id !== sv.id);
    } else {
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
