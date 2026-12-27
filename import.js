const QMAP = {};
const CSV_UTC_DATES = false;
const csvNorm = x => Math.round(x * 100) / 100;
let csvRows = null, csvSkip = [], csvPlans = [], csvNewCats = [], opIdSeq = Date.now();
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
  const counted = ops.filter(o => !o.qid && cntOk(o)).map(o => {
    const n = nameOf(o.acc);
    return {date: o.date, n, t: o.type,
            nTo: o.type === 'tr' ? nameOf(o.accTo) : '',
            amt: csvNorm(o.amt), used: false};
  });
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
