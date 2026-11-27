/* Documente tipăribile, precompletate din fișa elevului: notă de plată, fișă de înscriere, contract, acord GDPR. */
(function () {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const F = () => Store.state.settings.firma;
  const T = () => Store.state.settings.tarife;
  const fill = (v, w) => v ? `<b>${esc(v)}</b>` : `<span class="fill" style="min-width:${w || 140}px">&nbsp;</span>`;
  const lei = x => Billing.lei(x);

  function header() {
    const f = F();
    return `<div class="hdr"><b>${esc(f.brand)} – ${esc(f.denumire)}</b><br>
      Sediu social: ${esc(f.sediu)}<br>Punct de lucru: ${esc(f.punctLucru)}<br>
      Email: ${esc(f.email)} | Tel: ${esc(f.telefon)}</div>`;
  }

  // număr notă: NP-AAAALL-NN, NN = poziția elevului în lista alfabetică (stabil pe lună)
  function nrNota(c) {
    const idx = Store.activeStudents().findIndex(x => x.id === c.sid);
    return `NP ${c.luna.replace('-', '')}-${String(idx + 1).padStart(2, '0')}`;
  }

  function nota(c, s) {
    const f = F(), t = T();
    const [an, ln] = c.luna.split('-');
    const scadenta = `${String(t.scadentaZi).padStart(2, '0')}.${ln}.${an}`;
    const item = (label, detail, val, cls = '') => `<div class="r-item ${cls}"><span class="r-lbl">${label}${detail ? ` <small>${detail}</small>` : ''}</span><span class="r-dots"></span><span class="r-val">${val}</span></div>`;
    const items = [];
    items.push(item(c.tip === 'zilnic' ? 'Taxă afterschool' : 'Taxă lunară afterschool', c.tip === 'zilnic' ? `${c.prezente} zile × ${lei(s.tarif.sumaZi)}` : (s.tarif.tip === 'fix' ? 'tarif fix' : ''), lei(c.taxa)));
    if (c.masa) items.push(item('Masă', `${c.prezente} zile × ${lei(t.masaZi)}`, lei(c.masa)));
    if (c.transport) items.push(item('Transport / Mic dejun', `${c.prezente} zile × ${lei(t.transportZi)}`, lei(c.transport)));
    const opt = c.optionale.map(o => item(o.nume, o.detaliu, lei(o.suma), 'opt'));
    const exc = c.exceptii ? item('Excepții', c.info ? esc(c.info) : '', lei(c.exceptii), c.exceptii < 0 ? 'minus' : '') : '';
    const status = c.platit >= c.total && c.total > 0
      ? '<div class="r-stamp">ACHITAT</div>'
      : '';
    return `<div class="receipt">
      <div class="r-head">
        <div class="r-logo">TP</div>
        <div class="r-brand"><div class="r-name">${esc(f.brand)}</div>
          <div class="r-firm">${esc(f.denumire)} · CUI ${esc(f.cui)} · ${esc(f.regCom)}</div>
          <div class="r-firm">${esc(f.punctLucru)} · ${esc(f.telefon)}</div></div>
        <div class="r-doc"><div class="r-title">NOTĂ DE PLATĂ</div><div class="r-date">Emisă ${Cal.fmtDate(Cal.today())}</div></div>
      </div>
      <div class="r-body">
        <div class="r-info">
          <div><span>Elev</span><b>${esc(s.nume)}</b></div>
          <div><span>Clasa</span><b>${esc(s.clasa) || '–'}</b></div>
          <div><span>Luna</span><b>${esc(Cal.monthLabel(c.luna))}</b></div>
          <div><span>Scadență</span><b>${scadenta}</b></div>
          <div class="r-days"><i>${c.zile}<small>zile ${Cal.monthShort(c.luna)}</small></i><i class="abs">${c.absente}<small>abs. ${Cal.monthShort(c.absLuna)}</small></i><i class="pres">${c.prezente}<small>zile de plată</small></i></div>
        </div>
        <div class="r-sec">Servicii</div>
        ${items.join('')}
        ${opt.length ? `<div class="r-sec">Opționale</div>${opt.join('')}` : ''}
        ${exc ? `<div class="r-sec">Ajustări</div>${exc}` : ''}
        ${!c.exceptii && c.info ? `<div class="r-note">${esc(c.info)}</div>` : ''}
        <div class="r-total"><span>TOTAL DE PLATĂ</span><b>${lei(c.total)}</b>${status}</div>
        ${c.platit && c.platit < c.total ? `<div class="r-paid">Achitat: ${lei(c.platit)} · <b>Rest de plată: ${lei(c.sold)}</b></div>` : ''}
        <div class="r-foot">
          <div class="r-terms">Plata se face în avans, în perioada 1–${t.scadentaZi} ale lunii, numerar la sediu${f.iban ? ` sau prin transfer în contul <b>${esc(f.iban)}</b>${f.banca ? ' (' + esc(f.banca) + ')' : ''}, cu mențiunea „${esc(s.nume)} – ${esc(Cal.monthLabel(c.luna))}”` : ''}.
            Întârzierea atrage penalități de ${t.penalizareZi} lei/zi (max. ${t.penalizareMax} lei/lună).</div>
          <div class="r-sign"><div><span></span>Întocmit</div><div><span></span>Am primit, părinte</div></div>
        </div>
      </div>
      <div class="r-thanks">Mulțumim! · ${esc(f.email)}</div>
    </div>`;
  }

  // părintele care semnează documentele
  function signer(s) { return s.parinti[s.semnatar || 0] || s.parinti[0] || {}; }

  // CNP românesc: verificare cifră de control + data nașterii
  function cnpInfo(cnp) {
    cnp = String(cnp || '').trim();
    if (!/^\d{13}$/.test(cnp)) return { valid: false };
    const k = '279146358279'; let sum = 0;
    for (let i = 0; i < 12; i++) sum += +cnp[i] * +k[i];
    let c = sum % 11; if (c === 10) c = 1;
    const sec = +cnp[0], yy = cnp.slice(1, 3), mm = cnp.slice(3, 5), dd = cnp.slice(5, 7);
    const sec2 = { 1: '19', 2: '19', 3: '18', 4: '18', 5: '20', 6: '20' }[sec];
    return { valid: c === +cnp[12], dataNasterii: sec2 ? `${sec2}${yy}-${mm}-${dd}` : '' };
  }

  // ce lipsește ca documentele să iasă complet completate
  function missing(s) {
    const p = signer(s), out = [];
    const need = (v, label) => { if (!String(v || '').trim()) out.push(label); };
    need(s.nume, 'nume copil'); need(s.cnp, 'CNP copil'); need(s.dataNasterii, 'data nașterii copil');
    need(s.clasa, 'clasa'); need(s.scoala, 'școala');
    if (s.cnp && !cnpInfo(s.cnp).valid) out.push('CNP copil invalid');
    const ps = `părinte semnatar (${(s.semnatar || 0) + 1})`;
    need(p.nume, `nume ${ps}`); need(p.cnp, `CNP ${ps}`); need(p.ciSerie, `serie CI ${ps}`); need(p.ciNr, `nr. CI ${ps}`);
    need(p.adresa, `domiciliu ${ps}`); need(p.tel, `telefon ${ps}`); need(p.email, `email ${ps}`);
    if (p.cnp && !cnpInfo(p.cnp).valid) out.push(`CNP ${ps} invalid`);
    need(s.urgenta.nume, 'contact de urgență'); need(s.urgenta.tel, 'telefon contact de urgență');
    need(s.invatatoare.nume, 'învățătoare'); need(s.invatatoare.tel, 'telefon învățătoare');
    if (!s.autorizati.some(a => a.nume)) out.push('persoane autorizate să preia copilul');
    need(s.documente.nrContract, 'nr. contract'); need(s.documente.dataContract, 'data contractului');
    const acte = (s.acte || []).map(a => a.tip);
    if (!acte.includes('ci_p' + ((s.semnatar || 0) + 1))) out.push(`copie CI ${ps}`);
    if (!acte.includes('cn')) out.push('copie certificat de naștere');
    return out;
  }

  function fisa(s) {
    const p = s.parinti;
    const par = (x, i) => `<p><b>Părinte ${i} / Tutore ${i}</b>${x.calitate ? ` (${esc(x.calitate)})` : ''}<br>
      Nume și prenume: ${fill(x.nume, 260)} CNP: ${fill(x.cnp, 160)}<br>
      ${x.ciSerie || x.ciNr ? `CI seria ${fill(x.ciSerie, 40)} nr. ${fill(x.ciNr, 80)}${x.ciEmitent ? `, eliberată de ${esc(x.ciEmitent)}` : ''}${x.ciData ? ` la ${esc(Cal.fmtDate(x.ciData))}` : ''}<br>` : ''}
      Telefon: ${fill(x.tel)} Email: ${fill(x.email, 200)}<br>Adresă domiciliu: ${fill(x.adresa, 400)}<br>
      Loc de muncă: ${fill(x.locMunca, 220)} Funcție: ${fill(x.functie)}</p>`;
    const m = s.medical;
    const yn = v => v ? `☒ Da (${esc(v)})` : '☐ Da ☐ Nu';
    return `<div class="doc">${header()}<h1>FIȘĂ DE ÎNSCRIERE</h1>
      <h2>1. DATE COPIL</h2>
      <p>Nume și prenume: ${fill(s.nume, 260)} CNP: ${fill(s.cnp, 160)}<br>
      Data nașterii: ${fill(Cal.fmtDate(s.dataNasterii))} Clasa: ${fill(s.clasa, 60)} Școala: ${fill(s.scoala, 220)}</p>
      <h2>2. INFORMAȚII MEDICALE ȘI PSIHOLOGICE</h2>
      <p>Alergii cunoscute: ${fill(m.alergii, 400)}<br>Boli cronice / diagnostic medical: ${fill(m.boli, 340)}<br>
      Necesită tratament pe durata programului? ${yn(m.tratament)}<br>
      Cerințe educaționale speciale (CES)? ${yn(m.ces)}<br>
      Tulburări de comportament / ticuri / anxietate / alte mențiuni: ${fill(m.comportament, 260)}</p>
      <h2>3. DATE PĂRINTE / TUTORE LEGAL</h2>${par(p[0], 1)}${par(p[1] || {}, 2)}
      <h2>4. CONTACT DE URGENȚĂ (altă persoană decât părintele)</h2>
      <p>Nume și prenume: ${fill(s.urgenta.nume, 260)} Telefon: ${fill(s.urgenta.tel)}<br>Grad de rudenie / legătură: ${fill(s.urgenta.relatie, 260)}</p>
      <h2>5. DATE CONTACT ÎNVĂȚĂTOR / DIRIGINTE</h2>
      <p>Nume și prenume: ${fill(s.invatatoare.nume, 260)} Telefon: ${fill(s.invatatoare.tel)}</p>
      <h2>6. PERSOANE AUTORIZATE PENTRU PRELUAREA COPILULUI</h2>
      <p>${s.autorizati.slice(0, 3).map((a, i) => `${i + 1}. ${fill(a.nume, 300)} Telefon: ${fill(a.tel)}`).join('<br>')}</p>
      <h2>7. DECLARAȚIE</h2>
      <p>Declar pe propria răspundere că informațiile furnizate sunt reale, complete și conforme cu realitatea.
      Îmi asum responsabilitatea pentru eventualele consecințe generate de omiterea unor date medicale, comportamentale sau juridice.
      Declar că am luat la cunoștință conținutul Regulamentului de Ordine Interioară al ${esc(F().brand)} - ${esc(F().denumire)} și mă angajez să îl respect.
      Prin furnizarea datelor altor persoane (contact de urgență / persoane autorizate să preia minorul), declar că am consimțământul acestora pentru utilizarea datelor lor
      în scopul exclusiv al organizării activității și al siguranței minorului, conform GDPR.</p>
      <div class="sig"><div>Data completării:<br><br>${fill('', 120)}</div><div>Semnătura părintelui / tutorelui legal:<br><br>${fill('', 200)}</div></div>
    </div>`;
  }

  function contract(s) {
    const f = F(), t = T(), p = signer(s), d = s.documente;
    const sf = Cal.fmtDate(t.dataSfarsitContract);
    const sec = (title, body) => `<h2>${title}</h2>${body}`;
    return `<div class="doc">${header()}
      <p>Nr. ${fill(d.nrContract, 60)} / ${fill(Cal.fmtDate(d.dataContract), 100)}</p>
      <h1>CONTRACT DE ȘCOLARIZARE<br><small>Afterschool</small></h1>
      <p>${esc(f.denumire)}, cu sediul social în ${esc(f.sediu)}, înregistrată la Registrul Comerțului sub nr. ${esc(f.regCom)}, având CUI ${esc(f.cui)},
      reprezentată legal prin administrator ${esc(f.administrator)}, având punct de lucru în ${esc(f.punctLucru)}, unde se desfășoară activitatea afterschool-ului „Tic Pitic”, denumită în continuare „Prestatorul”,</p>
      <p>și</p>
      <p>${fill(p.nume, 260)}, domiciliat(ă) în ${fill(p.adresa, 380)}, identificat(ă) cu CI seria ${fill(p.ciSerie, 50)} nr. ${fill(p.ciNr, 90)}, CNP ${fill(p.cnp, 160)},
      în calitate de reprezentant legal al minorului ${fill(s.nume, 240)}, denumit(ă) în continuare „Beneficiarul”.</p>
      <p>Părțile convin să încheie prezentul contract cu respectarea prevederilor legale în vigoare.</p>
      ${sec('I. DEFINIȚII', `<p>Prestator – entitatea juridică ce furnizează servicii educaționale de tip afterschool în baza prezentului contract.<br>
        Beneficiar – părintele sau tutorele legal care contractează serviciile pentru un minor.<br>
        Minor – copilul beneficiarului, care beneficiază de serviciile oferite de Prestator.<br>
        Contract – prezentul acord, încheiat între părți, în forma sa completată și semnată.</p>`)}
      ${sec('II. OBIECTUL CONTRACTULUI', `<p>Prestatorul se obligă să furnizeze Beneficiarului, pentru minor, servicii educaționale și de îngrijire de tip afterschool, constând în preluarea de la școală (dacă este cazul), supravegherea zilnică, sprijinirea în efectuarea temelor, organizarea de activități recreative, asigurarea mesei și gustării, transportul opțional și comunicarea periodică cu părintele.</p>`)}
      ${sec('III. DURATA CONTRACTULUI', `<p>Prezentul contract este valabil de la ${fill(Cal.fmtDate(d.dataContract || s.dataInscriere), 100)} până la ${esc(sf)}, cu posibilitate de reînnoire condiționată de achitarea unui avans de ${t.avansReinscriere} lei pentru anul următor.</p>`)}
      ${sec('IV. OBLIGAȚIILE PĂRȚILOR', `<p><b>Obligațiile Prestatorului:</b><br>- furnizarea serviciilor la standarde profesionale;<br>- informarea părinților asupra evoluției minorului;<br>- siguranța minorului;<br>- predarea minorului doar persoanelor autorizate;<br>- refuzul accesului în caz de boală vizibilă sau comportamente periculoase.</p>
        <p><b>Obligațiile Beneficiarului:</b><br>- respectarea regulamentului intern;<br>- plata la termen a taxelor;<br>- comunicarea prin adresa ${esc(f.email)};<br>- notificarea absențelor cu minim 24h înainte;<br>- preluarea minorului la timp (până la ora 18:00);<br>- despăgubirea eventualelor daune provocate de minor.</p>`)}
      ${sec('V. PROGRAM ȘI ZILE LIBERE', `<p>Prestatorul nu desfășoară activitate în următoarele perioade:<br>– zilele de sărbători legale, conform legislației muncii în vigoare;<br>– zilele declarate ca punte, în situațiile în care o zi liberă legală cade într-o zi de marți sau joi, urmând ca activitatea să fie suspendată și în ziua de luni, respectiv vineri aferentă;<br>– perioada 24 decembrie – 1 ianuarie (vacanță de iarnă);<br>– a treia zi de Paște;<br>– ultima săptămână a lunii august, destinată deratizării, dezinsecției și igienizării spațiului.</p><p>Datele exacte ale acestor perioade vor fi comunicate Beneficiarului prin mijloacele oficiale de comunicare ale Prestatorului.</p>`)}
      ${sec('VI. PREȚUL ȘI CONDIȚII DE PLATĂ', `<p>Taxa lunară convenită: <b>${s.tarif.tip === 'zilnic' ? s.tarif.sumaZi + ' lei / zi de prezență' : (s.tarif.taxa || t.taxaStandard) + ' lei'}</b>${s.tarif.masa ? ', la care se adaugă masa (' + t.masaZi + ' lei / zi de prezență)' : ''}${s.tarif.transport ? ' și transportul / micul dejun (' + t.transportZi + ' lei / zi de prezență)' : ''}. Pentru perioada vacanței de vară, taxa lunară este de ${t.taxaVara} lei.</p>
        <p>Taxa lunară se achită integral, indiferent de prezența minorului, pe toată durata contractuală, cu excepția cazurilor de încetare a contractului conform prevederilor Art. VIII.</p>
        <p>Neutilizarea serviciilor din motive personale nu exonerează Beneficiarul de obligația de plată.</p>
        <p>Plata se efectuează în avans, pentru luna în curs, în perioada 1–${t.scadentaZi} ale fiecărei luni.</p>
        <p>Întârzierea la plată atrage penalități de întârziere în cuantum de ${t.penalizareZi} lei pentru fiecare zi calendaristică de întârziere, fără a putea depăși ${t.penalizareMax} lei/lună.</p>
        <p>După împlinirea unui termen de 15 zile de la scadență, Prestatorul își rezervă dreptul de a suspenda accesul minorului la serviciile afterschool până la achitarea integrală a debitului restant.</p>
        <p>În cazul în care întârzierea la plată depășește 31 de zile calendaristice, contractul poate fi considerat reziliat de plin drept, fără a fi necesară intervenția instanței, notificarea fiind considerată prealabilă în baza prezentei clauze.</p>`)}
      ${sec('VII. ÎNTÂRZIERI LA PRELUARE', `<p>Întârzierea preluării minorului după ora 18:00 atrage obligația Beneficiarului de a achita o taxă suplimentară de ${t.intarziereOra} lei pentru fiecare oră sau fracțiune de oră începută, începând cu minutul 10 de întârziere.</p>`)}
      ${sec('VIII. ÎNCETAREA CONTRACTULUI', `<p>Contractul poate înceta prin acordul părților, prin denunțare unilaterală cu notificare prealabilă transmisă cu minim 30 de zile calendaristice înainte de data încetării, prin neexecutarea obligațiilor contractuale de către una dintre părți sau prin comportament grav inadecvat al minorului ori al Beneficiarului.</p>
        <p>Prestatorul își rezervă dreptul de a denunța unilateral prezentul contract, fără motivare, cu notificare scrisă transmisă Beneficiarului cu minimum 30 de zile calendaristice înainte de data încetării.</p>
        <p>Beneficiarul are dreptul de a solicita încetarea contractului înainte de termen, cu notificare scrisă transmisă Prestatorului cu cel puțin 30 zile calendaristice anterior datei dorite pentru încetare.</p>
        <p>În cazul în care părintele solicită modificarea adresei de preluare/livrare sau a programului de transport agreat inițial, iar această modificare nu mai poate fi onorată de către Prestator din motive logistice sau operaționale, Prestatorul își rezervă dreptul de a refuza oferirea serviciului de transport.</p>`)}
      ${sec('IX. RĂSPUNDERE ȘI LIMITĂRI', `<p>Beneficiarul răspunde material pentru prejudiciile cauzate de minor, din culpă sau cu intenție, în limita valorii prejudiciului constatat.</p><p>Prestatorul nu poate fi tras la răspundere pentru accidente minore (ex. zgârieturi, vânătăi, loviri ușoare) survenite în timpul desfășurării activităților în condiții normale de siguranță, supraveghere și respectare a regulilor interne.</p>`)}
      ${sec('X. COMUNICARE OFICIALĂ', `<p>Toate comunicările oficiale între părți se vor realiza exclusiv prin e-mail, la adresa: ${esc(f.email)}. Comunicările efectuate prin alte mijloace (ex. telefon, mesaje instant, aplicații mobile) nu au valoare juridică și nu produc efecte în relația contractuală.</p>`)}
      ${sec('XI. FORȚA MAJORĂ', `<p>Niciuna dintre părți nu va fi considerată responsabilă pentru neexecutarea totală sau parțială a obligațiilor sale, dacă aceasta este cauzată de un eveniment de forță majoră, așa cum este definit de legislația română în vigoare.</p><p>Partea afectată de forță majoră este obligată să notifice cealaltă parte în termen de 5 zile lucrătoare de la apariția evenimentului. Dacă situația de forță majoră se prelungește mai mult de 30 de zile, oricare dintre părți poate rezilia contractul cu notificare scrisă.</p>`)}
      ${sec('XII. LITIGII', `<p>Eventualele litigii născute din interpretarea sau executarea prezentului contract vor fi soluționate pe cale amiabilă. În caz de eșec, acestea vor fi înaintate spre soluționare instanțelor judecătorești competente de la sediul Prestatorului.</p>`)}
      ${sec('XIII. CLAUZE FINALE', `<p>Prezentul contract a fost încheiat astăzi, ${fill(Cal.fmtDate(d.dataContract), 100)}, în două exemplare originale, câte unul pentru fiecare parte.</p>
        <p>Prin semnarea prezentului contract, părintele/tutorele legal își exprimă acordul ca minorul să fie preluat și transportat de către personalul ${esc(f.brand)}, în condițiile stabilite de Prestator și comunicate în prealabil.</p>
        <p>Regulamentul de Ordine Interioară face parte integrantă din prezentul contract. Prin semnarea prezentului contract, Beneficiarul confirmă că a luat la cunoștință conținutul regulamentului, îl acceptă în totalitate și se obligă să îl respecte.</p>
        <p>Părțile declară că au luat la cunoștință toate clauzele contractuale și le acceptă în mod expres, inclusiv pe cele referitoare la încetarea contractului, penalități, zile libere și răspundere contractuală.</p>`)}
      <div class="sig"><div><b>BENEFICIAR</b><br>Părinte / Tutore legal al minorului<br>${esc(s.nume)}<br><br>${p.nume ? esc(p.nume) : fill('', 200)}</div>
      <div><b>PRESTATOR</b><br>${esc(f.denumire)}<br>Prin Administrator,<br><br>${esc(f.administrator)}</div></div>
    </div>`;
  }

  function gdpr(s) {
    const f = F(), p = signer(s);
    return `<div class="doc">${header()}
      <h1>Formular de Consimțământ pentru Prelucrarea Datelor cu Caracter Personal și Acord privind Utilizarea Imaginilor</h1>
      <p>Subsemnatul/Subsemnata, ${fill(p.nume, 260)}, cu domiciliul în ${fill(p.adresa, 360)}, având CNP ${fill(p.cnp, 160)}, telefon ${fill(p.tel)}, email ${fill(p.email, 200)},
      în calitate de părinte / tutore legal al minorului ${fill(s.nume, 240)}, elev în clasa ${fill(s.clasa, 50)} la școala ${fill(s.scoala, 220)},</p>
      <p>îmi exprim acordul liber și informat ca datele mele personale și cele ale minorului, furnizate în relația contractuală cu ${esc(f.denumire)}, să fie colectate și prelucrate de către aceasta, în următoarele scopuri:<br>
      - gestionarea prezenței minorului în cadrul afterschool-ului „Tic Pitic”;<br>- comunicarea cu părintele/tutorele legal în legătură cu activitatea copilului;<br>
      - intervenții în situații medicale de urgență;<br>- evidențe contabile, fiscale și administrative;<br>- transmiterea de informări legate de activități, program, plăți.</p>
      <p>Datele vor fi stocate pe durata contractului și pentru o perioadă ulterioară de 3 ani, în condiții de securitate, conform legislației GDPR.</p>
      <p>De asemenea, îmi exprim acordul ca imaginea minorului să fie utilizată în fotografii și materiale video realizate în cadrul activităților afterschool-ului „Tic Pitic” și publicate pe:<br>
      - site-ul oficial www.ticpitic.ro;<br>- pagina de Facebook https://www.facebook.com/TicPiticAfterschool;<br>- materiale de promovare realizate de ${esc(f.denumire)}.</p>
      <p>Înțeleg că pot retrage acest acord oricând, printr-o solicitare scrisă transmisă la adresa de email: ${esc(f.email)}.</p>
      <p>Am fost informat(ă) cu privire la drepturile mele conferite de Regulamentul (UE) 2016/679, inclusiv dreptul de acces, rectificare, ștergere, opoziție, restricționare a prelucrării și portabilitate a datelor.</p>
      <div class="sig"><div>Data:<br><br>${fill('', 120)}</div><div>Semnătura părintelui/tutorelui legal:<br><br>${fill('', 200)}</div></div>
    </div>`;
  }

  function print(html) {
    document.getElementById('print-area').innerHTML = html;
    setTimeout(() => window.print(), 50);
  }

  window.Docs = { nota, nrNota, fisa, contract, gdpr, print, esc, signer, cnpInfo, missing };
})();
