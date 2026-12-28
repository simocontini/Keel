# Flusso di sviluppo

Persone e agenti AI seguono la stessa macchina a stati. Ogni stato si chiude con
**un risultato verificabile**: uno stato senza il suo risultato non è concluso.

Segui gli otto passi di `AGENTS.md` alla radice del progetto. Scrivi i criteri di accettazione, definisci il contratto OpenAPI e genera gli artefatti prima di scrivere i test che devono fallire. Questa guida dettaglia la classificazione e la revisione.

## 1. Classificare il compito

| Classe | Esempi | Stati obbligatori |
|---|---|---|
| **S — piccolo** | refuso, testo, valore di configurazione, patch di una dipendenza, rinomina interna a un modulo | 0, 4, 5, 7 (+ 6 se visibile all'utente; + 2 quando tocca il codice di una funzionalità senza una spec valida) |
| **M — funzionalità / correzione** | nuova schermata, nuovo endpoint, correzione di un bug, cambio di comportamento | tutti gli stati 0–9 (il 2 solo se cambiano contratto o specifica) |
| **L — strutturale** | nuovo modulo o servizio, modifica dello schema, nuova dipendenza, sicurezza/autenticazione, nuova infrastruttura, deroga a un MUST | tutti gli stati + ADR nello stato 2 + revisione del design prima dello stato 4 |

Nel dubbio si sceglie la classe più alta. La classe si indica nel template della PR.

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
| 6 | Documentazione | Pagina della funzionalità, CHANGELOG, README/comandi, glossario, stato degli ADR; oppure `Docs-Impact: none - <motivo>` esplicito. | Diff della documentazione (`keel-check docs`) |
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
- Gli stati 0–2 usano `write-spec` quando il lavoro crea o modifica la spec di
  una funzionalità: lavoro di classe M che cambia il contratto o una spec,
  lavoro di classe L su una funzionalità e una modifica di classe S al codice di
  una funzionalità la cui spec manca o non ha criteri di accettazione. Una
  dipendenza, un'infrastruttura o un'altra modifica di classe L senza una
  funzionalità dietro non richiede una spec e lo spiega nella PR. In ogni
  classe, `keel-check specs` rifiuta una spec modificata senza criteri di
  accettazione e una spec committata dopo la prima modifica al codice della sua
  funzionalità nel branch, a meno che avesse già criteri di accettazione alla
  merge base: una spec nuova si scrive prima di quel codice o insieme a esso,
  mai dopo, mentre una spec già valida alla merge base è venuta prima e si può
  modificare anche più avanti. Per le funzionalità più lunghe, gli stati 0–2 usano anche
  `plan-work` per il piano nella sezione Plan della spec. Lo stato 5
  usa `verify-done`, che collega ogni criterio di accettazione a una prova
  aggiornata, e `review-change` rilegge il diff prima della PR.
- Lo stato 3 segue la skill `tdd`: ogni criterio di accettazione della spec in
  `docs/features/` diventa almeno un test che si vede fallire. La spec resta
  l'unica fonte: nessun piano o elenco di test separato.
- Quando un controllo fallisce o emerge un bug, l'agente cerca la causa con la
  skill `debug-systematically`, chiude ogni bug con un test di regressione,
  oppure si ferma e lo segnala. Non indebolisce il controllo.

## Modifiche guidate

Dopo la configurazione descrivi la modifica in linguaggio naturale. La skill `guided-change` legge il progetto e prepara una proposta con `write-spec` e `plan-work`. Include obiettivo, rischi, file interessati, passi in ordine e una verifica per ciascun criterio. La proposta resta in chat. Puoi correggerla o annullarla prima che l'agente crei branch, modifichi file, generi contratti o registri commit.

In modalità bilanciata l'approvazione della proposta corrente avvia subito `execute-plan`. L'agente salva il piano nella specifica della funzionalità e inizia dai test. Se cambiano perimetro o rischi, esamina la proposta aggiornata. Nei lavori lunghi riparti dall'ultimo passo verificato e conferma il piano se la conversazione è andata persa. La sola pianificazione si ferma sempre prima dello sviluppo.

Puoi aggiungere la sezione facoltativa `workflow` all'oggetto esistente in `.framework/config.json`. Rivedi le modifiche ai permessi e all'autonomia come il codice.

```json
{
  "workflow": { "mode": "balanced", "staging": "off" }
}
```

| Modalità | Approvazione del piano | Sviluppo | PR in bozza | Staging se configurato |
|---|---|---|---|---|
| `assisted` (assistita) | Manuale | Conferma per ogni fase | Manuale | Conferma prima dell'avvio |
| `balanced` (bilanciata, predefinita) | Manuale | Automatico | Automatica | Pipeline esistente |
| `autonomous` (autonoma) | Automatica entro un perimetro chiaro e autorizzato | Automatico | Automatica | Pipeline esistente |

`staging` accetta `off` (predefinito) o `pipeline`. Con la seconda opzione l'agente riporta l'anteprima già autorizzata per il commit verificato. Keel non installa pipeline di deploy. Proteggi la produzione e richiedi una decisione umana separata per il rilascio. Le regole su ADR, permessi, dipendenze e operazioni distruttive valgono in tutte le modalità.

### Verificare una modifica

- `pnpm exec keel workflow` mostra la configurazione effettiva in JSON senza modificare file. Il controllo del progetto rifiuta opzioni sconosciute.
- Dopo il commit esegui `pnpm exec keel workflow ready --base origin/main` dalla radice. Indica il branch di destinazione effettivo, oppure `main` per un progetto locale. La CLI esegue gli script dichiarati `typecheck`, `lint`, `test`, `build` e l'eventuale `verify:runtime`, poi tutti i controlli Keel. Esegui solo script esaminati in progetti fidati. Usa verifiche isolate e senza richieste interattive. Una modifica a HEAD, alla base o ai file di lavoro invalida il risultato.
- `verify-change` documenta i risultati osservati su UI, API o CLI e, quando opportuno, acquisisce schermate prive di dati sensibili. Se una verifica richiesta fallisce, è bloccata o non è stata eseguita, la consegna si ferma. `deliver-change` aggiorna una sola PR in bozza o riporta il risultato in locale. Distingue lo stato della CI e dell'anteprima per lo stesso SHA.

L'agente gestisce il consenso in chat. La CLI non può autenticarlo. Per imporre le autorizzazioni usa branch protetti e approvazioni di deploy. Per una prova chiedi una piccola modifica e verifica che prima del consenso il branch e il diff restino invariati. Correggi il piano una volta e approva. Controlla il primo test fallito, il comportamento corretto e le prove locali o nella PR. Uno scenario obbligatorio fallito deve bloccare la consegna.
