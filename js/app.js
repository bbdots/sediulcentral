/* Interfața CRM: rutare simplă pe hash + ecrane. */
(function () {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = Docs.esc;
  const lei = Billing.lei;
  const DAYS = Store.DAYS;
  const DAY_NAMES = { L: 'Luni', Ma: 'Marți', Mi: 'Miercuri', J: 'Joi', V: 'Vineri' };
  const ui = { luna: Cal.currentMonth(), filtru: '', status: 'activ', tab: 'general' };

  Store.load();

  // ---------- utilitare ----------
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hidden'), 2200);
  }
  function modal(html, onMount) {
    $('#modal-box').innerHTML = html; $('#modal').classList.remove('hidden');
    if (onMount) onMount($('#modal-box'));
  }
  function closeModal() { $('#modal').classList.add('hidden'); $('#modal-box').innerHTML = ''; }
  $('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  function monthPicker() {
    return `<div class="toolbar"><button data-act="prev-m">‹</button>
      <input type="month" id="mpick" value="${ui.luna}" style="width:170px">
      <button data-act="next-m">›</button><span class="muted">${Cal.monthLabel(ui.luna)}</span></div>`;
  }
  function bindMonthPicker(root, rerender) {
    root.querySelector('[data-act=prev-m]').onclick = () => { ui.luna = Cal.shiftMonth(ui.luna, -1); rerender(); };
    root.querySelector('[data-act=next-m]').onclick = () => { ui.luna = Cal.shiftMonth(ui.luna, 1); rerender(); };
    root.querySelector('#mpick').onchange = e => { if (e.target.value) { ui.luna = e.target.value; rerender(); } };
  }
  function download(name, content, type) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: type || 'application/octet-stream' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function csv(rows) {
    return '﻿' + rows.map(r => r.map(v => {
      const s = String(v == null ? '' : v);
      return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(';')).join('\n');
  }
  function get(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
  function set(obj, path, val) {
    const ks = path.split('.'); let o = obj;
    for (let i = 0; i < ks.length - 1; i++) { if (o[ks[i]] == null) o[ks[i]] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[ks[i]]; }
    o[ks[ks.length - 1]] = val;
  }
  const optName = id => (Store.optional(id) || { nume: id }).nume;
  const st = () => Store.state;

  // ---------- rutare ----------
  const routes = {};
  function render() {
    const [r, arg] = (location.hash.replace(/^#\/?/, '') || 'panou').split('/');
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.route === r));
    const view = $('#view');
    (routes[r] || routes.panou)(view, arg);
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);

  // ---------- PANOU ----------
  routes.panou = (v) => {
    const elevi = Store.activeStudents();
    const calc = Billing.month(ui.luna);
    const total = calc.reduce((a, c) => a + c.total, 0);
    const incasat = calc.reduce((a, c) => a + c.platit, 0);
    const restante = calc.filter(c => c.sold > 0);
    const zile = Billing.zileLucratoare(ui.luna);
    const azi = Cal.today();
    const dow = new Date().getDay();
    const dkey = ['', 'L', 'Ma', 'Mi', 'J', 'V', ''][dow];
    const preluariAzi = dkey ? elevi.filter(s => s.program[dkey]).length : 0;
    const absAzi = elevi.filter(s => (Store.month(azi.slice(0, 7)).absente[s.id] || []).includes(azi));
    const docsLipsa = elevi.filter(s => !s.documente.contract || !s.documente.fisa || !s.documente.gdpr);
    const fara = elevi.filter(s => !s.parinti[0].tel);
    const optCount = {};
    elevi.forEach(s => Object.keys(s.optionale).forEach(o => optCount[o] = (optCount[o] || 0) + 1));
    const closedDays = Cal.monthDays(ui.luna).filter(d => d.closed || d.inchis);

    v.innerHTML = `
      <div class="head"><div><h1>Panou</h1><p class="sub">Situația pe ${Cal.monthLabel(ui.luna)}</p></div>${monthPicker()}</div>
      ${st().students.length ? '' : `<div class="banner"><b>Nu există încă date.</b> Mergeți la <a href="#/setari">Setări și backup</a> și importați fișierul cu datele inițiale (tic-pitic-date-initiale.json) sau adăugați elevi din <a href="#/elevi">Elevi</a>.</div>`}
      <div class="grid g4">
        <div class="card kpi"><div class="label">Elevi activi</div><div class="value">${elevi.length}</div><div class="note">${preluariAzi} preluări programate azi</div></div>
        <div class="card kpi"><div class="label">De încasat (lună)</div><div class="value">${lei(total)}</div><div class="note">${zile} zile lucrătoare</div></div>
        <div class="card kpi"><div class="label">Încasat</div><div class="value">${lei(incasat)}</div><div class="note">${total ? Math.round(incasat / total * 100) : 0}% din total</div></div>
        <div class="card kpi"><div class="label">Restanțe</div><div class="value" style="color:${restante.length ? 'var(--bad)' : 'inherit'}">${restante.length}</div><div class="note">${lei(restante.reduce((a, c) => a + c.sold, 0))} neîncasat</div></div>
      </div>
      <div class="grid g2">
        <div class="card"><h2>De urmărit</h2>
          <table>
            <tr><td>Absenți azi (${Cal.fmtDate(azi)})</td><td class="right">${absAzi.length ? absAzi.map(s => esc(s.nume)).join(', ') : '<span class="muted">niciunul marcat</span>'}</td></tr>
            <tr><td>Dosare incomplete (contract / fișă / GDPR)</td><td class="right"><a href="#/documente">${docsLipsa.length} elevi</a></td></tr>
            <tr><td>Fără telefon părinte</td><td class="right">${fara.length ? fara.map(s => `<a href="#/elev/${s.id}">${esc(s.nume)}</a>`).join(', ') : '–'}</td></tr>
            <tr><td>Zile închise în ${Cal.LUNI[+ui.luna.slice(5) - 1].toLowerCase()}</td><td class="right">${closedDays.length ? closedDays.map(d => `${d.day} (${esc(d.why)})`).join(', ') : '–'}</td></tr>
          </table>
        </div>
        <div class="card"><h2>Opționale (elevi înscriși)</h2>
          <table>${st().optionale.filter(o => optCount[o.id]).map(o => `<tr><td>${esc(o.nume)}</td><td class="num">${optCount[o.id]}</td><td class="num muted">${o.tip === 'sedinta' ? o.pret + ' lei/ședință' : lei(o.pret)}</td></tr>`).join('') || '<tr><td class="muted">Niciun elev înscris</td></tr>'}</table>
        </div>
      </div>
      <div class="card"><h2>Restanțe ${Cal.monthLabel(ui.luna)}</h2>
        ${restante.length ? `<table><tr><th>Elev</th><th class="num">Total</th><th class="num">Achitat</th><th class="num">Rest</th><th class="num">Penalizare estimată</th><th></th></tr>
        ${restante.map(c => `<tr><td><a href="#/elev/${c.sid}">${esc(c.nume)}</a></td><td class="num">${lei(c.total)}</td><td class="num">${lei(c.platit)}</td><td class="num"><b>${lei(c.sold)}</b></td><td class="num">${c.penalizare ? lei(c.penalizare) + ` <span class="muted">(${c.zileIntarziere} zile)</span>` : '–'}</td><td class="right"><button class="sm" data-pay="${c.sid}">Încasează</button></td></tr>`).join('')}</table>`
        : '<div class="empty">Toate notele lunii sunt achitate.</div>'}
      </div>`;
    bindMonthPicker(v, () => routes.panou(v));
    $$('[data-pay]', v).forEach(b => b.onclick = () => payDialog(b.dataset.pay, ui.luna, () => routes.panou(v)));
  };

  // ---------- ELEVI ----------
  routes.elevi = (v) => {
    const list = st().students
      .filter(s => ui.status === 'toti' || s.status === ui.status)
      .filter(s => !ui.filtru || [s.nume, s.scoala, s.clasa, s.responsabil, s.parinti[0].nume, s.parinti[0].tel].join(' ').toLowerCase().includes(ui.filtru.toLowerCase()))
      .sort((a, b) => a.nume.localeCompare(b.nume, 'ro'));
    v.innerHTML = `
      <div class="head"><div><h1>Elevi</h1><p class="sub">${list.length} afișați · ${Store.activeStudents().length} activi</p></div>
        <div class="toolbar">
          <input id="q" placeholder="Caută nume, școală, telefon…" value="${esc(ui.filtru)}" style="width:240px">
          <select id="stf" style="width:130px"><option value="activ">Activi</option><option value="inactiv">Retrași</option><option value="toti">Toți</option></select>
          <button id="exp">Export CSV</button>
          <button class="primary" id="add">+ Elev nou</button>
        </div></div>
      <div class="table-wrap"><table>
        <tr><th>Nume</th><th>Clasa</th><th>Școala</th><th>Preia</th><th>Părinte</th><th>Opționale</th><th>Tarif</th><th>Dosar</th></tr>
        ${list.map(s => {
          const d = s.documente; const ok = d.contract && d.fisa && d.gdpr;
          const tarif = s.tarif.tip === 'fix' ? `fix ${s.tarif.taxa} lei` : s.tarif.tip === 'zilnic' ? `${s.tarif.sumaZi} lei/zi` : 'standard';
          return `<tr class="click" data-id="${s.id}"><td><b>${esc(s.nume)}</b>${s.status !== 'activ' ? ' <span class="pill">retras</span>' : ''}</td><td>${esc(s.clasa)}</td><td>${esc(s.scoala)}</td><td>${esc(s.responsabil)}</td>
            <td>${esc(s.parinti[0].nume)} ${s.parinti[0].tel ? `<a href="tel:${esc(s.parinti[0].tel.replace(/[^\d+]/g, ''))}" onclick="event.stopPropagation()">${esc(s.parinti[0].tel)}</a>` : ''}</td>
            <td>${Object.keys(s.optionale).map(o => `<span class="pill">${esc(optName(o))}</span>`).join(' ')}</td>
            <td>${tarif}</td><td>${ok ? '<span class="pill ok">complet</span>' : '<span class="pill warn">incomplet</span>'}</td></tr>`;
        }).join('') || '<tr><td colspan="8" class="empty">Niciun elev.</td></tr>'}
      </table></div>`;
    $('#stf', v).value = ui.status;
    $('#q', v).oninput = e => { ui.filtru = e.target.value; const pos = e.target.selectionStart; routes.elevi(v); const q = $('#q', v); q.focus(); q.setSelectionRange(pos, pos); };
    $('#stf', v).onchange = e => { ui.status = e.target.value; routes.elevi(v); };
    $('#add', v).onclick = () => { const s = Store.newStudent(); s._new = true; editStudent(s); };
    $('#exp', v).onclick = () => {
      const rows = [['Nume', 'Clasa', 'Școala', 'Responsabil preluare', 'Adresă preluare', ...DAYS.map(d => DAY_NAMES[d]), 'Părinte 1', 'Tel. părinte 1', 'Email', 'Părinte 2', 'Tel. părinte 2', 'Învățătoare', 'Tel. învățătoare', 'Opționale', 'Tarif', 'Status']];
      list.forEach(s => rows.push([s.nume, s.clasa, s.scoala, s.responsabil, s.adresaPreluare, ...DAYS.map(d => s.program[d]), s.parinti[0].nume, s.parinti[0].tel, s.parinti[0].email, s.parinti[1].nume, s.parinti[1].tel, s.invatatoare.nume, s.invatatoare.tel, Object.keys(s.optionale).map(optName).join(', '), s.tarif.tip, s.status]));
      download('elevi.csv', csv(rows), 'text/csv');
    };
    $$('tr[data-id]', v).forEach(tr => tr.onclick = () => location.hash = '#/elev/' + tr.dataset.id);
  };

  // ---------- FIȘA ELEVULUI ----------
  routes.elev = (v, id) => {
    const s = Store.student(id);
    if (!s) { location.hash = '#/elevi'; return; }
    const luna = ui.luna;
    const c = Billing.calc(s, luna);
    const plati = st().plati.filter(p => p.sid === s.id).sort((a, b) => b.data.localeCompare(a.data));
    const istoric = [];
    for (let i = -1; i < 12; i++) { const l = Cal.shiftMonth(luna, -i); if (Billing.billable(s, l) && (i >= 0 || st().plati.some(p => p.sid === s.id && p.luna === l))) istoric.push(Billing.calc(s, l)); }
    const p0 = s.parinti[0], p1 = s.parinti[1];
    const line = (k, val) => `<tr><td class="muted" style="width:40%">${k}</td><td>${val || '<span class="muted">–</span>'}</td></tr>`;
    const telLink = t => t ? `<a href="tel:${esc(t.replace(/[^\d+]/g, ''))}">${esc(t)}</a>` : '';
    v.innerHTML = `
      <div class="head"><div><a href="#/elevi" class="muted">‹ Elevi</a><h1>${esc(s.nume)} ${s.status !== 'activ' ? '<span class="pill">retras</span>' : ''}</h1>
        <p class="sub">Clasa ${esc(s.clasa) || '–'} · ${esc(s.scoala) || '–'} · preluat de ${esc(s.responsabil) || '–'}</p></div>
        <div class="toolbar"><button id="edit" class="primary">Editează</button>
          <button data-doc="fisa">Fișă înscriere</button><button data-doc="contract">Contract</button><button data-doc="gdpr">Acord GDPR</button>
          <button id="nota">Notă de plată</button><button id="notajpg">Notă JPG</button></div></div>
      <div class="grid g2">
        <div class="card"><h2>Contacte</h2><table>
          ${line('Părinte 1', `${esc(p0.nume)} ${telLink(p0.tel)} ${p0.email ? '· <a href="mailto:' + esc(p0.email) + '">' + esc(p0.email) + '</a>' : ''}`)}
          ${line('Părinte 2', `${esc(p1.nume)} ${telLink(p1.tel)} ${p1.email ? '· ' + esc(p1.email) : ''}`)}
          ${line('Contact urgență', `${esc(s.urgenta.nume)} ${telLink(s.urgenta.tel)} ${s.urgenta.relatie ? '(' + esc(s.urgenta.relatie) + ')' : ''}`)}
          ${line('Învățătoare', `${esc(s.invatatoare.nume)} ${telLink(s.invatatoare.tel)}`)}
          ${line('Persoane autorizate', s.autorizati.filter(a => a.nume).map(a => `${esc(a.nume)} ${telLink(a.tel)}`).join('<br>'))}
        </table></div>
        <div class="card"><h2>Program preluare</h2><table>
          <tr>${DAYS.map(d => `<th>${DAY_NAMES[d]}</th>`).join('')}</tr>
          <tr>${DAYS.map(d => `<td class="time">${esc(s.program[d]) || '<span class="muted">–</span>'}</td>`).join('')}</tr></table>
          <table style="margin-top:8px">${line('Responsabil', esc(s.responsabil))}${line('Adresă / punct preluare', esc(s.adresaPreluare))}</table>
        </div>
        <div class="card"><h2>Medical și observații</h2><table>
          ${line('Alergii', esc(s.medical.alergii))}${line('Boli cronice', esc(s.medical.boli))}${line('Tratament', esc(s.medical.tratament))}
          ${line('CES', esc(s.medical.ces))}${line('Comportament / alte', esc(s.medical.comportament))}${line('Observații', esc(s.observatii))}
        </table></div>
        <div class="card"><h2>Tarif și opționale</h2><table>
          ${line('Tarif', s.tarif.tip === 'fix' ? `Taxă fixă ${lei(s.tarif.taxa)}` : s.tarif.tip === 'zilnic' ? `${lei(s.tarif.sumaZi)} / zi de prezență` : `Standard (${lei(s.tarif.taxa || st().settings.tarife.taxaStandard)})`)}
          ${line('Masă / transport', `${s.tarif.masa ? 'masă ✓' : 'fără masă'} · ${s.tarif.transport ? 'transport ✓' : 'fără transport'}`)}
          ${line('Opționale', Object.entries(s.optionale).map(([o, cfg]) => { const O = Store.optional(o); return `${esc(optName(o))} <span class="muted">(${O && O.tip === 'sedinta' ? (cfg.pret ?? O.pret) + ' lei/ședință' : lei(cfg.pret ?? (O ? O.pret : 0))})</span>`; }).join('<br>'))}
          ${line('Dosar', ['fisa', 'contract', 'gdpr', 'regulament'].map(k => `<span class="pill ${s.documente[k] ? 'ok' : 'warn'}">${{ fisa: 'Fișă', contract: 'Contract', gdpr: 'GDPR', regulament: 'Regulament' }[k]}</span>`).join(' ') + (s.documente.nrContract ? ` · Contract nr. ${esc(s.documente.nrContract)}` : ''))}
        </table></div>
      </div>
      <div class="card"><div class="row"><h2 style="margin:0">Situație financiară</h2><span class="spacer"></span><button id="pay" class="primary">+ Încasare</button></div>
        <div class="table-wrap" style="margin-top:10px"><table><tr><th>Luna</th><th class="num">Zile</th><th class="num">Absențe</th><th class="num">Total</th><th class="num">Achitat</th><th class="num">Rest</th><th></th></tr>
        ${istoric.map(h => `<tr><td>${Cal.monthLabel(h.luna)}</td><td class="num">${h.zile}</td><td class="num">${h.absente}</td><td class="num">${lei(h.total)}</td><td class="num">${lei(h.platit)}</td>
          <td class="num">${h.sold > 0 ? `<span class="pill bad">${lei(h.sold)}</span>` : h.sold < 0 ? `<span class="pill">avans ${lei(-h.sold)}</span>` : '<span class="pill ok">achitat</span>'}</td>
          <td class="right"><button class="sm" data-nota="${h.luna}">Notă</button></td></tr>`).join('')}
        </table></div>
        <h3>Încasări</h3>
        ${plati.length ? `<table><tr><th>Data</th><th>Pentru luna</th><th class="num">Sumă</th><th>Metodă</th><th>Nr. doc.</th><th>Obs.</th><th></th></tr>
          ${plati.map(p => `<tr><td>${Cal.fmtDate(p.data)}</td><td>${Cal.monthLabel(p.luna)}</td><td class="num">${lei(p.suma)}</td><td>${esc(p.metoda)}</td><td>${esc(p.nr)}</td><td>${esc(p.obs)}</td><td class="right"><button class="sm danger" data-delpay="${p.id}">Șterge</button></td></tr>`).join('')}</table>`
          : '<p class="muted">Nicio încasare înregistrată.</p>'}
      </div>`;
    $('#edit', v).onclick = () => editStudent(s);
    $$('[data-doc]', v).forEach(b => b.onclick = () => Docs.print(Docs[b.dataset.doc](s)));
    $('#nota', v).onclick = () => Docs.print(Docs.nota(c, s));
    $('#notajpg', v).onclick = () => Imagini.one(s, luna);
    $$('[data-nota]', v).forEach(b => b.onclick = () => Docs.print(Docs.nota(Billing.calc(s, b.dataset.nota), s)));
    $('#pay', v).onclick = () => payDialog(s.id, luna, () => routes.elev(v, id));
    $$('[data-delpay]', v).forEach(b => b.onclick = () => {
      if (!confirm('Ștergeți această încasare?')) return;
      st().plati = st().plati.filter(p => p.id !== b.dataset.delpay); Store.save(); routes.elev(v, id);
    });
  };

  function editStudent(orig) {
    const s = structuredClone(orig);
    const inp = (path, label, type = 'text', extra = '') => `<label class="f">${label}<input type="${type}" data-p="${path}" value="${esc(get(s, path) ?? '')}" ${extra}></label>`;
    const ta = (path, label) => `<label class="f">${label}<textarea data-p="${path}">${esc(get(s, path) ?? '')}</textarea></label>`;
    const chk = (path, label) => `<label class="chk"><input type="checkbox" data-p="${path}" ${get(s, path) ? 'checked' : ''}> ${label}</label>`;
    const parent = i => `<h3>Părinte / tutore ${i + 1}</h3><div class="grid g3">
      ${inp(`parinti.${i}.nume`, 'Nume și prenume')}${inp(`parinti.${i}.tel`, 'Telefon')}${inp(`parinti.${i}.email`, 'Email', 'email')}
      ${inp(`parinti.${i}.cnp`, 'CNP')}${inp(`parinti.${i}.locMunca`, 'Loc de muncă')}${inp(`parinti.${i}.functie`, 'Funcție')}</div>
      <div style="margin-top:10px">${inp(`parinti.${i}.adresa`, 'Adresă domiciliu')}</div>`;
    const resp = st().settings.responsabili;
    const tabs = {
      general: `<div class="grid g3">${inp('nume', 'Nume și prenume elev', 'text', 'required')}${inp('clasa', 'Clasa')}${inp('scoala', 'Școala')}
        ${inp('dataNasterii', 'Data nașterii', 'date')}${inp('cnp', 'CNP elev')}${inp('dataInscriere', 'Data înscrierii', 'date')}
        <label class="f">Status<select data-p="status"><option value="activ">Activ</option><option value="inactiv">Retras</option></select></label></div>
        <div style="margin-top:12px">${ta('observatii', 'Observații')}</div>`,
      program: `<div class="grid g3"><label class="f">Responsabil preluare<input list="resp-list" data-p="responsabil" value="${esc(s.responsabil)}"><datalist id="resp-list">${resp.map(r => `<option value="${esc(r)}">`).join('')}</datalist></label>
        ${inp('adresaPreluare', 'Adresă / punct de preluare')}</div>
        <h3>Ora ieșirii de la școală (gol = nu e preluat în ziua respectivă)</h3>
        <div class="grid g4" style="grid-template-columns:repeat(5,1fr)">${DAYS.map(d => inp('program.' + d, DAY_NAMES[d], 'time')).join('')}</div>
        <h3>Învățătoare / diriginte</h3><div class="grid g2">${inp('invatatoare.nume', 'Nume')}${inp('invatatoare.tel', 'Telefon')}</div>`,
      contacte: `${parent(0)}${parent(1)}
        <h3>Contact de urgență</h3><div class="grid g3">${inp('urgenta.nume', 'Nume')}${inp('urgenta.tel', 'Telefon')}${inp('urgenta.relatie', 'Grad de rudenie')}</div>
        <h3>Persoane autorizate să preia copilul</h3>${[0, 1, 2].map(i => `<div class="grid g2" style="margin-bottom:8px">${inp(`autorizati.${i}.nume`, 'Nume')}${inp(`autorizati.${i}.tel`, 'Telefon')}</div>`).join('')}`,
      medical: `<div class="grid g2">${ta('medical.alergii', 'Alergii cunoscute')}${ta('medical.boli', 'Boli cronice / diagnostic')}
        ${ta('medical.tratament', 'Tratament pe durata programului (gol = nu)')}${ta('medical.ces', 'Cerințe educaționale speciale (gol = nu)')}
        ${ta('medical.comportament', 'Tulburări de comportament / ticuri / anxietate / alte mențiuni')}</div>`,
      tarif: `<div class="grid g3"><label class="f">Tip tarif<select data-p="tarif.tip">
          <option value="standard">Standard (taxa din Setări)</option><option value="fix">Taxă fixă negociată</option><option value="zilnic">Pe zi de prezență</option></select></label>
        ${inp('tarif.taxa', 'Taxă lunară (lei) – pentru fix; la standard gol = taxa din Setări', 'number')}${inp('tarif.sumaZi', 'Sumă pe zi (lei) – pentru tarif zilnic', 'number')}</div>
        <div style="margin-top:10px">${chk('tarif.masa', `Se adaugă masa (${st().settings.tarife.masaZi} lei/zi prezență)`)}${chk('tarif.transport', `Se adaugă transport / mic dejun (${st().settings.tarife.transportZi} lei/zi prezență)`)}</div>
        <h3>Opționale</h3><table><tr><th>Înscris</th><th>Opțional</th><th>Preț standard</th><th>Preț pentru acest elev</th></tr>
        ${st().optionale.map(o => `<tr><td><input type="checkbox" data-opt="${o.id}" ${s.optionale[o.id] ? 'checked' : ''}></td><td>${esc(o.nume)}</td>
          <td class="muted">${o.pret} lei${o.tip === 'sedinta' ? ' / ședință' : ' / lună'}</td>
          <td><input type="number" data-optpret="${o.id}" placeholder="${o.pret}" value="${s.optionale[o.id] && s.optionale[o.id].pret != null ? s.optionale[o.id].pret : ''}" style="width:120px"></td></tr>`).join('')}</table>`,
      dosar: `<div>${chk('documente.fisa', 'Fișă de înscriere semnată')}${chk('documente.contract', 'Contract semnat')}${chk('documente.gdpr', 'Acord GDPR semnat')}${chk('documente.regulament', 'Regulament luat la cunoștință')}</div>
        <div class="grid g2" style="margin-top:12px">${inp('documente.nrContract', 'Nr. contract')}${inp('documente.dataContract', 'Data contractului', 'date')}</div>`,
    };
    const names = { general: 'General', program: 'Preluare', contacte: 'Părinți și contacte', medical: 'Medical', tarif: 'Tarif și opționale', dosar: 'Dosar' };
    let cur = 'general';
    function collect(box) {
      $$('[data-p]', box).forEach(el => {
        let val = el.type === 'checkbox' ? el.checked : el.value;
        if (el.type === 'number') val = el.value === '' ? 0 : Number(el.value);
        set(s, el.dataset.p, val);
      });
      $$('[data-opt]', box).forEach(el => {
        const id = el.dataset.opt;
        const pr = $(`[data-optpret="${id}"]`, box).value;
        if (el.checked) s.optionale[id] = pr === '' ? {} : { pret: Number(pr) };
        else delete s.optionale[id];
      });
    }
    function draw() {
      modal(`<div class="row"><h2 style="margin:0">${s._new ? 'Elev nou' : 'Editează: ' + esc(orig.nume)}</h2></div>
        <div class="tabs">${Object.keys(tabs).map(k => `<button data-tab="${k}" class="${k === cur ? 'active' : ''}">${names[k]}</button>`).join('')}</div>
        <div id="tabbody">${tabs[cur]}</div>
        <div class="foot">${s._new ? '' : '<button class="danger" id="del">Șterge elevul</button><span class="spacer"></span>'}<button id="cancel">Renunță</button><button class="primary" id="save">Salvează</button></div>`, box => {
        const sel = $('[data-p=status]', box); if (sel) sel.value = s.status;
        const ts = $('[data-p="tarif.tip"]', box); if (ts) ts.value = s.tarif.tip;
        $$('[data-tab]', box).forEach(b => b.onclick = () => { collect(box); cur = b.dataset.tab; draw(); });
        $('#cancel', box).onclick = closeModal;
        const del = $('#del', box);
        if (del) del.onclick = () => {
          if (!confirm(`Ștergeți definitiv elevul ${orig.nume}? (Pentru elevii care pleacă, folosiți mai bine status „Retras”.)`)) return;
          st().students = st().students.filter(x => x.id !== orig.id); Store.save(); closeModal(); location.hash = '#/elevi';
        };
        $('#save', box).onclick = () => {
          collect(box);
          if (!s.nume.trim()) { alert('Completați numele elevului.'); return; }
          s.nume = s.nume.trim();
          const isNew = s._new; delete s._new;
          if (isNew) st().students.push(s);
          else Object.assign(orig, s);
          Store.save(); closeModal(); toast('Salvat');
          if (isNew) location.hash = '#/elev/' + s.id; else render();
        };
      });
    }
    draw();
  }

  function payDialog(sid, luna, after) {
    const s = Store.student(sid);
    const c = Billing.calc(s, luna);
    modal(`<h2>Încasare – ${esc(s.nume)}</h2>
      <div class="grid g3">
        <label class="f">Pentru luna<input type="month" id="pl" value="${luna}"></label>
        <label class="f">Sumă (lei)<input type="number" id="ps" value="${c.sold > 0 ? c.sold : ''}" step="0.01"></label>
        <label class="f">Data<input type="date" id="pd" value="${Cal.today()}"></label>
        <label class="f">Metodă<select id="pm"><option>numerar</option><option>transfer</option><option>card</option></select></label>
        <label class="f">Nr. chitanță / OP<input id="pn"></label>
        <label class="f">Observații<input id="po"></label>
      </div>
      <p class="muted">Total notă ${Cal.monthLabel(luna)}: ${lei(c.total)} · achitat deja: ${lei(c.platit)}${c.penalizare ? ` · penalizare estimată: ${lei(c.penalizare)}` : ''}</p>
      <div class="foot"><button id="cancel">Renunță</button><button class="primary" id="ok">Înregistrează</button></div>`, box => {
      $('#cancel', box).onclick = closeModal;
      $('#ok', box).onclick = () => {
        const suma = Number($('#ps', box).value);
        if (!suma) { alert('Introduceți suma.'); return; }
        st().plati.push({ id: Store.uid('p'), sid, luna: $('#pl', box).value, suma, data: $('#pd', box).value, metoda: $('#pm', box).value, nr: $('#pn', box).value, obs: $('#po', box).value });
        Store.save(); closeModal(); toast('Încasare înregistrată'); after && after();
      };
    });
  }

  // ---------- PRELUĂRI ----------
  routes.preluari = (v) => {
    const dow = new Date().getDay();
    ui.zi = ui.zi || (['L', 'Ma', 'Mi', 'J', 'V'][dow - 1] || 'L');
    const elevi = Store.activeStudents();
    const groups = {};
    elevi.forEach(s => {
      const t = s.program[ui.zi];
      if (!t) return;
      const r = s.responsabil || 'Nealocat';
      (groups[r] = groups[r] || []).push(s);
    });
    const absentToday = new Set();
    // dacă ziua selectată e în săptămâna curentă, marcăm absenții deja trecuți în grilă
    const ref = new Date(); const delta = DAYS.indexOf(ui.zi) + 1 - ref.getDay();
    const dt = new Date(ref); dt.setDate(ref.getDate() + delta); const dIso = Cal.iso(dt);
    elevi.forEach(s => { if ((Store.month(dIso.slice(0, 7)).absente[s.id] || []).includes(dIso)) absentToday.add(s.id); });
    const fara = elevi.filter(s => !DAYS.some(d => s.program[d]));
    v.innerHTML = `
      <div class="head"><div><h1>Preluări de la școală</h1><p class="sub">${DAY_NAMES[ui.zi]}, ${Cal.fmtDate(dIso)} · grupat pe responsabil, apoi pe școală și oră</p></div>
        <div class="toolbar">${DAYS.map(d => `<button data-zi="${d}" class="${d === ui.zi ? 'primary' : ''}">${DAY_NAMES[d]}</button>`).join('')}<button id="print">Tipărește</button></div></div>
      <div class="board">${Object.keys(groups).sort().map(r => {
        const list = groups[r].sort((a, b) => (a.program[ui.zi] || '').localeCompare(b.program[ui.zi] || '') || a.scoala.localeCompare(b.scoala));
        const bySchool = {};
        list.forEach(s => (bySchool[s.scoala || '–'] = bySchool[s.scoala || '–'] || []).push(s));
        return `<div class="card"><h2><span>${esc(r)}</span><span class="muted">${list.length} copii</span></h2>
          ${Object.entries(bySchool).map(([sc, l]) => `<h3>${esc(sc)}${l[0].adresaPreluare ? ' · ' + esc(l[0].adresaPreluare) : ''}</h3>
            <table>${l.map(s => `<tr${absentToday.has(s.id) ? ' style="opacity:.45;text-decoration:line-through"' : ''}><td class="time" style="width:60px">${esc(s.program[ui.zi])}</td>
              <td><a href="#/elev/${s.id}">${esc(s.nume)}</a> <span class="muted">${esc(s.clasa)}</span></td>
              <td class="right muted">${s.invatatoare.tel ? `<a href="tel:${esc(s.invatatoare.tel.replace(/[^\d+]/g, ''))}" title="${esc(s.invatatoare.nume)}">înv.</a>` : ''}</td></tr>`).join('')}</table>`).join('')}
        </div>`;
      }).join('') || '<div class="empty">Nicio preluare în această zi.</div>'}</div>
      ${fara.length ? `<div class="card"><h2>Elevi fără program de preluare</h2><p>${fara.map(s => `<a href="#/elev/${s.id}">${esc(s.nume)}</a>`).join(', ')}</p></div>` : ''}`;
    $$('[data-zi]', v).forEach(b => b.onclick = () => { ui.zi = b.dataset.zi; routes.preluari(v); });
    $('#print', v).onclick = () => {
      const html = `<div style="font-family:system-ui"><h2>Preluări – ${DAY_NAMES[ui.zi]} ${Cal.fmtDate(dIso)}</h2>` + Object.keys(groups).sort().map(r =>
        `<h3>${esc(r)}</h3><table border="1" cellspacing="0" cellpadding="4" style="width:100%;border-collapse:collapse;margin-bottom:12px"><tr><th>Ora</th><th>Elev</th><th>Clasa</th><th>Școala</th><th>Învățătoare</th><th>Părinte</th></tr>` +
        groups[r].sort((a, b) => (a.program[ui.zi]).localeCompare(b.program[ui.zi])).map(s => `<tr><td>${esc(s.program[ui.zi])}</td><td>${esc(s.nume)}</td><td>${esc(s.clasa)}</td><td>${esc(s.scoala)}</td><td>${esc(s.invatatoare.nume)} ${esc(s.invatatoare.tel)}</td><td>${esc(s.parinti[0].tel)}</td></tr>`).join('') + '</table>').join('') + '</div>';
      Docs.print(html);
    };
  };

  // ---------- PREZENȚĂ ----------
  routes.prezenta = (v) => {
    const days = Cal.monthDays(ui.luna);
    const m = Store.month(ui.luna);
    const elevi = Store.activeStudents();
    const zile = Billing.zileLucratoare(ui.luna);
    v.innerHTML = `
      <div class="head"><div><h1>Prezență și absențe</h1><p class="sub">Click pe o zi = absent (roșu). Gri = sărbătoare legală (nu e zi lucrătoare). Portocaliu „Î” = afterschool închis (vacanță, punte etc.), absență automată pentru toți. Absențele din ${Cal.monthName(ui.luna)} se scad din nota pe ${Cal.monthName(Cal.shiftMonth(ui.luna, 1))}.</p></div>
        <div class="toolbar">${monthPicker()}<button id="exp">Export CSV</button></div></div>
      <div class="table-wrap att"><table>
        <tr><th>Elev</th>${days.map(d => `<th class="${d.closed ? 'wk' : ''}" title="${esc(d.why)}">${d.day}<span class="d">${Cal.ZILE[d.dow]}</span></th>`).join('')}<th class="num">Abs.</th></tr>
        ${elevi.map(s => {
          const list = new Set(m.absente[s.id] || []);
          const nr = Billing.absences(s.id, ui.luna);
          return `<tr><td><a href="#/elev/${s.id}">${esc(s.nume)}</a></td>${days.map(d => d.closed ? `<td style="background:#f1efea"></td>` : d.inchis ? `<td title="${esc(d.why)}"><span class="cell shut">Î</span></td>` :
            `<td><button class="cell ${list.has(d.date) ? 'abs' : ''}" data-s="${s.id}" data-d="${d.date}">${list.has(d.date) ? 'A' : ''}</button></td>`).join('')}
            <td class="num"><input type="number" min="0" data-nr="${s.id}" value="${nr.manual}" style="width:56px;padding:3px 5px" title="${nr.sursa === 'număr' ? 'Număr introdus manual' : 'Calculat din grilă'}" ${list.size ? 'disabled' : ''}>${nr.auto ? ` <span class="muted" title="zile cu afterschool închis">+${nr.auto} Î</span>` : ''}</td>
            </tr>`;
        }).join('') || `<tr><td class="empty" colspan="${days.length + 3}">Niciun elev activ.</td></tr>`}
      </table></div>
      <p class="muted">Dacă nu țineți evidența pe zile, puteți scrie direct numărul de absențe în coloana „Abs.” (se dezactivează automat când marcați zile în grilă).</p>`;
    bindMonthPicker(v, () => routes.prezenta(v));
    $$('.cell', v).forEach(b => b.onclick = () => {
      const arr = m.absente[b.dataset.s] = m.absente[b.dataset.s] || [];
      const i = arr.indexOf(b.dataset.d);
      if (i >= 0) arr.splice(i, 1); else arr.push(b.dataset.d);
      if (!arr.length) delete m.absente[b.dataset.s];
      Store.save(); routes.prezenta(v);
    });
    $$('[data-nr]', v).forEach(i => i.onchange = () => {
      if (i.value === '') delete m.absenteNr[i.dataset.nr]; else m.absenteNr[i.dataset.nr] = Number(i.value);
      Store.save(); routes.prezenta(v);
    });
    $('#exp', v).onclick = () => {
      const rows = [['Elev', ...days.map(d => d.day), 'Absențe (incl. zile închise)']];
      elevi.forEach(s => { const l = new Set(m.absente[s.id] || []); const n = Billing.absences(s.id, ui.luna).nr; rows.push([s.nume, ...days.map(d => d.closed ? '-' : d.inchis ? 'Î' : l.has(d.date) ? 'A' : ''), n]); });
      download(`prezenta-${ui.luna}.csv`, csv(rows), 'text/csv');
    };
  };

  // ---------- OPȚIONALE ----------
  routes.optionale = (v) => {
    const elevi = Store.activeStudents();
    v.innerHTML = `
      <div class="head"><div><h1>Opționale</h1><p class="sub">Catalogul de cursuri, prețuri, orar și elevii înscriși</p></div>
        <div class="toolbar"><button class="primary" id="add">+ Opțional nou</button></div></div>
      <div class="table-wrap"><table>
        <tr><th>Opțional</th><th class="num">Preț</th><th>Tip</th><th class="num">Ședințe/lună</th>${DAYS.map(d => `<th>${d}</th>`).join('')}<th class="num">Înscriși</th><th class="num">Venit lunar</th><th></th></tr>
        ${st().optionale.map(o => {
          const ins = elevi.filter(s => s.optionale[o.id]);
          const venit = ins.reduce((a, s) => a + (o.tip === 'sedinta' ? 0 : (s.optionale[o.id].pret ?? o.pret)), 0);
          return `<tr><td><b>${esc(o.nume)}</b></td><td class="num">${o.pret} lei</td><td>${o.tip === 'sedinta' ? 'per ședință' : 'lunar'}</td><td class="num">${o.sedinte || ''}</td>
            ${DAYS.map(d => `<td class="time">${esc(o.orar[d] || '')}</td>`).join('')}<td class="num">${ins.length}</td><td class="num">${o.tip === 'sedinta' ? '<span class="muted">variabil</span>' : lei(venit)}</td>
            <td class="right"><button class="sm" data-edit="${o.id}">Editează</button></td></tr>`;
        }).join('')}
      </table></div>
      <h3>Elevi pe opționale</h3>
      <div class="table-wrap"><table><tr><th>Elev</th>${st().optionale.map(o => `<th style="text-align:center">${esc(o.nume.split(' (')[0])}</th>`).join('')}</tr>
        ${elevi.map(s => `<tr><td><a href="#/elev/${s.id}">${esc(s.nume)}</a></td>${st().optionale.map(o => `<td style="text-align:center"><input type="checkbox" data-s="${s.id}" data-o="${o.id}" ${s.optionale[o.id] ? 'checked' : ''}></td>`).join('')}</tr>`).join('')}
      </table></div>`;
    $$('input[data-o]', v).forEach(cb => cb.onchange = () => {
      const s = Store.student(cb.dataset.s);
      if (cb.checked) s.optionale[cb.dataset.o] = {}; else delete s.optionale[cb.dataset.o];
      Store.save(); routes.optionale(v);
    });
    const edit = o => {
      const isNew = !o; o = o || { id: '', nume: '', pret: 0, tip: 'lunar', sedinte: 4, orar: { L: '', Ma: '', Mi: '', J: '', V: '' } };
      modal(`<h2>${isNew ? 'Opțional nou' : esc(o.nume)}</h2>
        <div class="grid g4"><label class="f">Nume<input id="on" value="${esc(o.nume)}"></label><label class="f">Preț (lei)<input id="op" type="number" value="${o.pret}"></label>
        <label class="f">Tip<select id="ot"><option value="lunar">Lunar</option><option value="sedinta">Per ședință</option></select></label><label class="f">Ședințe / lună<input id="os" type="number" value="${o.sedinte || ''}"></label></div>
        <h3>Orar</h3><div class="grid" style="grid-template-columns:repeat(5,1fr)">${DAYS.map(d => `<label class="f">${DAY_NAMES[d]}<input type="time" data-d="${d}" value="${esc(o.orar[d] || '')}"></label>`).join('')}</div>
        <div class="foot">${isNew ? '' : '<button class="danger" id="del">Șterge</button><span class="spacer"></span>'}<button id="cancel">Renunță</button><button class="primary" id="ok">Salvează</button></div>`, box => {
        $('#ot', box).value = o.tip;
        $('#cancel', box).onclick = closeModal;
        if ($('#del', box)) $('#del', box).onclick = () => {
          if (!confirm('Ștergeți opționalul? Elevii înscriși vor fi scoși din el.')) return;
          st().optionale = st().optionale.filter(x => x.id !== o.id);
          st().students.forEach(s => delete s.optionale[o.id]);
          Store.save(); closeModal(); routes.optionale(v);
        };
        $('#ok', box).onclick = () => {
          o.nume = $('#on', box).value.trim(); if (!o.nume) return alert('Completați numele.');
          o.pret = Number($('#op', box).value) || 0; o.tip = $('#ot', box).value; o.sedinte = Number($('#os', box).value) || 0;
          $$('[data-d]', box).forEach(i => o.orar[i.dataset.d] = i.value);
          if (isNew) { o.id = Store.uid('o'); st().optionale.push(o); }
          Store.save(); closeModal(); routes.optionale(v);
        };
      });
    };
    $('#add', v).onclick = () => edit(null);
    $$('[data-edit]', v).forEach(b => b.onclick = () => edit(Store.optional(b.dataset.edit)));
  };

  // ---------- NOTE DE PLATĂ ----------
  routes.note = (v) => {
    const elevi = Store.activeStudents();
    const m = Store.month(ui.luna);
    const rows = elevi.filter(s => Billing.billable(s, ui.luna)).map(s => ({ s, c: Billing.calc(s, ui.luna) }));
    const tot = k => rows.reduce((a, r) => a + (typeof k === 'function' ? k(r.c) : r.c[k]), 0);
    const sedOpts = st().optionale.filter(o => o.tip === 'sedinta');
    v.innerHTML = `
      <div class="head"><div><h1>Note de plată</h1><p class="sub">${Cal.monthLabel(ui.luna)} · ${Billing.zileLucratoare(ui.luna)} zile lucrătoare în ${Cal.monthName(ui.luna)} − absențele din ${Cal.monthName(Cal.shiftMonth(ui.luna, -1))} · plată în avans 1–${st().settings.tarife.scadentaZi} ${Cal.monthName(ui.luna)}</p></div>
        <div class="toolbar">${monthPicker()}<button id="zov">Zile lucrătoare (${Billing.zileLucratoare(ui.luna)})…</button><button id="exp">Export CSV</button><button id="printall">Tipărește toate notele</button><button class="primary" id="jpgall">Descarcă toate ca JPG</button></div></div>
      <div class="table-wrap"><table>
        <tr><th>Elev</th><th class="num">Abs. ${Cal.monthShort(Cal.shiftMonth(ui.luna, -1))}</th><th class="num">Zile plată</th><th class="num">Taxă</th><th class="num">Masă</th><th class="num">Transp.</th><th class="num">Opționale</th>
          ${sedOpts.map(o => `<th class="num" title="${esc(o.nume)}">Ședințe ${esc(o.nume.split(' ')[0])}</th>`).join('')}
          <th class="num">Excepții (±lei)</th><th>Informații adiționale</th><th class="num">Total</th><th class="num">Rest</th><th></th></tr>
        ${rows.map(({ s, c }) => `<tr>
          <td><a href="#/elev/${s.id}">${esc(s.nume)}</a>${s.tarif.tip !== 'standard' ? ` <span class="pill">${s.tarif.tip === 'fix' ? 'fix' : 'zilnic'}</span>` : ''}</td>
          <td class="num">${c.absente}</td><td class="num">${s.tarif.tip === 'zilnic' ? `<input type="number" min="0" data-prez="${s.id}" value="${c.prezente}" title="Zile de prezență (tarif pe zi)" style="width:56px">` : c.prezente}</td><td class="num">${lei(c.taxa)}</td><td class="num">${c.masa ? lei(c.masa) : '–'}</td><td class="num">${c.transport ? lei(c.transport) : '–'}</td>
          <td class="num" title="${esc(c.optionale.map(o => o.nume + ': ' + o.suma).join(', '))}">${c.totalOpt ? lei(c.totalOpt) : '–'}</td>
          ${sedOpts.map(o => s.optionale[o.id] ? `<td class="num"><input type="number" min="0" data-sed="${s.id}" data-o="${o.id}" value="${((m.ajustari[s.id] || {}).sedinte || {})[o.id] || ''}" style="width:60px"></td>` : '<td></td>').join('')}
          <td class="num"><input type="number" data-exc="${s.id}" value="${c.exceptii || ''}" style="width:90px"></td>
          <td><input data-info="${s.id}" value="${esc(c.info)}" placeholder="ex. - 3 zile tr. școală"></td>
          <td class="num"><b>${lei(c.total)}</b></td>
          <td class="num">${c.sold > 0 ? `<span class="pill bad">${lei(c.sold)}</span>` : '<span class="pill ok">0</span>'}</td>
          <td class="right" style="white-space:nowrap"><button class="sm" data-print="${s.id}">Notă</button> <button class="sm" data-jpg="${s.id}">JPG</button> <button class="sm" data-pay="${s.id}">Încasează</button></td></tr>`).join('')}
        ${rows.length ? '' : `<tr><td colspan="20" class="empty">Nu există note pentru această lună. Facturarea în CRM începe cu ${Cal.monthLabel(st().settings.startLuna)} (vezi Setări).</td></tr>`}
        <tfoot><tr><td>Total (${rows.length})</td><td class="num">${tot('absente')}</td><td class="num">${tot('prezente')}</td><td class="num">${lei(tot('taxa'))}</td><td class="num">${lei(tot('masa'))}</td><td class="num">${lei(tot('transport'))}</td><td class="num">${lei(tot('totalOpt'))}</td>${sedOpts.map(() => '<td></td>').join('')}<td class="num">${lei(tot('exceptii'))}</td><td></td><td class="num">${lei(tot('total'))}</td><td class="num">${lei(tot(c => Math.max(0, c.sold)))}</td><td></td></tr></tfoot>
      </table></div>
      <p class="muted">Taxa standard, masa și transportul pe zi se modifică din <a href="#/setari">Setări</a>; tariful fiecărui copil (fix, zilnic, cu/fără masă) din fișa lui.</p>`;
    bindMonthPicker(v, () => routes.note(v));
    const aj = sid => (m.ajustari[sid] = m.ajustari[sid] || {});
    $$('[data-exc]', v).forEach(i => i.onchange = () => { aj(i.dataset.exc).exceptii = Number(i.value) || 0; Store.save(); routes.note(v); });
    $$('[data-prez]', v).forEach(i => i.onchange = () => { const a = aj(i.dataset.prez); if (i.value === '') delete a.prezente; else a.prezente = Number(i.value); Store.save(); routes.note(v); });
    $$('[data-info]', v).forEach(i => i.onchange = () => { aj(i.dataset.info).info = i.value; Store.save(); });
    $$('[data-sed]', v).forEach(i => i.onchange = () => { const a = aj(i.dataset.sed); a.sedinte = a.sedinte || {}; a.sedinte[i.dataset.o] = Number(i.value) || 0; Store.save(); routes.note(v); });
    $$('[data-print]', v).forEach(b => b.onclick = () => { const s = Store.student(b.dataset.print); Docs.print(Docs.nota(Billing.calc(s, ui.luna), s)); });
    $$('[data-pay]', v).forEach(b => b.onclick = () => payDialog(b.dataset.pay, ui.luna, () => routes.note(v)));
    $('#zov', v).onclick = () => {
      const val = prompt(`Zile lucrătoare calculate automat: ${Cal.workingDays(ui.luna).length}.\nIntroduceți alt număr (gol = automat):`, m.zileOverride || '');
      if (val === null) return;
      if (val.trim() === '') delete m.zileOverride; else m.zileOverride = Number(val);
      Store.save(); routes.note(v);
    };
    $('#printall', v).onclick = () => Docs.print(rows.map(({ s }) => Docs.nota(Billing.calc(s, ui.luna), s)).join(''));
    $$('[data-jpg]', v).forEach(b => b.onclick = () => Imagini.one(Store.student(b.dataset.jpg), ui.luna));
    $('#jpgall', v).onclick = async e => {
      const btn = e.currentTarget; btn.disabled = true; btn.textContent = 'Se generează…';
      try { const n = await Imagini.all(rows.map(r => r.s), ui.luna); toast(`${n} note descărcate (arhivă ZIP)`); }
      finally { btn.disabled = false; btn.textContent = 'Descarcă toate ca JPG'; }
    };
    $('#exp', v).onclick = () => {
      const opts = st().optionale;
      const out = [['Nume Prenume', 'Luna', 'Nr zile lucratoare', 'Nr. Absente', 'Nr. Prezente', 'Taxa', 'Masa', 'Transport/Micul Dejun', 'Exceptii', ...opts.map(o => o.nume), 'Informatii aditionale', 'Total de plata', 'Achitat', 'Rest']];
      rows.forEach(({ c }) => out.push([c.nume, Cal.monthLabel(c.luna), c.zile, c.absente, c.prezente, c.taxa, c.masa, c.transport, c.exceptii, ...opts.map(o => (c.optionale.find(x => x.id === o.id) || {}).suma || ''), c.info, c.total, c.platit, c.sold]));
      download(`note-plata-${ui.luna}.csv`, csv(out), 'text/csv');
    };
  };

  // ---------- ÎNCASĂRI ----------
  routes.incasari = (v) => {
    const calc = Billing.month(ui.luna);
    const plati = st().plati.filter(p => p.luna === ui.luna).sort((a, b) => b.data.localeCompare(a.data));
    const chelt = st().cheltuieli.filter(c => (c.data || '').startsWith(ui.luna));
    const facturat = calc.reduce((a, c) => a + c.total, 0);
    const incasat = plati.reduce((a, p) => a + Number(p.suma), 0);
    const cheltTot = chelt.reduce((a, c) => a + Number(c.suma), 0);
    // restanțe din toate lunile anterioare (ultimele 12)
    const vechi = [];
    for (let i = 1; i <= 12; i++) {
      const l = Cal.shiftMonth(ui.luna, -i);
      if (!st().luni[l] && !st().plati.some(p => p.luna === l)) continue;
      Billing.month(l).filter(c => c.sold > 0).forEach(c => vechi.push(c));
    }
    v.innerHTML = `
      <div class="head"><div><h1>Încasări și restanțe</h1><p class="sub">${Cal.monthLabel(ui.luna)}</p></div>${monthPicker()}</div>
      <div class="grid g4">
        <div class="card kpi"><div class="label">De încasat</div><div class="value">${lei(facturat)}</div></div>
        <div class="card kpi"><div class="label">Încasat</div><div class="value">${lei(incasat)}</div></div>
        <div class="card kpi"><div class="label">Cheltuieli</div><div class="value">${lei(cheltTot)}</div><div class="note"><a href="#/casa">Registru de casă</a></div></div>
        <div class="card kpi"><div class="label">Profit (încasat − cheltuieli)</div><div class="value" style="color:${incasat - cheltTot < 0 ? 'var(--bad)' : 'var(--ok)'}">${lei(incasat - cheltTot)}</div></div>
      </div>
      <div class="card"><h2>Situație pe elevi</h2><div class="table-wrap"><table>
        <tr><th>Elev</th><th class="num">Total notă</th><th class="num">Achitat</th><th class="num">Rest</th><th>Stare</th><th></th></tr>
        ${calc.map(c => `<tr><td><a href="#/elev/${c.sid}">${esc(c.nume)}</a></td><td class="num">${lei(c.total)}</td><td class="num">${lei(c.platit)}</td><td class="num">${lei(Math.max(0, c.sold))}</td>
          <td>${c.sold <= 0 ? '<span class="pill ok">achitat</span>' : c.platit ? '<span class="pill warn">parțial</span>' : '<span class="pill bad">neachitat</span>'}${c.penalizare ? ` <span class="muted">+${lei(c.penalizare)} penalizare</span>` : ''}</td>
          <td class="right">${c.sold > 0 ? `<button class="sm" data-pay="${c.sid}">Încasează</button>` : ''}</td></tr>`).join('')}
      </table></div></div>
      ${vechi.length ? `<div class="card"><h2>Restanțe din lunile anterioare</h2><table><tr><th>Elev</th><th>Luna</th><th class="num">Rest</th><th></th></tr>
        ${vechi.map(c => `<tr><td>${esc(c.nume)}</td><td>${Cal.monthLabel(c.luna)}</td><td class="num">${lei(c.sold)}</td><td class="right"><button class="sm" data-payold="${c.sid}|${c.luna}">Încasează</button></td></tr>`).join('')}</table></div>` : ''}
      <div class="card"><h2>Încasări înregistrate pentru ${Cal.monthLabel(ui.luna)}</h2>
        ${plati.length ? `<table><tr><th>Data</th><th>Elev</th><th class="num">Sumă</th><th>Metodă</th><th>Nr.</th><th>Obs.</th></tr>
        ${plati.map(p => `<tr><td>${Cal.fmtDate(p.data)}</td><td>${esc((Store.student(p.sid) || {}).nume || '?')}</td><td class="num">${lei(p.suma)}</td><td>${esc(p.metoda)}</td><td>${esc(p.nr)}</td><td>${esc(p.obs)}</td></tr>`).join('')}</table>` : '<p class="muted">Nicio încasare.</p>'}
      </div>`;
    bindMonthPicker(v, () => routes.incasari(v));
    $$('[data-pay]', v).forEach(b => b.onclick = () => payDialog(b.dataset.pay, ui.luna, () => routes.incasari(v)));
    $$('[data-payold]', v).forEach(b => b.onclick = () => { const [sid, l] = b.dataset.payold.split('|'); payDialog(sid, l, () => routes.incasari(v)); });
  };

  // ---------- REGISTRU DE CASĂ ----------
  routes.casa = (v) => {
    const intrari = st().plati.filter(p => (p.data || '').startsWith(ui.luna)).map(p => ({ data: p.data, tip: 'in', doc: p.nr, expl: `Încasare ${(Store.student(p.sid) || {}).nume || ''} – ${Cal.monthLabel(p.luna)} (${p.metoda})`, suma: Number(p.suma), metoda: p.metoda }));
    const iesiri = st().cheltuieli.filter(c => (c.data || '').startsWith(ui.luna)).map(c => ({ id: c.id, data: c.data, tip: 'out', doc: c.doc || '', expl: `${c.categorie}${c.descriere ? ' – ' + c.descriere : ''}`, suma: Number(c.suma), metoda: c.metoda || 'numerar' }));
    const all = intrari.concat(iesiri).sort((a, b) => a.data.localeCompare(b.data) || (a.tip === 'in' ? -1 : 1));
    const doarNumerar = ui.doarNumerar !== false;
    const rows = doarNumerar ? all.filter(r => r.metoda === 'numerar') : all;
    // sold inițial = toate mișcările de dinainte de lună
    const prev = st().plati.filter(p => p.data < ui.luna && (!doarNumerar || p.metoda === 'numerar')).reduce((a, p) => a + Number(p.suma), 0)
      - st().cheltuieli.filter(c => c.data < ui.luna && (!doarNumerar || (c.metoda || 'numerar') === 'numerar')).reduce((a, c) => a + Number(c.suma), 0);
    let sold = prev;
    v.innerHTML = `
      <div class="head"><div><h1>Registru de casă</h1><p class="sub">Încasările vin automat din plăți; adăugați aici cheltuielile (salarii, chirie, mâncare, transport, cursuri…)</p></div>
        <div class="toolbar">${monthPicker()}<label class="chk"><input type="checkbox" id="numerar" ${doarNumerar ? 'checked' : ''}> doar numerar</label><button id="exp">Export CSV</button><button class="primary" id="add">+ Cheltuială</button></div></div>
      <div class="table-wrap"><table>
        <tr><th>Data</th><th>Nr. doc.</th><th>Explicație</th><th class="num">Încasări</th><th class="num">Plăți</th><th class="num">Sold</th><th></th></tr>
        <tr><td colspan="5" class="muted">Sold inițial</td><td class="num">${lei(prev)}</td><td></td></tr>
        ${rows.map(r => { sold += r.tip === 'in' ? r.suma : -r.suma; return `<tr><td>${Cal.fmtDate(r.data)}</td><td>${esc(r.doc)}</td><td>${esc(r.expl)}</td><td class="num">${r.tip === 'in' ? lei(r.suma) : ''}</td><td class="num">${r.tip === 'out' ? lei(r.suma) : ''}</td><td class="num">${lei(sold)}</td><td class="right">${r.id ? `<button class="sm danger" data-del="${r.id}">×</button>` : ''}</td></tr>`; }).join('')}
        <tfoot><tr><td colspan="3">Total lună</td><td class="num">${lei(rows.filter(r => r.tip === 'in').reduce((a, r) => a + r.suma, 0))}</td><td class="num">${lei(rows.filter(r => r.tip === 'out').reduce((a, r) => a + r.suma, 0))}</td><td class="num">${lei(sold)}</td><td></td></tr></tfoot>
      </table></div>`;
    bindMonthPicker(v, () => routes.casa(v));
    $('#numerar', v).onchange = e => { ui.doarNumerar = e.target.checked; routes.casa(v); };
    $$('[data-del]', v).forEach(b => b.onclick = () => { if (confirm('Ștergeți cheltuiala?')) { st().cheltuieli = st().cheltuieli.filter(c => c.id !== b.dataset.del); Store.save(); routes.casa(v); } });
    $('#exp', v).onclick = () => { let s2 = prev; download(`registru-casa-${ui.luna}.csv`, csv([['Data', 'Nr. doc', 'Explicatie', 'Incasari', 'Plati', 'Sold'], ['', '', 'Sold initial', '', '', prev], ...rows.map(r => { s2 += r.tip === 'in' ? r.suma : -r.suma; return [Cal.fmtDate(r.data), r.doc, r.expl, r.tip === 'in' ? r.suma : '', r.tip === 'out' ? r.suma : '', s2]; })]), 'text/csv'); };
    $('#add', v).onclick = () => modal(`<h2>Cheltuială nouă</h2><div class="grid g3">
        <label class="f">Data<input type="date" id="cd" value="${Cal.today()}"></label>
        <label class="f">Categorie<input id="cc" list="cat-list"><datalist id="cat-list">${['Salarii', 'Chirie', 'Mâncare', 'Transport / combustibil', 'Profesori opționale', 'Utilități', 'Materiale', 'Taxe și impozite', 'Altele'].map(c => `<option value="${c}">`).join('')}</datalist></label>
        <label class="f">Sumă (lei)<input type="number" id="cs" step="0.01"></label>
        <label class="f">Metodă<select id="cm"><option>numerar</option><option>transfer</option><option>card</option></select></label>
        <label class="f">Nr. document<input id="cn"></label><label class="f">Descriere<input id="cdesc"></label></div>
        <div class="foot"><button id="cancel">Renunță</button><button class="primary" id="ok">Salvează</button></div>`, box => {
      $('#cancel', box).onclick = closeModal;
      $('#ok', box).onclick = () => {
        const suma = Number($('#cs', box).value); if (!suma) return alert('Introduceți suma.');
        st().cheltuieli.push({ id: Store.uid('c'), data: $('#cd', box).value, categorie: $('#cc', box).value || 'Altele', suma, metoda: $('#cm', box).value, doc: $('#cn', box).value, descriere: $('#cdesc', box).value });
        Store.save(); closeModal(); routes.casa(v);
      };
    });
  };

  // ---------- DOCUMENTE ----------
  routes.documente = (v) => {
    const elevi = Store.activeStudents();
    const k = ['fisa', 'contract', 'gdpr', 'regulament'];
    const lbl = { fisa: 'Fișă înscriere', contract: 'Contract', gdpr: 'Acord GDPR', regulament: 'Regulament' };
    v.innerHTML = `
      <div class="head"><div><h1>Documente</h1><p class="sub">Dosarul fiecărui elev. Bifați ce e semnat; generați documentele precompletate cu datele din CRM.</p></div>
        <div class="toolbar"><button data-blank="fisa">Fișă goală</button><button data-blank="contract">Contract gol</button><button data-blank="gdpr">GDPR gol</button></div></div>
      <div class="table-wrap"><table><tr><th>Elev</th>${k.map(x => `<th style="text-align:center">${lbl[x]}</th>`).join('')}<th>Nr. contract</th><th>Generează</th></tr>
        ${elevi.map(s => `<tr><td><a href="#/elev/${s.id}">${esc(s.nume)}</a></td>${k.map(x => `<td style="text-align:center"><input type="checkbox" data-s="${s.id}" data-k="${x}" ${s.documente[x] ? 'checked' : ''}></td>`).join('')}
          <td>${esc(s.documente.nrContract)}${s.documente.dataContract ? ' / ' + Cal.fmtDate(s.documente.dataContract) : ''}</td>
          <td style="white-space:nowrap"><button class="sm" data-g="fisa|${s.id}">Fișă</button> <button class="sm" data-g="contract|${s.id}">Contract</button> <button class="sm" data-g="gdpr|${s.id}">GDPR</button></td></tr>`).join('')}
      </table></div>
      <p class="muted">Datele firmei (sediu, punct de lucru, CUI, administrator) se iau din <a href="#/setari">Setări</a>. Documentele se pot salva ca PDF din fereastra de tipărire.</p>`;
    $$('input[data-k]', v).forEach(cb => cb.onchange = () => { Store.student(cb.dataset.s).documente[cb.dataset.k] = cb.checked; Store.save(); });
    $$('[data-g]', v).forEach(b => b.onclick = () => { const [d, id] = b.dataset.g.split('|'); Docs.print(Docs[d](Store.student(id))); });
    $$('[data-blank]', v).forEach(b => b.onclick = () => Docs.print(Docs[b.dataset.blank](Store.newStudent())));
  };

  // ---------- SETĂRI ----------
  routes.setari = (v) => {
    const S = st().settings;
    const f = (path, label, type = 'text') => `<label class="f">${label}<input type="${type}" data-p="${path}" value="${esc(get(S, path) ?? '')}"></label>`;
    const last = Store.lastSaved();
    v.innerHTML = `
      <div class="head"><div><h1>Setări și backup</h1><p class="sub">Datele stau în acest browser${last ? ' · ultima salvare ' + new Date(last).toLocaleString('ro-RO') : ''}. Faceți export de backup regulat.</p></div></div>
      <div class="card"><h2>Backup și import</h2>
        <div class="toolbar">
          <button class="primary" id="bk">Descarcă backup (JSON)</button>
          <label class="btn">Importă date inițiale / elevi<input type="file" id="imp-merge" accept=".json" hidden></label>
          <label class="btn">Restaurează backup complet<input type="file" id="imp-full" accept=".json" hidden></label>
          <span class="spacer"></span><button class="danger" id="reset">Șterge toate datele</button>
        </div>
        <p class="muted">„Importă date inițiale” adaugă elevii din fișier (cei cu același nume se actualizează). „Restaurează backup” înlocuiește tot cu conținutul backup-ului.</p>
      </div>
      <div class="card"><h2>Tarife</h2><div class="grid g4">
        ${f('tarife.taxaStandard', 'Taxă lunară standard (lei)', 'number')}${f('tarife.masaZi', 'Masă / zi prezență (lei)', 'number')}${f('tarife.transportZi', 'Transport / mic dejun pe zi (lei)', 'number')}${f('tarife.transportScoalaZi', 'Zi transport școală (lei, pentru excepții)', 'number')}
        ${f('tarife.taxaVara', 'Taxă lunară vară (lei)', 'number')}${f('tarife.scadentaZi', 'Scadență (ziua din lună)', 'number')}${f('tarife.penalizareZi', 'Penalizare / zi întârziere', 'number')}${f('tarife.penalizareMax', 'Penalizare maximă / lună', 'number')}
        ${f('startLuna', 'Prima lună facturată în CRM', 'month')}${f('tarife.intarziereOra', 'Taxă întârziere preluare / oră', 'number')}${f('tarife.avansReinscriere', 'Avans reînscriere (lei)', 'number')}${f('tarife.dataSfarsitContract', 'Contractele expiră la', 'date')}
      </div></div>
      <div class="card"><h2>Date firmă (apar pe documente)</h2><div class="grid g3">
        ${f('firma.brand', 'Brand')}${f('firma.denumire', 'Denumire firmă')}${f('firma.cui', 'CUI')}${f('firma.regCom', 'Nr. Reg. Comerțului')}${f('firma.administrator', 'Administrator')}${f('firma.email', 'Email')}
        ${f('firma.telefon', 'Telefon')}${f('firma.iban', 'IBAN (apare pe nota de plată)')}${f('firma.banca', 'Banca')}</div>
        <div class="grid g2" style="margin-top:12px">${f('firma.sediu', 'Sediu social')}${f('firma.punctLucru', 'Punct de lucru')}</div></div>
      <div class="card"><h2>Persoane care preiau copiii de la școală</h2>
        <input id="resp" value="${esc(S.responsabili.join(', '))}"><p class="muted">Separate prin virgulă.</p></div>
      <div class="toolbar"><button class="primary" id="save">Salvează setările</button></div>`;
    $('#save', v).onclick = () => {
      $$('[data-p]', v).forEach(i => set(S, i.dataset.p, i.type === 'number' ? Number(i.value) || 0 : i.value));
      S.responsabili = $('#resp', v).value.split(',').map(x => x.trim()).filter(Boolean);
      Store.save(); toast('Setări salvate');
    };
    $('#bk', v).onclick = () => download(`tic-pitic-backup-${Cal.today()}.json`, Store.exportData(), 'application/json');
    const readFile = (input, mode) => {
      const file = input.files[0]; if (!file) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const obj = JSON.parse(r.result);
          if (mode === 'replace' && !confirm('Restaurarea înlocuiește TOATE datele curente cu cele din backup. Continuați?')) return;
          const res = Store.importData(obj, mode);
          toast(mode === 'replace' ? 'Backup restaurat' : `Import: ${res.adaugati} elevi noi, ${res.actualizati} actualizați`);
          render();
        } catch (e) { alert('Fișier invalid: ' + e.message); }
      };
      r.readAsText(file, 'utf-8');
    };
    $('#imp-merge', v).onchange = e => readFile(e.target, 'merge');
    $('#imp-full', v).onchange = e => readFile(e.target, 'replace');
    $('#reset', v).onclick = () => {
      if (!confirm('Ștergeți TOATE datele din acest browser? Descărcați întâi un backup.')) return;
      if (!confirm('Sigur? Acțiunea nu poate fi anulată.')) return;
      Store.reset(); render();
    };
  };

  render();
  const last = Store.lastSaved();
  if (last) $('#saveState').textContent = 'Salvat local ' + new Date(last).toLocaleString('ro-RO', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
})();
