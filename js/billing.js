/* Calculul notei de plată pe elev și lună (înlocuiește foaia "Calcul" + Mail Merge). */
(function () {
  function absences(sid, luna) {
    const m = Store.month(luna);
    const list = m.absente[sid] || [];
    // zilele în care afterschool-ul e închis (dar nu libere legal) contează automat ca absențe
    const auto = Cal.shutWorkingDays(luna).map(d => d.date).filter(d => !list.includes(d));
    if (list.length) return { nr: list.length + auto.length, manual: list.length, auto: auto.length, dates: list.concat(auto).sort(), sursa: 'grilă' };
    if (m.absenteNr[sid] != null) return { nr: (Number(m.absenteNr[sid]) || 0) + auto.length, manual: Number(m.absenteNr[sid]) || 0, auto: auto.length, dates: auto, sursa: 'număr' };
    return { nr: auto.length, manual: 0, auto: auto.length, dates: auto, sursa: '' };
  }

  function zileLucratoare(luna) {
    const m = Store.month(luna);
    return Number(m.zileOverride) || Cal.workingDays(luna).length;
  }

  function calc(s, luna) {
    const T = Store.state.settings.tarife;
    const m = Store.month(luna);
    const aj = m.ajustari[s.id] || {};
    const zile = zileLucratoare(luna);
    // Nota se plătește în avans (1-5 ale lunii): zilele lucrătoare ale lunii curente
    // minus absențele din luna anterioară (regularizare).
    const absLuna = T.absenteLunaAnterioara === false ? luna : Cal.shiftMonth(luna, -1);
    const abs = absences(s.id, absLuna);
    // pentru tarif zilnic se pot introduce direct zilele de prezenta (copil care vine doar unele zile)
    const prezente = aj.prezente != null && aj.prezente !== '' ? Number(aj.prezente) : Math.max(0, zile - abs.nr);
    const t = s.tarif;
    let taxa = 0, masa = 0, transport = 0;
    if (t.tip === 'zilnic') taxa = (Number(t.sumaZi) || 0) * prezente;
    else if (t.tip === 'fix') taxa = Number(t.taxa) || 0;
    else taxa = Number(t.taxa) || T.taxaStandard;
    if (t.masa) masa = T.masaZi * prezente;
    if (t.transport) transport = T.transportZi * prezente;

    const optionale = [];
    for (const [oid, cfg] of Object.entries(s.optionale || {})) {
      const o = Store.optional(oid);
      if (!o) continue;
      const pret = aj.optPret && aj.optPret[oid] != null ? Number(aj.optPret[oid]) : (cfg && cfg.pret != null ? Number(cfg.pret) : o.pret);
      let suma, detaliu = '';
      if (o.tip === 'sedinta') {
        const n = Number((aj.sedinte || {})[oid]) || 0;
        suma = pret * n; detaliu = `${n} ședințe × ${pret} lei`;
      } else suma = pret;
      optionale.push({ id: oid, nume: o.nume, suma, detaliu });
    }
    const totalOpt = optionale.reduce((a, b) => a + b.suma, 0);
    const exceptii = Number(aj.exceptii) || 0;
    const total = taxa + masa + transport + totalOpt + exceptii;
    const platit = Store.state.plati.filter(p => p.sid === s.id && p.luna === luna).reduce((a, p) => a + Number(p.suma), 0);
    const sold = round(total - platit);

    // penalizări de întârziere (doar estimare, conform contractului)
    let penalizare = 0, zileIntarziere = 0;
    const scad = new Date(luna + '-' + String(T.scadentaZi).padStart(2, '0') + 'T23:59:59');
    if (sold > 0 && new Date() > scad) {
      zileIntarziere = Math.floor((Date.now() - scad.getTime()) / 86400000);
      penalizare = Math.min(T.penalizareMax, zileIntarziere * T.penalizareZi);
    }

    return {
      sid: s.id, nume: s.nume, luna, zile, absLuna, absente: abs.nr, absDates: abs.dates, absSursa: abs.sursa, prezente,
      taxa: round(taxa), masa: round(masa), transport: round(transport), optionale, totalOpt: round(totalOpt),
      exceptii, info: aj.info || '', total: round(total), platit: round(platit), sold, penalizare, zileIntarziere,
      tip: t.tip,
    };
  }

  function round(x) { return Math.round(x * 100) / 100; }
  function lei(x) { return (Number(x) || 0).toLocaleString('ro-RO', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + ' lei'; }

  // luna e facturabilă pentru elev dacă e după începutul folosirii CRM-ului și după înscriere
  function billable(s, luna) {
    if (luna < (Store.state.settings.startLuna || '0000-00')) return false;
    if (s.dataInscriere && luna < s.dataInscriere.slice(0, 7)) return false;
    return true;
  }

  function month(luna) { return Store.activeStudents().filter(s => billable(s, luna)).map(s => calc(s, luna)); }

  window.Billing = { calc, month, billable, absences, zileLucratoare, lei };
})();
