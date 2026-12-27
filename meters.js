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
