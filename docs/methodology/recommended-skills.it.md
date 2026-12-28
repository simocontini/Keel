# Skill esterne consigliate

Le procedure di pianificazione, ricerca, progettazione e verifica integrano tecniche di [Replit Agent Skills](https://github.com/replit/agent-skills/tree/669f943ba52f303be5f3ceda5470ca9da12b444b) adattate a Keel. I file `NOTICE.md` conservano le attribuzioni MIT. Queste procedure sono già incluse, senza installazioni aggiuntive.

Alla prima apertura del repository, controlla il catalogo delle skill dello strumento e `keel status`. Segnala all'utente le skill consigliate mancanti, proponi i comandi qui sotto e ottieni un consenso esplicito prima di installare. La procedura rimane disponibile in `AGENTS.md` e nelle skill incluse con Keel. In caso di conflitto segui gli standard Keel.

| Set di skill | Uso nella procedura | Release verificata su fonti ufficiali l'8 dicembre 2026 |
|---|---|---|
| GitHub Spec Kit | Prepara specifica, piano e task per i passi 1–2. Inserisci i criteri di accettazione in `docs/features/` e mantieni OpenAPI come contratto. | [v1.4.8](https://github.com/github/spec-kit/tree/4ffb98d96e958f51492544e31a6edeee2f029cfd) |
| Superpowers (opzionale) | Keel include già versioni adattate delle sue skill di brainstorming, piano, TDD, debug e verifica (`write-spec`, `plan-work`, `tdd`, `debug-systematically`, `verify-done`). Installa il set completo solo per le altre skill. | [v7.0.2](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/README.md#installation) |
| BMad Method | Analisi e coordinamento opzionali per i progetti più grandi. | [v7.2.1](https://github.com/bmad-code-org/bmad-installer/blob/v7.2.1/README.md) |

Le release e le istruzioni sono state verificate sulle fonti ufficiali. I test Keel coprono il rilevamento nel repository. I comandi dei marketplace installano la versione offerta dallo strumento. Verifica la versione effettivamente installata prima di registrarla nel progetto.

## GitHub Spec Kit

Dopo la conferma, installa la CLI dalla versione fissata.

```sh
uv tool install specify-cli --from git+https://github.com/github/spec-kit.git@4ffb98d96e958f51492544e31a6edeee2f029cfd
```

In un progetto già inizializzato con Spec Kit, esegui `specify integration install <chiave>` con la chiave indicata. Per la prima configurazione usa `specify init --here --integration <chiave>`. In una directory con file già presenti, Spec Kit può richiedere `--force`. Rivedi i file interessati e chiedi conferma prima di usarlo. Vedi le [chiavi di integrazione](https://github.github.io/spec-kit/integrations/index.html) e le istruzioni per i [repository esistenti](https://github.github.io/spec-kit/how-to/existing-projects.html).

| Agente | Installazione nel progetto |
|---|---|
| Claude Code | `specify integration install claude` |
| Codex | `specify integration install codex` |
| Replit Agent | `specify integration install generic --integration-options="--commands-dir .agents/skills --skills"`. Per la prima configurazione, usa le stesse opzioni con `specify init --here --integration generic`. Usa il selettore di skill. L'integrazione generica non avvia il flusso nativo di Spec Kit. |
| Cursor | `specify integration install cursor-agent` |
| GitHub Copilot | `specify integration install copilot` |

Su Replit, controlla prima `.agents/skills/speckit-*` già presenti. Usa l'integrazione generica su un checkout separato se Codex gestisce già quei percorsi. [Integrazione generica](https://github.github.io/spec-kit/integrations/generic.html) · [Selettore di skill Replit](https://docs.replit.com/features/agent/skills)

## Superpowers

Keel include `write-spec`, `plan-work`, `tdd`, `debug-systematically` e `verify-done`, adattate dalle skill `brainstorming`, `writing-plans`, `test-driven-development`, `systematic-debugging` e `verification-before-completion` di Superpowers (MIT, attribuzione nel `NOTICE.md` di ogni skill). Lavorano tutte sulla spec in `docs/features/<feature>.md`: i criteri, il piano nella sezione Plan, i test che provano ogni criterio. Se installi il set completo, usa le skill Keel per questi passi e non lasciare che le sue skill scrivano documenti di design o piani altrove: la spec in `docs/features/` resta l'unica.

| Agente | Installazione o utilizzo |
|---|---|
| Claude Code | In Claude Code esegui `/plugin install superpowers@claude-plugins-official`. |
| Codex | Apri Plugins e seleziona Superpowers. Da Codex CLI usa `/plugins` e seleziona Superpowers. |
| Replit Agent | Consulta le [guide della versione](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/README.md#installation). La release non prevede un comando per un plugin nativo Replit. Un agente supportato nel terminale Replit usa la propria procedura d'installazione. |
| Cursor | Nella chat di Agent esegui `/add-plugin superpowers`. |
| GitHub Copilot CLI | Esegui `copilot plugin marketplace add obra/superpowers-marketplace`, poi `copilot plugin install superpowers@superpowers-marketplace`. |

Vedi le [istruzioni ufficiali di Superpowers](https://github.com/obra/superpowers/blob/22f0b463e7a5e579904dd6211a520321035526f7/README.md#installation).

## BMad Method

Dopo la conferma, sostituisci il target con quello della tabella. Il comando fissa la versione dell'installer e dei due moduli e disabilita la telemetria dell'installer.

```sh
npx bmad-method@7.2.1 install -m 'core-tools#v7.2.1,method#v7.2.1' -t <target> --no-telemetry
```

| Agente | Target |
|---|---|
| Claude Code | `claude-code` |
| Codex | `codex` |
| Replit Agent | `replit` |
| Cursor | `cursor` |
| GitHub Copilot | `github-copilot` |

Dopo l'installazione, esegui nell'agente `bmad setup` e `bmad status`. [Installer BMad](https://github.com/bmad-code-org/bmad-installer/blob/v7.2.1/README.md) · [Target degli agenti](https://github.com/bmad-code-org/bmad-installer/blob/main/agents.json) · [Configurazione e verifica](https://docs.bmad-method.org/start/install-bmad/)

## Risolvere le sovrapposizioni

- Spec Kit e BMad possono creare specifiche, piani ed elenchi di task, come le skill Keel `write-spec` e `plan-work`. Affida ciascuna funzionalità a un solo strumento. Mantieni `docs/features/<feature>.md` e il contratto OpenAPI come artefatti richiesti da Keel.
- I file di contesto BMad e gli hook di Spec Kit possono aggiungere istruzioni. Mantieni gli adattatori come rimandi e raccogli le regole del progetto in `AGENTS.md`. Rivedi le modifiche a CI, permessi e configurazione Claude prima di accettarle. (DOC-11, SEC-A2)
- Superpowers può proporre la chiusura del branch o la revisione. Rispetta i permessi del repository e la revisione umana obbligatoria della PR. L'agente può proporre le opzioni all'utente. (GIT-1, SEC-A7)
- Se una skill propone di saltare un passo, segui la procedura in `AGENTS.md` ed esegui i controlli Keel nell'ordine stabilito. (TST-10, SEC-A3)

`keel status` segnala con avvisi le skill che non rileva nei file del progetto. Per le installazioni a livello utente o da marketplace, verifica la disponibilità nel catalogo dello strumento.
