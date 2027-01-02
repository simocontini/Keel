# Keel AI framework

Framework di sviluppo condiviso per team che costruiscono software con agenti AI
(Claude Code, Codex, Replit Agent, Cursor, Copilot). Un solo insieme di regole,
procedure e **controlli bloccanti**, perché ogni progetto e ogni strumento seguano
le stesse pratiche di architettura, nomi, complessità, sicurezza e documentazione.

Keel fornisce standard e strumenti di sviluppo. Ogni progetto sceglie il proprio
runtime e costruisce il proprio starter. I blueprint opzionali forniscono strumenti di sviluppo.

🇬🇧 [English version](README.md)

## Inizia qui

> Versione attuale: **v0.10.0**. [Note di rilascio](docs/releases/v0.10.0.it.md)

**Con Claude Code** (consigliato se è la prima volta):

1. Crea una cartella vuota per il tuo prodotto e apri Claude Code al suo interno.
2. Installa il plugin Keel:
   ```
   /plugin marketplace add simocontini/Keel
   /plugin install keel@keel
   ```
3. Scrivi `/keel-new` seguito da cosa vuoi costruire, per esempio `/keel-new una dashboard admin per il mio negozio`.
   Claude controlla gli strumenti, crea il progetto, ti fa qualche domanda e apre la prima pull request.

Dopo la configurazione puoi descrivere la modifica in italiano. Prova con «Aggiungi alla lista un pulsante per esportare i risultati filtrati». In modalità **Bilanciata**, l'agente legge il progetto, presenta il piano e aspetta il tuo consenso prima di modificare i file. Rispondi «Approvo» per avviare lo sviluppo. Dopo i controlli ricevi le prove e una pull request in bozza o un riepilogo locale. La revisione e il rilascio restano a una persona.

Puoi anche richiedere una singola fase. Vedi [modalità e verifiche](docs/methodology/workflow.it.md#modifiche-guidate).

| Comando facoltativo | Risultato |
|---|---|
| `/keel-research`, `/keel-design` | Fonti tecniche o confronto tra soluzioni |
| `/keel-plan <richiesta>` | Solo il piano, senza scrivere nel progetto |
| `/keel-build <piano>` | Esecuzione del piano concordato e consegna |
| `/keel-feature <idea>`, `/keel-fix <problema>` | Flusso completo per una funzione o una correzione |
| `/keel-verify`, `/keel-review` | Verifiche o revisione senza correzioni automatiche |
| `/keel-done` | Verifica e consegna del lavoro esistente |
| `/keel-help` | Stato e prossimo passo |

Se un altro plugin usa già uno di questi nomi, scrivilo con il prefisso del plugin, per esempio `/keel:keel-new`.
In un progetto che ha già del codice, `/keel-new` propone di aggiungere Keel senza riscrivere il tuo codice.

**Con un altro agente** (Codex, Cursor, Replit Agent): parti dal template `Keel-starter`, vedi la
[guida introduttiva](docs/getting-started.it.md). **Per integrare Keel a mano**: [Avvio rapido](#avvio-rapido).

## Principi
1. **Una fonte di verità per tutti gli strumenti** — `AGENTS.md` + Agent Skills, adattatori minimi per strumento ([ADR-0001](docs/adr/0001-cross-tool-open-standards.md)).
2. **Prima i controlli** — ciò che si può verificare in automatico blocca la pull request; ogni altra regola indica chi la verifica ([ADR-0002](docs/adr/0002-enforcement-first-blocking-gates.md)). Delle 142 regole di base, 48 hanno una verifica automatica, 24 una verifica automatica parziale e 70 dipendono dalle persone: revisione umana, protezione dei branch o istruzioni per l'agente. I controlli verificano il processo; che il codice faccia la cosa giusta deve confermarlo una persona.
3. **Stesso flusso per persone e agenti** — classificare, specificare, test prima, implementare, verificare, documentare, review umana ([flusso](docs/methodology/workflow.it.md)).
4. **Versionato come il codice** — tag git, semver, changelog ([ADR-0003](docs/adr/0003-distribution-and-languages.md)).

## Contenuto

| Livello | Percorso | Contenuto |
|---|---|---|
| Costituzione | `templates/AGENTS.md` | Principi e regole inderogabili da cui parte ogni progetto |
| Standard | `standards/` | Regole con ID stabili: ARC, NAM, CPX, CMT, TST, DOC, SEC, DEP, GIT, API, DB, ERR, INF; profilo `ts-fullstack` con la struttura delle cartelle FE/BE |
| Metodologia | `docs/methodology/` | Flusso a stati, classi di compito S/M/L, Definition of Done |
| Skill | `skills/` | `small-change`, `guided-change`, `technical-research`, `architecture-design`, `execute-plan`, `verify-change`, `deliver-change`, `write-spec`, `plan-work`, `new-feature`, `new-endpoint`, `new-migration`, `tdd`, `debug-systematically`, `verify-done`, `review-change`, `refactor-complexity`, `update-dependency`, `update-docs`, `security-review`, `write-adr`, `adopt-keel`, `bootstrap-mvp` |
| Controlli | `eslint/`, `checks/`, `bin/` | Preset ESLint (complessità, dimensioni, nomi, confini fra livelli, JSDoc) e controlli `keel-check` (adapters, api, ci-policy, dependencies, docs, eslint-disables, evidence, exceptions, gate-changes, project, rule-ids, secrets, specs, tests) |
| Template | `templates/` | Workflow CI, template PR, CODEOWNERS, template ADR, configurazione `.framework/` |
| Installer | `installer/`, `bin/keel.mjs` | `keel init/sync/status`: copia delle regole, skill e adattatori per Claude Code, Codex, Replit, Cursor, Copilot ([ADR-0004](docs/adr/0004-adapters-and-vendored-rules.md)) |
| Plugin Claude | `.claude-plugin/`, `plugins/keel/`, `plugins/keel-guard/` | Marketplace `keel`: il plugin `keel` (comandi, skill, suggerimento a inizio sessione) e il plugin di hook `keel-guard` ([ADR-0010](docs/adr/0010-claude-code-plugin.md)) |
| Blueprint | `blueprints/` | Strumenti opzionali: `devcontainer`, `ci-contract-db`, `iac-adr` ([ADR-0005](docs/adr/0005-blueprints-and-optional-iac.md)) |

Le regole (`standards/`), le skill e gli ADR sono in inglese; guide e metodologia in inglese e italiano.

Consulta le [skill consigliate](docs/methodology/recommended-skills.it.md) quando apri un progetto e chiedi conferma prima di installare skill esterne.

La [struttura TypeScript](standards/profiles/ts-fullstack/structure.md) contiene i README delle cartelle e gli strumenti Keel. L’[esempio Note](examples/notes/README.md) resta in questo repository.

## Avvio rapido

Il repository del framework è pubblico: installalo via HTTPS da un tag di rilascio, senza
chiavi SSH né deploy key. Per provare una revisione non rilasciata, sostituisci `v0.10.0`
nel comando con lo SHA completo del commit. Vedi la [guida all'installazione](docs/getting-started.it.md).

```sh
pnpm add -D "@keel/ai-framework@git+https://github.com/simocontini/Keel.git#v0.10.0" "eslint@^10.17.0" "typescript@~5.9.3"
pnpm exec keel init
pnpm exec keel-check all --base origin/main
```

In Claude Code installa il plugin `keel` come in [Inizia qui](#inizia-qui): abilita anche gli hook di `keel-guard`.

```js
// eslint.config.mjs
import { createConfig } from "@keel/ai-framework/eslint";
export default createConfig({ typed: true, tsconfigRootDir: import.meta.dirname });
```

## Roadmap
- **v0.1** — standard, metodologia, skill, preset ESLint, `keel-check`, template.
- **v0.2** — installer `keel init/sync/status`; adattatori per Claude Code, Codex, Replit, Cursor, Copilot; marketplace Claude con il plugin di hook `keel-guard`; controllo `adapters`.
- **v0.3** — blueprint: devcontainer/docker-compose con Postgres, template di progetto `ts-fullstack-skeleton`, IaC opzionale tramite ADR; workflow CI per contratto e migrazioni; standard INF.
- **v0.4** — esempio delle note, file rimovibili nei blueprint e installazione in progetti esistenti. [Note di rilascio](docs/releases/v0.4.0.it.md)
- **v0.5** — plugin `keel` per Claude Code con i comandi `/keel-*` e le skill di Keel, per chi usa il framework per la prima volta; skill di flusso per spec, piano, verifica, review, adozione e aggiornamento delle dipendenze. [Note di rilascio](docs/releases/v0.5.0.it.md)
- **v0.6** — modifiche guidate a partire da una richiesta in linguaggio naturale, piani completi approvati prima del codice, prove verificate e `keel workflow`. [Note di rilascio](docs/releases/v0.6.0.it.md). La v0.6.1 aggiunge la licenza MIT, le impostazioni dei controlli lette dal branch di destinazione e i code owner di ogni prodotto. [Note di rilascio](docs/releases/v0.6.1.it.md)
- **v0.7** — controlli che una pull request non può spegnere, revisione da soli o in team con `keel protect`, regole contro i test vuoti, ESLint 10. [Note di rilascio](docs/releases/v0.7.0.it.md)
- **v0.8** — risultati letti dai test, registro delle eccezioni con scadenza, mutation testing facoltativo sui calcoli modificati. [Note di rilascio](docs/releases/v0.8.0.it.md)
- **v0.9** — percorso breve per le modifiche piccole, meno interruzioni e istruzioni più corte per gli agenti. [Note di rilascio](docs/releases/v0.9.0.it.md)
- **v0.10** — aggiornamenti guidati con `keel sync`, diagnosi in `keel status` ed elenco dei nomi stabili. [Note di rilascio](docs/releases/v0.10.0.it.md)
- **Prossimi passi** — server MCP e template Replit.

Per provare importazione e sessione Agent, usa la [checklist per Replit](docs/replit-rehearsal.it.md). Per verificare un agente su un nuovo prodotto, usa la [prova di un nuovo MVP](docs/mvp-rehearsal.it.md).

## Licenza
Keel è distribuito con [licenza MIT](LICENSE). Puoi usarlo, modificarlo e vendere ciò che realizzi. Il codice del tuo prodotto è tuo: `keel init` mette la licenza di Keel in `.framework/LICENSE`, mai nella radice del progetto. Conserva quel file e i `NOTICE.md`, che citano Superpowers, le Agent Skills di Replit e shadcn/ui.

## Sviluppo
```
pnpm install --frozen-lockfile
pnpm run lint
pnpm run test
node bin/keel-check.mjs all --base origin/main
```
Regole per modificare il framework: [AGENTS.md](AGENTS.md). Per pubblicare una versione: [guida alle release](docs/releasing.it.md).
