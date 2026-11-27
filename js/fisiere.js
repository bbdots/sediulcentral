/* Fișiere încărcate (CI părinți, certificat de naștere, acte semnate) – păstrate în browser, în IndexedDB.
   În datele elevului se ține doar lista (s.acte = [{id, tip, nume, mime, size, data}]); conținutul stă aici. */
(function () {
  const DB = 'ticpitic-fisiere', STORE = 'files';
  const TIPURI = {
    ci_p1: 'CI părinte 1', ci_p2: 'CI părinte 2', cn: 'Certificat de naștere copil',
    contract: 'Contract semnat', fisa: 'Fișă de înscriere semnată', gdpr: 'Acord GDPR semnat', altele: 'Alte documente',
  };
  let dbp;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(STORE, mode); const st = t.objectStore(STORE);
      const out = fn(st);
      t.oncomplete = () => res(out && 'result' in out ? out.result : out);
      t.onerror = () => rej(t.error);
    });
  }
  const put = rec => tx('readwrite', st => st.put(rec));
  const get = id => tx('readonly', st => st.get(id));
  const del = id => tx('readwrite', st => st.delete(id));
  const all = () => tx('readonly', st => st.getAll());

  // pozele mari (telefon) se micșorează la max. 2000 px, JPG – rămân lizibile și ocupă puțin
  function compress(file) {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return Promise.resolve(file);
    return new Promise(res => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, 2000 / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => res(b && b.size < file.size ? b : file), 'image/jpeg', 0.85);
      };
      img.onerror = () => { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  }

  async function add(s, tip, file) {
    const blob = await compress(file);
    const id = Store.uid('f');
    const nume = blob === file ? file.name : file.name.replace(/\.[^.]+$/, '') + '.jpg';
    await put({ id, sid: s.id, tip, nume, mime: blob.type || file.type, blob });
    s.acte = s.acte || [];
    s.acte.push({ id, tip, nume, mime: blob.type || file.type, size: blob.size, data: Cal.today() });
    Store.save();
    return id;
  }
  async function remove(s, id) {
    await del(id);
    s.acte = (s.acte || []).filter(a => a.id !== id);
    Store.save();
  }
  async function open(id) {
    const r = await get(id);
    if (!r) { alert('Fișierul nu se găsește în acest browser (poate a fost încărcat pe alt calculator – restaurați backup-ul de acolo).'); return; }
    const url = URL.createObjectURL(r.blob);
    const w = window.open(url, '_blank');
    if (!w) { const a = document.createElement('a'); a.href = url; a.download = r.nume; a.click(); }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function thumb(id) {
    const r = await get(id);
    return r && r.mime.startsWith('image/') ? URL.createObjectURL(r.blob) : null;
  }

  // pentru backup: fișierele ca base64
  const toB64 = blob => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
  async function exportAll() {
    const list = await all();
    return Promise.all(list.map(async r => ({ id: r.id, sid: r.sid, tip: r.tip, nume: r.nume, mime: r.mime, dataUrl: await toB64(r.blob) })));
  }
  async function importAll(list) {
    for (const r of list || []) {
      const blob = await (await fetch(r.dataUrl)).blob();
      await put({ id: r.id, sid: r.sid, tip: r.tip, nume: r.nume, mime: r.mime, blob });
    }
  }

  window.Fisiere = { TIPURI, add, remove, open, thumb, exportAll, importAll };
})();
