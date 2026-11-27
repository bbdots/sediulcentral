/* Calendar: zile lucrătoare, sărbători legale România și zilele în care afterschool-ul e închis. */
(function () {
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

  // Paștele ortodox (algoritmul Meeus pentru calendarul iulian + 13 zile)
  function orthodoxEaster(y) {
    const a = y % 4, b = y % 7, c = y % 19;
    const d = (19 * c + 15) % 30;
    const e = (2 * a + 4 * b - d + 34) % 7;
    const month = Math.floor((d + e + 114) / 31);
    const day = ((d + e + 114) % 31) + 1;
    return addDays(new Date(y, month - 1, day), 13);
  }

  // Sărbători legale (Codul muncii) + închideri conform contractului
  function closedDays(y) {
    const m = new Map();
    const add = (d, why) => m.set(typeof d === 'string' ? d : iso(d), why);
    add(`${y}-01-01`, 'Anul Nou'); add(`${y}-01-02`, 'Anul Nou');
    add(`${y}-01-06`, 'Boboteaza'); add(`${y}-01-07`, 'Sf. Ioan');
    add(`${y}-01-24`, 'Unirea Principatelor');
    const e = orthodoxEaster(y);
    add(addDays(e, -2), 'Vinerea Mare'); add(e, 'Paște'); add(addDays(e, 1), 'Paște');
    add(addDays(e, 49), 'Rusalii'); add(addDays(e, 50), 'Rusalii');
    add(`${y}-05-01`, 'Ziua Muncii'); add(`${y}-06-01`, 'Ziua Copilului');
    add(`${y}-08-15`, 'Sf. Maria'); add(`${y}-11-30`, 'Sf. Andrei');
    add(`${y}-12-01`, 'Ziua Națională'); add(`${y}-12-25`, 'Crăciun'); add(`${y}-12-26`, 'Crăciun');
    return m;
  }

  // Zile în care afterschool-ul e închis conform contractului, dar NU sunt libere legal:
  // rămân zile lucrătoare la calcul și se trec automat ca absențe pentru toți copiii (se scad luna următoare).
  function shutDays(y) {
    const legal = legalDays(y);
    const m = new Map();
    const add = (d, why) => { const k = typeof d === 'string' ? d : iso(d); if (!legal.has(k)) m.set(k, why); };
    add(addDays(orthodoxEaster(y), 2), 'A treia zi de Paște');
    for (let d = 24; d <= 31; d++) add(`${y}-12-${d}`, 'Vacanța de iarnă');
    for (let d = 25; d <= 31; d++) add(`${y}-08-${d}`, 'Igienizare spațiu');
    // punți: sărbătoare marți -> și lunea, joi -> și vinerea
    for (const k of legal.keys()) {
      const d = new Date(k + 'T12:00:00');
      if (d.getDay() === 2) add(addDays(d, -1), 'Punte');
      if (d.getDay() === 4) add(addDays(d, 1), 'Punte');
    }
    return m;
  }

  const cache = {}, cacheShut = {};
  function legalDays(y) { return cache[y] || (cache[y] = closedDays(y)); }
  const closed = legalDays;
  function shut(y) { return cacheShut[y] || (cacheShut[y] = shutDays(y)); }

  // luna: "2026-11" -> [{date:'2026-11-02', dow:1, closed:false, why:''}...] doar zile de luni-vineri
  function monthDays(luna) {
    const [y, mo] = luna.split('-').map(Number);
    const out = [];
    const c = closed(y), sh = shut(y);
    for (let d = new Date(y, mo - 1, 1); d.getMonth() === mo - 1; d = addDays(d, 1)) {
      const dow = d.getDay();
      if (dow === 0 || dow === 6) continue;
      const k = iso(d);
      out.push({ date: k, day: d.getDate(), dow, closed: c.has(k), inchis: sh.has(k), why: c.get(k) || sh.get(k) || '' });
    }
    return out;
  }

  // zile lucrătoare = luni-vineri minus sărbătorile legale
  function workingDays(luna) { return monthDays(luna).filter(d => !d.closed); }
  // zile lucrătoare în care afterschool-ul e închis (absență automată pentru toți)
  function shutWorkingDays(luna) { return monthDays(luna).filter(d => d.inchis && !d.closed); }

  const LUNI = ['Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie', 'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'];
  const ZILE = ['D', 'L', 'Ma', 'Mi', 'J', 'V', 'S'];
  function monthShort(luna) { return LUNI[Number(luna.split('-')[1]) - 1].slice(0, 3).toLowerCase() + '.'; }
  function monthName(luna) { return LUNI[Number(luna.split('-')[1]) - 1].toLowerCase(); }
  function monthLabel(luna) { const [y, m] = luna.split('-').map(Number); return `${LUNI[m - 1]} ${y}`; }
  function currentMonth() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
  function shiftMonth(luna, n) { const [y, m] = luna.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
  function today() { return iso(new Date()); }
  function fmtDate(s) { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; }

  window.Cal = { monthDays, workingDays, shutWorkingDays, monthLabel, monthShort, monthName, currentMonth, shiftMonth, today, fmtDate, iso, LUNI, ZILE, orthodoxEaster };
})();
