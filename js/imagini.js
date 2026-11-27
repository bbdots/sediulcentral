/* Notele de plată ca imagini JPG pătrate (1080 × 1080), desenate direct pe canvas – merge și fără internet.
   Mai multe note se descarcă împreună într-o arhivă ZIP. */
(function () {
  const SIZE = 1080;
  const C = { verde: '#2f6f5e', galben: '#f2c14e', verdeDeschis: '#e8f3ee', crem: '#fff8e6', cremBordura: '#e3c776',
    text: '#1f2328', gri: '#6b7078', griDeschis: '#f2f1ee', rosu: '#b3261e', rosuDeschis: '#fbe9e7', maro: '#8a6d1d', ok: '#2e9e6b' };
  const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
  const lei = x => Billing.lei(x);

  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function font(ctx, size, weight = 400) { ctx.font = `${weight} ${size}px ${FONT}`; }
  function fit(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
    return text + '…';
  }
  function wrap(ctx, text, maxW) {
    const words = text.split(' '); const lines = []; let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
    }
    if (line) lines.push(line);
    return lines;
  }

  function draw(c, s) {
    const f = Store.state.settings.firma, t = Store.state.settings.tarife;
    const cv = document.createElement('canvas'); cv.width = SIZE; cv.height = SIZE;
    const ctx = cv.getContext('2d');
    const M = 56, W = SIZE - 2 * M;
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, SIZE, SIZE);

    // ---- antet
    const HH = 168;
    ctx.fillStyle = C.verde; ctx.fillRect(0, 0, SIZE, HH);
    ctx.save(); ctx.globalAlpha = .3; ctx.fillStyle = C.galben;
    ctx.beginPath(); ctx.arc(SIZE - 40, -30, 150, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    rr(ctx, M, 40, 88, 88, 20); ctx.fillStyle = C.galben; ctx.fill();
    ctx.fillStyle = C.verde; font(ctx, 38, 900); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TP', M + 44, 86);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#fff'; font(ctx, 36, 800); ctx.fillText(fit(ctx, f.brand, 560), M + 110, 78);
    font(ctx, 19); ctx.globalAlpha = .88;
    ctx.fillText(fit(ctx, `${f.denumire} · CUI ${f.cui} · ${f.regCom}`, 560), M + 110, 108);
    ctx.fillText(fit(ctx, `${f.punctLucru}`, 560), M + 110, 134);
    ctx.globalAlpha = 1;
    // eticheta notă
    font(ctx, 24, 800); const lbl = 'NOTĂ DE PLATĂ'; const lw = ctx.measureText(lbl).width + 28;
    rr(ctx, SIZE - M - lw, 36, lw, 42, 10); ctx.fillStyle = C.galben; ctx.fill();
    ctx.fillStyle = C.verde; ctx.textAlign = 'right'; ctx.fillText(lbl, SIZE - M - 14, 66);
    ctx.fillStyle = '#fff'; font(ctx, 22, 600); ctx.fillText(Docs.nrNota(c), SIZE - M, 108);
    font(ctx, 18); ctx.globalAlpha = .88; ctx.fillText('Emisă ' + Cal.fmtDate(Cal.today()), SIZE - M, 134); ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // ---- caseta elev
    let y = HH + 30;
    rr(ctx, M, y, W, 96, 16); ctx.fillStyle = C.crem; ctx.fill();
    ctx.setLineDash([7, 5]); ctx.strokeStyle = C.cremBordura; ctx.lineWidth = 2; ctx.stroke(); ctx.setLineDash([]);
    const [an, ln] = c.luna.split('-');
    const cols = [['ELEV', s.nume, 330], ['CLASA', s.clasa || '–', 100], ['LUNA', Cal.monthLabel(c.luna), 290], ['SCADENȚĂ', `${String(t.scadentaZi).padStart(2, '0')}.${ln}.${an}`, 200]];
    let x = M + 24;
    for (const [k, v, w] of cols) {
      ctx.fillStyle = C.maro; font(ctx, 15, 600); ctx.fillText(k, x, y + 36);
      ctx.fillStyle = C.text; font(ctx, 27, 700); ctx.fillText(fit(ctx, v, w - 16), x, y + 72);
      x += w;
    }

    // ---- zile
    y += 116;
    const chips = [[c.zile, 'zile lucrătoare ' + Cal.monthName(c.luna), C.griDeschis, C.text], [c.absente, 'absențe ' + Cal.monthName(c.absLuna), C.rosuDeschis, C.rosu], [c.prezente, 'zile de plată', C.verdeDeschis, C.verde]];
    const cw = (W - 32) / 3;
    chips.forEach(([n, l, bg, fg], i) => {
      const cx = M + i * (cw + 16);
      rr(ctx, cx, y, cw, 78, 16); ctx.fillStyle = bg; ctx.fill();
      ctx.textAlign = 'center'; ctx.fillStyle = fg; font(ctx, 34, 800); ctx.fillText(String(n), cx + cw / 2, y + 42);
      ctx.fillStyle = C.gri; font(ctx, 16); ctx.fillText(l, cx + cw / 2, y + 66);
      ctx.textAlign = 'left';
    });

    // ---- rânduri
    const rows = [];
    rows.push({ sec: 'SERVICII' });
    rows.push({ l: c.tip === 'zilnic' ? 'Taxă afterschool' : 'Taxă lunară afterschool', d: c.tip === 'zilnic' ? `${c.prezente} zile × ${lei(s.tarif.sumaZi)}` : (s.tarif.tip === 'fix' ? 'tarif fix' : ''), v: c.taxa });
    if (c.masa) rows.push({ l: 'Masă', d: `${c.prezente} zile × ${lei(t.masaZi)}`, v: c.masa });
    if (c.transport) rows.push({ l: 'Transport / Mic dejun', d: `${c.prezente} zile × ${lei(t.transportZi)}`, v: c.transport });
    if (c.optionale.length) { rows.push({ sec: 'OPȚIONALE' }); c.optionale.forEach(o => rows.push({ l: o.nume, d: o.detaliu, v: o.suma })); }
    if (c.exceptii) { rows.push({ sec: 'AJUSTĂRI' }); rows.push({ l: 'Excepții', d: c.info, v: c.exceptii, minus: c.exceptii < 0 }); }

    y += 100;
    const totalY = 812;                       // poziția fixă a benzii de total
    const avail = totalY - 16 - y;
    const units = rows.reduce((a, r) => a + (r.sec ? 0.85 : 1), 0);
    const lh = Math.max(26, Math.min(50, avail / units));
    const fs = Math.max(17, Math.min(25, lh * 0.52));
    for (const r of rows) {
      if (r.sec) {
        const h = lh * 0.85;
        ctx.fillStyle = C.verde; font(ctx, Math.max(13, fs * 0.66), 700); ctx.fillText(r.sec, M, y + h * 0.62);
        ctx.fillStyle = C.verdeDeschis; ctx.fillRect(M, y + h * 0.78, W, 3);
        y += h; continue;
      }
      const base = y + lh * 0.66;
      font(ctx, fs, 400); ctx.fillStyle = C.text;
      const label = fit(ctx, r.l, W * 0.5); ctx.fillText(label, M, base);
      let lx = M + ctx.measureText(label).width + 10;
      if (r.d) { font(ctx, fs * 0.72); ctx.fillStyle = C.gri; const d = fit(ctx, r.d, W * 0.72 - lx + M); ctx.fillText(d, lx, base); lx += ctx.measureText(d).width + 10; }
      font(ctx, fs, 700); ctx.fillStyle = r.minus ? C.rosu : C.text; ctx.textAlign = 'right';
      const val = lei(r.v); ctx.fillText(val, SIZE - M, base); const vw = ctx.measureText(val).width; ctx.textAlign = 'left';
      ctx.strokeStyle = '#c9c6be'; ctx.lineWidth = 2; ctx.setLineDash([2, 6]);
      ctx.beginPath(); ctx.moveTo(lx, base - 4); ctx.lineTo(SIZE - M - vw - 12, base - 4); ctx.stroke(); ctx.setLineDash([]);
      y += lh;
    }

    // ---- total
    rr(ctx, M, totalY, W, 92, 18); ctx.fillStyle = C.verde; ctx.fill();
    ctx.fillStyle = '#fff'; font(ctx, 24, 700); ctx.fillText('TOTAL DE PLATĂ', M + 28, totalY + 56);
    ctx.fillStyle = C.galben; font(ctx, 46, 800); ctx.textAlign = 'right'; ctx.fillText(lei(c.total), SIZE - M - 28, totalY + 63); ctx.textAlign = 'left';
    if (c.platit >= c.total && c.total > 0) {
      ctx.save(); ctx.translate(SIZE / 2 + 20, totalY + 10); ctx.rotate(-0.14);
      font(ctx, 34, 900); const sw = ctx.measureText('ACHITAT').width + 36;
      rr(ctx, -sw / 2, -26, sw, 54, 10); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
      ctx.strokeStyle = C.ok; ctx.lineWidth = 5; ctx.stroke();
      ctx.fillStyle = C.ok; ctx.textAlign = 'center'; ctx.fillText('ACHITAT', 0, 13); ctx.restore();
    }

    // ---- subsol
    let fy = totalY + 92 + 34;
    if (c.platit && c.platit < c.total) {
      ctx.fillStyle = '#b5541c'; font(ctx, 21, 700); ctx.textAlign = 'right';
      ctx.fillText(`Achitat: ${lei(c.platit)} · Rest de plată: ${lei(c.sold)}`, SIZE - M, fy); ctx.textAlign = 'left'; fy += 32;
    }
    ctx.fillStyle = C.gri; font(ctx, 16);
    const terms = `Plata se face în avans, în perioada 1–${t.scadentaZi} ale lunii${f.iban ? `, numerar sau în contul ${f.iban}${f.banca ? ' (' + f.banca + ')' : ''}` : ', numerar la sediu'}. Întârzierea atrage penalități de ${t.penalizareZi} lei/zi (max. ${t.penalizareMax} lei/lună).`;
    wrap(ctx, terms, W).slice(0, c.platit && c.platit < c.total ? 2 : 3).forEach((l, i) => ctx.fillText(l, M, fy + i * 22));

    // banda de jos
    const by = SIZE - 52;
    for (let i = 0; i < SIZE; i += 24) { ctx.fillStyle = (i / 24) % 2 ? '#dcebe4' : C.verdeDeschis; ctx.fillRect(i, by, 24, 52); }
    ctx.fillStyle = C.verde; font(ctx, 19, 600); ctx.textAlign = 'center';
    ctx.fillText(`Mulțumim!  ·  ${f.email}  ·  ${f.telefon}`, SIZE / 2, by + 33); ctx.textAlign = 'left';
    return cv;
  }

  const toBlob = cv => new Promise(res => cv.toBlob(res, 'image/jpeg', 0.92));
  const safe = n => n.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const fileName = (c, s) => `Nota-${c.luna}-${safe(s.nume)}.jpg`;

  function save(blob, name) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ---- ZIP minimal (fără compresie; JPG-urile sunt deja comprimate)
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    const enc = new TextEncoder(); const parts = []; const central = []; let off = 0;
    const d = new Date(); const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data), n = f.data.length;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true); h.setUint32(18, n, true); h.setUint32(22, n, true);
      h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(h.buffer, name, f.data);
      const cdh = new DataView(new ArrayBuffer(46));
      cdh.setUint32(0, 0x02014b50, true); cdh.setUint16(4, 20, true); cdh.setUint16(6, 20, true); cdh.setUint16(8, 0, true); cdh.setUint16(10, 0, true);
      cdh.setUint16(12, time, true); cdh.setUint16(14, date, true); cdh.setUint32(16, crc, true); cdh.setUint32(20, n, true); cdh.setUint32(24, n, true);
      cdh.setUint16(28, name.length, true); cdh.setUint32(42, off, true);
      central.push(cdh.buffer, name);
      off += 30 + name.length + n;
    }
    const cdSize = central.reduce((a, p) => a + (p.byteLength ?? p.length), 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, off, true);
    return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
  }

  async function one(s, luna) {
    const c = Billing.calc(s, luna);
    save(await toBlob(draw(c, s)), fileName(c, s));
  }

  async function all(list, luna) {
    const files = [];
    for (const s of list) {
      const c = Billing.calc(s, luna);
      const blob = await toBlob(draw(c, s));
      files.push({ name: fileName(c, s), data: new Uint8Array(await blob.arrayBuffer()) });
    }
    save(zip(files), `Note-de-plata-${luna}.zip`);
    return files.length;
  }

  window.Imagini = { draw, one, all, zip };
})();
