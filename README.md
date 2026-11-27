# Tic Pitic CRM

CRM pentru afterschool-ul Tic Pitic (Creative Fold S.R.L.). Înlocuiește foile Excel
(ELEVI, Absențe și opționale, Calcul, Mail Merge, Casa în lei) cu o singură aplicație.

## Ce face

| Ecran | Înlocuiește |
|---|---|
| **Elevi**: fișa completă a copilului (date, părinți, contact urgență, persoane autorizate, medical, tarif, opționale, dosar) | `ELEVI.xlsx` → Complet / Contacte, Fișa de înscriere |
| **Preluări de la școală**: cine ia ce copil, de la ce școală, la ce oră, pe fiecare zi, tipăribil | `ELEVI.xlsx` → Complet / Grupe / Transport |
| **Prezență și absențe**: grilă lunară pe zile (sărbătorile și zilele închise sunt calculate automat) | `Absente si optionale.xlsx` |
| **Opționale**: catalog cu prețuri și orar și elevii înscriși | `ELEVI.xlsx` → Optionale |
| **Note de plată**: calcul automat (taxă + masă + transport + opționale ± excepții) și tipărirea tuturor notelor | `Calcul.xlsx` + `Mail Merge.docx` |
| **Încasări și restanțe**: cine a plătit, cine nu, penalități estimate | — |
| **Registru de casă**: încasări + cheltuieli, sold | `Casa in lei.xlsx` |
| **Documente**: fișă de înscriere, contract, acord GDPR precompletate | drafturile din `Acte clienti` |

## Cum se folosește

1. Deschideți `index.html` în browser (dublu-click, nu are nevoie de server sau instalare).
2. **Setări și backup → Importă date inițiale** și alegeți fișierul `tic-pitic-date-initiale.json`.
3. Verificați tarifele din **Setări** (taxă standard, masă/zi, transport/zi).

Datele se salvează **în browserul în care lucrați** (localStorage). Nu pleacă nicăieri.
De aceea:
- faceți regulat **Descarcă backup** din Setări și păstrați fișierul în Drive;
- pe alt calculator: **Restaurează backup complet**.

## Reguli de calcul

- **Nota pe luna L se plătește în avans, între 1 și 5 ale lunii L.** Se iau zilele lucrătoare din L
  și se scad absențele din luna L−1 (regularizare). Exemplu: nota pe decembrie = zile lucrătoare
  decembrie − absențe noiembrie. Absențele se trec în *Prezență și absențe* pe luna în care au avut loc.
- Zile lucrătoare = luni–vineri minus **sărbătorile legale**.
- Zilele în care afterschool-ul e închis conform contractului, dar nu sunt libere legal (24–31 decembrie,
  punți, a treia zi de Paște, ultima săptămână din august), rămân zile lucrătoare și se trec **automat ca
  absențe** pentru toți copiii (marcate „Î” în grilă), deci se scad din nota lunii următoare.
- Numărul de zile lucrătoare se poate seta manual din *Note de plată → Zile lucrătoare*.
- Notele se pot tipări (două pe A4) sau descărca toate ca imagini JPG pătrate 1080 × 1080 (arhivă ZIP).

- Zile lucrătoare = luni–vineri, minus sărbătorile legale, punțile (sărbătoare marți → și lunea liberă,
  joi → și vinerea), 24 dec–1 ian, a treia zi de Paște și ultima săptămână din august (conform contractului).
- Tarif **standard**: taxa din Setări + masă × prezențe + transport × prezențe (fiecare se poate opri per copil).
- Tarif **fix**: suma negociată, fără masă sau transport, dacă nu bifați altfel.
- Tarif **zilnic**: sumă pe zi × prezențe.
- Opționale lunare cu prețul din catalog sau cu prețul special al copilului; cele „per ședință” se înmulțesc
  cu numărul de ședințe introdus în Note de plată.

Datele personale ale copiilor **nu** se încarcă în acest repository (vezi `.gitignore`).
