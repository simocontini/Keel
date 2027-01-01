# Flusso di sviluppo

Persone e agenti AI seguono la stessa macchina a stati. Ogni stato si chiude con
**un risultato verificabile**: uno stato senza il suo risultato non è concluso.

Segui gli otto passi di `AGENTS.md` alla radice del progetto. Scrivi i criteri di accettazione, definisci il contratto OpenAPI e genera gli artefatti prima di scrivere i test che devono fallire. Questa guida dettaglia la classificazione e la revisione.

## 1. Classificare il compito

| Classe | Esempi | Stati obbligatori |
|---|---|---|
| **S — piccolo** | refuso, testo, una correzione o un calcolo circoscritti in non più di 3 file sorgente di una sola area (skill `small-change`) | 0, 3, 4, 5, 7 (il 3 non serve per commenti e testi; + 6 se cambia un comportamento o un testo) |
| **M — funzionalità / correzione** | nuova schermata, nuovo endpoint, correzione più ampia, tutto ciò che riguarda permessi, pagamenti, dati, configurazione o la patch di una dipendenza | tutti gli stati 0–9 (il 2 solo se cambiano contratto o specifica) |
| **L — strutturale** | nuovo modulo o servizio, modifica dello schema, nuova dipendenza, sicurezza/autenticazione, nuova infrastruttura, deroga a un MUST | tutti gli stati + ADR nello stato 2 + revisione del design prima dello stato 4 |

Nel dubbio si sceglie la classe più alta. La classe si indica nel template della PR.

`keel-check` ricava la classe S dal diff, quindi non occorre fidarsi dell'etichetta:

| Classe ricavata | Come si riconosce | Che cosa serve |
|---|---|---|
| Commenti | stesso codice, tolti commenti e formattazione; i commenti che danno istruzioni a uno strumento non contano | i controlli esistenti |
| Testo | solo testo in JSX e nelle etichette `title`, `alt`, `placeholder` e `aria-` | una riga di documentazione |
| Modifica piccola | non più di 3 file sorgente e 80 righe cambiate in una sola area, con un test modificato, senza segni di permessi, pagamenti, dati, route, contratti o configurazione | test, copertura e una riga di documentazione |
| Tutto il resto | | specifica e piano |

Il controllo `specs` stampa la classe e il motivo. `shortPath` in `.framework/config.json` cambia i limiti, aggiunge percorsi e parole sensibili o disattiva il percorso breve. Una funzionalità senza specifica che supera il triplo del limite di righe ne richiede una.

## 2. Stati

```
0 Presa in carico → 1 Analisi → 2 Specifica → 3 Test prima → 4 Implementazione → 5 Verifica
   → 6 Documentazione → 7 Review umana → 8 Rilascio → 9 Apprendimento
                 ↑__________ verifica o review fallita ________|
```

| # | Stato | Cosa succede | Risultato di uscita (chi lo controlla) |
|---|---|---|---|
| 0 | Presa in carico | Riformulare la richiesta, scegliere la classe, elencare i dubbi. Gli agenti chiedono prima di assumere qualcosa di irreversibile. | Issue/task con classe e criteri di accettazione (review) |
| 1 | Analisi | Leggere codice, docs e ADR pertinenti; individuare i livelli coinvolti; trovare test esistenti e funzionalità simili da cui partire. | Piano breve nella descrizione della PR: file, livelli, rischi (review) |
| 2 | Specifica | Scrivere la specifica, poi aggiornare OpenAPI e rigenerare gli artefatti. Includere il piano di migrazione e l’ADR dove applicabili. | Diff su `openapi.yaml` / `docs/features/*` / `docs/adr/*` (review, controlli CI sul contratto) |
| 3 | Test prima | Scrivere test che esprimono i criteri di accettazione e che ora falliscono. Bug: un test che lo riproduce. Refactoring: test di caratterizzazione. | Test che falliscono, committati prima dell'implementazione (review dell'ordine dei commit) |
| 4 | Implementazione | La modifica più piccola che fa passare i test, rispettando livelli, nomi, complessità e commenti. | Codice (eslint, typecheck) |
| 5 | Verifica | Eseguire tutto in locale, poi in CI: typecheck, lint, test, freschezza del contratto, `keel-check all`. Mai aggirare un controllo (SEC-A3). | CI verde (ci-policy) |
| 6 | Documentazione | Pagina della funzionalità, CHANGELOG, README/comandi, glossario, stato degli ADR; oppure un'eccezione `DOC-1`. | Diff della documentazione (`keel-check docs`) |
| 7 | Review umana | Una persona revisiona la PR con la checklist del template. Gli agenti non approvano né uniscono mai le proprie PR. | PR approvata (protezione del branch) |
| 8 | Rilascio | Merge, deploy dalla pipeline, migrazioni dal runner, controllo degli errori. Le azioni in produzione richiedono conferma umana. | Nota di rilascio / log del deploy (review) |
| 9 | Apprendimento | Ogni sorpresa diventa una regola, un test, un lint, un aggiornamento di skill o una voce in `docs/lessons/`. | PR o issue di follow-up (review) |

## 3. Definition of Done (classe M)

- [ ] I criteri di accettazione dello stato 0 sono coperti da test passati in CI.
- [ ] Contratto modificato per primo; codice generato rigenerato; compatibilità verificata.
- [ ] Nessun errore ESLint, nessun nuovo `eslint-disable`, complessità ≤ 15 ovunque.
- [ ] Nuove funzioni esportate documentate (CMT-1); nomi conformi a NAM.
- [ ] Autorizzazione testata per i casi non autorizzato e altro tenant.
- [ ] Nessuna dipendenza nuova senza approvazione (DEP-1); nessun segreto (SEC-3).
- [ ] Documentazione e CHANGELOG aggiornati (DOC-1/2).
- [ ] Review umana approvata.

## 4. Come lo usano gli agenti

- Le skill in `skills/` implementano gli stati 1–6 per i compiti ricorrenti
  (`write-spec`, `plan-work`, `new-feature`, `new-endpoint`, `new-migration`,
  `tdd`, `debug-systematically`, `verify-done`, `review-change`,
  `refactor-complexity`, `update-dependency`, `update-docs`, `security-review`,
  `write-adr`, `adopt-keel`, `bootstrap-mvp`).
- L'agente dichiara lo stato corrente a ogni passo ("Stato 3 — test scritti,
  4 falliscono come previsto"), così la persona può fermarlo in tempo.
- Per le funzionalità usa `write-spec` e `plan-work`. Registra il piano completo prima del primo commit di codice. Se la modifica non riguarda una funzionalità, motivala nella PR. Lo stato 5 usa `verify-done` per collegare ogni criterio a una prova aggiornata. Usa `review-change` per esaminare le modifiche.
- Lo stato 3 segue la skill `tdd`: ogni criterio di accettazione della spec in
  `docs/features/` diventa almeno un test che si vede fallire. La spec resta
  l'unica fonte: nessun piano o elenco di test separato.
- Quando un controllo fallisce o emerge un bug, l'agente cerca la causa con la
  skill `debug-systematically`, chiude ogni bug con un test di regressione,
  oppure si ferma e lo segnala. Non indebolisce il controllo.

## Modifiche guidate

Dopo la configurazione descrivi la modifica in linguaggio naturale. Per una modifica piccola la skill `small-change` la mostra in un messaggio e la esegue dopo il tuo sì. Una modifica a testi o commenti la esegue subito quando la richiesta dice esattamente che cosa cambiare, tranne in modalità `assisted`. Per le altre la skill `guided-change` legge il progetto e prepara una proposta con `write-spec` e `plan-work`. Include obiettivo, rischi, file interessati, passi in ordine e una verifica per ciascun criterio. La proposta resta in chat. Puoi correggerla o annullarla prima che l'agente crei branch, modifichi file, generi contratti o registri commit.

In modalità bilanciata l'approvazione della proposta corrente avvia subito `execute-plan`. L'agente salva il piano nella specifica della funzionalità e inizia dai test. Se cambiano perimetro o rischi, esamina la proposta aggiornata. Nei lavori lunghi riparti dall'ultimo passo verificato e conferma il piano se la conversazione è andata persa. La sola pianificazione si ferma sempre prima dello sviluppo.

Puoi aggiungere la sezione facoltativa `workflow` all'oggetto esistente in `.framework/config.json`. Rivedi le modifiche ai permessi e all'autonomia come il codice. Valgono le impostazioni del branch di destinazione finché la modifica non viene unita: una pull request non può allentare i propri controlli né aumentare la propria autonomia.

```json
{
  "workflow": { "mode": "balanced", "staging": "off", "review": "solo" }
}
```

| Modalità | Approvazione del piano | Sviluppo | PR in bozza | Staging se configurato |
|---|---|---|---|---|
| `assisted` (assistita) | Manuale | Conferma per ogni fase | Manuale | Conferma prima dell'avvio |
| `balanced` (bilanciata, predefinita) | Manuale | Automatico | Automatica | Pipeline esistente |
| `autonomous` (autonoma) | Automatica entro un perimetro chiaro e autorizzato | Automatico | Automatica | Pipeline esistente |

`review` indica chi decide su una pull request. Con `solo` (predefinito) lo sviluppatore la legge e la unisce. Con `team` la approva un'altra persona. `pnpm exec keel protect` mostra le regole GitHub corrispondenti per il branch predefinito.

`staging` accetta `off` (predefinito) o `pipeline`. Con la seconda opzione l'agente riporta l'anteprima già autorizzata per il commit verificato. Keel non installa pipeline di deploy. Proteggi la produzione e richiedi una decisione umana separata per il rilascio. Le regole su ADR, permessi, dipendenze e operazioni distruttive valgono in tutte le modalità.

### Verificare una modifica

- `pnpm exec keel workflow` mostra la configurazione effettiva in JSON senza modificare file. Il controllo del progetto rifiuta opzioni sconosciute.
- Dopo il commit esegui `pnpm exec keel workflow ready --base origin/main` dalla radice. Indica il branch di destinazione effettivo, oppure `main` per un progetto locale. La CLI esegue gli script dichiarati `typecheck`, `lint`, `test`, `build` e l'eventuale `verify:runtime`, poi tutti i controlli Keel. Esegui solo script esaminati in progetti fidati. Usa verifiche isolate e senza richieste interattive. Una modifica a HEAD, alla base o ai file di lavoro invalida il risultato.
- `verify-change` documenta i risultati osservati su UI, API o CLI e, quando opportuno, acquisisce schermate prive di dati sensibili. Se una verifica richiesta fallisce, è bloccata o non è stata eseguita, la consegna si ferma. `deliver-change` aggiorna una sola PR in bozza o riporta il risultato in locale. Distingue lo stato della CI e dell'anteprima per lo stesso SHA.

L'agente gestisce il consenso in chat. La CLI non può autenticarlo. Per imporre le autorizzazioni usa branch protetti e approvazioni di deploy. Per una prova chiedi una piccola modifica e verifica che prima del consenso il branch e il diff restino invariati. Correggi il piano una volta e approva. Controlla il primo test fallito, il comportamento corretto e le prove locali o nella PR. Uno scenario obbligatorio fallito deve bloccare la consegna.

## Piani verificabili

Prima di qualsiasi modifica presenta il piano completo. Includi obiettivo, esclusioni, ipotesi, file, utenti, effetti, rischi, ripristino e destinazione. Ordina le attività per dipendenza. Per ogni criterio indica il test, il comando e il risultato atteso. Per un refuso può bastare una riga. Per lavori lunghi aggiungi fasi con condizioni di ingresso e uscita, parte corrente e prossimo passo. Separa i lavori che puoi consegnare singolarmente. Un cambio di perimetro richiede un nuovo consenso anche in modalità autonoma.

Dopo il consenso conserva testo, numeri, file e verifiche in `docs/features/<funzionalità>.md` prima di modificare il codice. L’esempio mostra le sezioni controllate a verifica conclusa. Parti con caselle vuote ed esiti assenti. Restano valide le sezioni dedicate a obiettivo, ruoli, regole, API e interfaccia.

```markdown
## Criteri di accettazione
1. Il contatore parte da zero.

## Piano
Scope: Contatore iniziale sulla home. Nessun salvataggio.
Risks: La selezione potrebbe sopravvivere al ricaricamento.
Rollback: Ripristinare la pagina statica.
- [x] T1 | 1 | - | src/features/home/home.tsx, src/features/home/home.test.tsx | Mostrare e provare il conteggio iniziale.
- [x] T2 | 1 | T1 | CHANGELOG.md | Provare la pagina e aggiornare le note.

## Prove
- P1 | 1 | src/features/home/home.test.tsx | starts at zero | pnpm test | Aprendo / si legge zero.

## Revisioni
- R1 | Primo contatore.

## Esiti
- P1 | R1 | observed | Conteggio a zero dopo il ricaricamento in Chromium.
```

- Una voce per riga. Separa le colonne con una barra verticale e gli elementi di una lista con virgole. Mantieni le tre etichette tecniche in inglese. Elenca i percorsi esatti, anche di documenti, test, file generati, eliminati e rinominati, con vecchio e nuovo nome. La specifica stessa è implicita.
- Per un’attività indica ID, criteri, dipendenze precedenti o trattino, percorsi e azione. Per una prova indica ID, criteri, file di test o spec JS/TS in Git, titolo letterale di `it` o `test`, comando ed esito atteso. Una prova può coprire più criteri se li verifica davvero. Per un’interazione descrivi anche i passaggi nell’app.
- Con `tests.requireResults: true` il risultato di ogni prova arriva dal report JSON dei test. `keel-check evidence` blocca un test citato che è fallito, è stato saltato o non è partito, e affianca criterio, valore atteso e asserzioni nel riepilogo della CI. La sezione Esiti contiene allora solo ciò che si è osservato nell'app, con lo stato `observed`. Senza report, per ogni prova registra ID, revisione, stato e osservazione. Solo `pass` consente la consegna. Lascia incompleti i controlli falliti, bloccati o non eseguiti. Riparti dalla prima attività da verificare con prerequisiti soddisfatti.
- Per un nuovo accordo mostra la differenza, spiega il motivo, ottieni il consenso e aggiungi la motivazione successiva, ad esempio `- R2 | Aggiungere azzeramento da tastiera.` Conserva lo storico, elimina gli esiti superati e riprova tutto su R2. Spunte ed esiti da soli non richiedono una revisione. Il controllo esamina anche i commit intermedi. Una nota successiva non giustifica una riscrittura precedente.
- Esegui `pnpm exec keel-check specs --base origin/main` sul lavoro registrato per vedere le omissioni. Un piano aperto blocca la consegna. Alla fine esegui `pnpm exec keel workflow ready --base origin/main` con il repository pulito, indicando la destinazione effettiva. Keel non esegue comandi letti dal documento. Il revisore verifica consenso, pertinenza dei test ed esiti reali.

**Aggiornamento.** Le vecchie specifiche invariate e la configurazione iniziale restano valide. Se alla base comune esiste `.framework/project.json`, ogni modifica al codice di una funzionalità richiede una nuova revisione entro il primo commit di codice. I piani modificati sono verificati anche negli altri progetti. Conserva i requisiti precedenti, numerali, adotta il formato e parti da R1. Per una funzionalità futura durante la configurazione iniziale ometti il piano fino allo sviluppo. Una deroga alla vecchia verifica della specifica non annulla gli errori del piano. Dopo la sincronizzazione confronta i modelli locali con `node_modules/@keel/ai-framework/templates/`. Per tornare indietro ripristina insieme versione del pacchetto, lockfile e adattatori corrispondenti.
