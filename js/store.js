/* Stocare date: totul se salvează local în browser (localStorage) + export/import JSON pentru backup. */
(function () {
  const KEY = 'ticpitic-crm-v1';
  const DAYS = ['L', 'Ma', 'Mi', 'J', 'V'];

  const DEFAULTS = {
    version: 1,
    settings: {
      firma: {
        denumire: 'CREATIVE FOLD S.R.L.',
        brand: 'TIC PITIC AFTERSCHOOL',
        cui: '48740001',
        regCom: 'J40/11116/2023',
        sediu: 'Str. Vitan-Bârzești, Nr. 11, Bloc V3, Et. 3, Ap. 72, Sector 4, București',
        punctLucru: 'Str. Soldanului Nr. 67, Sector 4, București',
        email: 'office.ticpiticafterschool@gmail.com',
        telefon: '0722 769 224 / 0790 077 572',
        administrator: 'Dita Georgiana',
        iban: '',
        banca: '',
      },
      tarife: {
        taxaStandard: 900,      // taxa lunară standard (lei)
        masaZi: 20,             // masa / zi de prezență
        transportZi: 10,        // transport / mic dejun pe zi de prezență
        transportScoalaZi: 12,  // valoare zi transport școală (pentru excepții)
        taxaVara: 1300,
        absenteLunaAnterioara: true, // nota lunii L scade absențele din luna L-1
        scadentaZi: 5,          // plata 1-5 ale lunii
        penalizareZi: 10,
        penalizareMax: 200,
        intarziereOra: 20,
        avansReinscriere: 500,
        dataSfarsitContract: '2027-06-30',
      },
      responsabili: ['Geo', 'Cristina', 'Dl Adi', 'Domnul Ghe'],
      startLuna: '',            // prima lună facturată în CRM
    },
    optionale: [
      { id: 'engleza', nume: 'Lb. Engleză', pret: 310, tip: 'lunar', sedinte: 8, orar: { L: '13:00', Ma: '', Mi: '13:30', J: '', V: '' } },
      { id: 'fotbal', nume: 'Fotbal', pret: 250, tip: 'lunar', sedinte: 8, orar: { L: '', Ma: '15:00', Mi: '', J: '15:00', V: '' } },
      { id: 'robotica', nume: 'Robotică', pret: 190, tip: 'lunar', sedinte: 4, orar: { L: '', Ma: '13:30', Mi: '', J: '', V: '' } },
      { id: 'stem', nume: 'STEM', pret: 230, tip: 'lunar', sedinte: 4, orar: { L: '', Ma: '', Mi: '', J: '', V: '' } },
      { id: 'inot', nume: 'Înot', pret: 440, tip: 'lunar', sedinte: 4, orar: { L: '15:00', Ma: '', Mi: '', J: '', V: '' } },
      { id: 'sah', nume: 'Șah', pret: 190, tip: 'lunar', sedinte: 4, orar: { L: '', Ma: '', Mi: '', J: '', V: '15:00' } },
      { id: 'dans', nume: 'Dans', pret: 200, tip: 'lunar', sedinte: 4, orar: { L: '', Ma: '', Mi: '', J: '', V: '' } },
      { id: 'pictura', nume: 'Pictură', pret: 0, tip: 'lunar', sedinte: 4, orar: { L: '', Ma: '', Mi: '', J: '', V: '' } },
      { id: 'karate', nume: 'Karate', pret: 0, tip: 'lunar', sedinte: 4, orar: { L: '', Ma: '', Mi: '', J: '', V: '' } },
      { id: 'dezvoltare', nume: 'Dezvoltare personală (individual)', pret: 100, tip: 'sedinta', sedinte: 0, orar: { L: '', Ma: '', Mi: '', J: '', V: '' } },
    ],
    students: [],
    // luni["2026-11"] = { zileOverride, absente: {sid: [date...]}, absenteNr: {sid: n}, ajustari: {sid: {exceptii, info, sedinte:{opt:n}, optPret:{opt:lei}}}, emise: {sid: {data, total}} }
    luni: {},
    plati: [],      // {id, sid, luna, suma, data, metoda, nr, obs}
    cheltuieli: [], // {id, data, categorie, suma, descriere}
  };

  function newStudent() {
    return {
      id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      nume: '', clasa: '', scoala: '', adresaPreluare: '', responsabil: '',
      program: Object.fromEntries(DAYS.map(d => [d, ''])),
      parinti: [blankParent(), blankParent()],
      invatatoare: { nume: '', tel: '' },
      urgenta: { nume: '', tel: '', relatie: '' },
      autorizati: [{ nume: '', tel: '' }, { nume: '', tel: '' }, { nume: '', tel: '' }],
      cnp: '', dataNasterii: '', cnSerie: '', cnNr: '',
      semnatar: 0,   // care părinte semnează documentele (0 = părinte 1, 1 = părinte 2)
      acte: [],      // fișiere încărcate (metadate; conținutul e în IndexedDB)
      medical: { alergii: '', boli: '', tratament: '', ces: '', comportament: '' },
      optionale: {},
      tarif: { tip: 'standard', taxa: 0, masa: true, transport: true, sumaZi: 0 },
      observatii: '', status: 'activ', dataInscriere: Cal.today(),
      documente: { fisa: false, contract: false, gdpr: false, regulament: false, nrContract: '', dataContract: '' },
    };
  }
  function blankParent() {
    return { nume: '', calitate: '', tel: '', email: '', cnp: '', ciSerie: '', ciNr: '', ciEmitent: '', ciData: '', adresa: '', locMunca: '', functie: '' };
  }

  // completează câmpurile lipsă (date importate / versiuni vechi)
  function normalizeStudent(s) {
    const base = newStudent();
    const out = Object.assign(base, s);
    out.program = Object.assign(base.program, s.program || {});
    out.parinti = (s.parinti && s.parinti.length ? s.parinti : []).map(p => Object.assign(blankParent(), p));
    while (out.parinti.length < 2) out.parinti.push(blankParent());
    out.invatatoare = Object.assign({ nume: '', tel: '' }, s.invatatoare);
    out.urgenta = Object.assign({ nume: '', tel: '', relatie: '' }, s.urgenta);
    out.autorizati = (s.autorizati || []).slice();
    while (out.autorizati.length < 3) out.autorizati.push({ nume: '', tel: '' });
    out.medical = Object.assign(newStudent().medical, s.medical);
    out.tarif = Object.assign({ tip: 'standard', taxa: 0, masa: true, transport: true, sumaZi: 0 }, s.tarif);
    out.documente = Object.assign(newStudent().documente, s.documente);
    out.optionale = s.optionale || {};
    out.acte = s.acte || [];
    out.semnatar = Number(s.semnatar) || 0;
    return out;
  }

  let state;
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? JSON.parse(raw) : null;
    } catch (e) { state = null; }
    if (!state) state = structuredClone(DEFAULTS);
    // migrare / completare
    state.settings = deepMerge(structuredClone(DEFAULTS.settings), state.settings || {});
    state.optionale = state.optionale || structuredClone(DEFAULTS.optionale);
    state.students = (state.students || []).map(normalizeStudent);
    state.luni = state.luni || {};
    state.plati = state.plati || [];
    state.cheltuieli = state.cheltuieli || [];
    if (!state.settings.startLuna) state.settings.startLuna = Cal.currentMonth();
    // transport: excepții pe zile. transport[data][sid] = { skip: 'absent'|'parinte', resp: 'Nume' }
    state.transport = state.transport || {};
    // „Eu” este Cristina; Domnul Ghe e rezerva
    const R = state.settings.responsabili;
    state.settings.responsabili = [...new Set(R.map(r => r === 'Eu' ? 'Cristina' : r).concat(R.includes('Domnul Ghe') ? [] : ['Domnul Ghe']))];
    state.students.forEach(s => {
      if (s.responsabil === 'Eu') s.responsabil = 'Cristina';
      if (s.observatii === 'Responsabil secundar: Cristina') s.observatii = '';
    });
    Object.keys(state.luni).forEach(l => month(l));
    // la prima deschidere încarcă automat datele inițiale (copii, absențe, opționale), dacă fișierul există
    // sau le actualizează când vine o versiune nouă din Excel (păstrând ce s-a completat în CRM)
    const seed = window.TICPITIC_DATE_INITIALE;
    const ver = seed && (seed.versiuneDate || '1');
    if (seed && localStorage.getItem(KEY + '-seeded') !== ver) {
      const res = importData(seed, 'merge');
      localStorage.setItem(KEY + '-seeded', ver);
      window.__importInfo = res;
    }
    return state;
  }

  function deepMerge(a, b) {
    for (const k of Object.keys(b || {})) {
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') a[k] = deepMerge(a[k], b[k]);
      else a[k] = b[k];
    }
    return a;
  }

  let saveTimer;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(state));
        localStorage.setItem(KEY + '-saved', new Date().toISOString());
        const el = document.getElementById('saveState');
        if (el) el.textContent = 'Salvat local ' + new Date().toLocaleTimeString('ro-RO', { hour: '2-digit', minute: '2-digit' });
      } catch (e) {
        alert('Nu s-a putut salva în browser: ' + e.message + '\nFaceți un export de backup din Setări.');
      }
    }, 150);
  }

  function month(luna) {
    if (!state.luni[luna]) state.luni[luna] = {};
    const m = state.luni[luna];
    m.zile = m.zile || {};          // m.zile[sid][data] = 'P' | 'A'
    if (m.absente) {                // migrare din versiunea veche (listă de absențe)
      for (const [sid, list] of Object.entries(m.absente)) for (const d of list) (m.zile[sid] = m.zile[sid] || {})[d] = 'A';
      delete m.absente;
    }
    m.absenteNr = m.absenteNr || {};
    m.ajustari = m.ajustari || {};
    m.emise = m.emise || {};
    return m;
  }

  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }

  // Import: dacă fișierul are "settings" e un backup complet; altfel e un fișier de date inițiale (doar elevi + luni)
  function importData(obj, mode) {
    if (obj.settings && mode === 'replace') {
      localStorage.setItem(KEY, JSON.stringify(obj));
      load(); // re-normalizează
      save();
      return { elevi: state.students.length };
    }
    let added = 0, updated = 0;
    const byName = new Map(state.students.map(s => [key(s.nume), s]));
    const idMap = {};
    for (const s of obj.students || []) {
      const ex = byName.get(key(s.nume));
      if (ex) { idMap[s.id] = ex.id; mergeFromExcel(ex, s); updated++; }
      else { const n = normalizeStudent({ ...s, id: uid('s') }); idMap[s.id] = n.id; state.students.push(n); added++; }
    }
    if (obj.startLuna) state.settings.startLuna = obj.startLuna;
    else {
      const lunile = Object.keys(obj.luni || {}).sort();
      if (lunile[0] && lunile[0] < state.settings.startLuna) state.settings.startLuna = lunile[0];
    }
    for (const [luna, m] of Object.entries(obj.luni || {})) {
      const t = month(luna);
      for (const f of ['zile', 'absenteNr', 'ajustari', 'emise']) {
        for (const [sid, v] of Object.entries(m[f] || {})) t[f][idMap[sid] || sid] = v;
      }
      if (m.zileOverride) t.zileOverride = m.zileOverride;
    }
    for (const p of obj.plati || []) state.plati.push({ ...p, sid: idMap[p.sid] || p.sid });
    for (const c of obj.cheltuieli || []) state.cheltuieli.push(c);
    if (obj.optionale) for (const o of obj.optionale) if (!state.optionale.find(x => x.id === o.id)) state.optionale.push(o);
    save();
    return { adaugati: added, actualizati: updated };
  }
  // Actualizare din Excel: opționalele și tariful vin din tabel (sursa de adevăr);
  // celelalte câmpuri (contacte, program, transportator) se completează doar dacă sunt goale în CRM,
  // ca să nu se piardă ce s-a modificat în CRM.
  function mergeFromExcel(ex, s) {
    const fill = (a, b) => {
      for (const k of Object.keys(b)) {
        const v = b[k];
        if (v && typeof v === 'object' && !Array.isArray(v)) { a[k] = a[k] && typeof a[k] === 'object' ? a[k] : {}; fill(a[k], v); }
        else if (Array.isArray(v)) { v.forEach((x, i) => { if (x && typeof x === 'object') { a[k] = a[k] || []; a[k][i] = a[k][i] || {}; fill(a[k][i], x); } }); }
        else if (v !== '' && v != null && v !== false && (a[k] === '' || a[k] == null)) a[k] = v; // completează doar câmpurile goale
      }
    };
    const { id, optionale, tarif, status, dataInscriere, documente, ...rest } = s;
    fill(ex, rest);
    ex.optionale = optionale || {};
    ex.tarif = Object.assign({ tip: 'standard', taxa: 0, masa: true, transport: true, sumaZi: 0 }, tarif);
  }

  function key(n) { return (n || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); }

  function exportData() { return JSON.stringify(state, null, 1); }
  function reset() { state = structuredClone(DEFAULTS); save(); }

  window.Store = {
    load, save, month, uid, newStudent, normalizeStudent, importData, exportData, reset, DAYS,
    get state() { return state; },
    student(id) { return state.students.find(s => s.id === id); },
    optional(id) { return state.optionale.find(o => o.id === id); },
    activeStudents() { return state.students.filter(s => s.status === 'activ').sort((a, b) => a.nume.localeCompare(b.nume, 'ro')); },
    lastSaved() { return localStorage.getItem(KEY + '-saved'); },
  };
})();
