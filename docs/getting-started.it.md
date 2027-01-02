# Per iniziare

## 0. Avviare un nuovo prodotto dalla starter

Con Claude Code la strada più breve è il plugin `keel`: apri Claude Code in una
cartella vuota, esegui `/plugin marketplace add simocontini/Keel` e
`/plugin install keel@keel`, poi `/keel-new` seguito da cosa vuoi costruire.
Il comando controlla Node.js, pnpm e Git, esegue `keel new` e la skill
`bootstrap-mvp` descritta sotto. Dopo la configurazione, descrivi le modifiche in linguaggio naturale.
Il resto di questa sezione vale per ogni agente.

Per un nuovo prodotto (MVP) non installare il framework a mano e non
sviluppare in questa repository. Su GitHub apri la repository
`Keel-starter`, scegli **Use this template**, dai alla nuova repository il
nome del prodotto e aprila nel tuo agente di sviluppo (Claude Code, Codex,
Cursor o Replit Agent).

Se invece parti da un prompt in uno spazio di lavoro vuoto (per esempio una
nuova app Replit), chiedi all'agente di eseguire prima un comando. Il comando
copia la starter nella cartella corrente, esegue `pnpm install` e stampa i passi
successivi per l'agente. Si rifiuta di partire in una cartella che contiene già
un progetto, e `--ref` sceglie un branch o un tag della starter:

```sh
npx --yes --package github:simocontini/Keel keel new
```

Un prompt che funziona con Replit Agent e Claude Code:

```text
Esegui `npx --yes --package github:simocontini/Keel keel new` nella radice del progetto, poi fai quello che stampa.
Voglio una dashboard admin per <chi la usa>.
```

La starter contiene già l'installazione del framework. Alla prima apertura
l'agente legge `AGENTS.md`, non trova `.framework/project.json` ed esegue la
skill `bootstrap-mvp`. La skill chiede:

1. il nome del prodotto, una frase che lo descrive, i criteri di accettazione della prima
   funzionalità e l'utente o il team GitHub che rivede le modifiche ai controlli;
2. se hai un design system. Se non lo hai usa il default Keel Admin UI e chiede
   il colore del brand, il logo, se il prodotto ha un assistente IA e la lingua
   dell'interfaccia.

Poi esegue il comando deterministico. Il comando rinomina il progetto, installa
l'app web `web-vite-shadcn` (React, Vite, Tailwind v4, primitive shadcn/ui sui
token Keel), aggiunge i componenti Keel Admin UI e la loro documentazione quando
si sceglie quel design system, applica il colore del brand e la lingua
dell'interfaccia, pre-approva le dipendenze esatte del blueprint e registra le
risposte (DOC-12):

```sh
pnpm exec keel bootstrap --name "Acme console" --summary "Back office per gli operatori Acme" \
  --design keel-admin-ui --accent "#2557D6" --assistant no --locale it-tu --owner @tuo-nome
```

| Opzione | Valori | Predefinito |
|---|---|---|
| `--design` | `keel-admin-ui`, `custom` (richiede `--source <percorso>`; l'agente poi applica i token, e `keel status` lo segnala finché non è fatto) | `keel-admin-ui` |
| `--accent` | colore esadecimale | `#2557D6` |
| `--logo` | percorso di un SVG nel progetto | nessuno |
| `--assistant` | `yes`, `no` | `no` |
| `--locale` | `it-tu`, `it-lei`, `en` | `it-tu` |
| `--owner` | utente o team GitHub scritto in `.github/CODEOWNERS`, come `@tuo-nome` o `@tua-org/tech-leads` | segnaposto, segnalato da `keel status` |
| `--tools`, `--dry-run`, `--force` | come per `keel init`; `--force` sostituisce un file di progetto esistente e conserva un `brand.css` modificato dopo l'ultimo bootstrap | |

`keel status` dice che cosa non va e, sotto ogni problema, che cosa fare: versione di Node.js e pnpm, dipendenze non più mantenute, approvazioni, code owner, testi rimasti dallo starter. Usalo quando entri in un progetto o quando qualcosa non parte. Con `--remote` legge anche le regole su GitHub.

`keel status` avvisa finché il file di progetto manca, e `keel-check project`
fallisce quando il file non rispetta lo schema o punta a file inesistenti. Nella starter `project.required` vale
true in `.framework/config.json`, quindi il controllo fallisce anche finché il file manca.
Fa eccezione il repository modello della starter: la sua CI imposta
`FRAMEWORK_TEMPLATE_REPOSITORY: ${{ github.event.repository.is_template }}` e il
controllo accetta il file mancante solo quando GitHub indica un repository modello. Il
controllo `ci-policy` rifiuta qualsiasi altro valore. Fino al bootstrap lo script `test`
della starter è un segnaposto; `keel bootstrap` lo sostituisce con quello del blueprint web.
Le sezioni seguenti riguardano l'adozione del framework in un progetto esistente. Un agente può farla con la skill `adopt-keel`: segue questi passi, descrive l'architettura attuale in `docs/architecture.md` e in `AGENTS.md` ed elenca le lacune senza riscrivere il codice che funziona. Prima di `keel init` la skill non è ancora nel progetto, quindi avvia l'agente con: "Segui https://github.com/simocontini/Keel/blob/main/skills/adopt-keel/SKILL.md per adottare Keel in questo repository."

## 1. Installare il pacchetto

Usa Node.js 22.18 o successivo. Il repository del framework è pubblico, quindi
pnpm lo scarica via HTTPS senza chiavi SSH, deploy key o secret in CI. Installa
il framework con ESLint 10 e TypeScript 5.9 dalla radice del progetto.

```sh
pnpm add -D "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#v0.10.0" "eslint@^10.17.0" "typescript@~5.9.3"
```

Per provare una revisione non ancora rilasciata, usa lo stesso URL con lo SHA
completo di un commit del framework che puoi scaricare. Sostituisci `FULL_COMMIT_SHA` nel comando.

```sh
pnpm add -D "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#FULL_COMMIT_SHA" "eslint@^10.17.0" "typescript@~5.9.3"
```

Il lockfile registra il commit del tag, quindi `pnpm install --frozen-lockfile`
in CI installa la stessa revisione. Registra il framework in
`.framework/approved-dependencies.json` con la specifica esatta, come ogni altra
dipendenza (DEP-1).

Il job `consumer-smoke` del framework installa un pacchetto creato dal checkout
corrente e può quindi essere eseguito prima della pubblicazione del tag.

## 2. Eseguire l'installer
```
pnpm exec keel init                                   # tutti gli strumenti, profilo ts-fullstack, controlli attivi
pnpm exec keel init --tools claude,codex,replit       # solo alcuni strumenti
pnpm exec keel init --no-gates                        # prima l'adozione, i controlli CI dopo
pnpm exec keel init --dry-run                         # mostra cosa cambierebbe
```

| Creato | Tipo |
|---|---|
| `AGENTS.md`, `CHANGELOG.md`, `docs/glossary.md`, `.github/pull_request_template.md` | del progetto: creati una volta, poi sono vostri |
| `eslint.config.mjs`, `.framework/config.json`, `approved-dependencies.json`, `action-pins.json`, `.github/workflows/ci.yml`, `.github/CODEOWNERS` | del progetto, solo con i controlli attivi |
| `.framework/standards/`, `.framework/methodology/`, `.framework/templates/adr/` | gestiti: copia delle regole |
| `.agents/skills/*` (Codex, Cursor, Copilot, Replit) | gestiti: skill. Claude Code le prende dal plugin `keel`; `keel sync` rimuove le copie `.claude/skills/*` delle versioni precedenti che non sono state modificate |
| `CLAUDE.md`, `replit.md`, `.cursor/rules/keel-framework.mdc`, `.github/copilot-instructions.md` | adattatori con il solo rimando, per gli strumenti selezionati |
| `.claude/settings.json` (chiavi unite), prima riga di `replit.md` | adattatori |
| `.framework/lock.json` | versione, strumenti e hash dei file gestiti |

Codex legge direttamente `AGENTS.md` alla radice. Gli adattatori degli altri strumenti indirizzano gli agenti allo stesso file. `keel-check adapters` e `keel status` segnalano rimandi mancanti e istruzioni aggiuntive negli adattatori. Durante l'aggiornamento, `keel sync` sostituisce gli adattatori generati rimasti intatti. Se segnala istruzioni locali, spostale in `AGENTS.md` e ripristina il rimando mostrato da `keel status`.

Compila la sezione del progetto in `AGENTS.md` e indica il tuo team in `CODEOWNERS`. La [mappa delle cartelle](../standards/profiles/ts-fullstack/structure.md) elenca le directory che `keel init` crea con un README di una riga. L'installer integra gli script di qualità in un `package.json` esistente, segnala i conflitti e conserva i valori del progetto. Non aggiunge `type` o `private` a un manifest che non li ha, così un pacchetto CommonJS o pubblicato resta com'è, e non aggiunge una dipendenza che il manifest dichiara già in un'altra sezione. Configura gli script per test, API e migrazioni in base al runtime scelto. `keel status` segnala le cartelle mancanti come errori e i livelli inattesi come avvisi.

## 3. Plugin per Claude Code
`keel init --tools claude` abilita in `.claude/settings.json` i plugin `keel` e `keel-guard` del marketplace `keel`,
e Claude Code propone di installarli dopo che hai accettato la fiducia nella cartella. Per installarli a mano:
```
claude plugin marketplace add simocontini/Keel
claude plugin install keel@keel --scope project
```
Il plugin `keel` include le skill condivise e abilita `keel-guard`. All'avvio ricorda a Claude di usare `small-change` per le modifiche piccole e a basso rischio e `guided-change` per le altre. I comandi espliciti restano facoltativi. Usa `/keel-plan` per fermarti alla proposta, `/keel-build` per riprendere un piano concordato e `/keel-help` per l'elenco completo. Vedi [modalità e verifiche](methodology/workflow.it.md#modifiche-guidate).

**Piani verificabili.** Alla prima modifica approvata di una funzionalità dopo la configurazione iniziale, registra la revisione completa prima del codice. Dopo l’aggiornamento del pacchetto e `pnpm exec keel sync` confronta `AGENTS.md`, il modello della specifica e quello della PR con i modelli del pacchetto. Integra le novità conservando le personalizzazioni locali. Vedi [piani verificabili](methodology/workflow.it.md#piani-verificabili).

**Aggiornamento dalla 0.5.** Aggiorna la dipendenza al tag attuale e la relativa approvazione, installa e controlla `pnpm exec keel sync --dry-run` prima di `pnpm exec keel sync`. Con una dipendenza ufficiale Git HTTPS fissata a uno SHA, l'installer imposta lo stesso riferimento per il marketplace. Aggiorna il plugin e riapri la sessione. Il progetto mantiene il suo `AGENTS.md`. Riporta la sezione “Change requests in an initialized project” da [templates/AGENTS.md](../templates/AGENTS.md) e integra gli aggiornamenti ai template della specifica e della PR salvando le personalizzazioni.

Hook di `keel-guard`: lint di ogni file modificato (gli errori tornano a Claude); blocco di `eslint-disable`/`@ts-ignore`, test
saltati, `--no-verify`, push dello schema, `curl | sh`, `gh pr ready`, approvazione e merge di una PR, scritture su `.env`/chiavi
(anche da shell) e modifiche ai file gestiti; richiesta di conferma prima di aggiungere dipendenze, di un force push, di modifiche
alla configurazione dei controlli (anche da shell) e di cancellazioni ricorsive, salvo cartelle generate o temporanee. È un aiuto,
non una barriera: legge il testo del comando, quindi uno script, una variabile o un interprete possono aggirarlo, e funziona solo in
Claude Code. I controlli della CI valgono per tutti gli strumenti.

## 4. Primo avvio su codice esistente
```
pnpm exec keel-check dependencies --init     # approva le dipendenze attuali come baseline
pnpm exec keel-check all --base origin/main
pnpm run lint
```
Errori di lint sul codice esistente: **non** disattivare le regole. Correggerli (skill `refactor-complexity`) oppure
aggiungere un'eccezione per percorso in `eslint.config.mjs`, motivata da un ADR con data di scadenza.

## 5. Aggiornare
Su un branch:
```
pnpm add -Dw "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#vX.Y.Z"
pnpm exec keel sync
```
Togli la `w` se il progetto non ha `pnpm-workspace.yaml`.

`keel sync` riscrive i file gestiti (regole, skill, adattatori) e non tocca i tuoi. Poi elenca, per ogni rilascio che salti, che cosa resta da fare a mano:
- l'approvazione della nuova versione in `.framework/approved-dependencies.json` (DEP-1);
- i passi di migrazione, con quelli facoltativi in fondo;
- i tuoi file che hanno un modello più recente, come `AGENTS.md`;
- i comandi per i plugin di Claude Code (prima di Claude Code 2.1.281 aggiungi `--scope` con l'ambito in cui li hai installati: `user`, `project` o `local`).

Segui l'elenco dall'alto oppure dallo al tuo agente. I passi di migrazione sono in inglese, come il changelog. Per rileggerlo esegui `pnpm exec keel sync --dry-run --from <versione precedente>`. Chiudi con `pnpm exec keel status` e i controlli, poi apri la pull request.

I nomi su cui puoi contare da un rilascio all'altro sono in [Che cosa resta stabile](stability.it.md).

Per una correzione di sicurezza in un blueprint già copiato, installa la nuova
versione in un progetto temporaneo con lo stesso blueprint. Confronta i file
interessati, applica la correzione nel tuo progetto insieme al test di regressione
ed esegui i controlli pertinenti. Conserva le personalizzazioni dell'applicazione
e lascia intatte le migrazioni già applicate (DB-1).

## 6. Proteggere main
I controlli impediscono il merge solo quando le regole GitHub di `main` li rendono obbligatori. Scegli chi decide su una pull request in `.framework/config.json`:

| `workflow.review` | Chi decide | Regole su `main` |
|---|---|---|
| `solo` (predefinito) | Leggi la pull request e la unisci | Pull request e controlli verdi. Nessuna approvazione formale, perché GitHub non permette di approvare le proprie pull request |
| `team` | La approva un'altra persona | Come sopra, più un'approvazione, la revisione dei code owner e una nuova approvazione dopo ogni nuovo commit |

```
pnpm exec keel protect            # mostra che cosa manca e le regole da applicare, non cambia nulla
pnpm exec keel protect --yes      # le applica con il tuo accesso alla GitHub CLI
pnpm exec keel status --remote    # le verifica in seguito
```
Esegui il comando dopo aver unito la pull request che cambia la modalità: vale l'impostazione di `main`. Il comando rende obbligatori i job che eseguono i comandi di `ci.requiredCommands` e `Keel gates`, quando il suo workflow è su `main`. Servono i diritti di amministratore sul repository. I controlli che aggiungi al suo ruleset restano.

- Con il piano gratuito GitHub protegge i branch solo nei repository pubblici. In uno privato i controlli avvisano ma non impediscono il merge, e il comando lo dice.
- Un agente che usa il tuo accesso GitHub per GitHub sei tu. In modalità `solo` nulla su GitHub gli impedisce di unire: resta un'istruzione, che il plugin `keel-guard` fa rispettare in Claude Code. Per una separazione più forte dai all'agente un account GitHub suo e scegli `team`: sarai tu ad approvare le sue pull request.

## 7. Blueprint (punti di partenza opzionali)
```
pnpm exec keel blueprints                                  # elenco
pnpm exec keel init --blueprints devcontainer,ci-contract-db
pnpm install --no-frozen-lockfile
pnpm exec keel add iac-adr                                 # su un progetto già installato
```

| Blueprint | Crea | Regole |
|---|---|---|
| `devcontainer` | `.devcontainer/` (Node 22 + pnpm, PostgreSQL 16 con Compose e client PostgreSQL), `.env.example` | INF-1 |
| `ci-contract-db` | `.github/workflows/contract-and-db.yml` valida gli esempi di risposta OpenAPI, verifica il codice generato, applica le migrazioni e richiede zero file pendenti al secondo passaggio | API-2, DB-4 |
| `mutation-testing` | `.github/workflows/mutation.yml` esegue `keel mutation` sulle pull request senza bloccarle, e Stryker come dipendenza di sviluppo | TST-15 |
| `iac-adr` | `docs/adr/0001-production-platform.md` (checklist di decisione), `infra/README.md` | INF-2..INF-9 |
| `web-vite-shadcn` | `apps/web`: React, Vite, React Router, Tailwind v4, primitive shadcn/ui in `shared/ui/primitives`, token Keel e personalizzazione del brand, Vitest con LCOV nella radice. Applicato da `keel bootstrap`. | UI-1, UI-2, ARC-5, TST-1 |
| `keel-admin-ui` | Il design system predefinito: 30 componenti in `apps/web/src/shared/ui` (AppShell, DataTable, Dialog, Drawer, FormField, Toast e gli altri) con i test, e la documentazione in `docs/design-system`. Applicato da `keel bootstrap --design keel-admin-ui`. | UI-1, UI-2, ARC-5 |

I file dei blueprint appartengono al progetto. Applicali con `init` o `add`.
Con `add`, `--force` si applica soltanto ai blueprint richiesti. Durante
l'installazione normale i file esistenti vengono conservati. Scegli lo
strumento IaC e il provider nell'ADR.

Dopo l'installazione, rigenera e committa `pnpm-lock.yaml` prima di usare `--frozen-lockfile`. Il nome storico `ts-fullstack-skeleton` resta disponibile come alias della struttura predefinita. L'[esempio Note](../examples/notes/README.md) vive nel sorgente del framework e la CI lo usa esplicitamente. L'installer non lo copia. Nei progetti esistenti, i file già copiati restano codice del progetto. Per creare le cartelle mancanti, riesegui `keel init` con gli strumenti e i controlli originari mostrati da `keel status` e rivedi il diff.

Quando usi `ci-contract-db`, aggiungi `pnpm run codegen --check`,
`pnpm run db:migrate` e `pnpm run db:migrate --expect-no-pending` a
`ci.requiredCommands` per renderli obbligatori nel controllo della policy.
Usa passaggi CI dedicati per i comandi obbligatori sulle pull request verso il
branch di base configurato.

## 8. Progettare e verificare l'API

1. Scrivi la specifica della funzionalità, poi dichiara le operazioni HTTP in `packages/api-spec/openapi.yaml`. Segui lo [standard API](../standards/core/10-api-contracts.md) per percorsi versionati, autenticazione, paginazione, codici di stato, idempotenza e Problem Details.
2. Esegui `pnpm exec keel codegen` prima di scrivere implementazione o test. Committa le dichiarazioni TypeScript, i validatori eseguibili e il client fetch generati in `packages/contracts/src/generated`. Dichiara `ajv` e `ajv-formats` come dipendenze runtime del workspace dei contratti quando importa gli helper dei validatori generati, e registra le relative approvazioni.
3. Nei test di integrazione, genera `.framework/routes.json` dalle route effettivamente registrate. Il formato è `{ "routes": [{ "method": "GET", "path": "/api/v1/notes/{id}", "operationId": "getNote" }] }`. Usa `writeRouteManifest(cwd, routes)` da `@keel/ai-framework/api` oppure produci lo stesso formato nel tuo adattatore. Aggiungi il file a `.gitignore` ed esegui il test prima del controllo del framework.
4. Configura il client generato in `apps/web/src/shared/api`. Gli hook delle funzionalità usano quel punto d'ingresso. Il client verifica stato, media type e corpo delle risposte, inclusi gli errori documentati.

Esegui `pnpm exec keel codegen --check` per verificare i file generati o `pnpm exec keel check api --base origin/main` per verificare anche contratto, esempi, parità delle route e avanzamento della versione in caso di modifiche incompatibili. Il workflow distribuito installa il binario di confronto fissato e ne controlla lo SHA-256. Per i controlli locali aggiungi oasdiff 1.42.0 al PATH o imposta `FRAMEWORK_OASDIFF` sul binario verificato. Se aggiorni un workflow esistente, copia il nuovo passo di installazione e sposta `keel-check all` dopo i test che scrivono l'inventario. [Release di oasdiff](https://github.com/oasdiff/oasdiff/releases/tag/v1.42.0)

Il profilo incluso usa un singolo file OpenAPI 3.1 con riferimenti interni, corpi JSON e parametri scalari in path, query e header. Registra eventuali altri media type, strutture degli schemi o requisiti di serializzazione in un ADR prima di estendere il profilo del progetto.

## 9. Verificare i test sui file modificati

Esegui i test del progetto con output LCOV e poi `pnpm exec keel check tests --base origin/main`. Il controllo riguarda le modifiche committate al codice di produzione in services, domain, routes, repositories e features. Richiede un test modificato con lo stesso nome base, accanto al file o sotto una cartella di test, oppure associato a una suite configurata. Ogni file deve raggiungere la soglia configurata sulle proprie righe eseguibili.

Il report predefinito è `coverage/lcov.info` e la soglia minima è 80%. Imposta `tests.coverageReport`, `tests.minLineCoverage` ed eventuali `tests.mappings` in `.framework/config.json`. Una mappatura è un oggetto come `{ "source": "apps/api/src/routes/note-*.ts", "tests": ["apps/api/src/routes/notes-http.test.ts"] }`. Genera copertura e inventario delle route durante i test in CI, tieni gli artefatti di copertura fuori da Git ed esegui poi i controlli del framework.

In un caso eccezionale registra un'eccezione `TST-12` e metti le prove nel corpo della PR. Gli altri controlli vengono eseguiti. Vedi lo [standard sui test](../standards/core/05-testing.md).

### Risultati dei test
`keel-check evidence` legge i report JSON di Vitest, Jest o Playwright da `coverage/test-results/` (`tests.resultsDir`). I prodotti nuovi ne scrivono uno. In un progetto esistente:

1. Fai scrivere lì il report a ogni strumento di test, un file per workspace. In Vitest: `reporters: ["default", ["json", { outputFile: "../../coverage/test-results/web.json" }]]`. In Playwright: `reporter: [["list"], ["json", { outputFile: "../../coverage/test-results/e2e.json" }]]`, ed eseguilo prima dei controlli.
2. Imposta `"requireResults": true` sotto `tests` in `.framework/config.json`.
3. Togli le righe `pass` dalla sezione Esiti dei piani che modifichi: il risultato è nel report.

Il report nasce dal codice della pull request: ferma un agente frettoloso, non uno che lo falsifica. Inoltre un test superato può aspettarsi il valore sbagliato: confronta le tre colonne nel riepilogo della CI.

### I test si accorgono di un errore? (facoltativo)
La copertura dice che un test ha eseguito il codice, non che lo verifica. `keel mutation` altera i calcoli modificati da una pull request, per esempio `>=` in `>`, e segnala ogni alterazione che nessun test nota. Usa Stryker e funziona nei workspace con Vitest.

```
pnpm exec keel add mutation-testing      # un workflow CI separato e due dipendenze di sviluppo
pnpm install --no-frozen-lockfile        # poi approva @stryker-mutator/core e @stryker-mutator/vitest-runner (DEP-1)
pnpm exec keel mutation --base origin/main
```
Guarda solo le righe modificate in `domain/`, `services/` e nei file `.ts` di `features/` (`mutation.sourceGlobs`), si ferma dopo 10 minuti (`mutation.timeoutMinutes`) e non blocca mai. Alcune alterazioni non cambiano il comportamento: ignorale.

### Eccezioni
Quando una regola non può valere per alcuni file per un periodo, aggiungi una voce a `.framework/exceptions.json` (crea il file la prima volta):

```json
{
  "exceptions": [
    {
      "rule": "TST-12",
      "paths": ["apps/api/src/services/legacy/**"],
      "reason": "Spostato dal vecchio repository; i test arrivano con la issue 42",
      "approvedBy": "@your-name",
      "date": "2027-01-10",
      "expires": "2027-02-10"
    }
  ]
}
```

- `rule` accetta `DOC-1` (documentazione), `DOC-3` (specifica della funzionalità) e `TST-12` (test e copertura).
- `paths` inizia con il nome di una cartella o di un file, quindi una voce non può coprire tutto il progetto.
- `expires` è al massimo 90 giorni dopo `date`. Una voce scaduta fa fallire `keel-check exceptions` finché non la togli o la rinnovi.
- I controlli elencano le voci in vigore e segnalano quelle usate da una pull request. `approvedBy` è una dichiarazione: l'approvazione reale è il merge, oppure la revisione del code owner in team.

`Docs-Impact`, `Spec-Impact` e `Tests-Waiver` funzionano ancora fino alla 1.0 con un avviso. Un segreto finto noto conserva il marcatore `keel-allow-secret: <motivo>`, che copre una sola riga; il controllo mostra ogni nuovo marcatore a chi revisiona.

## 10. Verificare le skill consigliate

Alla prima apertura del progetto, leggi la [guida alle skill consigliate](methodology/recommended-skills.it.md). Se uno di questi set di skill manca dai file del progetto, `keel status` stampa una sola riga informativa (`i`) che li elenca; Keel funziona anche senza. Controlla i plugin dello strumento e chiedi conferma prima di installare. La procedura di sviluppo segue le regole keel.

La [prova manuale su Replit](replit-rehearsal.it.md) descrive il flusso completo e i risultati attesi. La [prova di un nuovo MVP](mvp-rehearsal.it.md) verifica che qualsiasi agente parta dallo starter con le stesse domande, cartelle e controlli.

## Riferimento dei controlli
| Comando | Blocca quando |
|---|---|
| `keel check tests` | un file di produzione modificato non ha un test corrispondente o la copertura minima |
| `keel check api` | contratto, esempi, file generati, inventario delle route o compatibilità di versione non validi |
| `keel-check adapters` | i file gestiti dal framework mancano, sono stati modificati o sono di un'altra versione |
| `keel-check ci-policy` | le impostazioni di sicurezza dei workflow sono invalide o un comando obbligatorio manca, è condizionale o può fallire senza bloccare la CI |
| `keel-check dependencies` | una dipendenza è stata aggiunta o la sua dichiarazione è cambiata senza approvazione corrispondente (`--verify-registry` verifica su npm i pacchetti distribuiti tramite registry) |
| `keel-check docs` | è cambiato codice senza documentazione e senza un'eccezione `DOC-1` |
| `keel-check eslint-disables` | una direttiva inline disattiva tutte le regole o una regola del preset, oppure manca una motivazione specifica per una regola esterna; esiste un file `eslint.config` sotto la radice che `lint.nestedConfigs` in `.framework/config.json` non consente |
| `keel-check evidence` | un test citato da un piano è fallito, è stato saltato o non è partito, oppure manca il report dei test richiesto |
| `keel-check exceptions` | una voce di `.framework/exceptions.json` è incompleta, copre tutto il progetto o è scaduta |
| `keel-check gate-changes` | uno script usato da un comando obbligatorio non può fallire, per esempio `"lint": "true"` o `eslint . \|\| true`; le modifiche a script, workflow, configurazioni degli strumenti e `.framework/` compaiono come avvisi per chi revisiona |
| `keel-check project` | `.framework/project.json` esiste ma non rispetta lo schema o punta a file inesistenti |
| `keel-check specs` | specifica mancante o tardiva, [piano verificabile](methodology/workflow.it.md#piani-verificabili) incompleto, test mancante, esito superato da una nuova revisione, file fuori piano o revisione senza motivo |
| `keel-check rule-ids` | il codice o la documentazione citano un ID di regola assente dagli standard di base |
| `keel-check secrets` | le righe aggiunte sembrano credenziali, o sono committati file di chiavi/env (`--all` analizza tutta la repo) |
| `eslint` | complessità, dimensioni, nomi, confini fra livelli, JSDoc mancante, costrutti insicuri |

Per una dichiarazione di dipendenza modificata, indica in approvazione `name`,
`section` e `spec` esatti, oltre al motivo, all'approvatore e alla data. Il
workflow CI esegue anche `pnpm audit --prod --audit-level high` (SEC-15).
